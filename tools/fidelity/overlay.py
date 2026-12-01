#!/usr/bin/env python3
"""Score the 2D overlays against the reference frames.

File N (1-based) is t = (N-1)/30. Gap frame fN is file N+1, so gap frame = file - 1.

For each element the script reports:
  position and size of the detected pixels, as a percent of the 720x900 frame,
  the error against the reference detection (percent of frame),
  the first and last gap frame where the element is present, and the error
  against the reference timing,
  and a masked similarity of the two detections (1 - mean RGB distance / 255).

    python3 tools/fidelity/overlay.py [--ref /tmp/ref/frames] [--ours out/frames]
                                      [--out fidelity/runs/overlay.json]
"""
import argparse, json
from pathlib import Path
import numpy as np
from PIL import Image

W, H = 720, 900
ROOT = Path(__file__).resolve().parents[2]


def load(directory, n):
    directory = Path(directory)
    for ext in ('png', 'jpg', 'jpeg'):
        p = directory / f'{n:04d}.{ext}'
        if p.exists():
            im = Image.open(p).convert('RGB')
            return np.asarray(im).astype(np.int16)
    return None


def bbox(mask):
    ys, xs = np.where(mask)
    if len(xs) == 0:
        return None
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1, int(len(xs))


def pct_box(b):
    if b is None:
        return None
    x0, y0, x1, y1, n = b
    return {
        'x0': round(100 * x0 / W, 2), 'y0': round(100 * y0 / H, 2),
        'x1': round(100 * x1 / W, 2), 'y1': round(100 * y1 / H, 2),
        'w': round(100 * (x1 - x0) / W, 2), 'h': round(100 * (y1 - y0) / H, 2),
        'cx': round(100 * (x0 + x1) / 2 / W, 2), 'cy': round(100 * (y0 + y1) / 2 / H, 2),
        'pixels': n,
    }


def window(im, box):
    x0, y0, x1, y1 = box
    return im[y0:y1, x0:x1]


def dense(mask, rh, rw, frac):
    """True where the rh-by-rw window ending at the pixel is mostly filled."""
    m = mask.astype(np.float32)
    c = np.pad(m, ((1, 0), (1, 0))).cumsum(0).cumsum(1)
    h, w = m.shape
    ys = np.arange(h)
    xs = np.arange(w)
    y1 = np.minimum(ys + 1, c.shape[0] - 1)
    x1 = np.minimum(xs + 1, c.shape[1] - 1)
    y0 = np.clip(ys + 1 - rh, 0, None)
    x0 = np.clip(xs + 1 - rw, 0, None)
    A = c[np.ix_(y1, x1)]
    B = c[np.ix_(y0, x1)]
    Cc = c[np.ix_(y1, x0)]
    D = c[np.ix_(y0, x0)]
    area = np.maximum(1, (y1 - y0)[:, None] * (x1 - x0)[None, :])
    return (A - B - Cc + D) >= frac * area


def mask_of(name, im):
    R, G, B = im[:, :, 0], im[:, :, 1], im[:, :, 2]
    if name == 'blue':
        return (B > 150) & (B > R + 35) & (B > G + 18) & (R < 120)
    if name == 'ticks':
        return (R > 220) & (G > 220) & (B > 220) & (np.abs(R - B) < 18)
    if name == 'pill':
        return (np.abs(R - G) < 22) & (np.abs(G - B) < 30) & (R > 100) & (R < 185) & (B > 100)
    if name == 'logo_yellow':
        return (R > 190) & (G > 150) & (B < 140) & (R > B + 50)
    if name == 'comic_red':
        return (R > 170) & (R > G + 70) & (R > B + 70)
    if name == 'grawlix':
        white = (R > 236) & (G > 236) & (B > 230)
        return dense(white, 18, 36, 0.72)
    if name == 'upgrade_green':
        return (G > 150) & (G > R + 25) & (G > B + 15) & (R < 170)
    if name == 'qqq':
        return (R > 200) & (G < 90) & (B < 90)
    if name == 'whiteout':
        return (R > 248) & (G > 248) & (B > 248)
    if name == 'badge':
        return (R < 40) & (G < 40) & (B < 40)
    if name == 'playfree':
        return (R > 180) & (G > 210) & (B > 220) & (B > R + 15)
    raise KeyError(name)


# (id, kind, file or (f0, f1), search xyxy, mask, min pixels)
# kind 'still' measures one file. kind 'span' also scans for appear/disappear.
SPECS = [
    ('thermo_bulb', 'still', 16, (600, 520, 720, 760), 'blue', 80),
    ('thermo_ticks', 'still', 16, (660, 230, 720, 620), 'ticks', 40),
    ('wood_counter', 'span', (230, 250), (0, 0, 230, 180), 'pill', 400),
    ('meat_counter', 'span', (865, 890), (0, 70, 230, 220), 'pill', 300),
    ('watermark_low', 'still', 100, (0, 780, 220, 900), 'logo_yellow', 40),
    ('watermark_high', 'span', (495, 510), (500, 40, 720, 180), 'logo_yellow', 40),
    ('ahhh', 'span', (470, 500), (300, 0, 720, 320), 'comic_red', 800),
    ('grawlix', 'span', (520, 545), (60, 240, 520, 640), 'grawlix', 150),
    ('upgrade_bubble', 'span', (805, 828), (40, 220, 360, 500), 'upgrade_green', 40),
    ('qqq', 'span', (237, 256), (200, 80, 520, 420), 'qqq', 30),
    ('whiteout', 'span', (988, 1010), (0, 0, 720, 900), 'whiteout', 5000),
    ('playfree', 'still', 1060, (80, 480, 640, 620), 'playfree', 80),
    ('badges', 'span', (1038, 1052), (340, 780, 700, 880), 'badge', 200),
]


def detect(im, search, mask_name, min_px):
    x0, y0, x1, y1 = search
    sub = window(im, search)
    m = mask_of(mask_name, sub)
    b = bbox(m)
    if b is None or b[4] < min_px:
        return None
    # shift back into frame coordinates
    return (b[0] + x0, b[1] + y0, b[2] + x0, b[3] + y0, b[4])


def similarity(ref, ours, rb, ob):
    if rb is None or ob is None:
        return None
    x0 = max(0, min(rb[0], ob[0]) - 4)
    y0 = max(0, min(rb[1], ob[1]) - 4)
    x1 = min(W, max(rb[2], ob[2]) + 4)
    y1 = min(H, max(rb[3], ob[3]) + 4)
    if x1 <= x0 or y1 <= y0:
        return None
    a = ref[y0:y1, x0:x1].astype(np.float32)
    b = ours[y0:y1, x0:x1].astype(np.float32)
    dist = np.abs(a - b).mean()
    return round(float(1 - dist / 255), 4)


def span_frames(directory, f0, f1, search, mask_name, min_px):
    """Return the first and last gap frame (file-1) where the mask is present."""
    present = []
    for file in range(f0, f1 + 1):
        im = load(directory, file)
        if im is None:
            continue
        if detect(im, search, mask_name, min_px) is not None:
            present.append(file - 1)
    if not present:
        return None, None
    return present[0], present[-1]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--ref', default='/tmp/ref/frames')
    ap.add_argument('--ours', default='out/frames')
    ap.add_argument('--out', default='')
    args = ap.parse_args()
    rows = []
    for spec in SPECS:
        name, kind, when, search, mask_name, min_px = spec
        file = when if kind == 'still' else (when[0] + when[1]) // 2
        ref = load(args.ref, file)
        ours = load(args.ours, file)
        rb = detect(ref, search, mask_name, min_px) if ref is not None else None
        ob = detect(ours, search, mask_name, min_px) if ours is not None else None
        rp, op = pct_box(rb), pct_box(ob)
        err = None
        if rp and op:
            err = {
                'cx': round(op['cx'] - rp['cx'], 2),
                'cy': round(op['cy'] - rp['cy'], 2),
                'w': round(op['w'] - rp['w'], 2),
                'h': round(op['h'] - rp['h'], 2),
            }
        row = {
            'id': name,
            'file': file,
            'gap_frame': file - 1,
            'ref': rp, 'ours': op,
            'pos_size_err_pct': err,
            'similarity': similarity(ref, ours, rb, ob) if ref is not None and ours is not None else None,
        }
        if kind == 'span':
            rf0, rf1 = span_frames(args.ref, when[0], when[1], search, mask_name, min_px)
            of0, of1 = span_frames(args.ours, when[0], when[1], search, mask_name, min_px)
            row['ref_frames'] = [rf0, rf1]
            row['our_frames'] = [of0, of1]
            row['frame_err'] = None
            if rf0 is not None and of0 is not None:
                row['frame_err'] = {'appear': of0 - rf0, 'disappear': (of1 - rf1) if rf1 is not None else None}
        rows.append(row)
        err_s = ''
        if err:
            err_s = f"  dxy {err['cx']:+.1f},{err['cy']:+.1f}  dwh {err['w']:+.1f},{err['h']:+.1f}"
        sim = row['similarity']
        print(f"{name:16} sim {sim}{err_s}  frames {row.get('frame_err')}")
    summary = {'elements': rows}
    text = json.dumps(summary, indent=2)
    if args.out:
        out = Path(args.out)
        if not out.is_absolute():
            out = ROOT / out
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(text)
        print(out)


if __name__ == '__main__':
    main()

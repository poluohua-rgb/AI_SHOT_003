// Projects the staged actors and the camp rings with the same camera the director uses.
// node tools/fidelity/project.mjs
import * as THREE from 'three';
import { readFileSync } from 'fs';
import { Path, smooth, easeIn, easeOut, lerp } from '../../src/util.js';
import { CAMERA_KEYS, FOV } from '../../src/camera-keys.js';

const D2R = Math.PI / 180;
const src = readFileSync(new URL('../../src/director.js', import.meta.url), 'utf8');
const block = src.slice(src.indexOf('const F ='), src.indexOf('const woodKeys'));
const factory = new Function('Path', 'D2R', `${block}; return { F, RC, RED_R, BLUE_R, RACK, O, ORANGE_R, T, B1, B2, mainPath, h1Path, h2Path, redPath, bear1Path, bear2Path };`);
const world = factory(Path, D2R);

function shaped(raw, name) {
  if (name === 'cut') return raw >= 1 ? 1 : 0;
  if (name === 'linear') return raw;
  if (name === 'in') return easeIn(raw);
  if (name === 'in2') return raw * raw;
  if (name === 'in15') return Math.pow(raw, 1.35);
  if (name === 'out2') return 1 - (1 - raw) * (1 - raw);
  if (name === 'soft') return (1 - (1 - raw) * (1 - raw)) * 0.4 + smooth(raw) * 0.6;
  if (name === 'town') return raw * 0.7 + smooth(raw) * 0.3;
  if (name === 'whip') return raw * 0.48 + smooth(raw) * 0.52;
  if (name === 'out') return easeOut(raw);
  return smooth(raw);
}

let camI = 0;
const cam = new THREE.PerspectiveCamera(FOV, 720 / 900, 0.1, 800);
function poseAt(t) {
  const K = CAMERA_KEYS;
  while (camI < K.length - 2 && t >= K[camI + 1][0]) camI++;
  while (camI > 0 && t < K[camI][0]) camI--;
  const a = K[camI];
  const b = K[camI + 1];
  const span = b[0] - a[0];
  const raw = t >= b[0] ? 1 : t <= a[0] || span <= 0 ? 0 : (t - a[0]) / span;
  const name = typeof b[6] === 'string' ? b[6] : 'smooth';
  const u = shaped(raw, name);
  const p = [0, 1, 2, 3, 4, 5].map((k) => lerp(a[k], b[k], u));
  const [, tx, tz, dist, pitch, yaw] = p;
  const ph = pitch * D2R;
  const yw = yaw * D2R;
  cam.position.set(tx + dist * Math.sin(yw) * Math.cos(ph), dist * Math.sin(ph), tz + dist * Math.cos(yw) * Math.cos(ph));
  cam.up.set(0, 1, 0);
  cam.lookAt(tx, 0, tz);
  cam.updateMatrixWorld();
  return { tx, tz, dist, pitch, yaw };
}

const v = new THREE.Vector3();
function project(x, y, z) {
  v.set(x, y, z).project(cam);
  return [(v.x * 0.5 + 0.5) * 100, (-v.y * 0.5 + 0.5) * 100];
}

function boxOf(pts) {
  const on = pts.filter((p) => p[0] > -5 && p[0] < 105 && p[1] > -5 && p[1] < 105);
  const use = on.length >= 3 ? on : pts;
  const xs = use.map((p) => p[0]);
  const ys = use.map((p) => p[1]);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  return { cx: round((x0 + x1) / 2), cy: round((y0 + y1) / 2), w: round(x1 - x0), h: round(y1 - y0) };
}

function actor(path, t, height, body) {
  const p = path.at(t);
  if (!body) {
    const feet = project(p.x, 0.05, p.z);
    const head = project(p.x, height, p.z);
    return {
      cx: round((feet[0] + head[0]) / 2),
      cy: round((feet[1] + head[1]) / 2),
      h: round(Math.abs(head[1] - feet[1])),
      w: null,
      feet: [round(feet[0]), round(feet[1])],
    };
  }
  const yaw = path.heading(t);
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);
  const pts = [];
  for (const s of [-1, 1]) {
    for (const u of [-1, 1]) {
      for (const y of [0.15, height]) {
        pts.push(project(
          p.x + fx * s * body.l / 2 + rx * u * body.w / 2,
          y,
          p.z + fz * s * body.l / 2 + rz * u * body.w / 2,
        ));
      }
    }
  }
  const b = boxOf(pts);
  const feet = project(p.x, 0.05, p.z);
  b.feet = [round(feet[0]), round(feet[1])];
  return b;
}

function ring(cx, cz, r) {
  const pts = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    pts.push(project(cx + Math.cos(a) * r, 0.6, cz + Math.sin(a) * r));
  }
  return boxOf(pts);
}

const round = (n) => Math.round(n * 10) / 10;

// Standing heights in metres, from the model (chief ~2 m; bears are the back line, not reared).
const H = { main: 2.05, h1: 1.68, h2: 1.68, red: 1.9, bear1: 1.7, bear2: 1.85 };
// Length and width of the body on the ground, so a bear's on-screen box includes its length.
const BODY = {
  bear1: { l: 3.1, w: 1.35 },
  bear2: { l: 3.6, w: 1.55 },
};

const CHECKS = [
  { shot: 'S1', file: 1, id: 'bear1', ref: [72, 22, null, 15] },
  { shot: 'S1', file: 1, id: 'main', ref: [36, 73, null, 18] },
  { shot: 'S1', file: 31, id: 'bear1', ref: [60, 34, null, 19] },
  { shot: 'S1', file: 31, id: 'main', ref: [60, 75, null, 18] },
  { shot: 'S1', file: 39, id: 'bear1', ref: [null, null, null, 28], reared: true },
  { shot: 'S2', file: 75, id: 'main', ref: [56, 60, null, 17] },
  { shot: 'S4', file: 221, id: 'redcamp', ref: [16, 73, null, null] },
  { shot: 'S4', file: 221, id: 'bear1', ref: [50, 22, null, null] },
  { shot: 'S4', file: 221, id: 'rack', ref: [14, 58, null, null] },
  { shot: 'S6', file: 366, id: 'bluecamp', ref: [48, 61, null, null] },
  { shot: 'S6', file: 366, id: 'bear1', ref: [16, 26, null, null] },
  { shot: 'S7', file: 406, id: 'bear1', ref: [30, 43, 27, 25] },
  { shot: 'S7', file: 406, id: 'main', ref: [null, null, 14, 17] },
  { shot: 'S7', file: 406, id: 'h1', ref: [null, null, 11, 14] },
  { shot: 'S9', file: 511, id: 'bear2', ref: [60, 46, 30, 16] },
  { shot: 'S10', file: 593, id: 'furnace', ref: [31, 82, null, null] },
  { shot: 'S12', file: 737, id: 'bear2', ref: [null, null, 24, 28] },
  { shot: 'S12', file: 737, id: 'bluecamp', ref: [null, null, null, null] },
];

const paths = {
  main: world.mainPath, h1: world.h1Path, h2: world.h2Path, red: world.redPath,
  bear1: world.bear1Path, bear2: world.bear2Path,
};

function place(id, t, reared) {
  if (id === 'redcamp') return ring(world.RC[0], world.RC[1], world.RED_R);
  if (id === 'bluecamp') return ring(0, 0, world.BLUE_R);
  if (id === 'rack') {
    const p = project(world.RACK[0], 1.2, world.RACK[1]);
    return { cx: round(p[0]), cy: round(p[1]) };
  }
  if (id === 'furnace') {
    const p = project(world.F[0], 1.2, world.F[1]);
    return { cx: round(p[0]), cy: round(p[1]) };
  }
  const height = H[id] * (reared && id.startsWith('bear') ? 1.85 : 1);
  return actor(paths[id], t, height, BODY[id]);
}

const rows = CHECKS.map((c) => {
  const t = (c.file - 1) / 30;
  poseAt(t);
  const ours = place(c.id, t, c.reared);
  const ref = { cx: c.ref[0], cy: c.ref[1], w: c.ref[2], h: c.ref[3] };
  const err = {};
  for (const k of ['cx', 'cy', 'w', 'h']) {
    if (ref[k] != null && ours[k] != null) err[k] = round(ours[k] - ref[k]);
  }
  let size = null;
  if (ref.h && ours.h) size = round(100 * (ours.h - ref.h) / ref.h);
  const err_px = {};
  if (err.cx != null) err_px.cx = round(err.cx * 7.2);
  if (err.cy != null) err_px.cy = round(err.cy * 9);
  if (err.w != null) err_px.w = round(err.w * 7.2);
  if (err.h != null) err_px.h = round(err.h * 9);
  return { shot: c.shot, file: c.file, id: c.id, ref, ours, err, err_px, size_err_h_pct: size };
});

// Path: feet error against the gap keyframes we have, plus a dense sample is only
// meaningful where a reference position exists. Report our feet track for the shots
// that have two or more reference centres, as the step between them.
const pathShots = ['S1', 'S4', 'S7', 'S12'];
const pathRows = [];
for (const shot of pathShots) {
  const mine = rows.filter((r) => r.shot === shot && r.err.cx != null);
  for (const r of mine) {
    pathRows.push({ shot, id: r.id, file: r.file, dx: r.err.cx, dy: r.err.cy });
  }
}

function rms(vals) {
  if (!vals.length) return null;
  return round(Math.sqrt(vals.reduce((s, v) => s + v * v, 0) / vals.length));
}
const byShot = {};
for (const r of rows) {
  const s = byShot[r.shot] || (byShot[r.shot] = { pos: [], size: [] });
  if (r.err_px.cx != null && r.err_px.cy != null) s.pos.push(r.err_px.cx ** 2 + r.err_px.cy ** 2);
  if (r.size_err_h_pct != null) s.size.push(r.size_err_h_pct);
}
const shots = Object.entries(byShot).map(([id, s]) => ({
  id,
  layout_rms_px: rms(s.pos.map(Math.sqrt)),
  size_err_h_pct_rms: rms(s.size),
}));

console.log(JSON.stringify({
  note: 'Projected through the director camera. cx,cy,w are percent of frame width, h of frame height. err_px uses 720x900. Chief height is calibrated to the file-31 gap box.',
  checks: rows,
  paths: pathRows,
  shots,
}, null, 2));

#!/usr/bin/env python3
"""Fits tune.json (per-texture linear-light gain and contrast) from a scored harness run.

Usage: python3 tools/assets/tune.py <run_dir> [--rate 0.8]
Then: python3 tools/assets/bake.py && node tools/assets/capture.mjs --out <next> && python3 tools/assets/score.py <next>

Gain moves each texture's rendered mean colour towards the reference (ratio in linear light, damped by
--rate); contrast moves the L standard deviation ratio towards 1. Both are fitted under the current render
pipeline, so refit after any lighting or tone-mapping change.
"""
import argparse
import json
import os

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
# region -> textures it drives (the first is fitted; the rest share its values)
TEXTURES = {
    'snow': ['snow'], 'dirt': ['dirt_patch'], 'fence_bark': ['bark'], 'fence_band': ['band_blue'],
    'fence_band_red': ['band_red'], 'roof_blue': ['roof_blue'], 'roof_gold': ['roof_gold'], 'furnace': ['metal'],
    'tower_wood': ['planks'], 'town_wall': ['wall_banner', 'stone_blocks'], 'town_roof': ['roof_town'], 'trees': ['pine'],
    'bear_white': ['bear_fur'], 'bear_scales': ['bear_scales'], 'parka': ['parka_chief', 'parka_chief_sleeve'],
    'meat': ['meat'], 'sticks': ['split_wood'], 'charred': ['charred'],
}
LIMITS = {'gain': (0.25, 8.0), 'contrast': (0.5, 2.5)}


def lin(hexc):
    c = np.array([int(hexc[i:i + 2], 16) for i in (1, 3, 5)]) / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


ap = argparse.ArgumentParser()
ap.add_argument('run')
ap.add_argument('--rate', type=float, default=0.8)
args = ap.parse_args()
score = json.load(open(os.path.join(args.run, 'score.json')))['materials']
path = os.path.join(HERE, 'tune.json')
tune = json.load(open(path)) if os.path.exists(path) else {}
for region, names in TEXTURES.items():
    r = score.get(region)
    if not r or r.get('missing'):
        continue
    t = tune.get(names[0], {'gain': [1.0, 1.0, 1.0], 'contrast': 1.0})
    ratio = (lin(r['ref_rgb']) + 1e-3) / (lin(r['our_rgb']) + 1e-3)
    gain = np.clip(np.array(t['gain']) * ratio ** args.rate, *LIMITS['gain'])
    contrast = float(np.clip(t['contrast'] * (1 / max(r['sd_ratio'][0], 0.05)) ** (args.rate * 0.75), *LIMITS['contrast']))
    entry = {'gain': [round(float(g), 4) for g in gain], 'contrast': round(contrast, 4)}
    for n in names:
        tune[n] = entry
    print(f"{region:14s} -> {names[0]:12s} gain {entry['gain']} contrast {entry['contrast']}")
json.dump(dict(sorted(tune.items())), open(path, 'w'), indent=1)

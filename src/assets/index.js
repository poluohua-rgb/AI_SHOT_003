import * as THREE from 'three';
export { PAL, lam, basic, canvasTex, makePatch, makeGroundGlow, Fence, angDiff,
  makeSurvivor, makeBear, makeCampfire, makeFirePit, makeFurnace, makeFurnace2, makeBigFurnace,
  makeCabin, makeTower, makeHologram, makeRack, makeTrees, makeTownWall, Chunks } from './models.js';

export const API_VERSION = 1;

/**
 * Factories (frozen with API_VERSION 1):
 * makePatch(color), makeGroundGlow(color),
 * Fence({ cx, cz, r, band, gap, gates, seed, postH, spacing }),
 * makeSurvivor({ color, scale, beard, legs }), makeBear({ armored, scale }),
 * makeCampfire(), makeFirePit(), makeFurnace(), makeFurnace2(), makeBigFurnace(),
 * makeCabin({ style, w, d, h }), makeTower(), makeHologram(obj), makeRack(),
 * makeTrees(spots), makeTownWall(R), Chunks(n, geo, colors).
 * Characters expose root.pose(params) and root.userData joints.
 * Fences expose update({ open, burn, burnAt, vanish, hidden }), charAt, fire(front).
 * Campfires expose animate(t, level). Chunks exposes update(fn).
 * Cabins expose userData.roofMat / winMat. Furnaces expose userData.barrel / melt / melt2 / glowMat.
 * Towers expose setLevel(n) and userData.tier. Racks expose userData.logs.
 */
export async function loadAssets(renderer) {
  // Textures are built on demand inside the factories. Nothing to preload yet.
  void renderer;
  return API_VERSION;
}

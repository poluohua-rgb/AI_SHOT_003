// Renders the scene exactly as src/ builds it (textures come from src/assets), plus a category-ID pass
// for tools/assets/score.py. Served by Vite at /tools/assets/harness/.
// ?preview=0 skips the two director-side material swaps that workstream B has yet to wire (snow ground,
// town roofs). window.__ready, window.__seek(t), window.__id(on): on renders flat category colours (CATS).
import * as THREE from 'three';
import { Director } from '/src/director.js';
import { loadAssets, snowGroundMaterial } from '/src/assets/index.js';
import { tex } from '/src/assets/textures.js';
import { createRenderer } from '/src/render/pipeline.js';

export const CATS = [
  'ground', 'patch', 'post', 'band', 'cap', 'roofBlue', 'roofGold', 'townRoof', 'townWall', 'tower',
  'furnace', 'tree', 'bearWhite', 'bearArmor', 'parka', 'meat', 'sticks', 'cabinWall', 'fur', 'face',
];
const idColor = (i) => new THREE.Color().setRGB(((i * 67 + 40) % 256) / 255, ((i * 151 + 90) % 256) / 255, ((i * 211 + 170) % 256) / 255, THREE.SRGBColorSpace);
window.__cats = CATS.map((c, i) => [c, '#' + idColor(i).getHexString(THREE.SRGBColorSpace)]);

const params = new URLSearchParams(location.search);
const preview = params.get('preview') !== '0';
const renderer = createRenderer(document.getElementById('gl'), { capture: true });
const noop = new Proxy(function () {}, { get: () => noop, apply: () => noop });
const assetsReady = loadAssets(renderer);
const director = new Director(renderer, noop);
const { scene } = director;
await assetsReady;
const images = { dirt_patch: { image: await new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = '/assets/textures/dirt_patch.webp'; }) } };

const catOf = new Map();
const tag = (obj, cat) => obj.traverse((o) => o.isMesh && catOf.set(o, cat));
const tagIf = (obj, pred, cat) => obj.traverse((o) => o.isMesh && pred(o) && catOf.set(o, cat));
const usesColor = (hex) => (o) => !Array.isArray(o.material) && o.material.color && o.material.color.getHex() === hex;
const replace = (obj, pred, m) => obj.traverse((o) => o.isMesh && pred(o) && (o.material = m));

const ground = scene.children.find((o) => o.isMesh && o.geometry.parameters && o.geometry.parameters.width === 1600);
tag(ground, 'ground');
const patches = ['patchBlue', 'patchRed', 'patchOrange', 'patchTown', 'patchEnd'].map((k) => director[k]);
patches.forEach((p) => tag(p, 'patch'));
const fences = [director.blueFence, director.redFence, director.orangeFence];
fences.forEach((f) => {
  catOf.set(f.post, 'post');
  catOf.set(f.band, 'band');
  catOf.set(f.cap, 'cap');
});
const allCabins = [];
const cabinKind = new Map();
director.cabins.forEach((c) => (allCabins.push(c), cabinKind.set(c, 'roofBlue')));
director.cabinsO.forEach((c) => (allCabins.push(c), cabinKind.set(c, 'roofGold')));
director.town.children.filter((c) => c.userData && c.userData.roofMat).forEach((c) => (allCabins.push(c), cabinKind.set(c, 'townRoof')));
allCabins.forEach((c) => {
  const roof = c.userData.roofMat;
  tagIf(c, (o) => o.material === roof, cabinKind.get(c));
  tagIf(c, (o) => o.geometry.type === 'BoxGeometry' && o.position.y > 0.5 && o.position.y < 1.2 && o.material !== roof, 'cabinWall');
  tagIf(c, (o) => o.geometry.type === 'ShapeGeometry', 'cabinWall');
});
const townWall = director.town.children[0];
tag(townWall, 'townWall');
tag(director.tower, 'tower');
[director.furnace, director.furnaceO].forEach((f) => tagIf(f.userData.barrel, (o) => o.geometry.type === 'CylinderGeometry', 'furnace'));
tag(director.trees, 'tree');
director.trees.children.forEach((m, i) => i === 0 && catOf.delete(m));
const furOf = (b) => b.userData.fur;
tagIf(director.bear1, (o) => o.material === furOf(director.bear1), 'bearWhite');
tagIf(director.bear2, (o) => o.material === furOf(director.bear2), 'bearArmor');
catOf.set(director.ball, 'bearArmor');
catOf.set(director.meat.mesh, 'meat');
catOf.set(director.sticks.mesh, 'sticks');
for (const s of [director.main, director.h1, director.h2, director.red, director.endGuy, ...director.orangeFolk]) {
  const { torso, armL, head } = s.userData;
  const coat = [torso.children[0].material, armL.children[0].material];
  if (s === director.main) tagIf(s, (o) => coat.includes(o.material), 'parka');
  const fur = torso.children[1].material;
  tagIf(s, (o) => o.material === fur, 'fur');
  catOf.set(head.children[0], 'face');
}

if (preview) {
  ground.material = snowGroundMaterial(1600);
  director.town.children.filter((c) => c.userData && c.userData.roofMat).forEach((c) => {
    const m = c.userData.roofMat;
    m.map = tex('roof_town');
    m.normalMap = tex('roof_town_n');
    m.needsUpdate = true;
  });
}

/* --------------------------------------------------------------- ID pass */
const idMats = CATS.map((c, i) => new THREE.MeshBasicMaterial({ color: idColor(i) }));
const black = new THREE.MeshBasicMaterial({ color: 0x000000 });
const alphaCanvas = (() => {
  const img = images.dirt_patch.image;
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < d.data.length; i += 4) d.data[i] = d.data[i + 1] = d.data[i + 2] = d.data[i + 3];
  for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255;
  g.putImageData(d, 0, 0);
  return new THREE.CanvasTexture(c);
})();
const patchId = new THREE.MeshBasicMaterial({ color: idColor(CATS.indexOf('patch')), alphaMap: alphaCanvas, alphaTest: 0.5 });

const saved = [];
function setId(on) {
  if (on) {
    saved.length = 0;
    saved.push(['bg', scene.background, scene.fog]);
    scene.background = new THREE.Color(0x000000);
    scene.fog = null;
    scene.traverse((o) => {
      if (o.isSprite || o.isPoints || o.isLine) {
        saved.push(['vis', o, o.visible]);
        o.visible = false;
        return;
      }
      if (!o.isMesh) return;
      const cat = catOf.get(o);
      const m = o.material;
      const transparent = Array.isArray(m) ? false : m.transparent || m.blending === THREE.AdditiveBlending;
      saved.push(['mat', o, m, o.instanceColor || null]);
      if (o.isInstancedMesh) o.instanceColor = null;
      if (cat === 'patch' && m.opacity < 0.5) {
        saved.push(['vis', o, o.visible]);
        o.visible = false;
      } else if (cat === 'patch') o.material = patchId;
      else if (cat) o.material = idMats[CATS.indexOf(cat)];
      else if (transparent) {
        saved.push(['vis', o, o.visible]);
        o.visible = false;
      } else o.material = black;
    });
  } else {
    for (let i = saved.length - 1; i >= 0; i--) {
      const s = saved[i];
      if (s[0] === 'bg') [, scene.background, scene.fog] = s;
      else if (s[0] === 'vis') s[1].visible = s[2];
      else {
        s[1].material = s[2];
        if (s[3]) s[1].instanceColor = s[3];
      }
    }
    saved.length = 0;
  }
}

let lastT = 0;
window.__seek = (t) => {
  lastT = t;
  director.update(t);
  renderer.render(scene, director.camera);
  return true;
};
window.__id = (on) => {
  director.update(lastT);
  setId(on);
  renderer.render(scene, director.camera);
  if (on) setId(false);
  return true;
};
window.__director = director;
window.__render = () => (renderer.render(scene, director.camera), true);
window.__ready = Promise.resolve(window.__seek(0));

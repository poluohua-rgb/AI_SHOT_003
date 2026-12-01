// Renders the current scene with the baked texture set applied by category, without editing src/.
// Served by Vite at /tools/assets/harness/. ?off=1 renders the scene untouched (baseline).
// window.__ready, window.__seek(t), window.__id(on): on=true renders flat category colours (see CATS).
import * as THREE from 'three';
import { Director } from '/src/director.js';

export const CATS = [
  'ground', 'patch', 'post', 'band', 'cap', 'roofBlue', 'roofGold', 'townRoof', 'townWall', 'tower',
  'furnace', 'tree', 'bearWhite', 'bearArmor', 'parka', 'meat', 'sticks', 'cabinWall', 'fur', 'face',
];
const idColor = (i) => new THREE.Color().setRGB(((i * 67 + 40) % 256) / 255, ((i * 151 + 90) % 256) / 255, ((i * 211 + 170) % 256) / 255, THREE.SRGBColorSpace);
window.__cats = CATS.map((c, i) => [c, '#' + idColor(i).getHexString(THREE.SRGBColorSpace)]);

const params = new URLSearchParams(location.search);
const off = params.has('off');
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(720, 900, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const noop = new Proxy(function () {}, { get: () => noop, apply: () => noop });
const director = new Director(renderer, noop);
const { scene } = director;

const BASE = '/assets/textures/';
const manifest = await (await fetch(BASE + 'manifest.json', { cache: 'no-store' })).json();
const loader = new THREE.TextureLoader();
const images = {};
await Promise.all(
  Object.entries(manifest.textures).map(async ([k, e]) => {
    images[k] = await loader.loadAsync(BASE + e.file + '?v=' + Date.now());
  }),
);
function tx(name, repeat = [1, 1]) {
  const e = manifest.textures[name];
  if (!e) return null;
  const t = images[name].clone();
  t.colorSpace = e.colorSpace === 'srgb' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  const wrap = e.wrap === 'repeat' ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.wrapS = t.wrapT = wrap;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
function mat(name, { repeat, color = 0xffffff, normal = 0.6, ...extra } = {}) {
  const m = new THREE.MeshLambertMaterial({ color, map: tx(name, repeat), ...extra });
  const n = tx(name + '_n', repeat);
  if (n) {
    m.normalMap = n;
    m.normalScale.set(normal, normal);
  }
  const e = tx(name + '_e', repeat);
  if (e) {
    m.emissiveMap = e;
    m.emissive.set(0xffffff);
  }
  return m;
}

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
const PARKA = 0x2f77b8;
const CREAM = 0xf3ead8;
const SKIN = 0xe9b99a;
tagIf(director.main, usesColor(PARKA), 'parka');
catOf.set(director.meat.mesh, 'meat');
catOf.set(director.sticks.mesh, 'sticks');
for (const s of [director.main, director.h1, director.h2, director.red, director.endGuy, ...director.orangeFolk]) {
  tagIf(s, usesColor(CREAM), 'fur');
  tagIf(s, usesColor(SKIN), 'face');
}

/* ----------------------------------------------------------- beauty pass */
if (!off) {
  const snowE = manifest.textures.snow;
  ground.material = mat('snow', { repeat: [1600 / snowE.worldTile, 1600 / snowE.worldTile], normal: 0.35 });
  const dirt = mat('dirt_patch', { transparent: true, depthWrite: false, normal: 0.5 });
  patches.forEach((p) => (p.material = dirt.clone()));

  const bark = mat('bark', { repeat: [2, 1], flatShading: true });
  const capMats = [mat('bark', { repeat: [2, 0.05] }), mat('endgrain'), mat('endgrain')];
  fences.forEach((f) => {
    f.post.material = bark;
    f.barkColors.forEach((c, i) => c.setRGB(1, 1, 1).offsetHSL(0, 0, (f.posts[i].r1 - 0.5) * 0.06));
    f.state = null;
    f.band.material = mat(f === director.redFence ? 'band_red' : f === director.orangeFence ? 'band_orange' : 'band_blue', { repeat: [2, 1] });
    f.cap.material = capMats;
  });

  const roofB = { roofBlue: mat('roof_blue'), roofGold: mat('roof_gold'), townRoof: mat('roof_town') };
  const logB = mat('logwall');
  const logG = mat('logwall', { color: 0xc8a49a });
  const logGable = mat('logwall', { side: THREE.DoubleSide, repeat: [0.3, 0.6] });
  const win = new THREE.MeshBasicMaterial({ map: tx('window') });
  allCabins.forEach((c) => {
    const kind = cabinKind.get(c);
    const roofMat = c.userData.roofMat;
    c.traverse((o) => {
      if (!o.isMesh) return;
      if (o.material === roofMat) o.material = roofB[kind];
      else if (catOf.get(o) === 'cabinWall') o.material = o.geometry.type === 'ShapeGeometry' ? logGable : kind === 'roofGold' ? logG : logB;
      else if (o.material === c.userData.winMat) o.material = win;
    });
  });

  const wallM = mat('wall_banner');
  const towerM = mat('stone_blocks');
  const trimM = mat('stone_blocks', { color: 0xdfe6f4, repeat: [2, 0.3] });
  townWall.traverse((o) => {
    if (!o.isMesh) return;
    const h = o.material.color.getHex();
    if (h === 0x7f97c4) o.material = wallM;
    else if (h === 0x62799f) o.material = towerM;
    else if (h === 0xa9c3ea) o.material = trimM;
  });

  const planks = mat('planks');
  const planksDk = mat('planks', { color: 0xb8a8b0 });
  director.tower.traverse((o) => {
    if (!o.isMesh) return;
    const h = o.material.color.getHex();
    if (h === 0x9a5c3e) o.material = planks;
    else if (h === 0x6e3e2c) o.material = planksDk;
  });

  const metal = mat('metal');
  const stones = mat('stones', { repeat: [4, 1] });
  const molten = new THREE.MeshBasicMaterial({ map: tx('molten') });
  [director.furnace, director.furnaceO].forEach((f) => {
    replace(f.userData.barrel, (o) => o.material.color && o.material.color.getHex() === 0x55565f, metal);
    replace(f, (o) => o.material.color && o.material.color.getHex() === 0x6f6068, stones);
    f.userData.melt.material = molten;
  });

  const pine = mat('pine');
  director.trees.children.forEach((m, i) => i > 0 && (m.material = pine));

  const fur1 = furOf(director.bear1);
  fur1.color.set(0xffffff);
  fur1.map = tx('bear_fur', [2, 2]);
  fur1.normalMap = tx('bear_fur_n', [2, 2]);
  fur1.needsUpdate = true;
  const fur2 = furOf(director.bear2);
  fur2.map = tx('bear_scales', [3, 2]);
  fur2.normalMap = tx('bear_scales_n', [3, 2]);
  fur2.needsUpdate = true;

  const parka = (s, name) => replace(s, usesColor(s === director.endGuy ? 0xb9895e : s === director.red ? 0xc0343a : s.userData.__c || PARKA), mat(name));
  parka(director.main, 'parka_chief');
  parka(director.h1, 'parka_recruit');
  parka(director.h2, 'parka_recruit');
  parka(director.red, 'parka_red');
  parka(director.endGuy, 'parka_end');
  director.orangeFolk.forEach((s) => replace(s, usesColor(0xd2452f), mat('parka_orange')));
  const furTrim = mat('fur_trim', { repeat: [2, 1] });
  const face = mat('face');
  const faceBeard = mat('face_beard');
  for (const s of [director.main, director.h1, director.h2, director.red, director.endGuy, ...director.orangeFolk]) {
    replace(s, usesColor(CREAM), furTrim);
    replace(s, usesColor(SKIN), s === director.main ? faceBeard : face);
  }

  for (const [chunks, name] of [[director.meat, 'meat'], [director.sticks, 'split_wood']]) {
    const m = chunks.mesh;
    m.material = mat(name);
    for (let i = 0; i < chunks.n; i++) m.setColorAt(i, new THREE.Color(1, 1, 1).offsetHSL(0, 0, ((i * 0.618) % 1 - 0.5) * 0.08));
    m.instanceColor.needsUpdate = true;
  }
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
window.__ready = Promise.resolve(window.__seek(0));

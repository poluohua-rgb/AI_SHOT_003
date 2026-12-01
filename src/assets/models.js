import * as THREE from 'three';
import { hash, clamp } from '../util.js';
import { tex } from './textures.js';

export const PAL = {
  snow: 0xf1f5fb,
  brown: 0xbf8478,
  bark: 0x6e4a48,
  barkTop: 0xb48c80,
  blue: 0x2f62c4,
  red: 0xb23a4a,
  orange: 0xe08a3a,
  cream: 0xf3ead8,
  skin: 0xe9b99a,
  navy: 0x26406e,
  parka: 0x2f77b8,
  parkaRed: 0xc0343a,
  bear: 0xf4f5f7,
  bearGrey: 0xc4cbd6,
  wood: 0x8a5a3c,
  woodDark: 0x5c3528,
  plank: 0xa86a42,
  stone: 0x7c7480,
  metal: 0x55565f,
  roofBlue: 0x2c6ad6,
  roofGold: 0xe0a248,
  wall: 0x5a3c3a,
  stick: 0xe8b7a8,
  meat: 0xe2798c,
};

const mats = new Map();
export function lam(color, extra) {
  if (extra) return new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
  if (!mats.has(color)) mats.set(color, new THREE.MeshLambertMaterial({ color, flatShading: true }));
  return mats.get(color);
}
export function basic(color, extra = {}) {
  return new THREE.MeshBasicMaterial({ color, ...extra });
}

const tmats = new Map();
/**
 * Lambert material over a baked texture (adds <name>_n / <name>_e when the set has them).
 * Returns the flat-colour fallback when the set has no such texture.
 */
function texMat(name, { repeat = [1, 1], color = 0xffffff, normal = 0.6, fallback = color, shared = true, ...extra } = {}) {
  const key = shared ? `${name}|${repeat}|${color}|${normal}|${JSON.stringify(extra)}` : null;
  if (key && tmats.has(key)) return tmats.get(key);
  const map = tex(name, repeat);
  if (!map) return lam(fallback);
  const m = new THREE.MeshLambertMaterial({ color, map, ...extra });
  const n = tex(`${name}_n`, repeat);
  if (n) {
    m.normalMap = n;
    m.normalScale.set(normal, normal);
  }
  const e = tex(`${name}_e`, repeat);
  if (e) {
    m.emissiveMap = e;
    m.emissive.set(0xffffff);
  }
  if (key) tmats.set(key, m);
  return m;
}

/** Snow ground material; size is the plane's edge length in world units. */
export function snowGroundMaterial(size = 1600) {
  const map = tex('snow', [size / 24, size / 24]);
  if (!map) return new THREE.MeshLambertMaterial({ color: PAL.snow });
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff, map });
  const n = tex('snow_n', [size / 24, size / 24]);
  if (n) {
    m.normalMap = n;
    m.normalScale.set(0.1, 0.1);
  }
  return m;
}

/** Packed-snow trench strip (u across, v along); length in world units. */
export function trenchMaterial(length = 40, color = 0xffffff) {
  const map = tex('trench', [1, length / 2]);
  return map ? new THREE.MeshBasicMaterial({ color, map }) : new THREE.MeshBasicMaterial({ color: 0x8fa9dc });
}

function M(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
const G = (x = 0, y = 0, z = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  return g;
};

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function radialTex(stops, size = 128) {
  return canvasTex(size, size, (g) => {
    const r = size / 2;
    const grd = g.createRadialGradient(r, r, 0, r, r, r);
    for (const [o, c] of stops) grd.addColorStop(o, c);
    g.fillStyle = grd;
    g.fillRect(0, 0, size, size);
  });
}

const softDisc = () =>
  radialTex([
    [0, 'rgba(255,255,255,1)'],
    [0.72, 'rgba(255,255,255,1)'],
    [0.9, 'rgba(255,255,255,0.55)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
let softDiscTex;

/** Soft-edged ground patch (thawed earth). Scale x/z to size it. */
export function makePatch(color = PAL.brown) {
  const dirt = tex('dirt_patch');
  let mat;
  if (dirt) {
    // The baked dirt already carries the brown; other colours tint relative to it.
    const c = new THREE.Color(color);
    const b = new THREE.Color(PAL.brown);
    mat = new THREE.MeshLambertMaterial({ color: new THREE.Color(c.r / b.r, c.g / b.g, c.b / b.b), map: dirt, transparent: true, depthWrite: false });
    mat.normalMap = tex('dirt_patch_n');
    mat.normalScale.set(0.5, 0.5);
  } else {
    softDiscTex ||= softDisc();
    mat = new THREE.MeshLambertMaterial({ color, map: softDiscTex, transparent: true, depthWrite: false });
  }
  const m = new THREE.Mesh(new THREE.CircleGeometry(1, 48), mat);
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  m.renderOrder = 1;
  return m;
}

let glowTex;
export function glowTexture() {
  glowTex ||= radialTex([
    [0, 'rgba(255,255,255,1)'],
    [0.25, 'rgba(255,255,255,0.75)'],
    [0.6, 'rgba(255,255,255,0.22)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  return glowTex;
}

/** Additive glow lying on the ground (firelight). */
export function makeGroundGlow(color = 0xff7a20) {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(1, 32),
    new THREE.MeshBasicMaterial({
      color,
      map: glowTexture(),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 2;
  return m;
}

/* ------------------------------------------------------------------ fence */

const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

export class Fence {
  /**
   * @param o.gap    {a, w} static opening (radians) or null
   * @param o.gate   {a, w} opening closed by two swinging halves or null
   */
  constructor({ cx, cz, r, band, gap = null, gates = [], seed = 1, postH = 1.15, spacing = 0.58 }) {
    Object.assign(this, { cx, cz, r, gap, gates });
    const n = Math.round((2 * Math.PI * r) / spacing);
    this.posts = [];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI + (i / n) * Math.PI * 2;
      if (gap && Math.abs(angDiff(a, gap.a)) < gap.w / 2) continue;
      this.posts.push({
        a,
        h: postH * (0.9 + 0.22 * hash(seed * 31 + i)),
        r1: hash(seed * 57 + i * 3),
        r2: hash(seed * 91 + i * 7),
        r3: hash(seed * 13 + i * 11),
      });
    }
    const N = this.posts.length;
    const postGeo = new THREE.CylinderGeometry(0.3, 0.33, 1, 7).translate(0, 0.5, 0);
    const bandGeo = new THREE.CylinderGeometry(0.335, 0.345, 1, 7).translate(0, 0.5, 0);
    const capGeo = new THREE.CylinderGeometry(0.23, 0.23, 0.03, 7);
    const postMat = barkPostMaterial();
    this.post = new THREE.InstancedMesh(postGeo, postMat, N);
    this.band = new THREE.InstancedMesh(bandGeo, bandMaterial(band), N);
    this.cap = new THREE.InstancedMesh(capGeo, postMat.map ? [texMat('bark', { repeat: [2, 0.05] }), texMat('endgrain'), texMat('endgrain')] : lam(PAL.barkTop), N);
    this.group = new THREE.Group();
    for (const m of [this.post, this.band, this.cap]) {
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      this.group.add(m);
    }
    // With the bark texture the instance colour only varies brightness; update() still darkens burnt posts,
    // which barkPostMaterial reads to switch to the charred texture.
    this.barkColors = this.posts.map((p) => new THREE.Color(postMat.map ? 0xffffff : PAL.bark).offsetHSL(0, 0, (p.r1 - 0.5) * 0.06));
    this.state = null;
    this.update({});
  }

  pointAt(a, rr = this.r) {
    return [this.cx + rr * Math.cos(a), this.cz + rr * Math.sin(a)];
  }

  /**
   * open: gate swing 0..1. burn: fire front progress 0..1 (from burnAt, both ways),
   * char: 0..1 how far burnt posts have turned into spikes, vanish: 0..1 spikes sinking away.
   */
  update({ open = [], burn = 0, burnAt = 0, vanish = 0, hidden = false }) {
    const key = `${open.map((o) => o.toFixed(3)).join(',')}|${burn.toFixed(3)}|${burnAt}|${vanish.toFixed(3)}|${hidden}`;
    if (key === this.state) return;
    this.state = key;
    this.group.visible = !hidden;
    if (hidden) return;
    this.burn = burn;
    this.burnAt = burnAt;
    this.posts.forEach((p, i) => {
      let x = this.cx + this.r * Math.cos(p.a);
      let z = this.cz + this.r * Math.sin(p.a);
      this.gates.forEach((gate, gi) => {
        const o = open[gi] || 0;
        if (o <= 0) return;
        const d = angDiff(p.a, gate.a);
        if (Math.abs(d) < gate.w / 2) {
          const side = d < 0 ? -1 : 1;
          const ha = gate.a + (side * gate.w) / 2;
          const hx = this.cx + this.r * Math.cos(ha);
          const hz = this.cz + this.r * Math.sin(ha);
          const phi = side * o * 1.35;
          const dx = x - hx;
          const dz = z - hz;
          x = hx + dx * Math.cos(phi) - dz * Math.sin(phi);
          z = hz + dx * Math.sin(phi) + dz * Math.cos(phi);
        }
      });
      const burnt = this.charAt(p, burn, burnAt);
      const sink = 1 - clamp(vanish * 1.3 - p.r3 * 0.3);
      if (burnt > 0) {
        const lean = burnt * (1.35 + 0.7 * p.r2);
        const dir = p.a + (p.r3 - 0.5) * 2.4;
        _e.set(Math.sin(dir) * lean, 0, -Math.cos(dir) * lean);
        _q.setFromEuler(_e);
        const w = 1 - 0.65 * burnt;
        _s.set(w, p.h * (1 + burnt * (p.r2 * 0.5 - 0.05)) * sink, w);
      } else {
        _q.identity();
        _s.set(1, p.h, 1);
      }
      _v.set(x, 0, z);
      _m4.compose(_v, _q, _s);
      this.post.setMatrixAt(i, _m4);
      _c.copy(this.barkColors[i]).lerp(_c2.set(0x15131a), burnt);
      this.post.setColorAt(i, _c);
      const hideTrim = burnt > 0.3 ? 0 : 1;
      _s.set(hideTrim, p.h * 0.36 * hideTrim, hideTrim);
      _v.set(x, p.h * 0.34, z);
      _m4.compose(_v, _q.identity(), _s);
      this.band.setMatrixAt(i, _m4);
      _s.set(hideTrim, hideTrim, hideTrim);
      _v.set(x, p.h + 0.012, z);
      _m4.compose(_v, _q, _s);
      this.cap.setMatrixAt(i, _m4);
    });
    this.post.instanceMatrix.needsUpdate = true;
    this.post.instanceColor.needsUpdate = true;
    this.band.instanceMatrix.needsUpdate = true;
    this.cap.instanceMatrix.needsUpdate = true;
  }

  /** 0..1 how charred a post is when the char front (0..1, spreading both ways from burnAt) has got this far. */
  charAt(p, burn, burnAt) {
    const u = Math.abs(angDiff(p.a, burnAt)) / Math.PI;
    return clamp((burn * 1.14 - u) / 0.12);
  }

  /** Per post: [x, z, flame 0..1, charred 0..1, random] for a fire front 0..1 that runs ahead of the char front. */
  fire(front) {
    const out = [];
    this.posts.forEach((p) => {
      const u = Math.abs(angDiff(p.a, this.burnAt)) / Math.PI;
      const lit = clamp((front * 1.1 - u) / 0.08);
      const charred = this.charAt(p, this.burn, this.burnAt);
      if (lit > 0) out.push([this.cx + this.r * Math.cos(p.a), this.cz + this.r * Math.sin(p.a), lit * (1 - charred), charred, p.r1]);
    });
    return out;
  }
}
const _c2 = new THREE.Color();

/**
 * Fence post material: bark, blending to charred spikes with glowing embers as Fence.update() darkens the
 * instance colour towards 0x15131a.
 */
function barkPostMaterial() {
  const map = tex('bark', [2, 1]);
  if (!map) return new THREE.MeshLambertMaterial({ flatShading: true });
  const m = new THREE.MeshLambertMaterial({ map, normalMap: tex('bark_n', [2, 1]) });
  m.normalScale.set(0.6, 0.6);
  const charMap = tex('charred');
  const emberMap = tex('charred_e');
  if (!charMap || !emberMap) return m;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.charMap = { value: charMap };
    sh.uniforms.emberMap = { value: emberMap };
    sh.fragmentShader = `uniform sampler2D charMap;\nuniform sampler2D emberMap;\n${sh.fragmentShader}`
      .replace(
        '#include <map_fragment>',
        `float burnt = 0.0;
        #ifdef USE_COLOR
          burnt = smoothstep( 0.1, 0.9, 1.0 - dot( vColor.rgb, vec3( 0.3333 ) ) );
        #endif
        diffuseColor *= mix( texture2D( map, vMapUv ), texture2D( charMap, vMapUv * vec2( 0.5, 1.0 ) ), burnt );`,
      )
      .replace(
        '#include <color_fragment>',
        `#ifdef USE_COLOR
          diffuseColor.rgb *= mix( vColor.rgb, vec3( 1.0 ), burnt );
        #endif`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        'totalEmissiveRadiance += texture2D( emberMap, vMapUv * vec2( 0.5, 1.0 ) ).rgb * burnt * 0.8;',
      );
  };
  m.customProgramCacheKey = () => 'barkPost';
  return m;
}

const BAND_TEX = { [PAL.blue]: 'band_blue', [PAL.red]: 'band_red', [PAL.orange]: 'band_orange' };
function bandMaterial(color) {
  if (BAND_TEX[color] && tex(BAND_TEX[color])) return texMat(BAND_TEX[color], { repeat: [2, 1] });
  return texMat('band', { repeat: [2, 1], color, fallback: color });
}

export function angDiff(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/* --------------------------------------------------------------- survivor */

/** Baked parka for the survivor colours the timeline uses; null keeps the flat colour. */
function coatVariant(color, beard) {
  if (color === PAL.parka) return beard ? 'chief' : 'recruit';
  return { [PAL.parkaRed]: 'red', 0xd2452f: 'orange', 0xb9895e: 'end' }[color] || null;
}

export function makeSurvivor({ color = PAL.parka, scale = 1, beard = false, legs = PAL.navy } = {}) {
  const root = G();
  const body = G();
  root.add(body);
  const variant = coatVariant(color, beard);
  const coat = variant ? texMat(`parka_${variant}`) : lam(color);
  const sleeve = variant && tex(`parka_${variant}_sleeve`) ? texMat(`parka_${variant}_sleeve`) : coat;
  const fur = texMat('fur_trim', { repeat: [2, 1], fallback: PAL.cream });
  const dark = lam(0x2b2b36);
  const legMat = lam(legs);

  const mkLeg = (x) => {
    const g = G(x, 0.55, 0);
    g.add(M(new THREE.CylinderGeometry(0.15, 0.14, 0.45, 6), legMat, 0, -0.225, 0));
    g.add(M(new THREE.BoxGeometry(0.22, 0.16, 0.36), lam(0x3b2b2e), 0, -0.47, 0.05));
    body.add(g);
    return g;
  };
  const legL = mkLeg(-0.17);
  const legR = mkLeg(0.17);

  const torso = G(0, 0.5, 0);
  body.add(torso);
  torso.add(M(new THREE.CylinderGeometry(0.33, 0.5, 0.8, 8), coat, 0, 0.4, 0));
  torso.add(M(new THREE.CylinderGeometry(0.53, 0.53, 0.13, 8), fur, 0, 0.04, 0));
  torso.add(M(new THREE.BoxGeometry(0.12, 0.66, 0.06), fur, 0, 0.4, 0.42));
  torso.add(M(new THREE.CylinderGeometry(0.43, 0.45, 0.08, 8), lam(0x3b2b2e), 0, 0.33, 0));

  const mkArm = (x) => {
    const g = G(x, 0.7, 0);
    g.add(M(new THREE.CylinderGeometry(0.13, 0.12, 0.5, 6), sleeve, 0, -0.25, 0));
    g.add(M(new THREE.CylinderGeometry(0.155, 0.155, 0.1, 6), fur, 0, -0.47, 0));
    g.add(M(new THREE.SphereGeometry(0.12, 6, 5), dark, 0, -0.58, 0));
    torso.add(g);
    return g;
  };
  const armL = mkArm(-0.43);
  const armR = mkArm(0.43);

  const head = G(0, 1.02, 0);
  torso.add(head);
  head.add(M(new THREE.SphereGeometry(0.25, 8, 6), texMat(beard ? 'face_beard' : 'face', { fallback: PAL.skin }), 0, 0, 0.03));
  head.add(M(new THREE.SphereGeometry(0.35, 8, 6), sleeve, 0, 0.04, -0.08));
  const ring = M(new THREE.TorusGeometry(0.27, 0.085, 6, 12), fur, 0, 0.02, 0.1);
  head.add(ring);
  if (beard) {
    const b = M(new THREE.SphereGeometry(0.17, 6, 5), fur, 0, -0.13, 0.19);
    b.scale.set(1.1, 0.8, 0.7);
    head.add(b);
  }
  for (const x of [-0.09, 0.09]) {
    const eye = M(new THREE.SphereGeometry(0.03, 5, 4), dark, x, 0.04, 0.265);
    eye.castShadow = false;
    head.add(eye);
  }

  // Rifle held along the right arm.
  const rifle = G(0, -0.6, 0);
  rifle.add(M(new THREE.BoxGeometry(0.07, 1.15, 0.07), lam(0x2a2226), 0, -0.4, 0));
  rifle.add(M(new THREE.BoxGeometry(0.09, 0.4, 0.12), lam(PAL.woodDark), 0, 0.05, -0.02));
  rifle.visible = false;
  armR.add(rifle);

  // Stack of planks carried on the back.
  const stack = G(0, 0.2, -0.6);
  stack.rotation.x = -0.12;
  torso.add(stack);
  const planks = [];
  const plankGeo = new THREE.BoxGeometry(0.92, 0.17, 0.32);
  const plankMat = lam(PAL.plank);
  const plankMat2 = lam(0x8f5636);
  for (let i = 0; i < 20; i++) {
    const p = M(plankGeo, i % 2 ? plankMat : plankMat2, (hash(i * 3.1) - 0.5) * 0.1, 0.1 + i * 0.2, 0);
    p.rotation.y = (hash(i * 7.7) - 0.5) * 0.12;
    p.visible = false;
    stack.add(p);
    planks.push(p);
  }
  const rails = [-0.33, 0.33].map((x) => {
    const r = M(new THREE.BoxGeometry(0.08, 1, 0.08), lam(PAL.woodDark), x, 0, 0.18);
    r.visible = false;
    stack.add(r);
    return r;
  });

  body.scale.set(1.3, 1.1, 1.3);
  root.scale.setScalar(scale);
  const parts = { body, torso, legL, legR, armL, armR, head, rifle, stack, planks, rails };
  root.userData = parts;

  root.setCarry = (n) => {
    const k = Math.round(clamp(n, 0, planks.length));
    planks.forEach((p, i) => (p.visible = i < k));
    rails.forEach((r) => {
      r.visible = k > 0;
      r.scale.y = Math.max(0.01, k * 0.2);
      r.position.y = k * 0.1;
    });
  };

  /**
   * walk: gait phase (radians), amp: gait strength 0..1, aim: rifle raised 0..1,
   * cheer: arms up 0..1, lie: fallen on the back 0..1, haul: leaning forward under a load 0..1.
   */
  root.pose = ({ walk = 0, amp = 0, aim = 0, cheer = 0, lie = 0, haul = 0, gun = false } = {}) => {
    const s = Math.sin(walk) * amp;
    legL.rotation.x = s * 0.8;
    legR.rotation.x = -s * 0.8;
    let aL = -s * 0.7;
    let aR = s * 0.7;
    aL = aL * (1 - aim) + -1.2 * aim;
    aR = aR * (1 - aim) + -1.5 * aim;
    aL = aL * (1 - cheer) + -2.7 * cheer;
    aR = aR * (1 - cheer) + -2.7 * cheer;
    armL.rotation.x = aL;
    armR.rotation.x = aR;
    armL.rotation.z = -0.15 - aim * 0.5 + cheer * 0.35;
    armR.rotation.z = 0.15 - cheer * 0.35;
    rifle.visible = gun;
    body.position.y = Math.abs(Math.cos(walk)) * 0.06 * amp + lie * 0.25;
    body.rotation.x = haul * 0.3 - lie * (Math.PI / 2);
    torso.rotation.z = s * 0.06;
  };
  root.pose();
  return root;
}

/* ------------------------------------------------------------------- bear */

function scaleTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#c9cfd9';
    g.fillRect(0, 0, w, h);
    const R = 22;
    for (let row = -1; row < h / (R * 0.8) + 1; row++) {
      for (let col = -1; col < w / (R * 1.6) + 1; col++) {
        const x = col * R * 1.6 + (row % 2 ? R * 0.8 : 0);
        const y = row * R * 0.8;
        const grd = g.createLinearGradient(0, y - R, 0, y + R);
        grd.addColorStop(0, '#eef1f6');
        grd.addColorStop(1, '#a9b1c0');
        g.fillStyle = grd;
        g.beginPath();
        g.arc(x, y, R, 0, Math.PI);
        g.fill();
        g.strokeStyle = '#8f98a8';
        g.lineWidth = 2.5;
        g.stroke();
      }
    }
  });
}

export function makeBear({ armored = false, scale = 0.8 } = {}) {
  const root = G();
  const inner = G();
  root.add(inner);
  inner.scale.set(scale * 1.12, scale * 1.04, scale * 0.7);
  let fur;
  const baked = tex(armored ? 'bear_scales' : 'bear_fur', armored ? [3, 2] : [2, 2]);
  if (baked) {
    fur = new THREE.MeshLambertMaterial({ color: 0xffffff, map: baked });
    fur.normalMap = tex(armored ? 'bear_scales_n' : 'bear_fur_n', armored ? [3, 2] : [2, 2]);
    fur.normalScale.set(armored ? 0.7 : 0.3, armored ? 0.7 : 0.3);
  } else if (armored) {
    const t = scaleTexture();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(5, 3);
    fur = new THREE.MeshLambertMaterial({ color: 0xffffff, map: t });
  } else {
    fur = new THREE.MeshLambertMaterial({ color: PAL.bear });
  }
  const dark = lam(0x22222a);
  const legGeo = new THREE.CylinderGeometry(0.42, 0.36, 1.3, 8).translate(0, -0.65, 0);

  const hind = [-0.62, 0.62].map((x) => {
    const l = M(legGeo, fur, x, 1.3, -1.15);
    inner.add(l);
    return l;
  });

  const tilt = G(0, 1.3, -1.1);
  inner.add(tilt);
  const torso = M(new THREE.SphereGeometry(1, 12, 9), fur, 0, 0.42, 1.2);
  torso.scale.set(1.08, 1.02, 1.95);
  tilt.add(torso);
  const hump = M(new THREE.SphereGeometry(0.88, 10, 8), fur, 0, 0.78, 2.0);
  tilt.add(hump);
  const rump = M(new THREE.SphereGeometry(0.95, 10, 8), fur, 0, 0.42, 0.0);
  tilt.add(rump);
  const tail = M(new THREE.SphereGeometry(0.2, 6, 5), fur, 0, 0.75, -0.9);
  tilt.add(tail);

  const head = G(0, 0.62, 3.0);
  tilt.add(head);
  const skull = M(new THREE.SphereGeometry(0.62, 10, 8), fur, 0, 0, 0.15);
  skull.scale.set(1, 0.92, 1.1);
  head.add(skull);
  const snout = M(new THREE.CylinderGeometry(0.24, 0.36, 0.65, 8), fur, 0, -0.12, 0.85);
  snout.rotation.x = Math.PI / 2;
  head.add(snout);
  head.add(M(new THREE.SphereGeometry(0.12, 6, 5), dark, 0, -0.08, 1.2));
  for (const x of [-0.4, 0.4]) {
    head.add(M(new THREE.SphereGeometry(0.15, 6, 5), fur, x, 0.5, 0));
    const eye = M(new THREE.SphereGeometry(0.055, 5, 4), dark, x * 0.62, 0.16, 0.66);
    eye.castShadow = false;
    head.add(eye);
  }
  const jaw = M(new THREE.BoxGeometry(0.36, 0.1, 0.5), lam(0x7a2a2a), 0, -0.36, 0.85);
  jaw.visible = false;
  head.add(jaw);

  const front = [-0.64, 0.64].map((x) => {
    const l = M(legGeo, fur, x, 0.05, 2.25);
    tilt.add(l);
    return l;
  });

  root.userData = { inner, tilt, head, hind, front, jaw, fur };

  /** walk: gait phase, amp 0..1, rear: standing on hind legs 0..1, roar: 0..1, lie: on its side 0..1 */
  root.pose = ({ walk = 0, amp = 0, rear = 0, roar = 0, lie = 0 } = {}) => {
    const s = Math.sin(walk) * amp;
    const c = Math.cos(walk) * amp;
    hind[0].rotation.x = s * 0.55 + rear * 0.15;
    hind[1].rotation.x = -s * 0.55 + rear * 0.15;
    front[0].rotation.x = -s * 0.55 + rear * (0.9 + 0.5 * Math.sin(walk * 1.7));
    front[1].rotation.x = s * 0.55 + rear * (0.9 - 0.5 * Math.sin(walk * 1.7));
    tilt.rotation.x = -rear * 1.12 + c * 0.03;
    head.rotation.x = rear * 0.75 - roar * 0.35 + s * 0.05;
    head.rotation.y = Math.sin(walk * 0.5) * 0.12 * amp;
    jaw.visible = roar > 0.3;
    jaw.rotation.x = roar * 0.5;
    inner.position.y = Math.abs(c) * 0.06 + lie * 0.75 * scale - (armored ? 0.72 : 0.42) * scale * (1 - 0.5 * rear);
    inner.rotation.z = lie * 1.35;
  };
  root.pose();
  return root;
}

/* ----------------------------------------------------------------- props */

export function makeCampfire() {
  const g = G();
  const stone = texMat('stones', { color: 0xc8c0c6, fallback: 0x6c5c62 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const s = M(new THREE.DodecahedronGeometry(0.2 + hash(i) * 0.06, 0), stone, Math.cos(a) * 0.86, 0.08, Math.sin(a) * 0.86);
    s.rotation.set(hash(i * 3) * 3, hash(i * 5) * 3, 0);
    s.scale.y = 0.6;
    g.add(s);
  }
  const logMat = texMat('timber', { fallback: 0x5a3324 });
  const logs = G();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const l = M(new THREE.CylinderGeometry(0.09, 0.11, 1.0, 5), logMat, Math.cos(a) * 0.25, 0.32, Math.sin(a) * 0.25);
    l.rotation.set(Math.sin(a) * 0.75, 0, -Math.cos(a) * 0.75);
    logs.add(l);
  }
  g.add(logs);
  const flames = [];
  const fcol = [0xf0401a, 0xff6a1c, 0xff9a28, 0xffd050];
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.3 - i * 0.06, 0.85 - i * 0.14, 6).translate(0, 0.42 - i * 0.07, 0), basic(fcol[i]));
    f.position.set((hash(i * 9) - 0.5) * 0.18, 0.2, (hash(i * 4) - 0.5) * 0.18);
    g.add(f);
    flames.push(f);
  }
  const embers = new THREE.Mesh(new THREE.CircleGeometry(0.62, 16), basic(0xd8381a));
  embers.rotation.x = -Math.PI / 2;
  embers.position.y = 0.06;
  g.add(embers);
  g.userData = { flames, logs, embers };
  /** level 0..1 scales the flames; t animates the flicker. */
  g.animate = (t, level = 1) => {
    flames.forEach((f, i) => {
      const k = 0.85 + 0.25 * Math.sin(t * (11 + i * 3.3) + i * 2);
      f.scale.set(level * (0.9 + 0.12 * Math.sin(t * 17 + i)), Math.max(0.001, level * k), level);
      f.rotation.y = t * 2 + i;
      f.visible = level > 0.02;
    });
  };
  return g;
}

/** Stone-ringed fire pit that the campfire turns into just before the furnace arrives. */
export function makeFirePit() {
  const g = G();
  const stone = texMat('stones', { repeat: [1, 1], fallback: 0x6b6570 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const s = M(new THREE.BoxGeometry(0.62, 0.6, 0.48), stone, Math.cos(a) * 1.15, 0.3, Math.sin(a) * 1.15);
    s.rotation.y = -a + Math.PI / 2;
    g.add(s);
  }
  const core = new THREE.Mesh(new THREE.CircleGeometry(0.92, 20), basic(0xd8461e));
  core.rotation.x = -Math.PI / 2;
  core.position.y = 0.1;
  g.add(core);
  const core2 = new THREE.Mesh(new THREE.CircleGeometry(0.45, 16), basic(0xff9a3a));
  core2.rotation.x = -Math.PI / 2;
  core2.position.y = 0.12;
  g.add(core2);
  return g;
}

export function makeFurnace() {
  const g = G();
  const stone = texMat('stones', { repeat: [4, 1], fallback: 0x6f6068 });
  g.add(M(new THREE.CylinderGeometry(1.45, 1.75, 0.6, 10), stone, 0, 0.3, 0));
  const glowMat = basic(0xff8a22);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.12), glowMat);
    slot.position.set(Math.cos(a) * 1.6, 0.3, Math.sin(a) * 1.6);
    slot.rotation.y = -a + Math.PI / 2;
    g.add(slot);
    const strut = M(new THREE.BoxGeometry(0.2, 1.7, 0.2), lam(0x4a3a3e), Math.cos(a + 0.5) * 1.4, 0.8, Math.sin(a + 0.5) * 1.4);
    strut.rotation.set(Math.sin(a + 0.5) * 0.5, 0, -Math.cos(a + 0.5) * 0.5);
    g.add(strut);
  }
  const barrel = G(0, 0.5, 0);
  g.add(barrel);
  const metal = texMat('metal', { fallback: PAL.metal });
  barrel.add(M(new THREE.CylinderGeometry(0.92, 1.12, 2.9, 10), metal, 0, 1.45, 0));
  barrel.add(M(new THREE.CylinderGeometry(1.0, 1.0, 0.2, 10), lam(0x6a6b76), 0, 2.84, 0));
  barrel.add(M(new THREE.CylinderGeometry(1.1, 1.1, 0.16, 10), lam(0x3c3d46), 0, 0.9, 0));
  const moltenMap = tex('molten');
  const melt = new THREE.Mesh(new THREE.CircleGeometry(0.86, 16), moltenMap ? basic(0xffffff, { map: moltenMap }) : basic(0xffd23a));
  melt.rotation.x = -Math.PI / 2;
  melt.position.y = 2.96;
  barrel.add(melt);
  const melt2 = new THREE.Mesh(new THREE.CircleGeometry(0.55, 12), basic(0xfff3a8));
  melt2.rotation.x = -Math.PI / 2;
  melt2.position.y = 2.97;
  barrel.add(melt2);
  g.userData = { barrel, melt, melt2, glowMat };
  return g;
}

/** Heavy second-stage furnace that pops in right before the town reveal. */
export function makeFurnace2() {
  const g = G();
  const blk = texMat('dark_iron', { fallback: 0x25232b });
  const s = M(new THREE.SphereGeometry(2.1, 10, 8), blk, 0, 1.6, 0);
  s.scale.set(1.15, 0.8, 1.15);
  g.add(s);
  g.add(M(new THREE.CylinderGeometry(2.6, 2.8, 0.5, 12), lam(0x1c1a22), 0, 0.25, 0));
  const red = basic(0xff3a2a);
  const band = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.12, 6, 20), red);
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.9;
  g.add(band);
  g.add(M(new THREE.CylinderGeometry(0.5, 0.6, 1.2, 8), blk, 1.3, 2.4, -0.2));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const b = M(new THREE.BoxGeometry(0.5, 0.25, 1.6), lam(0x1c1a22), Math.cos(a) * 2.9, 0.3, Math.sin(a) * 2.9);
    b.rotation.y = -a + Math.PI / 2;
    g.add(b);
  }
  return g;
}

/** Tall town-hall furnace for the final wide shot. */
export function makeBigFurnace() {
  const g = G();
  const dk = texMat('dark_iron', { repeat: [3, 1], fallback: 0x2c2a34 });
  g.add(M(new THREE.CylinderGeometry(3.4, 3.8, 0.9, 12), texMat('stone_blocks', { repeat: [4, 0.3], color: 0x9a98b0, fallback: 0x3a3844 }), 0, 0.45, 0));
  g.add(M(new THREE.CylinderGeometry(2.4, 2.9, 1.6, 12), dk, 0, 1.7, 0));
  const glow = basic(0xffa23a);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.35, 0.5, 12, 1, true), glow);
  band.position.y = 2.75;
  g.add(band);
  g.add(M(new THREE.CylinderGeometry(1.9, 2.3, 3.2, 12), dk, 0, 4.6, 0));
  g.add(M(new THREE.CylinderGeometry(2.1, 2.1, 0.35, 12), lam(0x4a4854), 0, 6.3, 0));
  g.add(M(new THREE.CylinderGeometry(1.1, 1.5, 1.6, 10), dk, 0, 7.2, 0));
  const top = new THREE.Mesh(new THREE.CircleGeometry(1.0, 12), basic(0xffd23a));
  top.rotation.x = -Math.PI / 2;
  top.position.y = 8.02;
  g.add(top);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const b = M(new THREE.BoxGeometry(0.5, 2.6, 0.5), lam(0x3a3844), Math.cos(a) * 3.0, 1.3, Math.sin(a) * 3.0);
    b.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
    g.add(b);
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.1), glow);
    w.position.set(Math.cos(a + 0.4) * 2.12, 4.4, Math.sin(a + 0.4) * 2.12);
    w.rotation.y = -(a + 0.4) + Math.PI / 2;
    g.add(w);
  }
  return g;
}

function roofTexture(base, line, frost) {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = line;
    g.lineWidth = 3;
    for (let x = 0; x <= w; x += 16) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h);
      g.stroke();
    }
    if (frost) {
      g.fillStyle = frost;
      for (let i = 0; i < 26; i++) {
        const x = hash(i * 3.3) * w;
        const y = hash(i * 9.1) * h;
        g.globalAlpha = 0.35 + hash(i) * 0.5;
        g.fillRect(x, y, 6 + hash(i * 2) * 18, 2 + hash(i * 5) * 4);
      }
      g.globalAlpha = 0.9;
      g.fillRect(0, 0, w, 7);
      g.fillRect(0, h - 9, w, 9);
    }
  });
}
let roofBlueTex;
let roofGoldTex;

/**
 * Gabled cabin. style: 'blue' (frosted metal roof) or 'gold' (warm plank roof).
 * userData.roofMat / winMat let the timeline freeze it.
 */
export function makeCabin({ style = 'blue', w = 4.4, d = 3.4, h = 1.6, roof } = {}) {
  const roofName = style === 'blue' ? (roof === 'town' ? 'roof_town' : 'roof_blue') : 'roof_gold';
  const roofMap = tex(roofName);
  if (!roofMap) {
    roofBlueTex ||= roofTexture('#2f6fdc', '#1d4fae', '#dfeeff');
    roofGoldTex ||= roofTexture('#e6a84c', '#b87a2c', null);
  }
  const g = G();
  const wallColor = style === 'blue' ? 0x4a3440 : 0x6b4a3a;
  const wall = texMat('logwall', { color: style === 'blue' ? 0xffffff : 0xc8a49a, fallback: wallColor });
  g.add(M(new THREE.BoxGeometry(w, h, d), wall, 0, h / 2, 0));
  const rise = 1.25;
  const slope = Math.hypot(d / 2 + 0.35, rise);
  const ang = Math.atan2(rise, d / 2 + 0.35);
  const roofMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: roofMap || (style === 'blue' ? roofBlueTex : roofGoldTex) });
  if (roofMap) {
    roofMat.normalMap = tex(`${roofName}_n`);
    roofMat.normalScale.set(0.6, 0.6);
  }
  for (const s of [-1, 1]) {
    const r = M(new THREE.BoxGeometry(w + 0.7, 0.16, slope), roofMat, 0, h + rise / 2, (s * (d / 2 + 0.35)) / 2);
    r.rotation.x = s * ang;
    g.add(r);
  }
  // gable ends
  const shape = new THREE.Shape();
  shape.moveTo(-d / 2, 0);
  shape.lineTo(d / 2, 0);
  shape.lineTo(0, rise);
  const gableGeo = new THREE.ShapeGeometry(shape);
  for (const s of [-1, 1]) {
    const gm = new THREE.Mesh(gableGeo, wall.map ? texMat('logwall', { color: wall.color.getHex(), repeat: [0.3, 0.6], side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ color: wall.color, side: THREE.DoubleSide }));
    gm.position.set((s * w) / 2, h, 0);
    gm.rotation.y = Math.PI / 2;
    gm.castShadow = true;
    g.add(gm);
  }
  g.add(M(new THREE.BoxGeometry(w + 0.8, 0.2, 0.3), lam(style === 'blue' ? 0xdcecff : 0xb87a2c), 0, h + rise + 0.03, 0));
  const winMat = basic(0xffd36a, { map: tex('window') });
  const wins = [
    [-w * 0.25, h * 0.55, d / 2 + 0.02, 0],
    [w * 0.25, h * 0.55, d / 2 + 0.02, 0],
    [w / 2 + 0.02, h * 0.55, 0, Math.PI / 2],
  ];
  for (const [x, y, z, ry] of wins) {
    const wn = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), winMat);
    wn.position.set(x, y, z);
    wn.rotation.y = ry;
    g.add(wn);
  }
  g.add(M(new THREE.BoxGeometry(0.7, 1.0, 0.08), lam(0x3a2622), 0, 0.5, d / 2 + 0.03));
  g.userData = { roofMat, winMat };
  return g;
}

export function makeTower() {
  const g = G();
  const wood = texMat('planks', { fallback: 0x9a5c3e });
  const dk = texMat('planks', { color: 0xb8a8b0, fallback: 0x6e3e2c });
  const H = 4.6;
  const B = 0.8;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    g.add(M(new THREE.BoxGeometry(0.22, H, 0.22), dk, sx * B, H / 2, sz * B));
  }
  const brace = (x, z, ry, y0) => {
    for (const s of [-1, 1]) {
      const b = M(new THREE.BoxGeometry(2.3, 0.13, 0.1), wood, x, y0, z);
      b.rotation.set(0, ry, s * 0.78);
      g.add(b);
    }
  };
  for (const y0 of [0.85, 2.3, 3.75]) {
    brace(0, B, 0, y0);
    brace(0, -B, 0, y0);
    brace(B, 0, Math.PI / 2, y0);
    brace(-B, 0, Math.PI / 2, y0);
  }
  for (const y of [1.55, 3.05, H]) {
    g.add(M(new THREE.BoxGeometry(1.95, 0.16, 1.95), wood, 0, y, 0));
  }
  g.add(M(new THREE.BoxGeometry(2.3, 0.2, 2.3), dk, 0, H + 0.15, 0));
  // second tier, shown after the upgrade
  const tier = G(0, H + 0.25, 0);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    tier.add(M(new THREE.BoxGeometry(0.2, 0.9, 0.2), dk, sx * 0.95, 0.45, sz * 0.95));
  }
  tier.add(M(new THREE.BoxGeometry(2.6, 0.22, 2.6), wood, 0, 0.95, 0));
  for (const s of [-1, 1]) {
    const b = M(new THREE.BoxGeometry(2.1, 0.12, 0.1), wood, 0, 0.45, s * 0.95);
    b.rotation.z = 0.4 * s;
    tier.add(b);
    const b2 = M(new THREE.BoxGeometry(0.1, 0.12, 2.1), wood, s * 0.95, 0.45, 0);
    b2.rotation.x = 0.4 * s;
    tier.add(b2);
  }
  g.add(tier);
  // ballista on top
  const gun = G(0, H + 0.45, 0);
  gun.add(M(new THREE.BoxGeometry(0.22, 0.18, 1.9), dk, 0, 0.2, 0.2));
  const bow = M(new THREE.TorusGeometry(0.85, 0.07, 5, 10, Math.PI), wood, 0, 0.22, 0.75);
  bow.rotation.x = -Math.PI / 2;
  gun.add(bow);
  gun.add(M(new THREE.CylinderGeometry(0.12, 0.2, 0.4, 6), dk, 0, 0, 0));
  g.add(gun);
  g.userData = { tier, gun, H };
  g.setLevel = (lv) => {
    tier.visible = lv >= 2;
    gun.position.y = H + 0.45 + (lv >= 2 ? 1.0 : 0);
  };
  g.setLevel(1);
  return g;
}

/** Green wireframe "blueprint" of an object. */
export function makeHologram(obj) {
  const g = G();
  const line = new THREE.LineBasicMaterial({ color: 0x3dff5c });
  const fill = new THREE.MeshBasicMaterial({ color: 0x35f05a, transparent: true, opacity: 0.16, depthWrite: false });
  obj.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert();
  obj.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    let vis = true;
    o.traverseAncestors((a) => {
      if (!a.visible) vis = false;
    });
    if (!vis) return;
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 30), line);
    e.applyMatrix4(m);
    g.add(e);
    const f = new THREE.Mesh(o.geometry, fill);
    f.applyMatrix4(m);
    g.add(f);
  });
  return g;
}

/** Wood rack / workbench in the neighbour camp. */
export function makeRack() {
  const g = G();
  const wood = texMat('planks', { color: 0xe0c8c0, fallback: 0x7a4a30 });
  const dk = texMat('planks', { color: 0xa89098, fallback: 0x4f2e22 });
  g.add(M(new THREE.BoxGeometry(3.4, 0.22, 1.1), wood, 0, 1.0, 0));
  g.add(M(new THREE.BoxGeometry(3.4, 0.5, 0.14), dk, 0, 1.3, -0.5));
  for (const x of [-1.5, 1.5]) {
    for (const s of [-1, 1]) {
      const l = M(new THREE.BoxGeometry(0.16, 1.3, 0.16), dk, x, 0.55, s * 0.35);
      l.rotation.x = s * -0.3;
      g.add(l);
    }
  }
  const logs = [];
  for (let i = 0; i < 5; i++) {
    const l = M(new THREE.CylinderGeometry(0.16, 0.16, 1.0, 6), texMat('timber', { color: 0xf0d0c0, fallback: 0x9a6238 }), -1.1 + i * 0.55, 1.27, 0.05);
    l.rotation.x = Math.PI / 2;
    g.add(l);
    logs.push(l);
  }
  // sawhorse beside it
  const sh = G(-2.3, 0, 1.3);
  for (const s of [-1, 1]) {
    const a = M(new THREE.BoxGeometry(0.14, 1.3, 0.14), dk, 0, 0.5, s * 0.3);
    a.rotation.z = 0.5;
    sh.add(a);
    const b = M(new THREE.BoxGeometry(0.14, 1.3, 0.14), dk, 0, 0.5, s * 0.3);
    b.rotation.z = -0.5;
    sh.add(b);
  }
  g.add(sh);
  g.userData = { logs };
  return g;
}

/** Scattered snowy pines as three instanced tiers. */
export function makeTrees(spots) {
  const g = G();
  const n = spots.length;
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.2, 1, 5).translate(0, 0.5, 0), lam(0x4a3a40), n);
  const low = new THREE.InstancedMesh(new THREE.ConeGeometry(1.15, 2.0, 7).translate(0, 1.7, 0), texMat('pine', { color: 0xd4dce8, fallback: 0x9db4cc }), n);
  const mid = new THREE.InstancedMesh(new THREE.ConeGeometry(0.9, 1.7, 7).translate(0, 2.8, 0), texMat('pine', { fallback: 0xc4d4e6 }), n);
  const top = new THREE.InstancedMesh(new THREE.ConeGeometry(0.6, 1.5, 7).translate(0, 3.8, 0), texMat('pine', { fallback: 0xe9f0f9 }), n);
  spots.forEach(([x, z, s], i) => {
    _q.setFromEuler(_e.set(0, hash(i * 3.7) * 6, 0));
    _m4.compose(_v.set(x, 0, z), _q, _s.set(s, s, s));
    for (const m of [trunk, low, mid, top]) m.setMatrixAt(i, _m4);
  });
  for (const m of [trunk, low, mid, top]) {
    m.castShadow = true;
    m.frustumCulled = false;
    g.add(m);
  }
  return g;
}

/** Stone-and-timber town wall with towers, for the final reveal. */
export function makeTownWall(R) {
  const g = G();
  const stone = texMat('wall_banner', { fallback: 0x7f97c4 });
  const stoneDk = texMat('stone_blocks', { fallback: 0x62799f });
  const trim = texMat('stone_blocks', { color: 0xdfe6f4, repeat: [2, 0.3], fallback: 0xa9c3ea });
  const segs = 22;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const am = (a0 + a1) / 2;
    const len = 2 * R * Math.sin(Math.PI / segs);
    const wall = M(new THREE.BoxGeometry(len, 2.3, 0.9), stone, Math.cos(am) * R * Math.cos(Math.PI / segs), 1.15, Math.sin(am) * R * Math.cos(Math.PI / segs));
    wall.rotation.y = -am + Math.PI / 2;
    g.add(wall);
    const cap = M(new THREE.BoxGeometry(len, 0.35, 1.1), trim, wall.position.x, 2.45, wall.position.z);
    cap.rotation.y = wall.rotation.y;
    g.add(cap);
    const north = Math.abs(angDiff(a0, -Math.PI / 2)) < 0.35;
    const big = north || i % 2 === 0;
    const th = north ? 5.6 : big ? 3.8 : 3.0;
    const tr = north ? 1.5 : big ? 1.0 : 0.75;
    const t = M(new THREE.CylinderGeometry(tr * 0.9, tr, th, 8), stoneDk, Math.cos(a0) * R, th / 2, Math.sin(a0) * R);
    g.add(t);
    g.add(M(new THREE.CylinderGeometry(tr * 1.08, tr * 0.95, 0.5, 8), trim, t.position.x, th + 0.2, t.position.z));
    if (north) g.add(M(new THREE.ConeGeometry(tr * 0.9, 1.4, 8), lam(0x33405e), t.position.x, th + 1.1, t.position.z));
  }
  return g;
}

/** Pool of instanced boxes for debris clouds (sticks, meat). */
export class Chunks {
  constructor(n, geo, colors) {
    this.n = n;
    // Pink-red palettes are meat, pale ones split wood; the baked map carries the colour.
    const avg = colors.reduce((a, c) => a.add(_c.set(c)), new THREE.Color(0, 0, 0)).multiplyScalar(1 / colors.length);
    const map = tex(avg.g < 0.42 ? 'meat' : 'split_wood');
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff, map }), n);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    for (let i = 0; i < n; i++) {
      if (map) this.mesh.setColorAt(i, _c.setRGB(1, 1, 1).offsetHSL(0, 0, (((i * 0.618) % 1) - 0.5) * 0.08));
      else this.mesh.setColorAt(i, _c.set(colors[i % colors.length]));
    }
    this.mesh.instanceColor.needsUpdate = true;
    this.mesh.count = 0;
  }
  /** fn(i) -> [x, y, z, rx, ry, rz, scale] or null */
  update(fn) {
    let k = 0;
    for (let i = 0; i < this.n; i++) {
      const p = fn(i);
      if (!p) {
        _m4.makeScale(0, 0, 0);
      } else {
        _q.setFromEuler(_e.set(p[3], p[4], p[5]));
        _m4.compose(_v.set(p[0], p[1], p[2]), _q, _s.setScalar(p[6]));
        k++;
      }
      this.mesh.setMatrixAt(i, _m4);
    }
    this.mesh.count = this.n;
    this.mesh.visible = k > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

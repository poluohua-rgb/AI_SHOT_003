import * as THREE from 'three';
import { hash } from '../util.js';

/** A vertical flame, hot yellow at the base and red at the tip. */
function flameTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 160;
  const g = c.getContext('2d');
  const img = g.createImageData(64, 160);
  for (let y = 0; y < 160; y++) {
    const v = y / 159;
    const wobble = Math.sin(v * 18) * 0.06 * v;
    const half = 0.34 + Math.pow(v, 0.45) * 0.55;
    for (let x = 0; x < 64; x++) {
      const u = (x / 63) * 2 - 1 - wobble;
      const nx = Math.abs(u) / half;
      let a = 0;
      if (nx < 1) a = Math.pow(1 - nx, 0.7) * Math.pow(v, 0.35) * (v > 0.08 ? 1 : v / 0.08);
    // v is 1 at the base of the flame. Stay saturated: full white clips to a colour the masks miss.
    const base = Math.min(1, v * 1.15);
    const r = base > 0.55 ? 210 + 40 * ((base - 0.55) / 0.45) : 155 + 55 * (base / 0.55);
    const gc = base > 0.7 ? 150 + 55 * ((base - 0.7) / 0.3) : base > 0.3 ? 55 + 95 * ((base - 0.3) / 0.4) : 48 + 10 * (base / 0.3);
    const b = base > 0.75 ? 70 + 70 * ((base - 0.75) / 0.25) : 30 + 20 * base;
      const i = (y * 64 + x) * 4;
      img.data[i] = r;
      img.data[i + 1] = gc;
      img.data[i + 2] = b;
      img.data[i + 3] = Math.round(a * 255);
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

/** A lumpy charcoal puff, dark in the middle. */
function smokeTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const img = g.createImageData(128, 128);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const u = (x - 64) / 58;
      const v = (y - 66) / 52;
      const d = Math.sqrt(u * u + v * v);
      const a = d >= 1 ? 0 : Math.pow(1 - d, 0.35);
      const i = (y * 128 + x) * 4;
      img.data[i] = 16;
      img.data[i + 1] = 12;
      img.data[i + 2] = 22;
      img.data[i + 3] = Math.round(Math.min(1, a * 1.35) * 255);
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

/** A soft white ground cloud. */
function frostTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const g = c.getContext('2d');
  const img = g.createImageData(128, 64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 128; x++) {
      const u = (x - 64) / 60;
      const v = (y - 32) / 30;
      const d = Math.sqrt(u * u + v * v);
      const a = d >= 1 ? 0 : Math.pow(1 - d, 0.45);
      const i = (y * 128 + x) * 4;
      img.data[i] = 246;
      img.data[i + 1] = 249;
      img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(a * 255);
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

function hdrMaterial(map, gain) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
    uniforms: { uMap: { value: map }, uGain: { value: new THREE.Vector3(gain[0], gain[1], gain[2]) } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uGain;
      varying vec2 vUv;
      void main() {
        vec4 t = texture2D(uMap, vUv);
        if (t.a < 0.05) discard;
        gl_FragColor = vec4(t.rgb * uGain, t.a);
      }
    `,
  });
}

function billboard(scene, map, n, { opacity = 1, order = 6, gain = null } = {}) {
  const geo = new THREE.PlaneGeometry(1, 1);
  const mat = gain
    ? hdrMaterial(map, gain)
    : new THREE.MeshBasicMaterial({
      map, transparent: true, depthWrite: false, depthTest: false, fog: false, opacity, side: THREE.DoubleSide, alphaTest: 0.04,
    });
  const meshes = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    m.renderOrder = order;
    m.visible = false;
    scene.add(m);
    meshes.push(m);
  }
  return meshes;
}

const _d = new THREE.Object3D();
const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _camPos = new THREE.Vector3();

function put(pool, i, x, y, z, sx, sy) {
  const m = pool[i];
  m.visible = true;
  m.position.set(x, y, z);
  m.up.set(0, 1, 0);
  m.lookAt(_camPos);
  m.scale.set(Math.max(0.04, sx), Math.max(0.04, sy), 1);
}

function hideRest(pool, n) {
  for (let i = n; i < pool.length; i++) pool[i].visible = false;
}

/** A jagged obsidian thorn. The base sits on the ground; the tip leans outward. */
function spikeGeometry() {
  const g = new THREE.ConeGeometry(0.2, 1, 5);
  g.translate(0, 0.5, 0);
  return g;
}

/**
 * The in-scene effects that have to read as shapes: flame curtains, charcoal
 * smoke, obsidian spikes, a shockwave ring, ground frost, beams and muzzle cones.
 * Everything is a pure function of the positions passed in each frame.
 */
export class EffectField {
  constructor(scene) {
    this.flames = billboard(scene, flameTexture(), 220, { opacity: 1, gain: [1.65, 1.15, 0.85] });
    this.smokes = billboard(scene, smokeTexture(), 140, { opacity: 0.95, order: 3 });
    this.frosts = billboard(scene, frostTexture(), 180, { opacity: 1, order: 5, gain: [2.15, 2.3, 2.55] });
    this.spikes = new THREE.InstancedMesh(
      spikeGeometry(),
      new THREE.MeshBasicMaterial({ color: 0x14111a, fog: false }),
      200,
    );
    this.spikes.frustumCulled = false;
    this.spikes.castShadow = true;
    this.spikes.userData.max = 200;
    this.spikes.count = 0;
    scene.add(this.spikes);

    const ring = (gain) => {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.28, 1.0, 72),
        new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide,
          uniforms: { uOp: { value: 1 }, uGain: { value: new THREE.Vector3(gain[0], gain[1], gain[2]) } },
          vertexShader: `void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
          fragmentShader: `uniform float uOp; uniform vec3 uGain; void main(){ gl_FragColor = vec4(uGain, uOp); }`,
        }),
      );
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      m.frustumCulled = false;
      m.renderOrder = 6;
      scene.add(m);
      return m;
    };
    this.rings = [ring([1.7, 0.45, 0.16]), ring([2.1, 1.75, 1.15]), ring([0.7, 1.1, 1.8])];

    this.beamOrange = this._beam(scene, 0xff7428, 0.55);
    this.beamWhite = this._beam(scene, 0xfff8e0, 1);
    this.muzzles = [];
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 1, 7).translate(0, 0.5, 0),
        new THREE.MeshBasicMaterial({ color: i % 2 ? 0xfff5b8 : 0xff8420, transparent: true, opacity: 0.95, depthWrite: false, fog: false }),
      );
      m.visible = false;
      m.renderOrder = 7;
      scene.add(m);
      this.muzzles.push(m);
    }
    this.shards = new THREE.InstancedMesh(
      new THREE.TetrahedronGeometry(0.18),
      new THREE.MeshLambertMaterial({ color: 0x3a241c }),
      28,
    );
    this.shards.frustumCulled = false;
    this.shards.count = 0;
    scene.add(this.shards);

    this._nf = 0;
    this._ns = 0;
    this._nr = 0;
    this._nk = 0;
    this._nm = 0;
  }

  _beam(scene, color, opacity) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
    );
    m.visible = false;
    m.renderOrder = 7;
    scene.add(m);
    return m;
  }

  begin(camera) {
    this.camera = camera;
    if (camera) _camPos.copy(camera.position);
    this._nf = this._ns = this._nr = this._nk = this._nm = 0;
    this.shards.count = 0;
    this.beamOrange.visible = this.beamWhite.visible = false;
    this.rings.forEach((r) => { r.visible = false; });
    this.muzzles.forEach((m) => { m.visible = false; });
  }

  /** Nudge a point toward the camera so it clears the post it sits on. */
  _front(x, y, z, dist) {
    const c = this.camera;
    if (!c) return [x, y, z];
    const dx = c.position.x - x;
    const dy = c.position.y - y;
    const dz = c.position.z - z;
    const len = Math.hypot(dx, dy, dz) || 1;
    return [x + (dx / len) * dist, y + (dy / len) * dist * 0.15, z + (dz / len) * dist];
  }

  /** One tongue of the fence curtain. `hot` is 0..1. */
  flame(x, z, hot, seed, time) {
    if (this._nf >= this.flames.length || hot < 0.05) return;
    const h = (1.55 + hot * 1.35) * (0.88 + 0.16 * Math.sin(time * 23 + seed * 40));
    const w = 0.62 + hot * 0.4;
    const [px, py, pz] = this._front(x, 0.2 + h * 0.5, z, 0.32);
    put(this.flames, this._nf++, px, py, pz, w, h, 1);
  }

  /** A charcoal billow sitting on a burnt post. */
  smoke(x, z, k, seed, time) {
    if (this._ns >= this.smokes.length || k < 0.04) return;
    const drift = Math.sin(time * 1.4 + seed * 12) * 0.35;
    const s = 1.7 + k * 1.3;
    const [px, py, pz] = this._front(x + drift, 3.05 + k * 0.25, z + drift * 0.3, 0.3);
    put(this.smokes, this._ns++, px, py, pz, s * 1.35, s * 0.55, 1);
  }

  /** A pale mist that replaces the smoke as the spikes sink. */
  mist(x, z, k, seed) {
    if (this._nr >= this.frosts.length || k < 0.05) return;
    const s = 1.2 + k * 1.4;
    put(this.frosts, this._nr++, x, 0.7 + seed * 0.4, z, s * 1.4, s * 0.7, 1);
  }

  /** An obsidian thorn leaning out from the camp. `a` is the post angle. */
  spike(x, z, k, seed, a) {
    if (this._nk >= this.spikes.userData.max || k < 0.08) return;
    const h = (1.7 + seed * 1.15) * k;
    const lean = 0.28 + seed * 0.4;
    const [px, , pz] = this._front(x, 0, z, 0.28);
    _d.position.set(px, 0, pz);
    _d.quaternion.setFromAxisAngle(new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), lean);
    _d.scale.set(0.7 + seed * 0.5, h, 0.7 + (1 - seed) * 0.4);
    _d.updateMatrix();
    this.spikes.setMatrixAt(this._nk++, _d.matrix);
  }

  /** A campfire or furnace mouth: a few tongues, not one blob. */
  pit(x, z, level, time, y0 = 0.25) {
    if (level < 0.04) return;
    for (let i = 0; i < 4; i++) {
      if (this._nf >= this.flames.length) return;
      const a = (i / 4) * Math.PI * 2 + time * 0.6;
      const rad = 0.12 + (i % 2) * 0.08;
      const h = (0.55 + level * 0.7) * (0.85 + 0.2 * Math.sin(time * 19 + i));
      put(this.flames, this._nf++, x + Math.cos(a) * rad, y0 + h * 0.5, z + Math.sin(a) * rad, 0.18 + level * 0.1, h, 1);
    }
  }

  /** White-core, orange-halo streak from `a` to `b`. `life` is 1 at full brightness. */
  beam(a, b, life, width = 1, bright = 1) {
    if (life <= 0.02) return;
    const place = (mesh, w) => {
      _dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const len = Math.max(0.2, _dir.length());
      mesh.visible = true;
      mesh.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      mesh.quaternion.setFromUnitVectors(_up, _dir.multiplyScalar(1 / len));
      mesh.scale.set(w, len, 1);
      mesh.material.opacity = life * bright * (w > 0.45 ? 0.55 : 1);
    };
    place(this.beamOrange, 0.85 * width);
    place(this.beamWhite, 0.28 * width);
  }

  /** Expanding RGB-split ring on the ground. `u` runs 0..1. */
  shockwave(x, z, u) {
    if (u <= 0 || u >= 1) return;
    const s = 1.3 + u * 5.5;
    const fade = Math.pow(Math.sin(Math.min(1, u) * Math.PI), 0.55);
    const scaleK = [1.15, 0.78, 0.5];
    const op = [0.95, 0.9, 0.4];
    this.rings.forEach((ring, i) => {
      ring.visible = true;
      ring.position.set(x + (i - 1) * u * 0.4, 0.8, z);
      ring.scale.setScalar(s * scaleK[i]);
      ring.material.uniforms.uOp.value = fade * op[i];
    });
  }

  /** A low ground cloud. `s` is the width. */
  frost(x, y, z, s, squash = 0.45) {
    if (this._nr >= this.frosts.length) return;
    const [px, py, pz] = this._front(x, y, z, 1.6);
    put(this.frosts, this._nr++, px, py, pz, s, Math.max(0.04, s * squash), 1);
  }

  /** A star-cone at the rifle, pointing along +Y of the cone toward `dir`. */
  muzzle(from, to, life) {
    if (life <= 0.05 || this._nm >= this.muzzles.length) return;
    const m = this.muzzles[this._nm++];
    _dir.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const len = Math.max(0.3, _dir.length());
    _dir.multiplyScalar(1 / len);
    m.visible = true;
    m.position.set(from[0], from[1], from[2]);
    m.quaternion.setFromUnitVectors(_up, _dir);
    const reach = 0.7 + life * 0.9;
    m.scale.set(life, reach, life);
    m.material.opacity = Math.min(1, life * 1.4);
  }

  /** Iron splinters flying off a smashed furnace. `u` is 0..1. */
  smash(x, z, u) {
    if (u <= 0 || u > 1) {
      this.shards.count = 0;
      return;
    }
    let n = 0;
    for (let i = 0; i < 28; i++) {
      const delay = hash(i * 2.3) * 0.25;
      const k = (u - delay) / (1 - delay);
      if (k <= 0) continue;
      const a = hash(i * 5.1) * Math.PI * 2;
      const sp = 1.4 + hash(i * 8.3) * 2.2;
      const px = x + Math.cos(a) * sp * k;
      const pz = z + Math.sin(a) * sp * k * 0.7;
      const py = 0.4 + Math.sin(k * Math.PI) * (1.2 + hash(i) * 1.4) * (1 - k * 0.3);
      _d.position.set(px, py, pz);
      _d.rotation.set(k * 4 + i, k * 3, i);
      _d.scale.setScalar(0.6 + hash(i * 4) * 0.8);
      _d.updateMatrix();
      this.shards.setMatrixAt(n++, _d.matrix);
    }
    this.shards.count = n;
    this.shards.instanceMatrix.needsUpdate = true;
  }

  end() {
    hideRest(this.flames, this._nf);
    hideRest(this.smokes, this._ns);
    hideRest(this.frosts, this._nr);
    this.spikes.count = this._nk;
    this.spikes.instanceMatrix.needsUpdate = true;
    if (this._nm === 0) this.muzzles.forEach((m) => { m.visible = false; });
  }
}

/** A green shell just outside a timber mesh, so the upgrade reads as an outline. */
export function timberOutline(root) {
  const shells = [];
  const mat = new THREE.MeshBasicMaterial({
    color: 0x1bff15, side: THREE.BackSide, transparent: true, opacity: 0.92, depthWrite: false,
  });
  const meshes = [];
  root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  meshes.forEach((o) => {
    const radius = o.geometry.parameters && o.geometry.parameters.radiusTop;
    // Corner posts and the crib, not the thin cross-braces or the platform slabs.
    if (radius === undefined || radius < 0.11) return;
    const m = new THREE.Mesh(o.geometry, mat);
    m.scale.setScalar(1.62);
    m.renderOrder = 4;
    m.visible = false;
    o.add(m);
    shells.push(m);
  });
  return {
    set visible(v) { shells.forEach((s) => { s.visible = v; }); },
  };
}

/** Soft ice shell: a bright rim and a clear middle, so the bear stays visible. */
export function iceShieldMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uOp: { value: 1 } },
    vertexShader: `
      varying vec3 vN;
      varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: `
      varying vec3 vN;
      varying vec3 vW;
      uniform float uOp;
      void main() {
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vW))), 1.45);
        vec3 col = mix(vec3(0.86, 0.92, 0.98), vec3(1.0), f);
        gl_FragColor = vec4(col, (0.1 + 0.72 * f) * uOp);
      }
    `,
  });
}

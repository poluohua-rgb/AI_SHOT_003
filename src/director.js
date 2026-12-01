import * as THREE from 'three';
import {
  PAL, lam, basic, Fence, makePatch, makeGroundGlow, makeSurvivor, makeBear, makeCampfire, makeFirePit,
  makeFurnace, makeFurnace2, makeBigFurnace, makeCabin, makeTower, makeHologram, makeRack, makeTrees,
  makeTownWall, Chunks, canvasTex,
} from './models.js';
import { SpritePool, Snowfall, puffTexture } from './fx.js';
import { clamp, lerp, ramp, pulse, kf, hash, smooth, linear, easeOut, easeIn, backOut, Path } from './util.js';
import { CAMERA_KEYS, FOV } from './camera-keys.js';

export const DURATION = 37.12;
const D2R = Math.PI / 180;

/* World layout (x east, z south; the camera mostly looks north). */
const F = [0, -3.5]; // campfire, later furnace, of the blue camp
const BLUE_R = 10.5;
const GATE_A = -137 * D2R; // north-west gate: every trip out of the camp
const GATE2_A = -79 * D2R; // north gate: the planks come back in through it
const RF = [-14.2, -15.2]; // neighbour (red) campfire
const RC = [-12.5, -14.7]; // red fence centre
const RED_R = 6.3;
const RACK = [-14.6, -18.6];
const O = [19.5, -22.5]; // orange camp
const ORANGE_R = 9;
const ORANGE_HIT = 165 * D2R; // where the armoured bear claws the orange fence
const T = [-1.5, -7.9]; // watchtower
const B2A = [8.6, -19.5];
const B1 = [-8.4, -12.8]; // where the white bear is shot
const PILE = [-8.5, -15.6]; // where its sticks land
const B2 = [5.4, -13.2]; // where the armoured bear is fought
const E = [400, 0]; // end-card set
const MAIN_S = 1.1;
const HELP_S = 0.82;
const face = (from, to) => Math.atan2(to[0] - from[0], to[1] - from[1]);

const mainPath = new Path([
  [0, -7.7, -7.1], [0.7, -3.3, -8.3, -0.35], [2.0, -3.3, -8.3], [2.3, -1.3, -5.9, -0.5], [3.1, -1.3, -5.9],
  [3.55, -3.3, -8.3, -0.75], [6.55, -3.3, -8.3], [6.8, -7.0, -6.6], [6.95, -8.6, -8.2], [7.6, -13.0, -17.5, face([-13, -17.5], RACK)],
  [8.65, -13.0, -17.5], [9.1, -8.6, -10.4], [9.25, -8.6, -8.2], [9.4, -7.0, -6.6], [9.95, -2.2, -5.4, face([-2.2, -5.4], F)], [11.4, -2.2, -5.4],
  [12.2, 0.4, -7.6, Math.PI], [12.45, 0.4, -7.7], [12.85, -4.6, -6.4, face([-4.6, -6.4], B1)], [14.5, -4.6, -6.4], [14.75, -6.6, -6.2], [14.95, -8.3, -7.9],
  [15.25, -8.2, -9.9, Math.PI], [15.7, -8.4, -13.0, Math.PI], [16.2, -8.4, -13.0], [16.85, 1.7, -15.2, 1.45], [18.0, 1.7, -15.2], [18.3, 2.3, -11.8],
  [18.7, 0.9, -7.6, -1.35], [24.2, 0.9, -7.6], [24.6, 2.4, -9.2, face([2.4, -9.2], B2)], [29.3, 2.4, -9.2], [29.9, 2.9, -5.6, face([2.9, -5.6], F)], [40, 2.9, -5.6],
]);
const h1Path = new Path([
  [12.0, 3.8, -0.7], [12.4, 1.8, -6.6, Math.PI], [12.5, 1.8, -6.6], [12.9, -5.6, -5.2, face([-5.6, -5.2], B1)], [14.55, -5.6, -5.2], [14.8, -6.7, -6.0], [15.0, -8.9, -8.3],
  [15.3, -9.9, -10.3, Math.PI], [15.75, -10.2, -12.6, Math.PI], [16.2, -10.2, -12.6], [16.9, 0.2, -15.9, 1.45], [18.0, 0.2, -15.9], [18.38, 2.3, -11.8],
  [18.75, 2.6, -7.4, -1.3], [24.2, 2.6, -7.4], [24.6, 4.6, -8.8, face([4.6, -8.8], B2)], [29.35, 4.6, -8.8], [29.95, 5.0, -4.3, face([5.0, -4.3], F)], [40, 5.0, -4.3],
]);
const h2Path = new Path([
  [12.0, -2.5, -0.2], [12.4, -0.9, -6.4, Math.PI], [12.55, -0.9, -6.4], [12.95, -3.4, -5.6, face([-3.4, -5.6], B1)], [14.6, -3.4, -5.6], [14.85, -6.5, -6.2], [15.05, -8.7, -8.1],
  [15.35, -6.4, -10.0, Math.PI], [15.8, -6.6, -12.4, Math.PI], [16.2, -6.6, -12.4], [16.95, 3.0, -16.4, 1.45], [18.0, 3.0, -16.4], [18.44, 2.3, -11.8],
  [18.8, -0.6, -7.2, -1.3], [24.2, -0.6, -7.2], [24.6, 0.6, -9.3, face([0.6, -9.3], B2)], [29.4, 0.6, -9.3], [30.0, 1.2, -6.9, face([1.2, -6.9], F)], [40, 1.2, -6.9],
]);
const redPath = new Path([
  [0, -6.0, -23.8], [0.5, -7.3, -18.4], [0.8, -9.6, -17.3, face([-9.6, -17.3], [-7.1, -22.1])], [4.6, -9.6, -17.3],
  [4.95, -11.9, -15.8, 2.2], [40, -11.9, -15.8],
]);
const bear1Path = new Path([
  [0, -8.3, -30.5], [1.0, -7.1, -22.1, -0.5], [4.55, -7.1, -22.1], [5.0, -10.9, -16.8], [5.3, -10.9, -16.8],
  [6.0, -10.2, -19.8], [6.75, -9.6, -21.8], [7.5, -12.3, -26.0], [8.0, -12.5, -25.5, -1.9], [8.6, -12.1, -25.0, 0],
  [8.9, -12.1, -24.4], [9.75, -8.6, -15.6], [10.0, B1[0], B1[1], face(B1, [-4.6, -6.4])], [10.6, B1[0], B1[1]],
  [11.3, -4.2, -12.6], [11.5, -4.2, -12.6], [11.8, -9.5, -15.5, face([-9.5, -15.5], F)], [12.266, -9.5, -15.5], [12.267, -4.4, -14.5, face([-4.4, -14.5], [0.4, -7.6])],
  [12.5, -4.4, -14.5], [12.85, B1[0], B1[1], face(B1, [-4.6, -6.4])], [40, B1[0], B1[1]],
]);
const bear2Path = new Path([
  [16, B2A[0], B2A[1], face(B2A, [O[0], O[1] + 1.5])], [21.4, B2A[0], B2A[1]], [22.2, O[0] - 6.6, O[1] + 1.3],
  [22.6, O[0] - 5.0, O[1] + 1.4, face([0, 0], [1, -0.1])], [22.9, O[0] - 5.0, O[1] + 1.4], [23.08, O[0] - 3.4, O[1] + 0.6],
  [23.6, O[0] - 3.4, O[1] + 0.6], [24.0, 12.5, -17.5], [24.75, B2[0], B2[1], face(B2, [2.4, -9.2])], [40, B2[0], B2[1]],
]);

const woodKeys = [
  [7.62, 0], [8.55, 2300], [10.05, 2300], [11.05, 700], [14.88, 700], [15.86, 2850], [18.68, 2850], [19.83, 1200],
  [26.5, 1200], [27.3, 170], [28.86, 170], [29.52, 2195], [29.75, 2195], [30.25, 100], [31.02, 100], [32.9, 1386],
];
const meatKeys = [[28.86, 0], [29.52, 1890], [29.75, 1890], [30.25, 80], [31.02, 80], [32.9, 1505]];
const tempKeys = [[11.48, -94], [11.7, -77], [11.88, -58], [30.85, -58], [31.0, -29], [31.2, -4]];

export class Director {
  constructor(renderer, hud) {
    this.renderer = renderer;
    this.hud = hud;
    const scene = (this.scene = new THREE.Scene());
    scene.background = new THREE.Color(0xd4dfed);
    scene.fog = new THREE.Fog(0xd4dfed, 120, 420);
    this.camera = new THREE.PerspectiveCamera(FOV, 720 / 900, 1, 800);

    scene.add(new THREE.HemisphereLight(0xbddaff, 0x9fb4dc, 2.39));
    const sun = (this.sun = new THREE.DirectionalLight(0xffe5a1, 1.57));
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    scene.add(sun, sun.target);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshLambertMaterial({ color: PAL.snow }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const add = (o, x = 0, z = 0, y = 0) => {
      o.position.set(x, y, z);
      scene.add(o);
      return o;
    };

    /* ground patches + firelight */
    this.patchBlue = add(makePatch(), F[0], F[1], 0.02);
    this.patchRed = add(makePatch(), RF[0], RF[1], 0.021);
    this.patchOrange = add(makePatch(), O[0], O[1], 0.022);
    this.patchTown = add(makePatch(), 0, 0, 0.023);
    this.patchEnd = add(makePatch(0xd49a92), E[0], E[1], 0.024);
    this.glowBlue = add(makeGroundGlow(0xff7a28), F[0], F[1], 0.05);
    this.glowRed = add(makeGroundGlow(0xff7a28), RF[0], RF[1], 0.05);
    this.glowOrange = add(makeGroundGlow(0xff8a30), O[0], O[1], 0.05);

    /* fences */
    this.blueFence = new Fence({ cx: 0, cz: 0, r: BLUE_R, band: PAL.blue, gates: [{ a: GATE_A, w: 0.3 }, { a: GATE2_A, w: 0.3 }], seed: 1 });
    this.redFence = new Fence({ cx: RC[0], cz: RC[1], r: RED_R, band: PAL.red, gates: [{ a: -0.6, w: 0.7 }], seed: 2 });
    this.orangeFence = new Fence({ cx: O[0], cz: O[1], r: ORANGE_R, band: PAL.orange, seed: 3, postH: 1.35 });
    scene.add(this.blueFence.group, this.redFence.group, this.orangeFence.group);

    /* blue camp */
    this.fireBlue = add(makeCampfire(), F[0], F[1]);
    this.firePit = add(makeFirePit(), F[0], F[1]);
    this.furnace = add(makeFurnace(), F[0], F[1]);
    this.furnace2 = add(makeFurnace2(), F[0], F[1]);
    this.cabins = [
      [-4.6, 2.6, 0.25], [6.6, 0.2, -0.3],
    ].map(([x, z, ry]) => {
      const c = add(makeCabin({ style: 'blue' }), x, z);
      c.rotation.y = ry;
      return c;
    });
    this.tower = add(makeTower(), T[0], T[1]);
    const holoSrc1 = makeTower();
    this.holo1 = add(makeHologram(holoSrc1), T[0], T[1]);
    this.holo1.scale.setScalar(0.86);
    const holoSrc2 = makeTower();
    holoSrc2.setLevel(2);
    this.holo2 = add(makeHologram(holoSrc2), T[0], T[1]);
    this.holo2.scale.setScalar(0.86);

    /* red camp */
    this.fireRed = add(makeCampfire(), RF[0], RF[1]);
    this.rack = add(makeRack(), RACK[0], RACK[1]);
    this.rack.rotation.y = 0.12;
    this.rack.scale.setScalar(0.82);

    /* orange camp */
    this.furnaceO = add(makeFurnace(), O[0], O[1]);
    this.cabinsO = [
      [-4.6, -3.4, 0.3], [4.4, -3.2, -0.25], [-3.6, 4.0, 0.15], [4.8, 3.6, 0.5],
    ].map(([x, z, ry]) => {
      const c = add(makeCabin({ style: 'gold', w: 4.0, d: 3.2 }), O[0] + x, O[1] + z);
      c.rotation.y = ry;
      c.scale.setScalar(0.85);
      return c;
    });
    this.snowRoofs = this.cabinsO.map((c) => {
      const s = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.5, 4.3), lam(0xf4f8ff));
      s.position.copy(c.position);
      s.position.y = 2.75 * 0.85;
      s.rotation.y = c.rotation.y;
      s.userData.k = 0.66;
      s.castShadow = true;
      scene.add(s);
      return s;
    });
    this.orangeFolk = [0, 1, 2, 3].map(() => add(makeSurvivor({ color: 0xd2452f, scale: 0.75, legs: 0x5a2a22 })));

    /* characters */
    this.main = add(makeSurvivor({ beard: true, scale: 1.0 }));
    this.h1 = add(makeSurvivor({ scale: 0.82 }));
    this.h2 = add(makeSurvivor({ scale: 0.82 }));
    this.red = add(makeSurvivor({ color: PAL.parkaRed, scale: 0.95, legs: 0x5a2a2a }));
    this.bear1 = add(makeBear({ scale: 1.02 }));
    this.bear2 = add(makeBear({ armored: true, scale: 1.4 }));
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(1.5, 14, 10), this.bear2.userData.fur);
    this.ball.castShadow = true;
    scene.add(this.ball);
    this.shield = new THREE.Mesh(
      new THREE.SphereGeometry(2.15, 20, 14),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }),
    );
    this.shield.renderOrder = 4;
    scene.add(this.shield);

    /* trees: a belt to the north plus sparse ones all around */
    const spots = [];
    for (let i = 0; i < 420; i++) {
      const north = i < 230;
      const x = north ? -140 + hash(i * 1.1) * 300 : -150 + hash(i * 1.1) * 320;
      const z = north ? -44 - hash(i * 2.3) * 130 : -40 + hash(i * 2.3) * 130;
      const clear = [[0, 0, 26], [RC[0], RC[1], 13], [O[0], O[1], 16], [-8, -24, 9]];
      if (clear.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r)) continue;
      if (!north && hash(i * 5.7) < 0.45) continue;
      spots.push([x, z, 0.75 + hash(i * 3.9) * 0.5]);
    }
    this.trees = makeTrees(spots);
    scene.add(this.trees);

    /* town for the final reveal */
    this.town = new THREE.Group();
    scene.add(this.town);
    this.town.add(makeTownWall(20));
    const bigF = makeBigFurnace();
    bigF.scale.set(0.8, 1.2, 0.8);
    this.town.add(bigF);
    const ring = (n, r, off) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + off;
        const c = makeCabin({ style: 'blue', w: 3.8 + hash(i * 3 + r) * 1.4, d: 3.0 + hash(i * 7 + r) * 0.8 });
        c.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        c.rotation.y = hash(i * 13 + r) * 6;
        c.scale.setScalar(0.66);
        this.town.add(c);
      }
    };
    ring(8, 7.8, 0.3);
    ring(15, 14.2, 0.1);
    this.glowTown = add(makeGroundGlow(0xff8a30), 0, 0, 0.06);

    /* end card set */
    this.endSet = new THREE.Group();
    this.endSet.position.set(E[0], 0, E[1]);
    scene.add(this.endSet);
    const trench = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 40), new THREE.MeshBasicMaterial({ color: 0x8fa9dc }));
    trench.rotation.x = -Math.PI / 2;
    trench.position.y = 0.03;
    const rim = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 40), new THREE.MeshBasicMaterial({ color: 0xeef4fc }));
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.025;
    this.trench = new THREE.Group();
    this.trench.add(trench, rim);
    this.endSet.add(this.trench);
    this.endGuy = makeSurvivor({ color: 0xb9895e, scale: 1.25, legs: 0x6a4a3a });
    const plow = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 1.3), lam(0xb8433c));
    plow.position.set(0.35, 0.9, 0.75);
    plow.castShadow = true;
    this.endGuy.add(plow);
    this.endSet.add(this.endGuy);

    /* debris */
    const stickGeo = new THREE.BoxGeometry(0.22, 0.22, 1.45);
    this.sticks = new Chunks(90, stickGeo, [0xf0c0b0, 0xe6ad9c, 0xf6d0c2, 0xdc9f8e]);
    const meatGeo = new THREE.BoxGeometry(0.34, 0.2, 0.62);
    this.meat = new Chunks(90, meatGeo, [0xe8839a, 0xd9667c, 0xf2a3b4, 0xe9b9a0, 0xcc5a6e]);
    scene.add(this.sticks.mesh, this.meat.mesh);

    this.glow = new SpritePool(scene, 300, { additive: true });
    this.puff = new SpritePool(scene, 360, { additive: false, texture: puffTexture() });
    this.snow = new Snowfall(scene);

    this._v = new THREE.Vector3();
    this.camTarget = new THREE.Vector3();
  }

  project(x, y, z) {
    const v = this._v.set(x, y, z).project(this.camera);
    return [(v.x * 0.5 + 0.5) * 720, (-v.y * 0.5 + 0.5) * 900];
  }

  setCamera(t) {
    let i = 0;
    const K = CAMERA_KEYS;
    while (i < K.length - 2 && t >= K[i + 1][0]) i++;
    const a = K[i];
    const b = K[i + 1];
    const u = t >= b[0] ? 1 : t <= a[0] ? 0 : smooth((t - a[0]) / (b[0] - a[0]));
    const p = a.map((v, k) => lerp(v, b[k], u));
    const [, tx, tz, dist, pitch, yaw] = p;
    const ph = pitch * D2R;
    const yw = yaw * D2R;
    const cam = this.camera;
    cam.position.set(tx + dist * Math.sin(yw) * Math.cos(ph), dist * Math.sin(ph), tz + dist * Math.cos(yw) * Math.cos(ph));
    this.camTarget.set(tx, 0, tz);
    cam.lookAt(this.camTarget);
    cam.updateMatrixWorld();
    this.camDist = dist;

    const S = Math.max(16, dist * 0.75);
    const sun = this.sun;
    sun.target.position.copy(this.camTarget);
    sun.position.set(tx - 0.8 * 90, 90, tz + 0.45 * 90);
    const sc = sun.shadow.camera;
    sc.left = -S;
    sc.right = S;
    sc.top = S;
    sc.bottom = -S;
    sc.near = 10;
    sc.far = 260;
    sc.updateProjectionMatrix();
    sun.target.updateMatrixWorld();
  }

  placeWalker(obj, path, t, { stride = 2.6, extra = {} } = {}) {
    const s = path.at(t);
    obj.position.set(s.x, 0, s.z);
    obj.rotation.y = path.heading(t);
    obj.pose({ walk: s.dist * stride, amp: clamp(s.moving / 3), ...extra });
    return s;
  }

  /** time: seconds on the reference clock. */
  update(time) {
    time = clamp(time, 0, DURATION);
    // The gameplay part was keyed against contact sheets that run 0.1 s early; the end card is keyed exactly.
    const t = time < 33.0 ? time - 0.1 : time;
    this.t = t;
    this.time = time;
    const { hud, glow, puff } = this;
    this.setCamera(t);
    glow.begin();
    puff.begin();
    hud.begin();
    const P = (x, y, z) => this.project(x, y, z);

    const endCard = t >= 33.0;
    const townOn = t >= 30.92 && !endCard;
    const phase2 = t >= 11.62;

    /* ------------------------------------------------ blue camp ------- */
    const campOn = !townOn && !endCard;
    const grow = smooth(ramp(t, 11.5, 11.85));
    this.patchBlue.visible = campOn;
    this.patchBlue.position.set(F[0], 0.02, lerp(F[1], -0.3, grow));
    this.patchBlue.scale.setScalar(lerp(5.3, 12.2, grow));
    this.blueFence.update({
      hidden: !campOn,
      open: [Math.max(1 - smooth(ramp(t, 0.1, 0.5)), pulse(t, 6.5, 9.7, 0.2, 0.25), pulse(t, 14.55, 16.6, 0.2, 0.3)), pulse(t, 18.1, 18.95, 0.2, 0.3)],
    });

    const fireLevel = t < 10.0 ? 1 : t < 11.2 ? lerp(1, 0.25, ramp(t, 10.9, 11.2)) + 0.25 * Math.sin(t * 20) * ramp(t, 10.1, 10.3) : 0;
    this.fireBlue.visible = campOn && t < 11.2;
    this.fireBlue.animate(t, fireLevel);
    this.firePit.visible = campOn && t >= 11.2 && t < 11.45;
    const furnaceIn = backOut(ramp(t, 11.42, 11.6));
    const f2 = t >= 30.36;
    this.furnace.visible = campOn && t >= 11.42 && !f2;
    this.furnace.scale.setScalar(Math.max(0.01, furnaceIn * 0.85));
    this.furnace2.visible = campOn && f2;
    this.furnace2.scale.setScalar(Math.max(0.01, backOut(ramp(t, 30.36, 30.5)) * 0.95));
    const cabinIn = kf(t, [[11.5, 0], [11.68, 1.4], [12.25, 1]], linear);
    this.cabins.forEach((c, i) => {
      c.visible = campOn && t > 11.5 + i * 0.02;
      c.scale.setScalar(Math.max(0.01, cabinIn));
    });
    this.glowBlue.visible = campOn;
    const gb = t < 11.2 ? 4.6 * (0.6 + 0.4 * fireLevel) : t < 11.45 ? 4 : 7.5;
    this.glowBlue.scale.setScalar(gb * (1 + 0.04 * Math.sin(t * 13)));
    this.glowBlue.material.opacity = t < 11.45 ? 0.16 : 0.3;
    if (campOn) {
      if (t < 11.2) glow.add(F[0], 0.8, F[1], 3.4 * fireLevel + 0.6, 0xff8a2a, 0.75);
      else if (t < 11.45) glow.add(F[0], 0.5, F[1], 3.2, 0xff8a2a, 0.8);
      else if (!f2) {
        glow.add(F[0], 3.1, F[1], 3.0, 0xffb23a, 0.8 * furnaceIn);
        for (let i = 0; i < 14; i++) {
          const ph = (t * (0.7 + hash(i) * 0.6) + hash(i * 3)) % 1;
          glow.add(F[0] + (hash(i * 7) - 0.5) * 1.6 + ph * 0.6, 3.1 + ph * 2.6, F[1] + (hash(i * 9) - 0.5) * 1.2, 0.22, 0xffc04a, 1 - ph);
        }
      } else glow.add(F[0], 1.2, F[1], 7, 0xff3a22, 0.55);
      // furnace arrival burst
      const burst = pulse(t, 11.4, 11.78, 0.05, 0.25);
      if (burst > 0) {
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          const r = 1.2 + ramp(t, 11.4, 11.75) * 2.2;
          glow.add(F[0] + Math.cos(a) * r, 0.6 + hash(i) * 0.8, F[1] + Math.sin(a) * r * 0.8, 2.4, i % 2 ? 0xffa030 : 0xffd060, burst * 0.85);
        }
      }
      // frost burst while the camp upgrades
      const frostB = pulse(t, 11.62, 12.32, 0.08, 0.45);
      if (frostB > 0) {
        const k = ramp(t, 11.62, 12.3);
        for (let i = 0; i < 46; i++) {
          const a = hash(i * 1.9) * Math.PI * 2;
          const r = 2.5 + hash(i * 4.3) * 7.5;
          puff.add(Math.cos(a) * r, 0.8 + hash(i * 3) * 1.2 + k * 1.5, Math.sin(a) * r * 0.95 - 0.5, 3.4 + k * 3, 0xffffff, frostB * (0.5 + 0.3 * hash(i)));
        }
        for (let i = 0; i < 22; i++) {
          const a = hash(i * 2.7 + 5) * Math.PI * 2;
          const r = 3 + hash(i * 6.1) * 6.5;
          glow.add(Math.cos(a) * r, 1.4, Math.sin(a) * r - 0.5, 0.5, 0xdff2ff, frostB * 0.9, 3.2 + hash(i) * 2);
        }
      }
    }

    /* tower + blueprint */
    const towerUp = t >= 19.85;
    this.tower.visible = campOn && towerUp && t < 30.7;
    this.tower.setLevel(t >= 27.36 ? 2 : 1);
    this.tower.scale.setScalar(0.86 * (towerUp ? lerp(0.9, 1, backOut(ramp(t, 19.85, 20.1))) : 1));
    this.holo1.visible = campOn && t >= 18.66 && t < 19.85;
    this.holo2.visible = campOn && t >= 26.3 && t < 27.36;
    for (const [t0, lv] of [[19.85, 1], [27.36, 2]]) {
      const fl = pulse(t, t0 - 0.03, t0 + 0.3, 0.03, 0.25);
      if (fl > 0 && campOn) {
        glow.add(T[0], 2.0, T[1], 5.5, 0xbfe8ff, fl * 0.8);
        puff.add(T[0], 1.6, T[1], 3.4 + lv, 0xe9f6ff, fl * 0.7, 4.5);
      }
    }

    /* ------------------------------------------------ red camp -------- */
    const redOn = t < 11.55;
    const fireR = ramp(t, 3.975, 4.35);
    const burnR = ramp(t, 4.2, 4.5);
    const vanR = ramp(t, 4.55, 4.8);
    this.redFence.update({ hidden: !redOn || t >= 4.8, open: [1 - smooth(ramp(t, 0.45, 0.8))], burn: burnR, burnAt: 1.05, vanish: vanR });
    this.patchRed.visible = redOn;
    this.patchRed.scale.setScalar(6.7);
    this.fireRed.visible = redOn;
    const redFire = t < 8.9 ? 1 : 0.3;
    this.fireRed.animate(t + 3, redFire);
    this.glowRed.visible = redOn;
    this.glowRed.scale.setScalar(4.4 * (1 + 0.04 * Math.sin(t * 11)));
    this.glowRed.material.opacity = 0.16 * redFire;
    if (redOn) glow.add(RF[0], 0.8, RF[1], 3.2 * redFire + 0.5, 0xff8a2a, 0.7);
    this.rack.visible = redOn;
    this.rack.userData.logs.forEach((l, i) => (l.visible = t < 7.8 + i * 0.15));
    if (fireR > 0 && t < 4.9) this.fenceFire(this.redFence, fireR, vanR, t);

    /* ------------------------------------------------ orange camp ----- */
    const orangeOn = t > 16.2 && t < 30.68;
    const fireO = ramp(t, 21.1, 21.5);
    const burnO = ramp(t, 21.3, 21.66);
    const vanO = ramp(t, 22.0, 22.5);
    const frozen = smooth(ramp(t, 23.3, 23.6));
    this.orangeFence.update({ hidden: !orangeOn || t >= 22.5, burn: burnO, burnAt: ORANGE_HIT, vanish: vanO });
    if (fireO > 0 && t < 22.7) this.fenceFire(this.orangeFence, fireO, vanO, t);
    this.patchOrange.visible = orangeOn && frozen < 1;
    this.patchOrange.scale.setScalar(ORANGE_R + 1.4);
    this.patchOrange.material.opacity = 1 - frozen;
    const smashed = smooth(ramp(t, 23.05, 23.3));
    this.furnaceO.visible = orangeOn;
    this.furnaceO.scale.setScalar(0.72);
    const fb = this.furnaceO.userData.barrel;
    fb.rotation.z = -smashed * 1.45;
    fb.position.x = smashed * 0.9;
    fb.position.y = 0.5 + smashed * 0.35;
    this.furnaceO.userData.melt.visible = this.furnaceO.userData.melt2.visible = smashed < 0.5;
    const warm = (1 - smashed) * (1 - frozen);
    this.glowOrange.visible = orangeOn && warm > 0.01;
    this.glowOrange.scale.setScalar(10.5);
    this.glowOrange.material.opacity = 0.5 * warm;
    this.cabinsO.forEach((c, i) => {
      c.visible = orangeOn;
      c.userData.winMat.color.setRGB(1, 0.83, 0.42).multiplyScalar(lerp(1, 0.25, frozen));
      this.snowRoofs[i].visible = orangeOn && frozen > 0.02;
      this.snowRoofs[i].scale.set(0.85, Math.max(0.01, frozen) * 0.85, 0.85);
    });
    if (orangeOn && warm > 0.05) {
      glow.add(O[0], 2.7, O[1], 2.6, 0xffb23a, 0.8 * warm);
      for (let i = 0; i < 5; i++) {
        const ph = (t * 0.5 + i / 5) % 1;
        puff.add(O[0] + ph * 1.8, 3 + ph * 3.2, O[1] - ph * 0.6, 1.2 + ph * 1.8, 0xf2f2f6, 0.6 * (1 - ph) * warm);
      }
    }
    this.orangeFolk.forEach((p, i) => {
      p.visible = orangeOn && t > 15.5 && t < 23.5;
      const a0 = i * 1.7 + 0.4;
      const flee = ramp(t, 21.5 + i * 0.12, 23.2);
      const fallen = i % 2 === 0 ? ramp(t, 22.0 + i * 0.1, 22.25 + i * 0.1) : 0;
      const r = 2.6 + i * 0.5 + flee * (1 - fallen) * 5.5;
      const a = a0 + Math.sin(t * 0.9 + i) * 0.25 * (1 - flee) + flee * (i % 2 ? 1.2 : -0.4);
      p.position.set(O[0] + Math.cos(a) * r - (i === 0 ? 1.5 : 0), 0, O[1] + Math.sin(a) * r * 0.9);
      p.rotation.y = -a + Math.PI / 2 + (flee > 0 ? Math.PI / 2 : Math.PI);
      p.pose({ walk: t * 14 + i, amp: flee > 0 && !fallen ? 1 : 0.15, lie: fallen, cheer: flee > 0 && !fallen ? 0.8 : 0 });
    });

    /* ------------------------------------------------ people ---------- */
    const peopleOn = !townOn && !endCard;
    const carryMain = kf(t, [[7.75, 0], [8.6, 9], [10.05, 9], [11.05, 0], [15.25, 0], [15.85, 15], [18.7, 15], [19.85, 5], [24.3, 5], [24.6, 0]], linear);
    const carryH = kf(t, [[15.3, 0], [15.9, 14], [18.75, 14], [19.8, 0]], linear);
    const aimMain = Math.max(pulse(t, 2.35, 4.3, 0.15, 0.3), pulse(t, 12.75, 14.2, 0.15, 0.2), pulse(t, 24.65, 28.9, 0.15, 0.2));
    const cheer = Math.max(pulse(t, 5.4, 6.5, 0.15, 0.15) * 0.6, pulse(t, 29.0, 30.6, 0.15, 0.1) * (0.6 + 0.4 * Math.sin(t * 14)));
    this.main.visible = peopleOn;
    const ms = this.placeWalker(this.main, mainPath, t, {
      extra: { aim: aimMain, gun: (t > 2.3 && t < 4.4) || (t > 12.5 && t < 14.3) || (t > 24.6 && t < 28.95), cheer, haul: carryMain > 0 ? 0.6 : 0 },
    });
    this.main.setCarry(carryMain);
    const helpersOn = peopleOn && t >= 11.86;
    const hs = [];
    [[this.h1, h1Path], [this.h2, h2Path]].forEach(([h, path], i) => {
      h.visible = helpersOn;
      const aim = Math.max(pulse(t, 12.8 + i * 0.05, 14.2, 0.15, 0.2), pulse(t, 24.7, 28.9, 0.15, 0.2));
      const s = this.placeWalker(h, path, t, {
        extra: { aim, gun: (t > 12.5 && t < 14.3) || (t > 24.6 && t < 28.95), cheer: pulse(t, 29.0, 30.6, 0.15, 0.1) * (0.6 + 0.4 * Math.sin(t * 14 + i * 2)), haul: carryH > 0 ? 0.6 : 0 },
      });
      h.setCarry(carryH);
      h.scale.setScalar(HELP_S * (t < 12.1 ? backOut(ramp(t, 11.86, 12.05)) || 0.01 : 1));
      hs.push(s);
    });

    this.red.visible = redOn && t < 5.75;
    if (redOn && t >= 5.6) puff.add(-11.9, 0.25, -15.8, 2.6, 0xffffff, 0.95 * ramp(t, 5.6, 5.8), 1.3);
    const redLie = smooth(ramp(t, 5.0, 5.15));
    this.placeWalker(this.red, redPath, t, { extra: { aim: pulse(t, 1.9, 4.4, 0.15, 0.1), gun: t > 1.85 && t < 4.45, lie: redLie } });

    /* ------------------------------------------------ bears ----------- */
    const b1Alive = t < 14.06;
    this.bear1.visible = b1Alive;
    const b1 = bear1Path.at(t);
    const rear1 = Math.max(pulse(t, 1.55, 2.05, 0.15, 0.15), pulse(t, 2.85, 3.3, 0.12, 0.15), pulse(t, 4.95, 5.3, 0.1, 0.1) * 0.5, pulse(t, 10.1, 10.45, 0.12, 0.15), pulse(t, 12.85, 13.4, 0.12, 0.15), pulse(t, 13.75, 14.1, 0.1, 0.05) * 0.6);
    this.bear1.position.set(b1.x, 0, b1.z);
    this.bear1.rotation.y = bear1Path.heading(t, 0.18);
    this.bear1.pose({ walk: b1.dist * 1.5 + t * 2 * rear1, amp: clamp(b1.moving / 3) + rear1 * 0.5, rear: rear1, roar: rear1 });

    const b2On = t >= 16.2 && t < 29.45 && !townOn;
    const b2 = bear2Path.at(t);
    const balled = t >= 25.42 && t < 27.66;
    const dead2 = smooth(ramp(t, 28.9, 29.05));
    this.bear2.visible = b2On && !balled;
    this.bear2.position.set(b2.x, 0, b2.z);
    this.bear2.rotation.y = bear2Path.heading(t, 0.18);
    const attack2 = t < 21.3 ? 0.12 + 0.08 * Math.sin(t * 9) + pulse(t, 18.2, 18.8, 0.15, 0.15) * 0.75 + pulse(t, 20.95, 21.3, 0.1, 0.1) * 0.5 : pulse(t, 22.3, 23.05, 0.15, 0.1) * 0.6;
    this.bear2.pose({ walk: b2.dist * 1.4 + t * 3, amp: clamp(b2.moving / 3) + (t < 21.3 ? 0.2 : 0), rear: Math.max(0, attack2) + pulse(t, 24.45, 25.4, 0.15, 0.1) * 0.85, roar: 1 });
    this.bear2.scale.set(1, 1 - 0.45 * dead2, 1).multiplyScalar(1 - ramp(t, 29.3, 29.45));
    this.ball.visible = b2On && balled;
    this.shield.visible = b2On && balled;
    if (balled) {
      const k = backOut(ramp(t, 25.42, 25.62));
      this.ball.position.set(B2[0], 1.5, B2[1]);
      this.ball.scale.setScalar(0.4 + 0.6 * k);
      this.ball.rotation.set(t * 0.6, t * 0.4, 0);
      this.shield.position.copy(this.ball.position);
      this.shield.scale.setScalar(k * (1 + 0.03 * Math.sin(t * 9)));
      this.shield.material.opacity = 0.22 + 0.06 * Math.sin(t * 7);
      glow.add(B2[0], 2.2, B2[1] + 1.2, 1.8, 0xffd890, 0.8);
      glow.add(B2[0], 1.7, B2[1], 6.5, 0xffffff, 0.2);
    }

    /* ------------------------------------------------ gunfire --------- */
    const shoot = (from, to, t0, period, seed, col = 0xffc060) => {
      const ph = (((t - t0) / period) % 1 + 1) % 1;
      const n = Math.floor((t - t0) / period);
      if (ph < 0.45) {
        const jx = (hash(n * 3.3 + seed) - 0.5) * 1.6;
        const jy = (hash(n * 5.7 + seed) - 0.5) * 1.2;
        const u0 = ph / 0.45;
        const a = [lerp(from[0], to[0] + jx, u0), lerp(from[1], to[1] + jy, u0), lerp(from[2], to[2], u0)];
        const u1 = Math.min(1, u0 + 0.25);
        const b = [lerp(from[0], to[0] + jx, u1), lerp(from[1], to[1] + jy, u1), lerp(from[2], to[2], u1)];
        glow.line(a, b, 6, 0.5, col, 0.9, 0.6);
        if (ph < 0.18) glow.add(from[0], from[1], from[2], 2.0, 0xffe08a, 0.9);
      }
      if (ph > 0.4 && ph < 0.75) {
        const jx = (hash(n * 3.3 + seed) - 0.5) * 1.6;
        const jy = (hash(n * 5.7 + seed) - 0.5) * 1.2;
        glow.add(to[0] + jx, to[1] + jy, to[2], 3.0 * (1 - (ph - 0.4) / 0.35) + 0.8, 0xffa030, 0.95);
        glow.add(to[0] + jx, to[1] + jy, to[2], 1.2, 0xffffff, 0.9);
        for (let k = 0; k < 4; k++) {
          const q = (ph - 0.4) / 0.35;
          const an = hash(n * 2.1 + k * 3.7 + seed) * 6.28;
          glow.add(to[0] + jx + Math.cos(an) * q * 1.8, to[1] + jy + Math.sin(an) * q * 1.4 + 0.3, to[2], 0.3, 0xffd080, 1 - q);
        }
      }
    };
    const muzzle = (s, dir, scale = 1) => [s.x + Math.sin(dir) * 1.0 * scale, 1.3 * scale, s.z + Math.cos(dir) * 1.0 * scale];
    if (t > 2.0 && t < 4.3) {
      const r = redPath.at(t);
      shoot(muzzle(r, redPath.heading(t), 1.23), [b1.x, 2.2, b1.z], 2.05, 0.7, 1);
    }
    if (t > 12.82 && t < 14.05) {
      shoot(muzzle(ms, mainPath.heading(t), MAIN_S), [b1.x, 2.2, b1.z], 12.82, 0.3, 2);
      hs.forEach((s, i) => shoot(muzzle(s, (i ? h2Path : h1Path).heading(t), HELP_S), [b1.x, 2.0, b1.z], 12.9 + i * 0.11, 0.33, 3 + i));
    }
    if (t > 24.8 && t < 25.4) {
      shoot(muzzle(ms, mainPath.heading(t), MAIN_S), [b2.x, 2.0, b2.z], 24.8, 0.3, 6);
      hs.forEach((s, i) => shoot(muzzle(s, (i ? h2Path : h1Path).heading(t), HELP_S), [b2.x, 2.0, b2.z], 24.86 + i * 0.1, 0.33, 7 + i));
    }
    if (t > 27.8 && t < 28.8) {
      shoot(muzzle(ms, mainPath.heading(t), MAIN_S), [b2.x, 1.2, b2.z], 27.8, 0.3, 9);
      hs.forEach((s, i) => shoot(muzzle(s, (i ? h2Path : h1Path).heading(t), HELP_S), [b2.x, 1.2, b2.z], 27.86 + i * 0.1, 0.33, 10 + i));
    }
    // sparks around the armoured bear while it claws the orange fence
    if (t > 16.3 && t < 21.3) {
      for (let i = 0; i < 6; i++) {
        const ph = (t * 3 + i / 6) % 1;
        glow.add(b2.x + 2.4 + ph * 1.0, 1.6 + Math.sin(i * 2.1) * 0.9 + ph, b2.z - 0.3 + Math.cos(i * 1.3) * 1.2, 0.4, 0xff9a70, 1 - ph);
      }
    }

    // flare that sets the neighbour's fence alight
    if (t > 3.3 && t < 4.2) {
      const from = [ms.x - 0.6, 2.2, ms.z - 0.6];
      const hit = this.redFence.pointAt(1.05);
      const to = [hit[0], 0.9, hit[1]];
      if (t < 3.86) glow.add(from[0], from[1], from[2], 0.9 + 0.5 * Math.sin(t * 40), 0xffd070, 0.9 * ramp(t, 3.3, 3.45));
      const u = ramp(t, 3.82, 4.08);
      if (u > 0) {
        const head = from.map((v, k) => lerp(v, to[k], u));
        const tail = from.map((v, k) => lerp(v, to[k], Math.max(0, u - 0.6)));
        glow.line(tail, head, 14, 0.5, 0xffb070, (1 - ramp(t, 4.05, 4.2)) * 0.9, 0.7);
        glow.add(head[0], head[1], head[2], 1.6, 0xfff0c0, 1 - ramp(t, 4.05, 4.2));
      }
    }
    // tower bolts
    const towerTop = [T[0], 5.0, T[1]];
    const bolt = (t0, to, big = 1) => {
      const u = ramp(t, t0, t0 + 0.12);
      const fade = 1 - ramp(t, t0 + 0.1, t0 + 0.32);
      if (u <= 0 || fade <= 0) return;
      const head = towerTop.map((v, k) => lerp(v, to[k], u));
      glow.line(towerTop, head, 18, 0.6 * big, 0xffc890, fade * 0.85, 0.4);
      if (u >= 1) {
        glow.add(to[0], to[1], to[2], 5 * big * fade + 1, 0xffffff, fade);
        glow.add(to[0], to[1], to[2], 8 * big, 0xffd9a0, fade * 0.6);
      }
    };
    if (campOn) {
      bolt(27.45, [B2[0], 1.6, B2[1]], 1.5);
      for (const tb of [27.95, 28.2, 28.42, 28.62]) bolt(tb, [b2.x, 1.4, b2.z], 1.1);
    }
    if (t >= 20.9 && t < 21.25) {
      const fade = 1 - ramp(t, 21.02, 21.25);
      puff.add(b2.x - 8, 2, b2.z + 1.2, 1.1, 0xff5a6a, fade * 0.9, 0.5);
      glow.line([b2.x - 15, 2, b2.z + 1.6], [b2.x - 0.5, 1.8, b2.z], 22, 0.8, 0xff7a80, fade * 0.8, 0.5);
      glow.add(b2.x, 1.8, b2.z, 3.4, 0xffd0c0, fade);
    }

    /* ------------------------------------------------ debris ---------- */
    this.updateSticks(t);
    this.updateMeat(t, b2);

    /* ------------------------------------------------ town ------------ */
    this.town.visible = townOn;
    this.patchTown.visible = townOn;
    this.patchTown.scale.setScalar(20.5);
    this.glowTown.visible = townOn;
    this.glowTown.scale.setScalar(13);
    this.glowTown.material.opacity = 0.5;
    this.trees.visible = !endCard;
    if (townOn) {
      const k = ramp(t, 30.92, 32.1);
      const clear = 1 - smooth(k);
      for (let i = 0; i < 70; i++) {
        const a = hash(i * 1.9) * Math.PI * 2;
        const r = Math.sqrt(hash(i * 4.3)) * 24;
        const o = clear * (0.55 + 0.4 * hash(i * 3)) * clamp(1.6 - k * (0.6 + r / 24));
        puff.add(Math.cos(a) * r, 1.5 + hash(i) * 2 + k * 3, Math.sin(a) * r, 8 + k * 6, 0xf6faff, o);
      }
      for (let i = 0; i < 40; i++) {
        const a = hash(i * 2.7 + 5) * Math.PI * 2;
        const r = 4 + hash(i * 6.1) * 19;
        glow.add(Math.cos(a) * r, 2, Math.sin(a) * r, 1.0, 0xdff2ff, clear * 0.9, 5 + hash(i) * 5);
      }
      glow.add(0, 10, 0, 6, 0xffb040, 0.7);
    }
    // quick dust when the camp becomes the town
    const dust = pulse(t, 30.68, 30.95, 0.08, 0.05);
    if (dust > 0 && !townOn) {
      for (let i = 0; i < 26; i++) {
        const a = hash(i * 1.3) * Math.PI * 2;
        const r = hash(i * 2.9) * 22;
        puff.add(Math.cos(a) * r, 2, Math.sin(a) * r, 12, 0xf6faff, dust * 0.6);
      }
      glow.add(F[0], 2, F[1], 22, 0xff9a40, dust * 0.5);
    }

    /* ------------------------------------------------ end card -------- */
    this.endSet.visible = endCard;
    this.patchEnd.visible = endCard && t > 33.8;
    if (endCard) {
      const g = easeOut(ramp(t, 33.84, 34.22));
      const pc = kf(t, [[33.84, [1.2, -2.0]], [34.22, [0, 0]]]);
      this.patchEnd.position.set(E[0] + pc[0], 0.024, E[1] + pc[1]);
      this.patchEnd.scale.set(Math.max(0.01, 12.9 * g), Math.max(0.01, 8.9 * g), 1);
      const walk = kf(t, [[33.0, -9], [34.1, 0]], easeOut);
      const dir = [0.83, -0.56];
      const gx = -7.7 + dir[0] * walk;
      const gz = 6.0 + dir[1] * walk;
      this.endGuy.position.set(gx, 0, gz);
      this.endGuy.rotation.y = Math.atan2(dir[0], dir[1]);
      this.endGuy.pose({ walk: walk * 3, amp: t < 34.1 ? 1 : 0, haul: 0.4 });
      this.trench.position.set(gx - dir[0] * 20.4, 0, gz - dir[1] * 20.4);
      this.trench.rotation.y = Math.atan2(dir[0], dir[1]);
      if (t < 34.1) {
        for (let i = 0; i < 8; i++) {
          const ph = (t * 3 + i / 8) % 1;
          puff.add(E[0] + gx + dir[0] * (1 + ph * 2.5) + (hash(i) - 0.5), 0.6 + ph, E[1] + gz + dir[1] * (1 + ph * 2.5), 1 + ph * 1.5, 0xffffff, 0.8 * (1 - ph));
        }
      }
    }

    /* ------------------------------------------------ snow + hud ------ */
    this.snow.update(t, this.camTarget.x, this.camTarget.z, Math.max(24, this.camDist * 0.75));
    this.updateHud(t, { ms, hs, b1, b2, balled });
    glow.end();
    puff.end();
    hud.end_();
  }

  fenceFire(fence, front, vanish, t) {
    const { glow, puff } = this;
    fence.fire(front).forEach(([x, z, flame, charred, r], i) => {
      if (flame > 0.02) {
        const fl = 0.85 + 0.25 * Math.sin(t * 30 + r * 20);
        puff.add(x, 0.75, z, 1.9, 0xf2340a, 0.9 * flame);
        puff.add(x, 1.35 + r * 0.4, z, 1.5 * fl, 0xff8f16, 0.9 * flame, 2.1 * fl);
        glow.add(x, 1.5 + r * 0.5, z, 1.2 * fl, 0xffc832, 0.32 * flame);
      }
      // dark smoke over the charred stretch
      const sm = charred * (1 - vanish);
      if (sm > 0.02 && i % 2 === 0) puff.add(x + (r - 0.5) * 1.4, 0.9 + r * 0.9 + charred * 0.5, z + (r - 0.5), 2.4 + r * 1.3, 0x12111a, sm * 0.55);
    });
  }

  updateSticks(t) {
    const t0 = 14.02;
    const on = t >= t0 && t < 16.1;
    if (!on) {
      this.sticks.update(() => null);
      return;
    }
    const tau = t - t0;
    const flight = 0.62;
    const takers = [mainPath.at(t), h1Path.at(t), h2Path.at(t)];
    this.sticks.update((i) => {
      const gone = 14.98 + (i / 90) * 0.82;
      if (t > gone) return null;
      const a = hash(i * 1.7) * Math.PI * 2;
      const rr = 0.5 + Math.sqrt(hash(i * 3.1)) * 3.1;
      const lx = PILE[0] + Math.cos(a) * rr * 1.3;
      const lz = PILE[1] + Math.sin(a) * rr * 0.85;
      const u = clamp(tau / (flight * (0.8 + 0.2 * hash(i * 9))));
      let x = lerp(B1[0], lx, u);
      let z = lerp(B1[1] - 0.5, lz, u);
      const peak = 4.5 + hash(i * 5.3) * 3.2;
      let y = 1.5 * (1 - u) + peak * 4 * u * (1 - u) * (1 - u * 0.35) + 0.14;
      const spin = (1 - u) * 9;
      let s = clamp(tau / 0.08);
      // each stick hops to one of the collectors just before it is counted
      const v = clamp((t - (gone - 0.2)) / 0.2);
      if (v > 0) {
        const k = takers[i % 3];
        x = lerp(x, k.x, v);
        z = lerp(z, k.z - 0.5, v);
        y += Math.sin(v * Math.PI) * 2.2 + v * 1.4;
        s *= 1 - 0.4 * v;
      }
      return [x, y, z, hash(i * 2.2) * 6 + spin, hash(i * 4.4) * 6 + spin * 0.7, u < 1 ? spin * 0.5 : 0, s];
    });
  }

  updateMeat(t, b2) {
    const t0 = 28.9;
    if (t < t0 || t > 30.5) {
      this.meat.update(() => null);
      return;
    }
    const tau = t - t0;
    const top = [F[0], 3.1, F[1]];
    this.meat.update((i) => {
      const leave = 29.42 + (i / 90) * 0.72;
      const a = hash(i * 1.7) * Math.PI * 2;
      const rr = 0.3 + Math.sqrt(hash(i * 3.1)) * 2.2;
      const rise = easeOut(clamp(tau / 0.4));
      const hx = b2.x + 0.2 + Math.cos(a) * rr * 1.1;
      const hy = 1.6 + rise * (1.6 + hash(i * 6.6) * 2.6) + Math.sin(t * 3 + i) * 0.15;
      const hz = b2.z - 0.6 + Math.sin(a) * rr * 0.5;
      const u = clamp((t - leave) / 0.34);
      if (u >= 1) return null;
      const e = easeIn(u) * 0.6 + u * 0.4;
      const midx = lerp(hx, top[0], 0.45) - 1.5;
      const midy = hy + 2.2;
      const x = (1 - e) * (1 - e) * hx + 2 * e * (1 - e) * midx + e * e * top[0];
      const y = (1 - e) * (1 - e) * hy + 2 * e * (1 - e) * midy + e * e * top[1];
      const z = (1 - e) * (1 - e) * hz + 2 * e * (1 - e) * lerp(hz, top[2], 0.5) + e * e * top[2];
      const s = clamp(tau / 0.1) * (1 - u * 0.4);
      return [x, y, z, hash(i * 2.2) * 6 + t * 2, hash(i * 4.4) * 6 + t * 1.5, hash(i * 8.1) * 6, s];
    });
  }

  updateHud(t, { ms, hs, b1, b2, balled }) {
    const { hud } = this;
    const P = (x, y, z) => this.project(x, y, z);
    const endCard = t >= 33.0;
    const hudAlpha = 1;

    const wmFade = Math.min(1, Math.max(1 - ramp(t, 16.35, 16.55), ramp(t, 16.55, 16.75)));
    hud.setStatic({
      wood: t >= 7.6 && !endCard ? kf(t, woodKeys, linear) : null,
      meat: t >= 28.84 && !endCard ? kf(t, meatKeys, linear) : null,
      temp: kf(t, tempKeys, linear),
      gaugeColor: t > 31.0 ? '#16a0ff' : '#0c25f7',
      wm: { alpha: endCard ? 0 : wmFade, pos: t >= 16.55 ? 1 : 0 },
      hudAlpha: endCard ? 0 : hudAlpha,
    });
    hud.setEnd(this.time);
    if (endCard) return;

    const pop = (a, b) => {
      const o = pulse(t, a, b, 0.06, 0.08);
      return { opacity: o, scale: lerp(0.4, 1, backOut(ramp(t, a, a + 0.14))) };
    };
    const head = (s, h = 2.0) => P(s.x, h, s.z);

    /* emoji bubbles */
    if (this.main.visible) {
      const [x, y] = head(ms, 2.3);
      const bob = Math.sin(t * 6) * 2;
      if (t > 1.15 && t < 1.72) {
        const o = pop(1.15, 1.72);
        hud.put(x, y - 46, spinner(t), o);
      }
      if (t > 1.68 && t < 2.5) hud.put(x, y - 44 + bob, BULB, pop(1.68, 2.5));
      if (t > 2.42 && t < 3.32) hud.emoji(x, y - 46 + bob, 'devil', 84, pop(2.42, 3.32));
      if (t > 5.38 && t < 5.9) hud.emoji(x, y - 46 + bob, 'starstruck', 84, pop(5.38, 5.9));
      if (t > 5.86 && t < 6.5) hud.emoji(x, y - 46 + bob, 'astonished', 84, pop(5.86, 6.5));
      if (t > 6.46 && t < 7.25) hud.emoji(x, y - 46 + bob, 'starstruck', 84, pop(6.46, 7.25));
      if (t > 8.66 && t < 10.02) hud.emoji(x + 14, y - 30 + bob, 'persevere', 112, pop(8.66, 10.02));
    }
    if (this.red.visible && t < 5.2) {
      const r = redPath.at(t);
      const [x, y] = head(r, 2.2);
      if (t < 0.3) hud.put(x + 6, y - 26, RAYS, { opacity: 1 - ramp(t, 0.2, 0.3) });
      if (t > 1.08 && t < 1.78) hud.emoji(x, y - 40, 'persevere', 80, pop(1.08, 1.78));
      if (t > 4.36 && t < 4.98) hud.emoji(x, y - 40, 'scream', 80, pop(4.36, 4.98));
    }

    /* health bars */
    if (this.bear1.visible) {
      const rearing = this.bear1.userData.tilt.rotation.x < -0.3;
      const [x, y] = P(b1.x, rearing ? 5.2 : 3.4, b1.z);
      if (t > 2.0 && t < 4.95) hud.hp(x, y, kf(t, [[2.0, 0.8], [2.8, 0.6], [3.6, 0.4], [4.9, 0.35]], linear), { opacity: pulse(t, 2.0, 4.95) });
      if (t > 12.78 && t < 14.12) hud.hp(x, y, kf(t, [[12.8, 0.62], [13.3, 0.4], [13.8, 0.12], [14.0, 0]], linear), { opacity: pulse(t, 12.78, 14.12) });
      if (t > 7.86 && t < 8.42) hud.put(x + 6, y - 22, '<div class="qqq">???</div>', { opacity: pulse(t, 7.86, 8.42, 0.05, 0.3), scale: lerp(0.6, 1, backOut(ramp(t, 7.86, 8.0))) });
    }
    if (t >= 16.4 && t < 28.95 && t < 30.9) {
      const up = balled ? 4.1 : 3.9;
      const [x, y] = P(b2.x, up, b2.z);
      let frac = 1;
      let o = 0;
      if (t < 23.3) {
        o = pulse(t, 16.4, 22.6);
        frac = 1;
      } else if (t >= 24.5 && !balled) {
        o = pulse(t, 24.5, 28.95);
        frac = kf(t, [[24.6, 0.95], [25.4, 0.8], [27.5, 0.62], [28.2, 0.3], [28.6, 0.08], [28.8, 0]], linear);
      }
      hud.hp(x, y, frac, { opacity: o });
    }

    /* loot popups */
    const plusBurst = (t0, t1, cx, cy, cz, n, spread) => {
      for (let i = 0; i < n; i++) {
        const ti = t0 + ((t1 - t0) * i) / n;
        const u = (t - ti) / 0.55;
        if (u < 0 || u > 1) continue;
        const [x, y] = P(cx + (hash(i * 3.3 + t0) - 0.5) * spread, cy + 0.6, cz + (hash(i * 7.1 + t0) - 0.5) * spread * 0.6);
        hud.plus100(x + 10, y - u * 46, { opacity: Math.min(1, u * 8, (1 - u) * 3), scale: lerp(0.7, 1, clamp(u * 5)), z: 3 });
      }
    };
    plusBurst(7.62, 8.6, RACK[0] + 0.6, 1.4, RACK[1], 13, 3.2);
    plusBurst(15.0, 15.95, PILE[0] + 0.6, 1.2, PILE[1] + 2.2, 14, 5.5);

    /* logs flying in an arc */
    const arc = (t0, t1, from, to, n, lift) => {
      for (let i = 0; i < n; i++) {
        const ti = t0 + ((t1 - t0 - 0.42) * i) / (n - 1);
        const u = (t - ti) / 0.42;
        if (u < 0 || u > 1) continue;
        const x = lerp(from[0], to[0], u);
        const z = lerp(from[2], to[2], u);
        const y = lerp(from[1], to[1], u) + Math.sin(u * Math.PI) * lift;
        const [sx, sy] = P(x, y, z);
        hud.log(sx, sy, 62, { opacity: Math.min(1, u * 6, (1 - u) * 6), rot: i * 40 + u * 120, z: 4 });
      }
    };
    arc(10.02, 11.12, [ms.x - 0.2, 2.8, ms.z - 0.4], [F[0], 0.8, F[1]], 18, 3.6);
    arc(18.68, 19.95, [ms.x, 3.4, ms.z], [T[0], 2.6, T[1]], 26, 3.4);
    arc(26.48, 27.4, [ms.x, 2.8, ms.z], [T[0], 5.2, T[1]], 18, 3.0);

    /* upgrade badge above the tower */
    if (t > 26.3 && t < 27.4) {
      const [x, y] = P(T[0], 6.0, T[1]);
      const ready = t > 27.18;
      hud.put(x, y - 16, `<div class="upg ${ready ? 'ok' : ''}">${LOG_SMALL}<i></i></div>`, pop(26.3, 27.4));
    }

    /* comic text */
    if (t > 15.62 && t < 16.45) {
      const k = backOut(ramp(t, 15.62, 15.78));
      hud.put(508, 112 + Math.sin(t * 40) * 2, AHHH, { opacity: pulse(t, 15.62, 16.45, 0.04, 0.12), scale: lerp(0.6, 1.22, k), z: 5 });
    }
    if (t > 16.7 && t < 17.36) {
      const [x, y] = head(ms, 4.4);
      hud.put(x + 30, y - 20, '<div class="bang">!!</div>', { ...pop(16.7, 17.36), rot: 12 });
    }
    if (t > 17.38 && t < 18.0 && hs.length) {
      const [x, y] = head(ms, 4.4);
      hud.put(x + 58, y - 22, '<div class="say">~~·~~~ ·~~!</div>', pop(17.38, 18.0));
      const [x2, y2] = head(hs[0], 2.0);
      hud.put(x2 - 30, y2 + 4, '<div class="say sm">~~</div>', pop(17.5, 18.0));
      const [x3, y3] = head(hs[1], 2.0);
      hud.put(x3 + 10, y3 + 62, '<div class="say sm">·~·</div>', pop(17.6, 18.0));
    }
  }
}

function spinner(t) {
  const k = Math.floor(t * 12) % 8;
  let s = '<svg viewBox="-30 -30 60 60" width="92" height="92">';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 360;
    const o = 0.15 + 0.85 * (((i - k + 8) % 8) / 7);
    s += `<rect x="-3.2" y="-26" width="6.4" height="15" rx="3" fill="#fff" stroke="#3a3a46" stroke-width="1.4" opacity="${o.toFixed(2)}" transform="rotate(${a})"/>`;
  }
  return s + '</svg>';
}

const BULB = `
<svg viewBox="-40 -44 80 88" width="80" height="88">
  <g stroke="#ffe23a" stroke-width="4.5" stroke-linecap="round">
    <path d="M0-40V-31M-27-28L-21-22M27-28L21-22M-36-4H-28M36-4H28M-30 18L-24 13M30 18L24 13"/>
  </g>
  <circle cx="0" cy="-5" r="19" fill="#ffe93b" stroke="#ffb400" stroke-width="2.5"/>
  <path d="M-9 11h18v10a9 7 0 0 1-18 0z" fill="#c9c9d2" stroke="#8d8d99" stroke-width="2"/>
  <path d="M-6 -2l6 8 6-8" fill="none" stroke="#ffb400" stroke-width="2.5" stroke-linecap="round"/>
  <circle cx="-7" cy="-12" r="5" fill="#fff8b8"/>
</svg>`;

const RAYS = `
<svg viewBox="-30 -30 60 40" width="62" height="42">
  <g stroke="#ffd21e" stroke-width="5.5" stroke-linecap="round">
    <path d="M-20 4L-25-12M-7 0L-9-20M7 0L10-20M20 4L27-10"/>
  </g>
</svg>`;

const LOG_SMALL = `<svg viewBox="0 0 64 64" width="30" height="30"><g transform="rotate(-24 32 32)"><rect x="9" y="18" width="40" height="28" rx="11" fill="#9a5426"/><ellipse cx="47.5" cy="32" rx="8.5" ry="13" fill="#f0cf6e"/></g></svg>`;

const AHHH = `
<svg viewBox="0 0 320 150" width="330" height="155">
  <path d="M6 44L250 8L204 44L312 34L160 108L186 74L30 88L78 60Z" fill="#f21d1d" stroke="#000" stroke-width="3" stroke-linejoin="round"/>
  <path d="M168 98L306 52L270 86L318 82L216 142L236 114L190 122Z" fill="#f21d1d" stroke="#000" stroke-width="3" stroke-linejoin="round"/>
  <text x="62" y="118" transform="rotate(-21 62 118)" font-family="Lilita One, Fredoka, sans-serif" font-size="50" font-style="italic" fill="#f21d1d" stroke="#000" stroke-width="2.5" letter-spacing="2">AHHH!!</text>
</svg>`;

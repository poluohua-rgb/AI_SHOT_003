import { clamp, ramp, lerp, easeOut, backOut, hash, kf, linear } from './util.js';

const A = `${import.meta.env.BASE_URL}assets/`;

export const WOOD_ICON = `
<svg viewBox="5 8 54 48" class="ic">
  <g transform="rotate(-24 32 32)">
    <rect x="6" y="15" width="46" height="34" rx="14" fill="#fff"/>
    <ellipse cx="47" cy="32" rx="14" ry="19" fill="#fff"/>
    <rect x="9" y="18" width="40" height="28" rx="11" fill="#b06a30"/>
    <path d="M12 26h30M12 38h30" stroke="#7d4520" stroke-width="3" stroke-linecap="round"/>
    <path d="M14 21h24" stroke="#d79452" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="47" cy="32" rx="11" ry="16" fill="#7a4420"/>
    <ellipse cx="47.5" cy="32" rx="8.5" ry="13" fill="#f0cf6e"/>
    <ellipse cx="47.5" cy="32" rx="4.5" ry="7.5" fill="none" stroke="#d3a441" stroke-width="2"/>
  </g>
</svg>`;

export const MEAT_ICON = `
<svg viewBox="4 6 58 52" class="ic">
  <path d="M8 26c0-11 12-17 26-17s24 6 24 19c0 14-10 27-27 27C16 55 8 40 8 26z" fill="#fff"/>
  <path d="M12 27c0-9 10-14 22-14s20 5 20 15c0 12-8 23-23 23C19 51 12 38 12 27z" fill="#f6e7df"/>
  <path d="M16 28c0-7 8-11 18-11s16 4 16 11c0 10-7 19-19 19-9 0-15-10-15-19z" fill="#d9504e"/>
  <path d="M21 30c2-5 8-8 14-8M24 39c5 3 12 2 16-3" stroke="#ef8a84" stroke-width="3" fill="none" stroke-linecap="round"/>
  <circle cx="36" cy="30" r="5" fill="#f6e7df"/>
  <circle cx="36" cy="30" r="2.2" fill="#c98f86"/>
</svg>`;

const LETTERS_TOP = [[0, 118], [118, 171], [171, 195], [195, 244], [244, 294], [294, 346], [346, 410], [410, 483]];
const LETTERS_BOT = [[100, 156], [156, 199], [199, 242], [242, 284], [284, 304], [304, 345], [345, 389], [389, 440]];
// order in which the top-row letters pop in (matches the reference: E, I first, W last)
const TOP_ORDER = [7, 1, 3, 2, 0, 4, 6, 5];

const fmt = (n) => String(Math.round(n));
export const EMOJI_NAMES = ['persevere', 'devil', 'starstruck', 'astonished', 'scream'];

export class Hud {
  constructor(root) {
    this.root = root;
    root.innerHTML = `
      <div id="dyn"></div>
      <div id="emos">${EMOJI_NAMES.map((n) => `<img class="emo" data-n="${n}" src="${A}emoji/${n}.png" draggable="false">`).join('')}</div>
      <div id="wm"><img src="${A}logo.png" draggable="false"></div>
      <div id="wood" class="counter"><div class="pill"><span class="num">0</span></div>${WOOD_ICON}</div>
      <div id="meat" class="counter"><div class="pill"><span class="num">0</span></div>${MEAT_ICON}</div>
      <svg id="gauge" viewBox="0 0 720 900">
        <defs>
          <radialGradient id="bulb" cx="0.4" cy="0.35" r="0.75">
            <stop offset="0" stop-color="#4f8dff"/><stop offset="1" stop-color="#0d3be6"/>
          </radialGradient>
          <filter id="gl" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="2.2"/></filter>
        </defs>
        <rect x="657" y="238" width="14" height="370" rx="7" fill="#8f98a3"/>
        <rect x="658.5" y="240" width="4" height="364" rx="2" fill="#a3abb5" opacity="0.7"/>
        <rect id="gfill" x="658.5" y="490" width="11" height="120" fill="#0c25f7"/>
        <g id="gticks"></g>
        <g id="gsnow">
          <ellipse cx="642" cy="644" rx="15" ry="11" fill="#fff"/><ellipse cx="684" cy="645" rx="15" ry="10" fill="#fff"/>
          <ellipse cx="663" cy="652" rx="22" ry="9" fill="#fff"/><ellipse cx="633" cy="632" rx="8" ry="7" fill="#fff"/>
          <ellipse cx="693" cy="634" rx="7" ry="6" fill="#fff"/>
        </g>
        <circle cx="663" cy="622" r="33" fill="#d9ecff"/>
        <circle id="gbulb" cx="663" cy="622" r="29.5" fill="url(#bulb)"/>
        <text id="gtext" x="663" y="628" text-anchor="middle">-94<tspan font-size="13" dx="1">°F</tspan></text>
        <g id="gmark">
          <circle r="9" fill="#7fe9ff" filter="url(#gl)" opacity="0.9"/>
          <g stroke="#e9fbff" stroke-width="2" stroke-linecap="round">
            <path d="M0-8V8M-7-4L7 4M-7 4L7-4"/>
            <path d="M-2.5-6L0-4L2.5-6M-2.5 6L0 4L2.5 6" fill="none" stroke-width="1.2"/>
          </g>
        </g>
      </svg>
      <div id="white"></div>
      <canvas id="frost" width="720" height="900"></canvas>
      <div id="end">
        <div id="logo"></div>
        <img id="playfree" src="${A}playfree.png" draggable="false">
        <div id="search"><img src="${A}search-blank.png" draggable="false"><div id="typed"><img src="${A}search-full.png" draggable="false"></div></div>
        <img id="b1" class="badge" src="${A}badge-appstore.png" draggable="false">
        <img id="b2" class="badge" src="${A}badge-googleplay.png" draggable="false">
      </div>`;
    const $ = (s) => root.querySelector(s);
    this.dyn = $('#dyn');
    this.emos = {};
    root.querySelectorAll('#emos img').forEach((im) => (this.emos[im.dataset.n] = im));
    this.wm = $('#wm');
    this.wood = $('#wood');
    this.meat = $('#meat');
    this.woodNum = this.wood.querySelector('.num');
    this.meatNum = this.meat.querySelector('.num');
    this.gauge = $('#gauge');
    this.gfill = $('#gfill');
    this.gtext = $('#gtext');
    this.gmark = $('#gmark');
    this.white = $('#white');
    this.frost = $('#frost');
    this.end = $('#end');
    this.playfree = $('#playfree');
    this.search = $('#search');
    this.typed = $('#typed');
    this.b1 = $('#b1');
    this.b2 = $('#b2');

    let ticks = '';
    for (let i = 0; i < 24; i++) {
      const y = 252 + i * 14.2;
      const w = i % 5 === 0 ? 13 : 9;
      ticks += `<rect x="681" y="${y.toFixed(1)}" width="${w}" height="2.6" rx="1.3" fill="#fff" opacity="0.85"/>`;
    }
    $('#gticks').innerHTML = ticks;

    const logo = $('#logo');
    this.letters = [];
    const add = (x0, x1, y0, y1, row, idx) => {
      const d = document.createElement('div');
      d.className = 'ltr';
      d.style.cssText = `left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px;background:url(${A}logo.png) -${x0}px -${y0}px no-repeat;`;
      logo.appendChild(d);
      this.letters.push({ el: d, row, idx });
    };
    LETTERS_TOP.forEach(([a, b], i) => add(a, b, 0, 80, 0, i));
    LETTERS_BOT.forEach(([a, b], i) => add(a, b, 80, 147, 1, i));
    this.drawFrost();
    this.items = [];
  }

  drawFrost() {
    const g = this.frost.getContext('2d');
    const W = 720;
    const H = 900;
    const grd = g.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 620);
    grd.addColorStop(0, 'rgba(235,244,255,0)');
    grd.addColorStop(0.55, 'rgba(235,244,255,0.35)');
    grd.addColorStop(1, 'rgba(240,248,255,0.95)');
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
    g.lineCap = 'round';
    for (let i = 0; i < 260; i++) {
      const edge = Math.floor(hash(i * 1.7) * 4);
      const u = hash(i * 3.1);
      const depth = 30 + hash(i * 5.3) * 210;
      let x = u * W;
      let y = u * H;
      if (edge === 0) y = hash(i * 9.9) * depth;
      else if (edge === 1) y = H - hash(i * 9.9) * depth;
      else if (edge === 2) x = hash(i * 9.9) * depth;
      else x = W - hash(i * 9.9) * depth;
      const a = hash(i * 7.7) * Math.PI;
      const len = 20 + hash(i * 2.3) * 90;
      g.strokeStyle = `rgba(255,255,255,${0.25 + hash(i * 4.1) * 0.5})`;
      g.lineWidth = 0.8 + hash(i * 6.1) * 1.6;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      g.stroke();
      if (i % 3 === 0) {
        g.beginPath();
        g.moveTo(x + Math.cos(a) * len * 0.5, y + Math.sin(a) * len * 0.5);
        g.lineTo(x + Math.cos(a) * len * 0.5 + Math.cos(a + 1) * len * 0.35, y + Math.sin(a) * len * 0.5 + Math.sin(a + 1) * len * 0.35);
        g.stroke();
      }
    }
  }

  begin() {
    this.items.length = 0;
    for (const k in this.emos) this.emos[k].style.display = 'none';
  }

  /** Raw HTML item positioned at stage pixel (x, y), centred. */
  put(x, y, html, { scale = 1, opacity = 1, cls = '', rot = 0, z = 0 } = {}) {
    if (opacity <= 0.01 || scale <= 0.01) return;
    this.items.push(
      `<div class="it ${cls}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;opacity:${opacity.toFixed(3)};z-index:${z};transform:translate(-50%,-50%) scale(${scale.toFixed(3)}) rotate(${rot.toFixed(1)}deg)">${html}</div>`,
    );
  }

  emoji(x, y, name, size = 56, { scale = 1, opacity = 1 } = {}) {
    if (opacity <= 0.01) return;
    const im = this.emos[name];
    const w = size * scale;
    im.style.cssText = `display:block;width:${w.toFixed(1)}px;left:${(x - w / 2).toFixed(1)}px;top:${(y - w / 2).toFixed(1)}px;opacity:${opacity.toFixed(3)}`;
  }

  hp(x, y, frac, o = {}) {
    this.put(x, y, `<div class="hp"><i style="width:${(clamp(frac) * 100).toFixed(1)}%"></i></div>`, o);
  }

  plus100(x, y, o = {}) {
    this.put(x, y, `<div class="plus">${WOOD_ICON}<b>+100</b></div>`, o);
  }

  log(x, y, size = 60, o = {}) {
    this.put(x, y, `<div class="flylog" style="width:${size}px;height:${size}px">${WOOD_ICON}</div>`, o);
  }

  end_() {
    this.dyn.innerHTML = this.items.join('');
  }

  /** Static HUD: counters, gauge, watermark. */
  setStatic({ wood, meat, temp, gaugeColor = '#0c25f7', wm, hudAlpha = 1 }) {
    this.wood.style.display = wood === null ? 'none' : '';
    if (wood !== null) this.woodNum.textContent = fmt(wood);
    this.meat.style.display = meat === null ? 'none' : '';
    if (meat !== null) this.meatNum.textContent = fmt(meat);
    this.wood.style.opacity = this.meat.style.opacity = hudAlpha;
    this.gauge.style.opacity = hudAlpha;
    const y = 348 - (temp + 0) * 1.53;
    this.gfill.setAttribute('y', y.toFixed(1));
    this.gfill.setAttribute('height', (606 - y).toFixed(1));
    this.gfill.setAttribute('fill', gaugeColor);
    this.gauge.querySelector('#gbulb').setAttribute('fill', temp > -40 ? '#1c9cf5' : 'url(#bulb)');
    this.gtext.innerHTML = `${fmt(temp)}<tspan font-size="13" dx="1">°F</tspan>`;
    this.gmark.setAttribute('transform', `translate(664 ${y.toFixed(1)})`);
    // watermark: 0 = bottom-left, 1 = top-right
    this.wm.style.opacity = wm.alpha * hudAlpha;
    this.wm.style.left = `${wm.pos ? 566 : 42}px`;
    this.wm.style.top = `${wm.pos ? 76 : 810}px`;
  }

  /** End card + transitions. t is absolute time. */
  setEnd(t) {
    // whiteout flash between the town and the end card
    const w = t < 33 ? 0 : t < 33.133 ? 1 : 1 - ramp(t, 33.133, 33.533);
    this.white.style.opacity = clamp(w);
    const frost = Math.min(ramp(t, 33.0, 33.1), 1 - ramp(t, 34.3, 35.2));
    this.frost.style.opacity = t < 33.0 ? 0 : clamp(frost);
    this.end.style.display = t > 33.6 ? '' : 'none';
    if (t <= 33.6) return;

    for (const L of this.letters) {
      if (L.row === 0) {
        const t0 = 33.93 + TOP_ORDER[L.idx] * 0.028;
        const u = ramp(t, t0, t0 + 0.16);
        const e = backOut(u);
        L.el.style.opacity = u > 0 ? 1 : 0;
        L.el.style.transform = `translateY(${((-90 * (1 - e))).toFixed(1)}px) scale(${lerp(2.6, 1, e).toFixed(3)})`;
        L.el.style.filter = '';
      } else {
        const t0 = 34.02 + ((L.idx * 5) % 8) * 0.014;
        const u = ramp(t, t0, t0 + 0.2);
        const e = easeOut(u);
        const dir = (L.idx - 3.5) / 3.5;
        L.el.style.opacity = u > 0 ? clamp(u * 4) : 0;
        L.el.style.transform = `translate(${(dir * 150 * (1 - e)).toFixed(1)}px,${(-20 * (1 - e)).toFixed(1)}px) scale(${lerp(3.4, 1, e).toFixed(3)})`;
        L.el.style.filter = u < 1 ? `blur(${((1 - e) * 7).toFixed(1)}px)` : '';
      }
    }
    this.playfree.style.opacity = ramp(t, 34.15, 34.2);
    this.playfree.style.transform = `scale(${kf(t, [[34.15, 0.2], [34.2, 0.32], [34.3, 1.12], [34.37, 0.94], [34.6, 1]], linear).toFixed(3)})`;

    const s = ramp(t, 34.56, 34.7);
    this.search.style.opacity = s > 0 ? 1 : 0;
    this.search.style.transform = `scale(${lerp(0.25, 1, easeOut(s)).toFixed(3)}, ${lerp(0.5, 1, easeOut(s)).toFixed(3)})`;
    const typed = kf(t, [[34.62, 0], [34.7, 2 / 17], [34.9, 8 / 17], [35.25, 1]], linear);
    this.typed.style.width = `${Math.round(22 + Math.ceil(typed * 17) * (190 / 17))}px`;
    this.typed.style.opacity = typed > 0 ? 1 : 0;
    [[this.b1, 34.69], [this.b2, 34.77]].forEach(([el, t0]) => {
      const y = kf(t, [[t0, -28], [t0 + 0.08, 1], [t0 + 0.14, 0]], linear);
      el.style.transform = `translateY(${y.toFixed(1)}px)`;
      el.style.opacity = ramp(t, t0, t0 + 0.04);
    });
  }
}

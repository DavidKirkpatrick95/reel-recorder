// Bottom-half scenes for the Eye Jump reel: three App Store scenes (the real ReadMaxxing listing,
// captured from apps.apple.com into appstore/) and ten funny ones where David's keyed head sits on a
// silly body while the app's benefits move around him. Everything is drawn from t (seconds) on a
// 1080 x 960 canvas, so the recorder can step it frame by frame. The head itself is drawn by the
// page (preview) or ffmpeg (export) on top; scenes draw everything behind it, body included.
//
// Instagram covers the bottom ~350 px of the reel (y > ~610 here) with the caption and the right
// ~120 px with its buttons, so the words that matter sit above y 600 and left of x 940.

import { HALF_W as W, HALF_H as H } from './head.js';

export const APP_IMAGES = ['icon.png', 'listing-top.png', 'listing-full.png', 'shot1.jpg', 'shot2.jpg', 'shot3.jpg', 'shot4.jpg', 'shot5.jpg', 'shot6.jpg'];

export const BENEFITS = [
  'Read faster',
  'Remember what you read',
  'Fun games that train your brain',
  'Finish the books you buy',
  'Focus longer, scroll less',
  'Read more books this year',
  '7-day free trial',
];

const R = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3);
const backOut = (x) => { x = clamp01(x); const s = 1.9; return 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2); };
const IMPACT = 'Impact, "Haettenschweiler", "Arial Black", Inter';

function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function text(g, s, x, y, o = {}) {
  g.save();
  g.font = `${o.weight || 700} ${o.size || 40}px ${o.font || 'Inter'}`;
  g.textAlign = o.align || 'left'; g.textBaseline = o.base || 'alphabetic';
  if (o.maxW) { const m = g.measureText(s).width; if (m > o.maxW) { const k = o.maxW / m; g.translate(x, y); g.scale(k, k); x = 0; y = 0; } }
  if (o.shadow) { g.shadowColor = o.shadow; g.shadowBlur = o.blur ?? 18; }
  if (o.stroke) { g.lineJoin = 'round'; g.lineWidth = o.strokeW || 8; g.strokeStyle = o.stroke; g.strokeText(s, x, y); }
  g.fillStyle = o.color || '#fff'; g.fillText(s, x, y);
  g.restore();
}
/** Item i of a list that changes every `period` s; k = 0..1 through the current item. */
function cycle(t, list, period, offset = 0) { const u = Math.max(0, t - offset) / period; const i = Math.floor(u); return { item: list[i % list.length], i, k: u - i }; }
function inOut(k, a = 0.15, b = 0.85) { return k < a ? easeOut(k / a) : k > b ? 1 - easeOut((k - b) / (1 - b)) : 1; }

export function ctaLine(c) {
  return c.revealed ? `Comment "${c.word}" for the app link` : 'Comment the secret word at the end';
}
function ctaPill(g, c, x, y, o = {}) {
  if (c.noCta) return;
  const s = ctaLine(c);
  g.save();
  g.font = `800 ${o.size || 34}px Inter`;
  const w = Math.min(o.maxW || 860, g.measureText(s).width + 64), h = (o.size || 34) + 34;
  const pulse = 1 + 0.03 * Math.sin(c.t * 6);
  g.translate(x, y); g.scale(pulse, pulse);
  g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 20; g.shadowOffsetY = 6;
  rr(g, -w / 2, -h / 2, w, h, h / 2); g.fillStyle = o.bg || '#d9a441'; g.fill();
  g.shadowColor = 'transparent';
  g.lineWidth = 4; g.strokeStyle = o.ring || '#11161a'; g.stroke();
  g.restore();
  text(g, s, x, y + 2, { size: o.size || 34, weight: 800, color: o.color || '#11161a', align: 'center', base: 'middle', maxW: w - 50 });
}
function starfield(g, t, n, speed, dir = 1, seed = 0, color = '#fff') {
  for (let i = 0; i < n; i++) {
    const z = 0.3 + R(i + seed + 900) * 0.7;
    const x = R(i + seed) * W;
    const y = ((R(i + seed + 500) * H + dir * t * speed * z) % H + H) % H;
    const len = Math.max(1.5, speed * z * 0.06);
    g.strokeStyle = color; g.globalAlpha = 0.35 + 0.65 * z; g.lineWidth = 1 + z * 2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - dir * len); g.stroke();
  }
  g.globalAlpha = 1;
}
function burst(g, x, y, r, spikes, fill, stroke, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot); g.beginPath();
  for (let i = 0; i < spikes * 2; i++) { const a = (i / (spikes * 2)) * Math.PI * 2; const rad = i % 2 ? r * 0.72 : r; g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
  g.closePath(); g.fillStyle = fill; g.fill(); if (stroke) { g.lineWidth = 6; g.strokeStyle = stroke; g.stroke(); } g.restore();
}
function phone(g, img, x, y, w, h, scrollY = 0) {
  g.save();
  g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 40; g.shadowOffsetY = 14;
  rr(g, x - 14, y - 14, w + 28, h + 28, 58); g.fillStyle = '#0b0b0f'; g.fill();
  g.shadowColor = 'transparent';
  rr(g, x - 14, y - 14, w + 28, h + 28, 58); g.lineWidth = 3; g.strokeStyle = '#3b3b45'; g.stroke();
  rr(g, x, y, w, h, 44); g.clip();
  g.fillStyle = '#f2f2f7'; g.fillRect(x, y, w, h);
  if (img) { const ih = (img.height / img.width) * w; g.drawImage(img, x, y - scrollY, w, ih); }
  g.restore();
  rr(g, x + w / 2 - 55, y + 10, 110, 30, 15); g.fillStyle = '#0b0b0f'; g.fill();
}
function stars5(g, x, y, size, color = '#ffcc33') {
  for (let i = 0; i < 5; i++) {
    g.save(); g.translate(x + i * size * 1.15, y); g.beginPath();
    for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + (j * Math.PI) / 5; const r = j % 2 ? size * 0.22 : size * 0.5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fillStyle = color; g.fill(); g.restore();
  }
}
function skin(g) { g.fillStyle = '#d9a07c'; g.strokeStyle = '#7a4a33'; g.lineWidth = 4; }

// ─────────────────────────────── App Store ───────────────────────────────

const storePhone = {
  id: 'store-phone', group: 'App Store', name: 'App Store · phone', emoji: '📱',
  head: { x: 0.25, y: 1.0, size: 0.5 },
  draw(g, c) {
    const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#5a1a4f'); bg.addColorStop(1, '#22071f');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    text(g, 'R', 230, 860, { size: 900, weight: 700, font: '"Instrument Serif"', color: 'rgba(255,255,255,.05)', align: 'center' });
    for (let i = 0; i < 40; i++) { const y = ((R(i) * H - c.t * (20 + 40 * R(i + 9))) % H + H) % H; g.globalAlpha = 0.25 + 0.5 * R(i + 3); g.fillStyle = '#fff'; g.beginPath(); g.arc(R(i + 7) * W, y, 2 + 4 * R(i + 4), 0, 7); g.fill(); }
    g.globalAlpha = 1;
    // the phone, scrolling the real listing down to the screenshots and back
    const pw = 390, ph = 846, px = 520, py = 60;
    const img = c.img('listing-top.png');
    const maxScroll = img ? (img.height / img.width) * pw - ph : 0;
    const s = maxScroll * 0.45 * (0.5 - 0.5 * Math.cos(Math.max(0, c.t - 1.5) * 0.45));
    phone(g, img, px, py, pw, ph, s);
    // the "Get" tap: a ring pulsing over the top of the phone
    const k = (c.t % 2.4) / 2.4;
    g.strokeStyle = `rgba(255,214,102,${1 - k})`; g.lineWidth = 8;
    g.beginPath(); g.arc(px + pw * 0.27, py + 175 - s, 70 + 60 * k, 0, 7); g.stroke();
    // left column: name, stars, CTA
    const icon = c.img('icon.png');
    if (icon) { g.save(); rr(g, 40, 60, 120, 120, 28); g.clip(); g.drawImage(icon, 40, 60, 120, 120); g.restore(); }
    text(g, 'ReadMaxxing', 180, 112, { size: 50, weight: 800 });
    text(g, 'on the App Store', 182, 160, { size: 32, weight: 500, color: '#f3d7ef' });
    stars5(g, 62, 232, 40); text(g, '5.0', 290, 246, { size: 40, weight: 800, color: '#ffcc33' });
    const b = cycle(c.t, BENEFITS, 2.2);
    g.save(); g.globalAlpha = inOut(b.k); g.translate((1 - easeOut(b.k / 0.15)) * -60, 0);
    text(g, '✓ ' + b.item, 44, 320, { size: 38, weight: 700, maxW: 450 }); g.restore();
    // the arrow at the phone
    const ax = 455 + 14 * Math.sin(c.t * 5);
    g.fillStyle = '#ffd666'; g.beginPath(); g.moveTo(ax + 50, 250); g.lineTo(ax, 220); g.lineTo(ax, 235); g.lineTo(ax - 70, 235); g.lineTo(ax - 70, 265); g.lineTo(ax, 265); g.lineTo(ax, 280); g.closePath(); g.fill();
    ctaPill(g, c, 255, 400, { size: 24, maxW: 470 });
  },
};

const storeScroll = {
  id: 'store-scroll', group: 'App Store', name: 'App Store · full page', emoji: '🛍️',
  head: { x: 0.5, y: 1.0, size: 0.58 },
  draw(g, c) {
    g.fillStyle = '#f2f2f7'; g.fillRect(0, 0, W, H);
    const img = c.img('listing-full.png');
    if (img) {
      const ih = (img.height / img.width) * W;
      const span = Math.max(1, ih * 0.42 - H);
      const p = 0.5 - 0.5 * Math.cos(c.t * 0.18);
      g.drawImage(img, 0, -span * p, W, ih);
    }
    const sh = g.createLinearGradient(0, H * 0.45, 0, H); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(20,4,18,.75)');
    g.fillStyle = sh; g.fillRect(0, 0, W, H);
    rr(g, 40, 40, 520, 76, 38); g.fillStyle = 'rgba(17,22,26,.88)'; g.fill();
    text(g, 'Live on the App Store', 300, 90, { size: 34, weight: 800, align: 'center' });
    ctaPill(g, c, 500, 150, { size: 30 });
  },
};

const storeCarousel = {
  id: 'store-carousel', group: 'App Store', name: 'App Store · screenshots', emoji: '🎞️',
  head: { x: 0.5, y: 1.0, size: 0.46 },
  draw(g, c) {
    const bg = g.createRadialGradient(W / 2, H * 0.4, 50, W / 2, H * 0.4, W); bg.addColorStop(0, '#3d1238'); bg.addColorStop(1, '#0d0510');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const icon = c.img('icon.png');
    if (icon) { g.save(); rr(g, 40, 36, 96, 96, 22); g.clip(); g.drawImage(icon, 40, 36, 96, 96); g.restore(); }
    text(g, 'ReadMaxxing', 156, 80, { size: 44, weight: 800 });
    text(g, 'Read faster, remember more', 158, 120, { size: 28, weight: 500, color: '#f3d7ef' });
    stars5(g, 640, 76, 34); text(g, '5.0', 840, 88, { size: 34, weight: 800, color: '#ffcc33' });
    // conveyor of the six store screenshots
    const cw = 222, ch = 480, gap = 30, y = 215;
    const shots = [1, 2, 3, 4, 5, 6].map((n) => c.img(`shot${n}.jpg`));
    const total = shots.length * (cw + gap);
    const off = (c.t * 70) % total;
    for (let rep = -1; rep < 3; rep++) for (let i = 0; i < shots.length; i++) {
      const x = i * (cw + gap) + rep * total - off;
      if (x > W || x + cw < 0) continue;
      const mid = 1 - Math.min(1, Math.abs(x + cw / 2 - W / 2) / (W / 1.4));
      const sc = 0.9 + 0.12 * mid;
      g.save(); g.translate(x + cw / 2, y + ch / 2); g.scale(sc, sc);
      g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 30;
      rr(g, -cw / 2, -ch / 2, cw, ch, 30); g.fillStyle = '#000'; g.fill(); g.shadowColor = 'transparent'; g.clip();
      if (shots[i]) g.drawImage(shots[i], -cw / 2, -ch / 2, cw, ch);
      g.restore();
    }
    ctaPill(g, c, W / 2, 172, { size: 28 });
  },
};

// ─────────────────────────────── Funny ───────────────────────────────

const rocket = {
  id: 'rocket', group: 'Funny', name: 'Rocket head', emoji: '🚀',
  head: { x: 0.64, y: 0.5, size: 0.4 }, bob: { ax: 3, ay: 3, f: 9 },
  draw(g, c) {
    const bg = g.createRadialGradient(W * 0.6, H * 0.4, 30, W * 0.6, H * 0.4, W); bg.addColorStop(0, '#1b2a5c'); bg.addColorStop(1, '#03040c');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    starfield(g, c.t, 160, 900, 1, 0, '#cfe0ff');
    // planets drifting past, each a benefit
    const planets = [['PLANET FOCUS', '#e07a5f'], ['MEMORY MOON', '#c9c9d6'], ['SPEED STAR', '#f2cc8f'], ['BOOK BELT', '#81b29a']];
    planets.forEach(([name, col], i) => {
      const per = 7, ph = ((c.t + i * per / planets.length) % per) / per;
      const y = -160 + ph * (H + 320), x = 120 + (i % 2) * 210, r = 60 + 18 * (i % 3);
      g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 5; g.beginPath(); g.ellipse(x, y, r * 1.6, r * 0.35, -0.3, 0, 7); g.stroke();
      text(g, name, x, y + r + 40, { size: 26, weight: 800, align: 'center', color: '#fff', stroke: '#03040c', strokeW: 6 });
    });
    // the rocket under the neck: body, window, fins, flames
    const n = c.neck, sw = n.w * c.bodyScale, top = n.y - sw * 0.1, bh = sw * 1.9;
    const fl = 0.75 + 0.25 * Math.sin(c.t * 37) + 0.1 * Math.sin(c.t * 23);
    for (const [col, k] of [['#ff6b1a', 1], ['#ffd23f', 0.6], ['#fff6d5', 0.3]]) {
      g.fillStyle = col; g.beginPath(); g.moveTo(n.x - sw * 0.34 * k, top + bh); g.quadraticCurveTo(n.x, top + bh + sw * 1.3 * fl * k + 30, n.x + sw * 0.34 * k, top + bh); g.fill();
    }
    g.fillStyle = '#c0392b';
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(n.x + s * sw * 0.45, top + bh * 0.55); g.lineTo(n.x + s * sw * 0.85, top + bh * 1.02); g.lineTo(n.x + s * sw * 0.45, top + bh * 0.92); g.fill(); }
    const body = g.createLinearGradient(n.x - sw / 2, 0, n.x + sw / 2, 0); body.addColorStop(0, '#9aa3ad'); body.addColorStop(0.45, '#ffffff'); body.addColorStop(1, '#8a929c');
    rr(g, n.x - sw / 2, top, sw, bh, [sw * 0.25, sw * 0.25, sw * 0.12, sw * 0.12]); g.fillStyle = body; g.fill(); g.lineWidth = 5; g.strokeStyle = '#2b2f36'; g.stroke();
    g.fillStyle = '#c0392b'; g.fillRect(n.x - sw / 2 + 3, top + bh * 0.78, sw - 6, bh * 0.08);
    g.beginPath(); g.arc(n.x, top + bh * 0.42, sw * 0.2, 0, 7); g.fillStyle = '#4a1240'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#d9a441'; g.stroke();
    text(g, 'R', n.x, top + bh * 0.42 + sw * 0.09, { size: sw * 0.26, font: '"Instrument Serif"', weight: 400, align: 'center' });
    text(g, 'READING AT', 520, 90, { size: 54, font: IMPACT, weight: 400, color: '#fff', stroke: '#03040c' });
    text(g, 'LIGHT SPEED', 520, 160, { size: 74, font: IMPACT, weight: 400, color: '#ffd23f', stroke: '#03040c' });
    const b = cycle(c.t, BENEFITS, 2.4);
    g.save(); g.globalAlpha = inOut(b.k);
    rr(g, 28, 524, 600, 50, 10); g.fillStyle = 'rgba(3,4,12,.85)'; g.fill();
    text(g, 'MISSION: ' + b.item.toUpperCase(), 40, 560, { size: 30, font: '"JetBrains Mono"', color: '#7CFFB2', maxW: 560 }); g.restore();
    ctaPill(g, c, 330, 620, { size: 26, maxW: 600, bg: '#ffd23f' });
  },
};

const gym = {
  id: 'gym', group: 'Funny', name: 'Brain day at the gym', emoji: '💪',
  head: { x: 0.5, y: 0.42, size: 0.32 },
  draw(g, c) {
    g.fillStyle = '#2a2a2e'; g.fillRect(0, 0, W, H);
    for (let r = 0; r < 14; r++) for (let k = 0; k < 10; k++) { g.fillStyle = (r + k) % 3 ? '#34343a' : '#303036'; g.fillRect(k * 120 - (r % 2) * 60, r * 52, 116, 48); }
    g.fillStyle = '#111'; g.fillRect(0, 700, W, 260);
    rr(g, 60, 26, 960, 110, 16); g.fillStyle = '#c0262d'; g.fill();
    text(g, 'BRAIN DAY', W / 2, 108, { size: 92, font: IMPACT, weight: 400, align: 'center', color: '#fff', stroke: '#5a0c10', strokeW: 6 });
    rr(g, 40, 150, 300, 50, 8); g.fillStyle = '#f2e6c9'; g.fill();
    text(g, 'NO PAGES, NO GAINS', 190, 187, { size: 32, font: IMPACT, weight: 400, align: 'center', color: '#11161a' });
    // the giant body: traps, delts, double-biceps pose that pumps
    const n = c.neck, sw = n.w * c.bodyScale, pump = 0.5 + 0.5 * Math.sin(c.t * Math.PI * 1.6);
    const top = n.y - sw * 0.08;
    skin(g);
    for (const s of [-1, 1]) {
      const sx = n.x + s * sw * 1.05, sy = top + sw * 0.25;
      g.beginPath(); g.ellipse(n.x + s * sw * 1.55, sy - sw * 0.05, sw * (0.5 + 0.08 * pump), sw * (0.3 + 0.06 * pump), 0, 0, 7); g.fill(); g.stroke();
      g.beginPath(); g.roundRect(n.x + s * sw * 1.95 - sw * 0.17, sy - sw * 0.95, sw * 0.34, sw * 0.95, sw * 0.17); g.fill(); g.stroke();
      g.beginPath(); g.arc(n.x + s * sw * 1.95, sy - sw * 1.0, sw * 0.24, 0, 7); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(sx, sy, sw * 0.55, sw * 0.45, 0, 0, 7); g.fill(); g.stroke();
    }
    g.beginPath(); g.moveTo(n.x - sw * 1.2, top + sw * 0.25); g.quadraticCurveTo(n.x, top - sw * 0.15, n.x + sw * 1.2, top + sw * 0.25);
    g.lineTo(n.x + sw * 0.85, top + sw * 2.4); g.lineTo(n.x - sw * 0.85, top + sw * 2.4); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#11161a'; g.beginPath(); g.moveTo(n.x - sw * 0.75, top + sw * 0.45); g.lineTo(n.x - sw * 0.35, top + sw * 0.2); g.lineTo(n.x + sw * 0.35, top + sw * 0.2); g.lineTo(n.x + sw * 0.75, top + sw * 0.45); g.lineTo(n.x + sw * 0.8, top + sw * 2.4); g.lineTo(n.x - sw * 0.8, top + sw * 2.4); g.closePath(); g.fill();
    text(g, 'READMAXXING', n.x, top + sw * 0.95, { size: sw * 0.2, font: IMPACT, weight: 400, align: 'center', color: '#d9a441', maxW: sw * 1.4 });
    // rep counter and benefit plates
    const reps = Math.floor(c.t * 0.8);
    rr(g, 40, 220, 220, 130, 14); g.fillStyle = '#000'; g.fill();
    text(g, 'REPS', 150, 260, { size: 26, font: '"JetBrains Mono"', align: 'center', color: '#ff4d4d' });
    text(g, String(reps).padStart(3, '0'), 150, 330, { size: 64, font: '"JetBrains Mono"', align: 'center', color: '#ff4d4d', shadow: '#ff0000', blur: 14 });
    const b = cycle(c.t, ['FOCUS', 'MEMORY', 'SPEED', 'BRAIN GAMES'], 1.8);
    const px = 840 + (1 - easeOut(b.k / 0.2)) * 400;
    g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(px, 450, 100, 0, 7); g.fill(); g.lineWidth = 8; g.strokeStyle = '#555'; g.stroke();
    g.fillStyle = '#444'; g.beginPath(); g.arc(px, 450, 20, 0, 7); g.fill();
    text(g, b.item, px, 420, { size: 30, font: IMPACT, weight: 400, align: 'center', color: '#fff', maxW: 170 });
    text(g, '45 LB', px, 500, { size: 24, font: IMPACT, weight: 400, align: 'center', color: '#d9a441' });
    ctaPill(g, c, 420, 620, { size: 26, maxW: 700 });
  },
};

const popBook = {
  id: 'book', group: 'Funny', name: 'Popping out of a book', emoji: '📖',
  head: { x: 0.5, y: 0.7, size: 0.42 },
  draw(g, c) {
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#3a2414'); bg.addColorStop(1, '#170d06');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    for (let r = 0; r < 3; r++) {
      let x = 0, k = r * 50;
      while (x < W) { const w = 24 + R(k) * 34, h = 150 + R(k + 7) * 70; g.fillStyle = `hsl(${R(k + 3) * 360},${35 + R(k + 5) * 30}%,${22 + R(k + 9) * 18}%)`; g.fillRect(x, r * 230 + 230 - h, w - 3, h); x += w; k++; }
      g.fillStyle = '#5c3a1e'; g.fillRect(0, r * 230 + 230, W, 18);
    }
    g.fillStyle = 'rgba(10,5,2,.55)'; g.fillRect(0, 0, W, H);
    const lamp = g.createRadialGradient(W / 2, 620, 20, W / 2, 620, 600); lamp.addColorStop(0, 'rgba(255,200,120,.45)'); lamp.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = lamp; g.fillRect(0, 0, W, H);
    // the open book (its spine at the neck)
    const n = c.neck, bw = Math.max(700, n.w * c.bodyScale * 3.6), by = n.y - 30;
    g.fillStyle = '#6b1d1d'; rr(g, n.x - bw / 2 - 20, by + 10, bw + 40, 320, 18); g.fill();
    for (const s of [-1, 1]) {
      g.fillStyle = '#f4ead2'; g.beginPath(); g.moveTo(n.x, by + 30); g.quadraticCurveTo(n.x + s * bw * 0.25, by - 30, n.x + s * bw / 2, by); g.lineTo(n.x + s * bw / 2, by + 300); g.quadraticCurveTo(n.x + s * bw * 0.25, by + 270, n.x, by + 320); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(17,22,26,.25)'; g.lineWidth = 3;
      for (let l = 0; l < 7; l++) { const yy = by + 60 + l * 34; g.beginPath(); g.moveTo(n.x + s * 50, yy); g.lineTo(n.x + s * (bw / 2 - 40), yy - 10); g.stroke(); }
    }
    // a page flipping every 1.4 s
    const fk = (c.t % 1.4) / 1.4, ang = Math.cos(fk * Math.PI);
    g.fillStyle = `rgba(250,244,226,${0.95})`; g.beginPath(); g.moveTo(n.x, by + 30); g.lineTo(n.x + ang * bw / 2, by - 20 * Math.sin(fk * Math.PI)); g.lineTo(n.x + ang * bw / 2, by + 300 - 20 * Math.sin(fk * Math.PI)); g.lineTo(n.x, by + 320); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 2; g.stroke();
    // words flying out of the pages
    const words = ['FOCUS', 'MEMORY', 'SPEED', 'IDEAS', 'BOOKS', 'BRAIN', 'WOW', 'GAMES', 'READ', 'MORE'];
    for (let i = 0; i < 14; i++) {
      const per = 3.2, k = ((c.t + i * per / 14) % per) / per, a = -Math.PI / 2 + (R(i) - 0.5) * 2.4;
      const d = easeOut(k) * (380 + R(i + 4) * 200);
      const x = n.x + Math.cos(a) * d * 1.3, y = by + 20 + Math.sin(a) * d;
      g.save(); g.globalAlpha = k < 0.8 ? 1 : (1 - k) / 0.2; g.translate(x, y); g.rotate((R(i + 8) - 0.5) * 1.2 * k);
      text(g, words[i % words.length], 0, 0, { size: 28 + 30 * k, font: IMPACT, weight: 400, align: 'center', color: '#ffe9a8', stroke: '#3a2414', strokeW: 5 }); g.restore();
    }
    text(g, 'I LIVE IN BOOKS NOW', W / 2, 96, { size: 70, font: IMPACT, weight: 400, align: 'center', color: '#fff', stroke: '#170d06' });
    const b = cycle(c.t, BENEFITS, 2.4);
    g.save(); g.globalAlpha = inOut(b.k); text(g, b.item, W / 2, 156, { size: 40, weight: 800, align: 'center', color: '#ffd666', maxW: 900 }); g.restore();
    ctaPill(g, c, W / 2, 222, { size: 28 });
  },
};

const worm = {
  id: 'worm', group: 'Funny', name: 'Bookworm', emoji: '🐛',
  head: { x: 0.66, y: 0.5, size: 0.36 }, bob: { ax: 0, ay: 10, f: 2.2 },
  draw(g, c) {
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#8fd3ff'); bg.addColorStop(1, '#dff3ff');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 4; i++) { const x = ((i * 330 - c.t * 25) % (W + 300) + W + 300) % (W + 300) - 150; g.fillStyle = 'rgba(255,255,255,.9)'; for (const [dx, dy, r] of [[0, 0, 50], [50, -20, 60], [110, 0, 48]]) { g.beginPath(); g.arc(x + dx, 120 + (i % 2) * 70 + dy, r, 0, 7); g.fill(); } }
    // a stack of giant books
    const cols = ['#c0392b', '#2e86de', '#27ae60', '#f39c12', '#8e44ad', '#16a085'];
    for (let i = 0; i < 6; i++) { const h = 70, y = H - (i + 1) * h, w = 1000 - i * 70 + (i % 2) * 40; g.fillStyle = cols[i]; rr(g, W / 2 - w / 2 + (i % 2 ? 20 : -20), y, w, h - 6, 8); g.fill(); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(W / 2 - w / 2 + 40, y + 12, w * 0.4, 8); }
    // the worm's body: segments on a wave from the books up to the neck
    const n = c.neck, sw = n.w * c.bodyScale, segs = 9;
    for (let i = segs; i >= 1; i--) {
      const k = i / segs;
      const x = n.x - k * sw * 3.2 + Math.sin(c.t * 4 - i * 0.8) * sw * 0.12;
      const y = n.y + sw * 0.25 + Math.sin(k * Math.PI) * sw * 0.9 + Math.cos(c.t * 4 - i * 0.8) * sw * 0.08;
      const r = sw * (0.42 - k * 0.12);
      g.fillStyle = i % 2 ? '#7ed957' : '#5cbf3a'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.lineWidth = 4; g.strokeStyle = '#2f7a1c'; g.stroke();
    }
    g.fillStyle = '#7ed957'; g.beginPath(); g.ellipse(n.x, n.y + sw * 0.15, sw * 0.5, sw * 0.42, 0, 0, 7); g.fill(); g.strokeStyle = '#2f7a1c'; g.lineWidth = 4; g.stroke();
    text(g, 'BOOKWORM', 40, 100, { size: 92, font: IMPACT, weight: 400, color: '#7ed957', stroke: '#1d4d10' });
    text(g, '(the fast kind)', 46, 150, { size: 40, weight: 800, color: '#1d4d10' });
    // apples falling with benefits
    const b = cycle(c.t, BENEFITS, 2.4);
    const ay = 190 + easeOut(b.k / 0.3) * 170;
    g.save(); g.globalAlpha = inOut(b.k);
    g.fillStyle = '#e63946'; g.beginPath(); g.arc(120, ay + 60, 46, 0, 7); g.fill(); g.fillStyle = '#2f7a1c'; g.fillRect(117, ay, 6, 20);
    text(g, b.item, 186, ay + 74, { size: 38, weight: 800, color: '#11161a', maxW: 400 }); g.restore();
    ctaPill(g, c, 360, 600, { size: 26, maxW: 640, bg: '#7ed957' });
  },
};

const hero = {
  id: 'hero', group: 'Funny', name: 'Superhero speed reader', emoji: '🦸',
  head: { x: 0.42, y: 0.5, size: 0.36 }, bob: { ax: 0, ay: 12, f: 1.4 },
  draw(g, c) {
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#3a7bd5'); bg.addColorStop(1, '#a6d8ff');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 30; i++) { const y = R(i) * H, x = ((R(i + 3) * W - c.t * (900 + R(i) * 900)) % (W + 400) + W + 400) % (W + 400) - 200; g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2 + R(i + 1) * 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 120 + R(i + 2) * 200, y); g.stroke(); }
    let x = -((c.t * 300) % 140);
    for (let k = 0; x < W; k++) { const kk = k + Math.floor(c.t * 300 / 140); const w = 90 + R(kk) * 60, h = 120 + R(kk + 5) * 200; g.fillStyle = '#28427a'; g.fillRect(x, H - h, w, h); g.fillStyle = '#ffe28a'; for (let wy = H - h + 16; wy < H - 10; wy += 34) for (let wx = x + 12; wx < x + w - 14; wx += 26) if (R(wx * 3 + wy) > 0.45) g.fillRect(wx, wy, 12, 16); x += w + 10; }
    const n = c.neck, sw = n.w * c.bodyScale, top = n.y - sw * 0.08;
    // cape streaming left
    g.fillStyle = '#d62828'; g.beginPath(); g.moveTo(n.x - sw * 0.45, top + sw * 0.1);
    for (let i = 0; i <= 10; i++) { const k = i / 10; g.lineTo(n.x - sw * 0.45 - k * sw * 2.6, top + sw * 0.1 + k * sw * 0.9 + Math.sin(c.t * 10 - k * 5) * sw * 0.12 * k); }
    for (let i = 10; i >= 0; i--) { const k = i / 10; g.lineTo(n.x - sw * 0.2 - k * sw * 2.4, top + sw * 1.5 + k * sw * 0.5 + Math.sin(c.t * 10 - k * 5 + 1) * sw * 0.15 * k); }
    g.closePath(); g.fill();
    // suit, belt, emblem, fist forward
    g.fillStyle = '#1d4ed8'; g.strokeStyle = '#0b1f5c'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(n.x - sw * 0.6, top + sw * 0.15); g.quadraticCurveTo(n.x, top - sw * 0.1, n.x + sw * 0.6, top + sw * 0.15); g.lineTo(n.x + sw * 0.45, top + sw * 1.6); g.lineTo(n.x - sw * 0.45, top + sw * 1.6); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.roundRect(n.x + sw * 0.4, top + sw * 0.2, sw * 1.3, sw * 0.32, sw * 0.16); g.fill(); g.stroke();
    skin(g); g.fillStyle = '#d62828'; g.beginPath(); g.arc(n.x + sw * 1.75, top + sw * 0.36, sw * 0.22, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#ffd23f'; g.fillRect(n.x - sw * 0.47, top + sw * 1.3, sw * 0.94, sw * 0.14);
    g.beginPath(); g.moveTo(n.x, top + sw * 0.35); g.lineTo(n.x + sw * 0.3, top + sw * 0.6); g.lineTo(n.x, top + sw * 1.0); g.lineTo(n.x - sw * 0.3, top + sw * 0.6); g.closePath(); g.fillStyle = '#ffd23f'; g.fill(); g.strokeStyle = '#d62828'; g.stroke();
    text(g, 'R', n.x, top + sw * 0.75, { size: sw * 0.36, font: IMPACT, weight: 400, align: 'center', color: '#d62828' });
    text(g, 'SPEED READER', 40, 96, { size: 84, font: IMPACT, weight: 400, color: '#ffd23f', stroke: '#11161a', strokeW: 10 });
    text(g, 'faster than a speeding paragraph', 44, 146, { size: 34, weight: 800, color: '#11161a' });
    const pops = [['KAPOW!', 'Read faster'], ['ZING!', 'Remember more'], ['BAM!', 'Finish the book'], ['WHOOSH!', 'Brain games'], ['BOOM!', '7-day free trial']];
    const b = cycle(c.t, pops, 1.9);
    const s = backOut(b.k / 0.25) * (b.k > 0.85 ? 1 - (b.k - 0.85) / 0.15 : 1);
    g.save(); g.translate(820, 360); g.scale(s, s);
    burst(g, 0, 0, 160, 12, '#ffd23f', '#11161a', b.i * 0.3);
    text(g, b.item[0], 0, -10, { size: 56, font: IMPACT, weight: 400, align: 'center', color: '#d62828', stroke: '#11161a', strokeW: 6 });
    text(g, b.item[1], 0, 44, { size: 28, weight: 800, align: 'center', color: '#11161a', maxW: 220 }); g.restore();
    ctaPill(g, c, 250, 575, { size: 24, maxW: 470 });
  },
};

const race = {
  id: 'race', group: 'Funny', name: 'Race car', emoji: '🏎️',
  head: { x: 0.5, y: 0.58, size: 0.32 }, bob: { ax: 2, ay: 2, f: 13 },
  draw(g, c) {
    const hz = 300;
    const sky = g.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, '#ff7e5f'); sky.addColorStop(1, '#feb47b');
    g.fillStyle = sky; g.fillRect(0, 0, W, hz);
    g.fillStyle = '#3a7d44'; g.fillRect(0, hz, W, H - hz);
    g.fillStyle = '#3b3b40'; g.beginPath(); g.moveTo(W / 2 - 40, hz); g.lineTo(W / 2 + 40, hz); g.lineTo(W + 300, H); g.lineTo(-300, H); g.closePath(); g.fill();
    for (let i = 0; i < 12; i++) {
      const z = ((i / 12 + c.t * 1.6) % 1), p = z * z;
      const y = hz + p * (H - hz), w = 4 + p * 26, h = 6 + p * 70;
      g.fillStyle = '#fff'; g.fillRect(W / 2 - w / 2, y, w, h);
      for (const s of [-1, 1]) { g.fillStyle = i % 2 ? '#d62828' : '#fff'; g.fillRect(W / 2 + s * (40 + p * (W / 2 + 260)) - w, y, w * 2, h * 0.6); }
    }
    // billboards rushing past with the benefits
    const b = cycle(c.t, BENEFITS, 1.6);
    const p = Math.pow(b.k, 2.2), side = b.i % 2 ? 1 : -1;
    const bx = W / 2 + side * (80 + p * 700), by = hz - 30 - p * 200, bs = 0.25 + p * 1.6;
    g.save(); g.translate(bx, by); g.scale(bs, bs);
    g.fillStyle = '#555'; g.fillRect(-8, 0, 16, 160);
    rr(g, -170, -90, 340, 110, 10); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#11161a'; g.stroke();
    text(g, b.item, 0, -24, { size: 34, weight: 800, align: 'center', color: '#11161a', maxW: 310 }); g.restore();
    // the car under the neck
    const n = c.neck, sw = n.w * c.bodyScale, top = n.y - sw * 0.1;
    for (const s of [-1, 1]) {
      const wx = n.x + s * sw * 1.55, wy = top + sw * 0.85;
      g.fillStyle = '#111'; rr(g, wx - sw * 0.38, wy - sw * 0.45, sw * 0.76, sw * 0.9, sw * 0.18); g.fill();
      g.strokeStyle = '#666'; g.lineWidth = 5;
      for (let k = 0; k < 3; k++) { const yy = wy - sw * 0.4 + (((c.t * 6 + k / 3) % 1) * sw * 0.8); g.beginPath(); g.moveTo(wx - sw * 0.3, yy); g.lineTo(wx + sw * 0.3, yy); g.stroke(); }
    }
    g.fillStyle = '#d62828'; g.strokeStyle = '#5a0c10'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(n.x - sw * 1.1, top + sw * 0.4); g.quadraticCurveTo(n.x, top - sw * 0.3, n.x + sw * 1.1, top + sw * 0.4); g.lineTo(n.x + sw * 1.25, top + sw * 1.25); g.lineTo(n.x - sw * 1.25, top + sw * 1.25); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#11161a'; g.fillRect(n.x - sw * 1.9, top + sw * 1.2, sw * 3.8, sw * 0.18);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(n.x, top + sw * 0.8, sw * 0.24, 0, 7); g.fill();
    text(g, String(c.wpm), n.x, top + sw * 0.88, { size: sw * 0.2, font: IMPACT, weight: 400, align: 'center', color: '#11161a' });
    // speedometer in WPM, climbing to the test's pace
    const cx = 150, cy = 170, r = 110, v = c.wpm * easeOut(c.t / 3) + Math.sin(c.t * 17) * 6;
    g.fillStyle = 'rgba(17,22,26,.9)'; g.beginPath(); g.arc(cx, cy, r + 14, 0, 7); g.fill();
    for (let i = 0; i <= 10; i++) { const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5; g.strokeStyle = i > 7 ? '#ff4d4d' : '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.stroke(); }
    const a = Math.PI * 0.75 + Math.min(1, v / 1000) * Math.PI * 1.5;
    g.strokeStyle = '#ffd23f'; g.lineWidth = 6; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * r * 0.85, cy + Math.sin(a) * r * 0.85); g.stroke();
    text(g, `${Math.max(0, Math.round(v))}`, cx, cy + 62, { size: 38, font: '"JetBrains Mono"', align: 'center', color: '#fff' });
    text(g, 'WPM', cx, cy + 92, { size: 20, font: '"JetBrains Mono"', align: 'center', color: '#ffd23f' });
    text(g, `0 → ${c.wpm} WPM`, 310, 130, { size: 76, font: IMPACT, weight: 400, color: '#fff', stroke: '#11161a', strokeW: 10 });
    text(g, 'no speed limit on reading', 314, 180, { size: 32, weight: 800, color: '#11161a' });
    ctaPill(g, c, 440, 860 - 260, { size: 26, maxW: 720 });
  },
};

// The newsroom: soft-focus studio (cached once, blurred like a long lens), a video wall with the
// literacy stat, an anchor desk, a suited body whose hands rest on the desk with fingers that tap a
// little, a blinking LIVE dot, the BREAKING banner sliding in, and a ticker running left to right.
let newsroomPlate = null;
function newsroomBack() {
  if (newsroomPlate || typeof document === 'undefined') return newsroomPlate;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#06132b'); bg.addColorStop(0.6, '#0b2350'); bg.addColorStop(1, '#040a18');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // the floor of desks and monitors far behind, out of focus
  g.filter = 'blur(7px)';
  for (let i = 0; i < 16; i++) {
    const x = R(i) * W, y = 300 + R(i + 40) * 160, w = 70 + R(i + 7) * 90, h = w * 0.6;
    g.fillStyle = `hsla(${200 + R(i + 3) * 30},70%,${35 + R(i + 9) * 25}%,.85)`; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x - 10, y + h, w + 20, 40);
  }
  for (let i = 0; i < 40; i++) { const r = 6 + R(i + 77) * 22; g.fillStyle = `rgba(${150 + R(i) * 100},${190 + R(i + 1) * 60},255,${0.25 + R(i + 5) * 0.35})`; g.beginPath(); g.arc(R(i + 60) * W, 40 + R(i + 61) * 300, r, 0, 7); g.fill(); }
  g.filter = 'none';
  // studio light beams
  for (let i = 0; i < 5; i++) { const x = 120 + i * 220; const lg = g.createLinearGradient(x, 0, x, 520); lg.addColorStop(0, 'rgba(160,200,255,.22)'); lg.addColorStop(1, 'rgba(160,200,255,0)'); g.fillStyle = lg; g.beginPath(); g.moveTo(x - 20, 0); g.lineTo(x + 20, 0); g.lineTo(x + 140, 520); g.lineTo(x - 140, 520); g.closePath(); g.fill(); }
  // glossy floor
  const fl = g.createLinearGradient(0, 470, 0, H); fl.addColorStop(0, 'rgba(20,50,110,.0)'); fl.addColorStop(1, 'rgba(2,6,14,.9)');
  g.fillStyle = fl; g.fillRect(0, 470, W, H - 470);
  // vignette
  const vg = g.createRadialGradient(W / 2, H * 0.45, 200, W / 2, H * 0.45, 800); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  newsroomPlate = c;
  return c;
}
function hand(g, x, y, s, side, t, seed) {
  // a hand resting on the desk, palm down, fingers toward the centre; each finger lifts a little now and then
  g.save(); g.translate(x, y); g.scale(side * s, s);
  const skinG = g.createLinearGradient(0, -30, 0, 30); skinG.addColorStop(0, '#e2ad8a'); skinG.addColorStop(1, '#b97f5e');
  g.fillStyle = skinG; g.strokeStyle = 'rgba(90,50,30,.55)'; g.lineWidth = 2;
  g.beginPath(); g.ellipse(0, 0, 46, 30, 0, 0, 7); g.fill(); g.stroke();
  for (let f = 0; f < 4; f++) {
    const lift = Math.max(0, Math.sin(t * 2.2 + seed + f * 1.3)) ** 6 * 7;
    const fy = -21 + f * 14;
    g.beginPath(); g.roundRect(30, fy - 6 - lift * 0.4, 42 - f * 4, 13, 6.5); g.fill(); g.stroke();
  }
  g.beginPath(); g.roundRect(-6, -40, 34, 15, 7.5); g.fill(); g.stroke(); // thumb
  g.restore();
}
const news = {
  id: 'news', group: 'Funny', name: 'Breaking news', emoji: '📺',
  head: { x: 0.4, y: 0.5, size: 0.31 },
  noHead: true, // David, Dec 11: the anchor in his suit, but no head (no cut-out or clip, page or export)
  draw(g, c) {
    const plate = newsroomBack();
    if (plate) g.drawImage(plate, 0, 0); else { g.fillStyle = '#0b2350'; g.fillRect(0, 0, W, H); }
    // the video wall: 54%, still (David, Dec 11: nothing moves here but the ticker)
    const wx = 640, wy = 190, ww = 410, wh = 290;
    g.save();
    g.shadowColor = 'rgba(80,150,255,.6)'; g.shadowBlur = 40;
    g.fillStyle = '#0a1630'; g.beginPath(); g.roundRect(wx, wy, ww, wh, 10); g.fill(); g.restore();
    const wg = g.createLinearGradient(wx, wy, wx + ww, wy + wh); wg.addColorStop(0, '#12306b'); wg.addColorStop(1, '#0a1a3d');
    g.fillStyle = wg; g.beginPath(); g.roundRect(wx + 6, wy + 6, ww - 12, wh - 12, 8); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 1; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(wx + (ww / 4) * k, wy + 6); g.lineTo(wx + (ww / 4) * k, wy + wh - 6); g.stroke(); }
    // a still map of the US, about half of it red (David, Dec 11: no text in the box, it repeats the headline)
    {
      // contiguous US outline, lon/lat, then the Lake Michigan hole; Albers equal-area (29.5/45.5, center -96/37.5)
      const US = [[-124.7,48.4],[-123.3,49],[-95.15,49],[-95.15,49.38],[-94.8,49.3],[-94.6,48.7],[-93.2,48.6],[-92,48.3],[-90,48.1],[-89.6,48],[-92.1,46.7],[-90.4,46.6],[-88.4,46.9],[-87.9,47.4],[-87.3,46.5],[-86.5,46.5],[-85,46.75],[-84.5,46.45],[-84.1,46.2],[-84.7,45.8],[-84.1,45.4],[-83.4,45.1],[-83.5,44.2],[-83.9,43.9],[-82.9,44.05],[-82.4,43],[-83.1,42.3],[-83.5,41.7],[-81.7,41.5],[-80.1,42.1],[-78.9,42.9],[-79,43.3],[-77.6,43.3],[-76.5,43.5],[-76.2,44.2],[-74.7,45],[-71.5,45],[-71.1,45.3],[-70.3,45.9],[-70,46.7],[-69.2,47.45],[-68.3,47.35],[-67.8,47.1],[-67.8,45.7],[-67.1,45.1],[-67,44.8],[-68.8,44.4],[-69.8,43.8],[-70.7,43.1],[-70.8,42.6],[-71,42.3],[-70.5,41.8],[-70,42.05],[-69.95,41.65],[-70.5,41.55],[-71.4,41.45],[-72.9,41.25],[-73.7,40.9],[-74,40.6],[-74,40.4],[-74.1,39.9],[-74.9,38.95],[-75.1,38.8],[-75.05,38.45],[-75.6,37.5],[-76,37.1],[-76,36.9],[-75.5,35.6],[-75.5,35.25],[-76.5,34.7],[-77.9,33.9],[-79.2,33.2],[-79.9,32.7],[-81,32],[-81.4,30.7],[-81.3,29.9],[-80.6,28.4],[-80,26.7],[-80.1,25.8],[-80.4,25.2],[-81.1,25.1],[-81.7,25.9],[-82.2,26.7],[-82.7,27.7],[-82.8,28.9],[-83.7,29.9],[-84.4,29.9],[-85.3,29.7],[-86.5,30.4],[-88,30.6],[-89,30.4],[-89.6,30.2],[-89.2,29.0],[-90.1,29.1],[-91.3,29.3],[-92.3,29.6],[-93.8,29.7],[-94.8,29.3],[-96.4,28.4],[-97.2,27.6],[-97.15,25.95],[-98.5,26.2],[-99.5,27.5],[-100.3,28.6],[-101.4,29.8],[-102.4,29.8],[-103,29],[-104.5,29.6],[-106.5,31.8],[-108.2,31.8],[-108.2,31.33],[-111.1,31.33],[-114.8,32.5],[-114.7,32.7],[-117.1,32.5],[-117.3,33.1],[-118.4,33.8],[-119.2,34.1],[-120.6,34.5],[-120.9,35.4],[-121.9,36.5],[-122.5,37.5],[-123,38],[-123.7,39],[-124.4,40.4],[-124.2,41.8],[-124.5,42.8],[-124,46.2],[-124.2,47.2]];
      const LM = [[-87.8,41.7],[-87.2,41.65],[-86.6,42.2],[-86.2,43],[-86.5,44],[-86,44.9],[-85,45.8],[-86.5,45.8],[-87.6,44.7],[-87.9,43]];
      const rad = Math.PI / 180, p1 = 29.5 * rad, p2 = 45.5 * rad, l0 = -96 * rad, f0 = 37.5 * rad;
      const nn = (Math.sin(p1) + Math.sin(p2)) / 2, C = Math.cos(p1) ** 2 + 2 * nn * Math.sin(p1), r0 = Math.sqrt(C - 2 * nn * Math.sin(f0)) / nn;
      const proj = ([lo, la]) => { const r = Math.sqrt(C - 2 * nn * Math.sin(la * rad)) / nn, th = nn * (lo * rad - l0); return [r * Math.sin(th), -(r0 - r * Math.cos(th))]; };
      const pu = US.map(proj), pl = LM.map(proj);
      const xs = pu.map(q => q[0]), ys = pu.map(q => q[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const pad = 26, bw = ww - 2 * pad, bh = wh - 2 * pad, k = Math.min(bw / (x1 - x0), bh / (y1 - y0));
      const ox = wx + pad + (bw - (x1 - x0) * k) / 2, oy = wy + pad + (bh - (y1 - y0) * k) / 2;
      const map = new Path2D();
      for (const ring of [pu, pl]) ring.forEach((q, i) => { const X = ox + (q[0] - x0) * k, Y = oy + (q[1] - y0) * k; if (i) map.lineTo(X, Y); else map.moveTo(X, Y); });
      map.closePath();
      const mx0 = ox, mw = (x1 - x0) * k, split = mx0 + mw * 0.54;
      g.save(); g.clip(map, 'evenodd');
      g.fillStyle = '#ff5a4e'; g.fillRect(mx0 - 2, wy, split - mx0 + 2, wh);
      g.fillStyle = '#3a5684'; g.fillRect(split, wy, mx0 + mw - split + 2, wh);
      g.restore();
      g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; g.beginPath(); g.moveTo(split, oy - 10); g.lineTo(split, oy + (y1 - y0) * k + 10); g.stroke();
      g.save(); g.strokeStyle = 'rgba(220,235,255,.85)'; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke(map); g.restore();
    }
    // the anchor: suit, shirt, tie, arms down to the desk (no head on top: noHead)
    const n = c.neck, sw = n.w * c.bodyScale * 1.05, top = n.y - sw * 0.08;
    const deskY = n.y + sw * 1.0;
    const suit = g.createLinearGradient(n.x - sw, 0, n.x + sw, 0); suit.addColorStop(0, '#0f1626'); suit.addColorStop(0.5, '#1f2a44'); suit.addColorStop(1, '#0d1322');
    for (const sd of [-1, 1]) {
      // upper arm from the shoulder to the elbow at the desk
      g.fillStyle = suit; g.beginPath();
      g.moveTo(n.x + sd * sw * 0.85, top + sw * 0.25); g.quadraticCurveTo(n.x + sd * sw * 1.25, top + sw * 0.6, n.x + sd * sw * 1.2, deskY + 10);
      g.lineTo(n.x + sd * sw * 0.78, deskY + 10); g.quadraticCurveTo(n.x + sd * sw * 0.8, top + sw * 0.7, n.x + sd * sw * 0.6, top + sw * 0.4); g.closePath(); g.fill();
    }
    g.fillStyle = '#f4f6fa'; g.beginPath(); g.moveTo(n.x - sw * 0.24, top); g.lineTo(n.x + sw * 0.24, top); g.lineTo(n.x, top + sw * 0.95); g.closePath(); g.fill();
    g.fillStyle = suit;
    for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(n.x + sd * sw * 0.2, top); g.quadraticCurveTo(n.x + sd * sw * 0.88, top + sw * 0.03, n.x + sd * sw * 1.0, top + sw * 0.42); g.lineTo(n.x + sd * sw * 0.9, deskY + 20); g.lineTo(n.x, deskY + 20); g.lineTo(n.x, top + sw * 0.95); g.closePath(); g.fill(); }
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 3; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(n.x + sd * sw * 0.2, top + 4); g.lineTo(n.x + sd * sw * 0.05, top + sw * 0.85); g.stroke(); }
    // seams: where the sleeves meet the jacket, and a rim of studio light on the shoulders
    g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 4;
    for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(n.x + sd * sw * 0.78, top + sw * 0.3); g.quadraticCurveTo(n.x + sd * sw * 0.82, top + sw * 0.8, n.x + sd * sw * 0.8, deskY + 8); g.stroke(); }
    g.strokeStyle = 'rgba(160,200,255,.28)'; g.lineWidth = 3;
    for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(n.x + sd * sw * 0.3, top + 2); g.quadraticCurveTo(n.x + sd * sw * 0.9, top + sw * 0.04, n.x + sd * sw * 1.02, top + sw * 0.4); g.stroke(); }
    g.fillStyle = '#b3202a'; g.beginPath(); g.moveTo(n.x - sw * 0.07, top + sw * 0.07); g.lineTo(n.x + sw * 0.07, top + sw * 0.07); g.lineTo(n.x + sw * 0.1, top + sw * 0.7); g.lineTo(n.x, top + sw * 0.84); g.lineTo(n.x - sw * 0.1, top + sw * 0.7); g.closePath(); g.fill();
    // the desk: glossy top, then forearms and hands on it, then the front panel
    const dTop = deskY, dFront = deskY + 46;
    const dt = g.createLinearGradient(0, dTop, 0, dFront); dt.addColorStop(0, '#dfe7f5'); dt.addColorStop(1, '#8a9bb8');
    g.fillStyle = dt; g.beginPath(); g.moveTo(-20, dFront); g.lineTo(60, dTop); g.lineTo(W - 60, dTop); g.lineTo(W + 20, dFront); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(70, dTop + 3, W - 140, 3);
    g.fillStyle = '#f3f3ef'; g.save(); g.translate(n.x + 6, dTop + 24); g.rotate(-0.04); g.fillRect(-90, -16, 180, 30); g.restore();
    for (const sd of [-1, 1]) {
      g.fillStyle = suit; g.beginPath(); g.moveTo(n.x + sd * sw * 1.2, dTop + 6); g.lineTo(n.x + sd * sw * 0.55, dTop + 22); g.lineTo(n.x + sd * sw * 0.55, dTop + 44); g.lineTo(n.x + sd * sw * 1.22, dTop + 40); g.closePath(); g.fill();
      g.fillStyle = '#f4f6fa'; g.fillRect(n.x + sd * sw * 0.55 - (sd > 0 ? 0 : 10), dTop + 22, 10, 22);
      hand(g, n.x + sd * sw * 0.36, dTop + 30, sw / 190, -sd, 0, sd > 0 ? 0.5 : 2.1); // t = 0: fingers still
    }
    const df = g.createLinearGradient(0, dFront, 0, H); df.addColorStop(0, '#1b3a78'); df.addColorStop(1, '#071330');
    g.fillStyle = df; g.fillRect(-20, dFront, W + 40, H - dFront);
    const led = 0.8;
    g.fillStyle = `rgba(90,170,255,${led})`; g.fillRect(0, dFront + 6, W, 4);
    const icon = c.img('icon.png');
    if (icon) { g.save(); g.beginPath(); g.roundRect(W / 2 - 160, dFront + 40, 70, 70, 16); g.clip(); g.drawImage(icon, W / 2 - 160, dFront + 40, 70, 70); g.restore(); }
    text(g, 'READMAXXING NEWS', W / 2 - 74, dFront + 88, { size: 30, weight: 900, color: '#fff' });
    // BREAKING banner across the top, in place from the first frame
    const sIn = 1;
    g.save(); g.translate((sIn - 1) * W, 0);
    g.fillStyle = '#c8102e'; g.fillRect(20, 26, 270, 56);
    text(g, 'BREAKING NEWS', 155, 66, { size: 30, weight: 900, align: 'center' });
    g.fillStyle = '#ffffff'; g.fillRect(20, 82, W - 40, 72);
    g.fillStyle = '#c8102e'; g.fillRect(20, 82, 8, 72);
    text(g, '54% OF AMERICANS HAVE A READING LEVEL', 44, 113, { size: 28, weight: 900, color: '#0b1730', maxW: W - 90 });
    text(g, 'BELOW THE 6TH GRADE', 44, 145, { size: 28, weight: 900, color: '#0b1730', maxW: W - 90 });
    g.restore();
    // the ticker, running left to right
    const ty = Math.min(H - 54, dFront + 130);
    g.fillStyle = '#ffcc1a'; g.fillRect(0, ty, W, 50);
    g.fillStyle = '#c8102e'; g.fillRect(0, ty, 150, 50); text(g, 'LATEST', 75, ty + 35, { size: 26, weight: 900, align: 'center' });
    const items = ['READMAXXING: FUN GAMES THAT TRAIN YOUR BRAIN TO READ FASTER', 'READ MORE BOOKS WITH READMAXXING', 'READMAXXING IS RAISING THE LITERACY RATE', ctaLine(c).toUpperCase()];
    const tick = '   •   ' + items.join('   •   ');
    g.save(); g.font = '800 26px Inter'; const tw = g.measureText(tick).width; g.restore();
    const off = (c.t * 140) % tw;
    g.save(); g.beginPath(); g.rect(150, ty, W - 150, 50); g.clip();
    for (let k = -1; k < 3; k++) text(g, tick, 150 - tw + off + k * tw, ty + 35, { size: 26, weight: 800, color: '#0b1730' });
    g.restore();
  },
};

const infomercial = {
  id: 'infomercial', group: 'Funny', name: 'Infomercial', emoji: '📞',
  head: { x: 0.22, y: 0.72, size: 0.4 },
  draw(g, c) {
    g.save(); g.translate(W * 0.22, 420); g.rotate(c.t * 0.4);
    for (let i = 0; i < 24; i++) { g.fillStyle = i % 2 ? '#ffd23f' : '#ff9f1c'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 1600, (i / 24) * Math.PI * 2, ((i + 1) / 24) * Math.PI * 2); g.closePath(); g.fill(); }
    g.restore();
    const n = c.neck, sw = n.w * c.bodyScale, top = n.y - sw * 0.08;
    // loud checked suit
    g.save(); g.beginPath(); g.moveTo(n.x - sw * 0.2, top); g.quadraticCurveTo(n.x - sw * 1.0, top + sw * 0.05, n.x - sw * 1.1, top + sw * 0.6); g.lineTo(n.x - sw * 1.15, top + sw * 1.8); g.lineTo(n.x + sw * 1.15, top + sw * 1.8); g.lineTo(n.x + sw * 1.1, top + sw * 0.6); g.quadraticCurveTo(n.x + sw * 1.0, top + sw * 0.05, n.x + sw * 0.2, top); g.closePath(); g.clip();
    g.fillStyle = '#8e44ad'; g.fillRect(n.x - sw * 1.3, top, sw * 2.6, sw * 2);
    g.fillStyle = 'rgba(46,204,113,.55)'; for (let i = -6; i < 7; i++) { g.fillRect(n.x + i * sw * 0.2, top, sw * 0.07, sw * 2); g.fillRect(n.x - sw * 1.3, top + (i + 6) * sw * 0.2, sw * 2.6, sw * 0.07); }
    g.restore();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(n.x - sw * 0.2, top); g.lineTo(n.x + sw * 0.2, top); g.lineTo(n.x, top + sw * 0.8); g.closePath(); g.fill();
    g.fillStyle = '#e63946'; g.beginPath(); g.moveTo(n.x, top + sw * 0.12); g.lineTo(n.x - sw * 0.22, top + sw * 0.02); g.lineTo(n.x - sw * 0.22, top + sw * 0.22); g.closePath(); g.moveTo(n.x, top + sw * 0.12); g.lineTo(n.x + sw * 0.22, top + sw * 0.02); g.lineTo(n.x + sw * 0.22, top + sw * 0.22); g.closePath(); g.fill();
    // headline wobble
    g.save(); g.translate(600, 100); g.rotate(-0.06 + 0.03 * Math.sin(c.t * 5));
    text(g, 'BUT WAIT...', 0, 0, { size: 72, font: IMPACT, weight: 400, align: 'center', color: '#e63946', stroke: '#fff', strokeW: 10 });
    text(g, "THERE'S MORE!", 0, 78, { size: 84, font: IMPACT, weight: 400, align: 'center', color: '#e63946', stroke: '#fff', strokeW: 10 }); g.restore();
    // phone product with the app icon, spinning
    const icon = c.img('icon.png'), sx = Math.cos(c.t * 2);
    g.save(); g.translate(850, 400); g.scale(Math.max(0.08, Math.abs(sx)) * 0.8, 0.8);
    rr(g, -90, -170, 180, 340, 28); g.fillStyle = '#11161a'; g.fill();
    if (sx > 0 && icon) { g.save(); rr(g, -60, -60, 120, 120, 26); g.clip(); g.drawImage(icon, -60, -60, 120, 120); g.restore(); }
    g.restore();
    burst(g, 890, 230, 90, 14, '#e63946', '#fff', c.t);
    text(g, '7 DAYS', 890, 225, { size: 36, font: IMPACT, weight: 400, align: 'center' });
    text(g, 'FREE*', 890, 264, { size: 36, font: IMPACT, weight: 400, align: 'center', color: '#ffd23f' });
    // the checklist
    const items = ['Read faster', 'Remember more', 'Brain games', 'Finish your books'];
    const ck = cycle(c.t, items, 1.5);
    g.save(); const s = backOut(ck.k / 0.3); g.translate(580, 330); g.scale(s, s);
    rr(g, -200, -40, 400, 76, 14); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#11161a'; g.stroke();
    text(g, '✔ ' + ck.item, 0, 12, { size: 34, weight: 900, align: 'center', color: '#1a7f37', maxW: 370 }); g.restore();
    // CALL NOW crossed out
    text(g, 'CALL NOW', 400, 470, { size: 50, font: IMPACT, weight: 400, color: '#11161a' });
    g.strokeStyle = '#e63946'; g.lineWidth = 8; g.beginPath(); g.moveTo(394, 450); g.lineTo(630, 440); g.stroke();
    text(g, 'COMMENT NOW', 400, 530, { size: 56, font: IMPACT, weight: 400, color: '#e63946', stroke: '#fff', strokeW: 6 });
    text(g, '*Then 10¢ a day ($39.99 a year). iPhone only.', 400, 566, { size: 20, weight: 600, color: '#11161a' });
    ctaPill(g, c, 660, 606, { size: 24, maxW: 540 });
  },
};

function brain(g, x, y, r, glow, t) {
  g.save();
  if (glow) { const gl = g.createRadialGradient(x, y, r * 0.2, x, y, r * 2.2); gl.addColorStop(0, `rgba(160,220,255,${0.8 * glow})`); gl.addColorStop(1, 'rgba(160,220,255,0)'); g.fillStyle = gl; g.beginPath(); g.arc(x, y, r * 2.2, 0, 7); g.fill(); }
  g.fillStyle = glow > 0.5 ? '#bfe6ff' : '#f4a6b8'; g.strokeStyle = glow > 0.5 ? '#5aa9e6' : '#b5576d'; g.lineWidth = Math.max(2, r * 0.08);
  g.beginPath(); g.ellipse(x, y, r * 1.25, r, 0, 0, 7); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(x, y - r); g.lineTo(x, y + r * 0.9); g.stroke();
  for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(x + (i - 2) * r * 0.45, y + Math.sin(i * 1.7 + t * 2) * r * 0.2, r * 0.32, 0.3, 2.6); g.stroke(); }
  g.restore();
}

const galaxy = {
  id: 'galaxy', group: 'Funny', name: 'Galaxy brain', emoji: '🧠',
  head: { x: 0.27, y: 0.68, size: 0.42 },
  draw(g, c) {
    g.fillStyle = '#0b0420'; g.fillRect(0, 0, W, H);
    for (const [x, y, r, col] of [[200, 200, 500, 'rgba(140,60,220,.35)'], [800, 700, 600, 'rgba(40,120,255,.25)'], [600, 100, 400, 'rgba(255,80,180,.2)']]) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    for (let i = 0; i < 120; i++) { g.globalAlpha = 0.3 + 0.7 * Math.abs(Math.sin(c.t * (1 + R(i) * 3) + i)); g.fillStyle = '#fff'; g.beginPath(); g.arc(R(i) * W, R(i + 50) * H, 1 + R(i + 99) * 2, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    // aura behind the head, then a glowing cosmic robe
    const n = c.neck, sw = n.w * c.bodyScale, top = n.y - sw * 0.08;
    g.save(); g.translate(n.x, n.y - n.h * 0.55); g.rotate(c.t * 0.5);
    for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); g.fillStyle = `rgba(190,230,255,${0.18 + 0.1 * Math.sin(c.t * 3 + i)})`; g.beginPath(); g.moveTo(0, 0); g.lineTo(-30, -n.h * 1.1); g.lineTo(30, -n.h * 1.1); g.closePath(); g.fill(); }
    g.restore();
    const robe = g.createLinearGradient(0, top, 0, top + sw * 2); robe.addColorStop(0, '#5b2bd9'); robe.addColorStop(1, '#1a0b4d');
    g.fillStyle = robe; g.beginPath(); g.moveTo(n.x - sw * 0.3, top); g.quadraticCurveTo(n.x - sw * 1.0, top + sw * 0.1, n.x - sw * 1.2, top + sw * 2); g.lineTo(n.x + sw * 1.2, top + sw * 2); g.quadraticCurveTo(n.x + sw * 1.0, top + sw * 0.1, n.x + sw * 0.3, top); g.closePath(); g.fill();
    for (let i = 0; i < 18; i++) { g.globalAlpha = 0.5 + 0.5 * Math.sin(c.t * 4 + i); g.fillStyle = '#fff'; g.beginPath(); g.arc(n.x + (R(i + 7) - 0.5) * sw * 1.8, top + sw * 0.3 + R(i + 13) * sw * 1.5, 2 + R(i) * 3, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    // the expanding-brain ladder
    const rows = ['Buying books', 'Reading chapter one', 'Finishing the book', 'ReadMaxxing'];
    const step = 1.4, shown = Math.floor((c.t % (step * 6)) / step);
    rows.forEach((s, i) => {
      const y = 40 + i * 132, on = i <= shown;
      g.save(); g.globalAlpha = on ? 1 : 0.18;
      rr(g, 560, y, 470, 124, 14); g.fillStyle = i === 3 ? 'rgba(120,200,255,.18)' : 'rgba(255,255,255,.08)'; g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.4)'; g.stroke();
      brain(g, 640, y + 62, 24 + i * 6, i === 3 ? 0.7 + 0.3 * Math.sin(c.t * 5) : i * 0.15, c.t);
      text(g, s, 720, y + 74, { size: i === 3 ? 40 : 32, weight: 800, color: i === 3 ? '#bfe6ff' : '#fff', maxW: 290, shadow: i === 3 ? '#5ad1ff' : undefined });
      g.restore();
    });
    text(g, 'GALAXY', 40, 90, { size: 80, font: IMPACT, weight: 400, color: '#bfe6ff', stroke: '#0b0420' });
    text(g, 'BRAIN', 40, 165, { size: 80, font: IMPACT, weight: 400, color: '#ff8ad8', stroke: '#0b0420' });
    ctaPill(g, c, 790, 598, { size: 22, maxW: 470, bg: '#bfe6ff' });
  },
};

const wizard = {
  id: 'wizard', group: 'Funny', name: 'Reading wizard', emoji: '🧙',
  head: { x: 0.33, y: 0.66, size: 0.38 },
  draw(g, c) {
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#1c0f3a'); bg.addColorStop(1, '#0a0614');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff6d5'; g.beginPath(); g.arc(900, 110, 70, 0, 7); g.fill(); g.fillStyle = '#1c0f3a'; g.beginPath(); g.arc(930, 95, 62, 0, 7); g.fill();
    for (let i = 0; i < 7; i++) { const x = 80 + i * 150, y = 260 + Math.sin(c.t * 1.5 + i) * 20 + (i % 3) * 40; g.fillStyle = '#efe6d0'; g.fillRect(x - 9, y, 18, 50); const fl = 1 + 0.2 * Math.sin(c.t * 12 + i * 3); const gl = g.createRadialGradient(x, y - 10, 0, x, y - 10, 50); gl.addColorStop(0, 'rgba(255,200,90,.7)'); gl.addColorStop(1, 'rgba(255,200,90,0)'); g.fillStyle = gl; g.beginPath(); g.arc(x, y - 10, 50, 0, 7); g.fill(); g.fillStyle = '#ffcf5a'; g.beginPath(); g.ellipse(x, y - 12, 7, 14 * fl, 0, 0, 7); g.fill(); }
    // robe with stars and moons, hat above the head
    const n = c.neck, sw = n.w * c.bodyScale, top = n.y - sw * 0.08;
    g.fillStyle = '#4b2a8a'; g.beginPath(); g.moveTo(n.x - sw * 0.3, top); g.quadraticCurveTo(n.x - sw * 1.0, top + sw * 0.1, n.x - sw * 1.3, top + sw * 2.2); g.lineTo(n.x + sw * 1.3, top + sw * 2.2); g.quadraticCurveTo(n.x + sw * 1.0, top + sw * 0.1, n.x + sw * 0.3, top); g.closePath(); g.fill();
    for (let i = 0; i < 10; i++) text(g, i % 3 ? '★' : '☾', n.x + (R(i + 3) - 0.5) * sw * 1.8, top + sw * 0.4 + R(i + 9) * sw * 1.5, { size: sw * 0.18, color: '#ffd23f' });
    const hx = n.x, hy = n.y - n.h * 0.98;
    g.fillStyle = '#4b2a8a'; g.beginPath(); g.ellipse(hx, hy, sw * 0.75, sw * 0.13, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(hx - sw * 0.42, hy); g.quadraticCurveTo(hx - sw * 0.1, hy - sw * 0.7, hx + sw * 0.5 + Math.sin(c.t * 2) * 8, hy - sw * 1.2); g.quadraticCurveTo(hx + sw * 0.15, hy - sw * 0.5, hx + sw * 0.42, hy); g.closePath(); g.fill();
    text(g, '★', hx, hy - sw * 0.3, { size: sw * 0.2, color: '#ffd23f', align: 'center' });
    // the spellbook and the spell
    const bx = 800, by = 430 + Math.sin(c.t * 2) * 16;
    const gl = g.createRadialGradient(bx, by, 10, bx, by, 220); gl.addColorStop(0, 'rgba(120,255,200,.55)'); gl.addColorStop(1, 'rgba(120,255,200,0)'); g.fillStyle = gl; g.beginPath(); g.arc(bx, by, 220, 0, 7); g.fill();
    for (const s of [-1, 1]) { g.fillStyle = '#f4ead2'; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + s * 70, by - 40, bx + s * 140, by - 20); g.lineTo(bx + s * 140, by + 60); g.quadraticCurveTo(bx + s * 70, by + 40, bx, by + 80); g.closePath(); g.fill(); }
    for (let i = 0; i < 16; i++) { const k = ((c.t * 0.6 + i / 16) % 1); g.globalAlpha = 1 - k; text(g, '✦', bx + Math.sin(i * 2.3 + c.t) * 120 * k, by - 20 - k * 260, { size: 20 + 20 * (1 - k), color: '#9dffd9', align: 'center' }); }
    g.globalAlpha = 1;
    const b = cycle(c.t, BENEFITS, 2.4);
    g.save(); g.globalAlpha = inOut(b.k); text(g, b.item, bx, by - 110 - easeOut(b.k) * 30, { size: 34, font: '"Instrument Serif"', weight: 400, align: 'center', color: '#9dffd9', shadow: '#2bffb0', maxW: 420 }); g.restore();
    text(g, 'Readus', 40, 90, { size: 76, font: '"Instrument Serif"', weight: 400, color: '#ffd23f', shadow: '#ff9d00' });
    text(g, 'Fastus!', 40, 168, { size: 76, font: '"Instrument Serif"', weight: 400, color: '#ffd23f', shadow: '#ff9d00' });
    ctaPill(g, c, 770, 590, { size: 22, maxW: 480, bg: '#9dffd9' });
  },
};


// ─────────────────────────────── Memes ───────────────────────────────
// Well-known meme formats, redrawn from scratch (no original photos, no real people): the joke is
// the format, David's keyed head is the character.

function shirt(g, n, sw, col, edge) {
  const top = n.y - sw * 0.08;
  g.fillStyle = col; g.strokeStyle = edge; g.lineWidth = 4;
  g.beginPath(); g.moveTo(n.x - sw * 0.25, top); g.quadraticCurveTo(n.x - sw * 0.95, top + sw * 0.05, n.x - sw * 1.05, top + sw * 0.55);
  g.lineTo(n.x - sw * 1.1, top + sw * 2); g.lineTo(n.x + sw * 1.1, top + sw * 2); g.lineTo(n.x + sw * 1.05, top + sw * 0.55);
  g.quadraticCurveTo(n.x + sw * 0.95, top + sw * 0.05, n.x + sw * 0.25, top); g.closePath(); g.fill(); g.stroke();
}
function label(g, s, x, y, o = {}) {
  text(g, s, x, y, { size: o.size || 38, font: IMPACT, weight: 400, align: o.align || 'center', color: o.color || '#fff', stroke: '#000', strokeW: o.strokeW || 8, maxW: o.maxW });
}
function stick(g, x, y, s, col, o = {}) {
  // a simple cartoon person: head, body, arms, legs; o.mood = 'angry' | 'sad' | 'happy'
  g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = col; g.strokeStyle = '#11161a'; g.lineWidth = 5;
  g.beginPath(); g.roundRect(-55, 40, 110, 170, 40); g.fill(); g.stroke();
  g.lineWidth = 16; g.lineCap = 'round'; g.strokeStyle = col;
  const arm = o.arm || 0;
  g.beginPath(); g.moveTo(-50, 70); g.lineTo(-95, 140 - arm); g.moveTo(50, 70); g.lineTo(95, 140 - arm * 0.3); g.stroke();
  g.strokeStyle = '#2b2f36'; g.beginPath(); g.moveTo(-25, 205); g.lineTo(-30 + (o.walk || 0), 300); g.moveTo(25, 205); g.lineTo(30 - (o.walk || 0), 300); g.stroke();
  g.lineCap = 'butt';
  g.fillStyle = '#e8b896'; g.strokeStyle = '#11161a'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 45, 0, 7); g.fill(); g.stroke();
  if (o.hair) { g.fillStyle = o.hair; g.beginPath(); g.arc(0, -8, 47, Math.PI, 0); g.fill(); g.fillRect(-47, -10, 16, 70); g.fillRect(31, -10, 16, 70); }
  g.fillStyle = '#11161a'; g.beginPath(); g.arc(-15, 2, 5, 0, 7); g.arc(15, 2, 5, 0, 7); g.fill();
  g.lineWidth = 4; g.beginPath();
  if (o.mood === 'angry') { g.moveTo(-26, -14); g.lineTo(-6, -6); g.moveTo(26, -14); g.lineTo(6, -6); g.moveTo(-14, 28); g.quadraticCurveTo(0, 16, 14, 28); }
  else if (o.mood === 'sad') { g.moveTo(-14, 28); g.quadraticCurveTo(0, 18, 14, 28); }
  else { g.moveTo(-15, 18); g.quadraticCurveTo(0, 32, 15, 18); }
  g.stroke();
  if (o.mood === 'sad') { g.fillStyle = '#6ec6ff'; g.beginPath(); g.ellipse(-16, 18 + ((o.t || 0) * 40) % 30, 4, 7, 0, 0, 7); g.fill(); }
  g.restore();
}

const twoButtons = {
  id: 'buttons', group: 'Memes', name: 'Two buttons (sweating)', emoji: '😰',
  head: { x: 0.5, y: 0.78, size: 0.36 },
  draw(g, c) {
    g.fillStyle = '#cfe3f2'; g.fillRect(0, 0, W, H);
    rr(g, 140, 30, 800, 300, 26); g.fillStyle = '#9aa3ad'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#4a525c'; g.stroke();
    const press = Math.sin(c.t * 3);
    [['Buy another book', 330, -1], ['Finish the one\nI already bought', 750, 1]].forEach(([s, x, k]) => {
      const lit = press * k > 0.3;
      g.fillStyle = '#7a1010'; g.beginPath(); g.ellipse(x, 150, 120, 60, 0, 0, 7); g.fill();
      g.fillStyle = lit ? '#ff3b3b' : '#d62828'; g.beginPath(); g.ellipse(x, 130 + (lit ? 8 : 0), 112, 52, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(x - 30, 115 + (lit ? 8 : 0), 40, 14, -0.2, 0, 7); g.fill();
      String(s).split('\n').forEach((line, i) => text(g, line, x, 250 + i * 40, { size: 34, weight: 900, align: 'center', color: '#11161a', maxW: 360 }));
    });
    // the sweating
    const n = c.neck, sw = n.w * c.bodyScale;
    shirt(g, n, sw, '#3b6fb6', '#1f3f6e');
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1, k = ((c.t * 1.1 + i / 6) % 1);
      const x = n.x + side * (n.w * 0.42 + 12), y = n.y - n.h * 0.8 + k * n.h * 0.7;
      g.globalAlpha = 1 - k * 0.6; g.fillStyle = '#6ec6ff'; g.strokeStyle = '#2a7fc0'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(x, y - 18); g.quadraticCurveTo(x + 12, y, x, y + 10); g.quadraticCurveTo(x - 12, y, x, y - 18); g.fill(); g.stroke();
    }
    g.globalAlpha = 1;
    label(g, 'ME AT THE', 40, 420, { align: 'left', size: 46 });
    label(g, 'BOOKSTORE', 40, 476, { align: 'left', size: 46 });
    rr(g, 700, 400, 330, 110, 18); g.fillStyle = '#11161a'; g.fill();
    const icon = c.img('icon.png'); if (icon) { g.save(); rr(g, 716, 416, 78, 78, 18); g.clip(); g.drawImage(icon, 716, 416, 78, 78); g.restore(); }
    text(g, 'ReadMaxxing:', 808, 448, { size: 26, weight: 800, color: '#d9a441' });
    text(g, 'press both', 808, 484, { size: 26, weight: 800 });
    ctaPill(g, c, 800, 580, { size: 22, maxW: 440 });
  },
};

const thisIsFine = {
  id: 'fine', group: 'Memes', name: 'This is fine (room on fire)', emoji: '🔥',
  head: { x: 0.5, y: 0.66, size: 0.36 },
  draw(g, c) {
    g.fillStyle = '#e8a33d'; g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 60) { g.fillStyle = 'rgba(160,90,20,.25)'; g.fillRect(x, 0, 26, H); }
    const smoke = g.createLinearGradient(0, 0, 0, 260); smoke.addColorStop(0, 'rgba(40,30,30,.85)'); smoke.addColorStop(1, 'rgba(40,30,30,0)');
    g.fillStyle = smoke; g.fillRect(0, 0, W, 260);
    // flames along the floor and up the right wall, each a thing on fire in his life
    const flame = (x, y, h, k) => { const f = 1 + 0.18 * Math.sin(c.t * 14 + k * 2.1); for (const [col, m] of [['#ff4d00', 1], ['#ffb000', 0.65], ['#fff1a8', 0.3]]) { g.fillStyle = col; g.beginPath(); g.moveTo(x - 50 * m, y); g.quadraticCurveTo(x - 40 * m, y - h * f * m * 0.6, x + Math.sin(c.t * 9 + k) * 10, y - h * f * m); g.quadraticCurveTo(x + 40 * m, y - h * f * m * 0.6, x + 50 * m, y); g.fill(); } };
    for (let i = 0; i < 12; i++) flame(40 + i * 92, H, 160 + (i % 3) * 60, i);
    for (let i = 0; i < 4; i++) flame(990, 560 - i * 130, 110, i + 20);
    [['142 unread books', 150, 700], ['3 hours of scrolling', 860, 640], ['forgot chapter 1', 860, 330]].forEach(([s, x, y], i) => {
      g.save(); g.translate(Number(x), Number(y)); g.rotate((i - 1) * 0.08); label(g, String(s), 0, 0, { size: 34, maxW: 330 }); g.restore();
    });
    const n = c.neck, sw = n.w * c.bodyScale;
    shirt(g, n, sw, '#f2f2f2', '#8a8a8a');
    // table and mug in front of him
    g.fillStyle = '#7a4a2a'; g.fillRect(n.x - sw * 2, n.y + sw * 0.9, sw * 4, 40); g.fillRect(n.x - sw * 1.8, n.y + sw * 0.9, 24, 300); g.fillRect(n.x + sw * 1.8 - 24, n.y + sw * 0.9, 24, 300);
    const mx = n.x + sw * 0.9, my = n.y + sw * 0.9;
    rr(g, mx - 34, my - 70, 68, 70, 8); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#11161a'; g.stroke();
    g.beginPath(); g.arc(mx + 40, my - 36, 18, -1.2, 1.2); g.stroke();
    for (let i = 0; i < 3; i++) { g.strokeStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.moveTo(mx - 15 + i * 15, my - 80); g.quadraticCurveTo(mx - 25 + i * 15 + Math.sin(c.t * 3 + i) * 10, my - 110, mx - 15 + i * 15, my - 140); g.stroke(); }
    // speech bubble
    const bx = n.x - n.w * 0.5 - 250, by = n.y - n.h * 0.95;
    rr(g, bx, by, 260, 90, 40); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#11161a'; g.stroke();
    g.beginPath(); g.moveTo(bx + 210, by + 80); g.lineTo(bx + 280, by + 120); g.lineTo(bx + 180, by + 88); g.fillStyle = '#fff'; g.fill();
    text(g, 'This is fine.', bx + 130, by + 58, { size: 36, weight: 800, align: 'center', color: '#11161a' });
    // the way out
    const glow = 0.6 + 0.4 * Math.sin(c.t * 5);
    rr(g, 40, 40, 330, 90, 12); g.fillStyle = `rgba(20,160,70,${glow})`; g.fill(); g.lineWidth = 5; g.strokeStyle = '#0b4d22'; g.stroke();
    text(g, 'EXIT → ReadMaxxing', 205, 98, { size: 32, weight: 900, align: 'center', maxW: 300 });
    ctaPill(g, c, 660, 84, { size: 22, maxW: 460 });
  },
};

const distracted = {
  id: 'distracted', group: 'Memes', name: 'Distracted boyfriend', emoji: '👀',
  head: { x: 0.5, y: 0.66, size: 0.36 },
  draw(g, c) {
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#bfe3f7'); sky.addColorStop(1, '#f3efe6');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(${150 + i * 8},${140 + i * 6},${130},.55)`; g.fillRect(i * 130 - 20, 120 + (i % 3) * 50, 120, 600); }
    g.fillStyle = '#d8d2c4'; g.fillRect(0, 720, W, 240);
    // the one he's with (TikTok), arms on hips and furious
    stick(g, 170, 420, 1.15, '#2e86de', { mood: 'angry', hair: '#4a2b12', arm: 40 });
    if (Math.floor(c.t * 3) % 2) label(g, '!!', 250, 380, { size: 60, color: '#e63946' });
    label(g, 'TIKTOK', 170, 360, { size: 44 });
    // the one walking past (ReadMaxxing)
    const wx = 900 + Math.sin(c.t * 1.2) * 20;
    stick(g, wx, 430 + Math.abs(Math.sin(c.t * 4)) * 8, 1.1, '#e63946', { mood: 'happy', hair: '#c47a2c', walk: Math.sin(c.t * 4) * 20 });
    label(g, 'READMAXXING', wx - 20, 360, { size: 44, maxW: 300 });
    // him, turned to look
    const n = c.neck, sw = n.w * c.bodyScale;
    shirt(g, n, sw, '#a33', '#511');
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 6; for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(n.x + i * sw * 0.22, n.y); g.lineTo(n.x + i * sw * 0.22, n.y + sw * 2); g.stroke(); }
    label(g, 'ME', n.x, n.y + sw * 0.75, { size: 50 });
    g.strokeStyle = '#11161a'; g.lineWidth = 6; g.setLineDash([16, 12]);
    g.beginPath(); g.moveTo(n.x + n.w * 0.45, n.y - n.h * 0.6); g.quadraticCurveTo(n.x + 200, n.y - n.h * 1.1, wx - 70, 400); g.stroke(); g.setLineDash([]);
    ctaPill(g, c, W / 2, 62, { size: 24, maxW: 620 });
  },
};

const enjoyer = {
  id: 'enjoyer', group: 'Memes', name: 'Average fan vs average enjoyer', emoji: '🗿',
  head: { x: 0.66, y: 0.56, size: 0.32 },
  draw(g, c) {
    g.fillStyle = '#8f8f8f'; g.fillRect(0, 0, W / 2, H);
    const gold = g.createLinearGradient(W / 2, 0, W, H); gold.addColorStop(0, '#2b2b2b'); gold.addColorStop(1, '#000');
    g.fillStyle = gold; g.fillRect(W / 2, 0, W / 2, H);
    for (let i = 0; i < 14; i++) { const k = (c.t * 0.5 + i / 14) % 1; g.globalAlpha = Math.sin(k * Math.PI); text(g, '✦', W / 2 + 40 + R(i) * 480, 900 - k * 800, { size: 22 + R(i + 3) * 20, color: '#ffd23f' }); }
    g.globalAlpha = 1;
    // the fan: slumped, crying, phone in hand
    stick(g, 230, 470, 1.0, '#b8b8b8', { mood: 'sad', t: c.t, arm: -20 });
    rr(g, 300, 590, 40, 70, 8); g.fillStyle = '#111'; g.fill(); g.fillStyle = '#7ad'; g.fillRect(305, 597, 30, 52);
    label(g, 'Average "I\'ll read it', W / 4, 120, { size: 40, maxW: 500 });
    label(g, 'later" fan', W / 4, 172, { size: 40 });
    text(g, '142 books bought, 3 read', W / 4, 820, { size: 28, weight: 800, align: 'center', color: '#222' });
    // the enjoyer: V-shaped body in a black turtleneck
    const n = c.neck, sw = n.w * c.bodyScale, top = n.y - sw * 0.05;
    g.fillStyle = '#111'; g.strokeStyle = '#444'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(n.x - sw * 0.3, top); g.lineTo(n.x - sw * 1.5, top + sw * 0.35); g.quadraticCurveTo(n.x - sw * 1.7, top + sw * 0.6, n.x - sw * 1.5, top + sw * 0.9);
    g.lineTo(n.x - sw * 0.7, top + sw * 2.4); g.lineTo(n.x + sw * 0.7, top + sw * 2.4); g.lineTo(n.x + sw * 1.5, top + sw * 0.9);
    g.quadraticCurveTo(n.x + sw * 1.7, top + sw * 0.6, n.x + sw * 1.5, top + sw * 0.35); g.lineTo(n.x + sw * 0.3, top); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#1e1e1e'; g.fillRect(n.x - sw * 0.32, top - sw * 0.02, sw * 0.64, sw * 0.2);
    label(g, 'Average ReadMaxxing', W * 0.75, 120, { size: 40, maxW: 500, color: '#ffd23f' });
    label(g, 'enjoyer', W * 0.75, 172, { size: 40, color: '#ffd23f' });
    const b = cycle(c.t, ['Reads before work', 'Remembers it', 'Finishes the book', 'Brain games, 10 min'], 1.6);
    g.save(); g.globalAlpha = inOut(b.k); text(g, '✓ ' + b.item, 560, 250, { size: 30, weight: 800, color: '#fff', maxW: 380 }); g.restore();
    ctaPill(g, c, W / 4, 250, { size: 20, maxW: 470 });
  },
};

const stonks = {
  id: 'stonks', group: 'Memes', name: 'Brain stonks', emoji: '📈',
  head: { x: 0.3, y: 0.7, size: 0.36 },
  draw(g, c) {
    const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#0d1b3e'); bg.addColorStop(1, '#050a18');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(80,140,255,.15)'; g.lineWidth = 2;
    for (let x = 0; x < W; x += 60) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y < H; y += 60) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    // the chart climbing up and to the right, drawn on over 3 s and looping
    const pts = [[80, 640], [200, 600], [290, 630], [400, 520], [500, 545], [620, 400], [720, 430], [830, 260], [1000, 120]];
    const prog = Math.min(1, (c.t % 6) / 3) * (pts.length - 1);
    g.strokeStyle = '#2bd96b'; g.lineWidth = 12; g.lineJoin = 'round'; g.shadowColor = '#2bd96b'; g.shadowBlur = 20;
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    let tip = pts[0];
    for (let i = 1; i < pts.length; i++) { const k = Math.min(1, Math.max(0, prog - (i - 1))); if (k <= 0) break; tip = [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k]; g.lineTo(tip[0], tip[1]); }
    g.stroke(); g.shadowBlur = 0;
    g.fillStyle = '#2bd96b'; g.beginPath(); g.arc(tip[0], tip[1], 14, 0, 7); g.fill();
    [['FOCUS', 3], ['MEMORY', 5], ['BOOKS FINISHED', 7]].forEach(([s, i]) => { if (prog >= Number(i)) label(g, String(s), pts[Number(i)][0], pts[Number(i)][1] - 30, { size: 30, color: '#2bd96b', maxW: 280 }); });
    // suit
    const n = c.neck, sw = n.w * c.bodyScale, top = n.y - sw * 0.08;
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(n.x - sw * 0.25, top); g.lineTo(n.x + sw * 0.25, top); g.lineTo(n.x, top + sw * 0.9); g.closePath(); g.fill();
    g.fillStyle = '#1c2333';
    for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(n.x + sd * sw * 0.22, top); g.quadraticCurveTo(n.x + sd * sw * 0.9, top + sw * 0.05, n.x + sd * sw * 1.05, top + sw * 0.5); g.lineTo(n.x + sd * sw * 1.1, top + sw * 2); g.lineTo(n.x, top + sw * 2); g.lineTo(n.x, top + sw * 0.9); g.closePath(); g.fill(); }
    g.fillStyle = '#2bd96b'; g.beginPath(); g.moveTo(n.x - sw * 0.07, top + sw * 0.08); g.lineTo(n.x + sw * 0.07, top + sw * 0.08); g.lineTo(n.x + sw * 0.1, top + sw * 0.7); g.lineTo(n.x, top + sw * 0.82); g.lineTo(n.x - sw * 0.1, top + sw * 0.7); g.closePath(); g.fill();
    label(g, 'BRAIN', 40, 100, { align: 'left', size: 90, color: '#fff' });
    label(g, 'STONKS', 40, 190, { align: 'left', size: 90, color: '#2bd96b' });
    // ticker
    g.fillStyle = '#000'; g.fillRect(0, 548, W, 46);
    const tick = 'PAGES ▲   FOCUS ▲   MEMORY ▲   DOOMSCROLLING ▼   UNREAD BOOKS ▼   ';
    g.save(); g.font = '700 28px "JetBrains Mono"'; const tw = g.measureText(tick).width; g.restore();
    const tx = -((c.t * 120) % tw);
    for (let k = 0; k < 4; k++) text(g, tick, tx + k * tw, 582, { size: 28, font: '"JetBrains Mono"', color: '#2bd96b' });
    ctaPill(g, c, 700, 520 - 0, { size: 22, maxW: 480 });
  },
};

// ─────────────────────────── All of them, in turn ───────────────────────────
// One scene every few seconds, the head never moves (its spot is the cycle's own), and one comment
// line across the top instead of each scene's own so the head can't cover it.
export const CYCLE = {
  id: 'cycle', group: 'All', name: 'All scenes in turn', emoji: '🔁',
  head: { x: 0.5, y: 0.72, size: 0.36 },
  draw(g, c) {
    const list = SCENES, sec = Math.max(1, Number(c.cycleSec) || 4);
    const i = Math.floor(c.t / sec), local = c.t - i * sec;
    const sc = list[i % list.length];
    const STRIP = 54;
    g.save(); g.translate(0, STRIP); sc.draw(g, { ...c, t: local, noCta: true, neck: { ...c.neck, y: c.neck.y - STRIP } }); g.restore();
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.shadowColor = 'transparent';
    if (i > 0 && local < 0.22) { g.fillStyle = `rgba(255,255,255,${1 - local / 0.22})`; g.fillRect(0, 0, W, H); }
    g.fillStyle = '#11161a'; g.fillRect(0, 0, W, STRIP);
    text(g, ctaLine(c), W / 2, 38, { size: 30, weight: 800, align: 'center', color: '#d9a441', maxW: 960 });
  },
};

export const SCENES = [storePhone, storeScroll, storeCarousel, rocket, gym, popBook, worm, hero, race, news, infomercial, galaxy, wizard, twoButtons, thisIsFine, distracted, enjoyer, stonks];
export const sceneById = (id) => (id === 'cycle' ? CYCLE : SCENES.find((s) => s.id === id) || null);

/** The head's wobble for a scene at time t (pixels); the recorder writes the same sin() into ffmpeg's overlay. */
export function bobAt(scene, t) {
  const b = scene && scene.bob;
  if (!b) return { dx: 0, dy: 0 };
  return { dx: b.ax * Math.sin(2 * Math.PI * b.f * t * 0.5), dy: b.ay * Math.sin(2 * Math.PI * b.f * t * 0.25) };
}

// Five quiet intros for the Eye Jump reel (David, Dec 10: "more minimal, quiet, not crowded, not AI
// slop"). Same timing plan as intro.js (introPlan: hook → demo → 3 · 2 · 1 → GO), drawn from t only so
// the recorder can step it. One idea on screen at a time, the app's own paper/ink/gold, slow easing,
// no bursts, no shakes, no emoji. Style 0 is the original loud intro in intro.js.
//
//   1 Line       one serif line on a paper wash; the real highlight demos; plain numerals
//   2 Count-jump the numbers themselves jump: 3 on the left chunk, 2 on the right, 1 back left
//   3 Spotlight  the sheet goes dark, a soft light glides left → right; outline numerals
//   4 Native     everything inside the app's own letterhead and timer; underline that jumps
//   5 Card       a small paper card with a two-bar diagram, then the numeral in the same card

import { chunkBox, countAt } from './intro.js';

export const QUIET_STYLES = [
  { id: 1, name: 'Line', note: 'One serif line, the real highlight demos, plain numerals' },
  { id: 2, name: 'Count-jump', note: 'The numbers jump left, right, left: the countdown is the lesson' },
  { id: 3, name: 'Spotlight', note: 'Dark sheet, a soft light glides left to right' },
  { id: 4, name: 'Native', note: "Inside the app's own letterhead; an underline that jumps" },
  { id: 5, name: 'Card', note: 'A small paper card with a two-bar diagram, then the numeral' },
  { id: 6, name: 'Simple', note: '"Can you pass this reading test?" 1 s, a ball jumps left to right 1.5 s, arrow + GO' },
];

// Style 6 (David, Dec 11): no countdown, no "look here" arrows. Fixed length, Length slider ignored.
//   0 – 0.5 s   "Can you pass this reading test?"        (passage blurred)
//   0.5 – 1.25 s "Jump your eyes from left to right" and a ball hopping across the chunks (blurred)
//   1.25 – 1.45 s an arrow points at the first chunk, GO   (first chunk sharp and lit)
//   1.45 s      reading starts; GO fades out over 0.3 s
export const SIMPLE = { hook: 0.5, demo: 0.75, go: 0.2, fade: 0.3 };
/* o: { hook, demo, go } seconds and hop (seconds per ball jump); any left out use SIMPLE */
export function simplePlan(o = {}) {
  if (typeof o === 'number') o = { hook: o };
  const pick = (v, d) => (v > 0 ? v : d);
  const h = pick(o.hook, SIMPLE.hook), d = h + pick(o.demo, SIMPLE.demo), go = pick(o.go, SIMPLE.go), total = d + go;
  return { simple: true, total, hook: [0, h], demo: [h, d], hop: pick(o.hop, 0), jumpStep: 0, arrow: [d, total], count: [d, total], perCount: go / 3, go: [total, total + SIMPLE.fade] };
}

const INK = '#11161a', PAPER = '#efe6d0', GOLD = '#d9a441', SOFT = '#5b5546', CREAM = '#f6efe0';
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ramp = (t, a, b) => (b <= a ? (t >= b ? 1 : 0) : clamp01((t - a) / (b - a)));
const ease = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const fade = (t, a, b, inn = 0.35, out = 0.35) => Math.min(ramp(t, a, a + inn), 1 - ramp(t, b - out, b));

function font(g, weight, size, fam = 'Inter') { g.font = `${weight} ${size}px ${fam}`; }
function say(g, s, x, y, size, o = {}) {
  g.save(); font(g, o.weight || 400, size, o.fam || 'Inter');
  g.textAlign = o.align || 'center'; g.textBaseline = 'middle'; g.globalAlpha *= o.alpha ?? 1;
  if (o.track) { try { g.letterSpacing = o.track + 'px'; } catch (e) { /* older canvas */ } }
  g.fillStyle = o.color || INK;
  // faux bold for the serif (it has one weight): an outline of the same ink under the fill
  if (o.bold > 0) { g.strokeStyle = g.fillStyle; g.lineWidth = o.bold * 2; g.lineJoin = 'round'; g.strokeText(s, x, y); }
  g.fillText(s, x, y); g.restore();
}
function sheetBox(geo) {
  const z = geo.zoom, s = geo.sheet;
  return { x: s.x * z, y: s.y * z, w: s.w * z, h: s.h * z, top: (s.y + 32) * z };
}
/** The window of the sheet under the letterhead, in frame px. */
function windowBox(geo) { const b = sheetBox(geo); return { x: b.x + 4, y: b.top, w: b.w - 8, h: b.y + b.h - b.top - 4 }; }

/** A quiet "look up here" pointer just above the seam between the halves, centred. */
function lookUp(g, geo, a) {
  if (a <= 0) return;
  // sits just above the seam, inside the top half, so no bottom scene covers it
  const x = geo.fw / 2, y0 = geo.topH - 78, y1 = y0 - 120;
  g.save(); g.globalAlpha = a;
  g.fillStyle = 'rgba(17,22,26,.72)'; g.beginPath(); g.roundRect(x - 120, y0 - 6, 240, 54, 27); g.fill();
  say(g, 'look up here', x, y0 + 21, 26, { weight: 500, color: CREAM, track: 1 });
  g.strokeStyle = CREAM; g.lineWidth = 3; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x, y0 - 14); g.lineTo(x, y1); g.moveTo(x - 12, y1 + 14); g.lineTo(x, y1); g.lineTo(x + 12, y1 + 14); g.stroke();
  g.restore();
}

// ── what the page needs from each style: blur/veil for the passage and which real chunk is lit ──

/** { blur (stage px), keepFirst } for the passage at t. */
export function quietVeil(style, plan, t) {
  const [c0, c1] = plan.count;
  if (t >= c1) return { blur: 0, keepFirst: false };
  const outro = 1 - ramp(t, c1 - 0.15, c1);
  if (style === 6) return { blur: 2.6 * outro, keepFirst: t >= c0 };
  if (style === 4) return { blur: 0, keepFirst: false };
  if (style === 2) return { blur: 1.6 * ramp(t, 0, 0.4) * outro, keepFirst: false };
  if (style === 3) return { blur: 0, keepFirst: false };
  if (t >= c0) return { blur: 2 * outro, keepFirst: true };
  return { blur: 2.4 * (1 - ramp(t, plan.hook[1] + 0.6, plan.hook[1] + 1.1)), keepFirst: false };
}

/** The real highlight in the passage during the intro, or null: { i, prev, since }. */
export function quietDemo(style, plan, t, available) {
  const [c0, c1] = plan.count;
  const first = plan.hook[1] + 0.9; // after the line has been read
  if (style === 6) return t >= c0 && t < c1 ? { i: 0, prev: -1, since: t - c0 } : null;
  if (t >= c0 && t < c1) return style === 2 || style === 3 ? null : { i: 0, prev: -1, since: t - c0 };
  if (style !== 1 && style !== 5) return null;
  if (t < first || t >= c0) return null;
  const n = Math.min(4, available);
  const step = (c0 - first) / n;
  if (step < 0.3) return null;
  const i = Math.min(n - 1, Math.floor((t - first) / step));
  return { i, prev: i - 1, since: t - (first + i * step) };
}

// ── drawing ──

export function drawQuiet(style, g, plan, t, geo) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, geo.fw, geo.fh);
  if (t >= plan.go[1]) return false;
  const W = windowBox(geo);
  const cx = W.x + W.w / 2, cy = W.y + W.h / 2;
  const [c0, c1] = plan.count;
  const cnt = countAt(plan, t);
  const hookEnd = plan.hook[1] + 0.9; // the line holds a little past the loud intro's hook
  if (style === 6) return drawSimple(g, plan, t, geo, W, cx, cy);

  if (style === 1) {
    // a paper wash with one line, lifting for the demo, back (lighter) for the count
    const wash = t < c0 ? 0.9 * (1 - ramp(t, hookEnd - 0.2, hookEnd + 0.3)) : 0.72 * (1 - ramp(t, c1 - 0.15, c1));
    if (wash > 0) { g.fillStyle = `rgba(239,230,208,${wash})`; g.fillRect(W.x, W.y, W.w, W.h); }
    const a = fade(t, 0.15, hookEnd + 0.2, 0.5, 0.4);
    say(g, 'Let your eyes jump.', cx, cy - 34, 72, { fam: '"Instrument Serif"', alpha: a });
    say(g, 'LEFT   →   RIGHT', cx, cy + 46, 24, { weight: 500, color: SOFT, track: 4, alpha: a * ramp(t, 0.6, 1.1) });
    if (cnt) {
      const k = 1 - ease(cnt.p) * 0.06;
      g.save(); g.translate(cx, cy + 40); g.scale(k, k);
      say(g, String(cnt.n), 0, 0, 230, { fam: '"Instrument Serif"', alpha: Math.min(ramp(cnt.p, 0, 0.18), 1 - ramp(cnt.p, 0.8, 1)) });
      g.restore();
    }
    lookUp(g, geo, fade(t, hookEnd, c1, 0.4, 0.3));
    return true;
  }

  if (style === 2) {
    // the countdown is the lesson: each number sits on the chunk the eyes should be on
    const wash = 0.55 * ramp(t, 0, 0.4) * (1 - ramp(t, c1 - 0.15, c1));
    g.fillStyle = `rgba(239,230,208,${wash})`; g.fillRect(W.x, W.y, W.w, W.h);
    const a = fade(t, 0.15, c0 + 0.1, 0.5, 0.4);
    say(g, 'Follow the number.', cx, W.y + W.h - 120, 60, { fam: '"Instrument Serif"', alpha: a });
    say(g, 'It jumps left, then right.', cx, W.y + W.h - 62, 26, { weight: 500, color: SOFT, alpha: a * ramp(t, 0.7, 1.2) });
    // before the count: a small gold dot rehearses the jump on the first row
    const L0 = chunkBox(geo, 0, 0), R0 = chunkBox(geo, 0, geo.cols - 1);
    if (L0 && R0) {
      const beat = 0.8, s0 = hookEnd;
      if (t >= s0 && t < c0) {
        const k = (t - s0) / beat, i = Math.floor(k), f = ease((k - i) / 0.35);
        const from = i % 2 ? R0 : L0, to = i % 2 ? L0 : R0;
        const x = from.cx + (to.cx - from.cx) * f, y = from.cy - 6 - Math.sin(f * Math.PI) * 40;
        g.fillStyle = GOLD; g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill();
      }
      if (cnt) {
        // 3 on the left chunk, 2 on the right, 1 back on the left, where the reading starts
        const at = [L0, R0, L0][3 - cnt.n];
        const a2 = Math.min(ramp(cnt.p, 0, 0.12), 1 - ramp(cnt.p, 0.85, 1));
        g.save(); g.globalAlpha = a2;
        g.fillStyle = 'rgba(217,164,65,.28)'; g.strokeStyle = GOLD; g.lineWidth = 4;
        g.beginPath(); g.roundRect(at.x - 8, at.y - 6, at.w + 16, at.h + 12, 12); g.fill(); g.stroke();
        g.restore();
        say(g, String(cnt.n), at.cx, at.y + at.h + 92, 130, { weight: 600, alpha: a2 });
      }
    }
    lookUp(g, geo, fade(t, hookEnd, c1, 0.4, 0.3));
    return true;
  }

  if (style === 3) {
    // dark sheet, one soft light; the light is the instruction
    const dark = 0.8 * ramp(t, 0, 0.4) * (1 - ramp(t, c1 - 0.1, c1 + 0.25));
    const L0 = chunkBox(geo, 0, 0), R0 = chunkBox(geo, 0, geo.cols - 1);
    let lx = cx, ly = cy, lr = 0;
    if (L0 && R0) {
      if (t < c0) { const k = (t - hookEnd) / 0.9; const i = Math.max(0, Math.floor(k)); const f = ease((k - i) / 0.5); const a0 = i % 2 ? R0 : L0, a1 = i % 2 ? L0 : R0; lx = a0.cx + (a1.cx - a0.cx) * (k < 0 ? 0 : f); ly = L0.cy; lr = 170 * ramp(t, hookEnd - 0.3, hookEnd + 0.2); }
      else { lx = L0.cx; ly = L0.cy; lr = 170; }
    }
    if (dark > 0) {
      g.save(); g.beginPath(); g.rect(W.x, W.y, W.w, W.h); g.clip();
      g.fillStyle = `rgba(3,9,11,${dark})`; g.fillRect(W.x, W.y, W.w, W.h);
      if (lr > 0) {
        g.globalCompositeOperation = 'destination-out';
        const rg = g.createRadialGradient(lx, ly, lr * 0.25, lx, ly, lr);
        rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rg; g.beginPath(); g.ellipse(lx, ly, lr * 1.5, lr * 0.6, 0, 0, 7); g.fill();
      }
      g.restore();
    }
    const a = fade(t, 0.2, c0, 0.6, 0.4);
    say(g, 'Follow the light.', cx, W.y + W.h - 110, 62, { fam: '"Instrument Serif"', color: CREAM, alpha: a });
    if (cnt) {
      g.save(); g.globalAlpha = Math.min(ramp(cnt.p, 0, 0.15), 1 - ramp(cnt.p, 0.8, 1)) * 0.9;
      font(g, 300, 260); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 2.5; g.strokeStyle = CREAM;
      g.strokeText(String(cnt.n), cx, cy + 60); g.restore();
      say(g, 'start here', L0 ? L0.cx : cx, L0 ? L0.y + L0.h + 34 : cy, 24, { weight: 500, color: CREAM, alpha: ramp(t, c0, c0 + 0.4) * 0.9 });
    }
    lookUp(g, geo, fade(t, hookEnd, c1, 0.4, 0.3));
    return true;
  }

  if (style === 4) {
    // inside the app's own chrome: the letterhead carries the instruction and the count
    const b = sheetBox(geo), lh = { x: b.x + 4, y: b.y + 4, w: b.w - 8, h: (30 - 2) * geo.zoom };
    g.fillStyle = '#e3d6b8'; g.fillRect(lh.x, lh.y, lh.w, lh.h);
    const msg = t < c0 ? 'Jump your eyes, left to right' : cnt ? `Starting in ${cnt.n}` : 'Go';
    say(g, msg, lh.x + lh.w / 2, lh.y + lh.h / 2, 26, { weight: 600 });
    if (t >= c0 && t < c1) { g.fillStyle = '#15424a'; g.fillRect(lh.x, lh.y + lh.h - 8, lh.w * ramp(t, c0, c1), 8); }
    // the rest of the passage steps back; the first two rows stay
    const r1 = chunkBox(geo, 1, 0);
    const fromY = r1 ? r1.y + r1.h + 10 : W.y + 200;
    const wash = 0.7 * ramp(t, 0, 0.4) * (1 - ramp(t, c1 - 0.15, c1));
    g.fillStyle = `rgba(239,230,208,${wash})`; g.fillRect(W.x, fromY, W.w, W.y + W.h - fromY);
    // an underline that reads the first two rows and jumps between chunks
    const seq = [[0, 0], [0, geo.cols - 1], [1, 0], [1, geo.cols - 1]].map(([r, c]) => chunkBox(geo, r, c)).filter(Boolean);
    if (t < c0 && t >= 0.5 && seq.length) {
      const step = (c0 - 0.5) / seq.length, k = (t - 0.5) / step, i = Math.min(seq.length - 1, Math.floor(k)), f = k - i;
      const bx = seq[i];
      g.strokeStyle = INK; g.lineWidth = 4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(bx.x + 6, bx.y + bx.h + 2); g.lineTo(bx.x + 6 + (bx.w - 12) * ease(f / 0.55), bx.y + bx.h + 2); g.stroke();
      if (i > 0 && f < 0.35) { const p = seq[i - 1], q = ease(f / 0.35); g.strokeStyle = `rgba(21,66,74,${1 - q})`; g.lineWidth = 3; g.beginPath(); g.moveTo(p.x + p.w - 6, p.y + p.h + 2); g.quadraticCurveTo((p.x + p.w + bx.x) / 2, Math.min(p.y, bx.y) - 30, bx.x + 6, bx.y + bx.h + 2); g.stroke(); }
    }
    if (cnt) say(g, String(cnt.n), cx, cy + 90, 180, { weight: 300, alpha: Math.min(ramp(cnt.p, 0, 0.15), 1 - ramp(cnt.p, 0.8, 1)) });
    lookUp(g, geo, fade(t, 1.2, c1, 0.4, 0.3));
    return true;
  }

  // style 5: a small paper card
  const blurA = ramp(t, 0, 0.35) * (1 - ramp(t, c1 - 0.15, c1));
  g.fillStyle = `rgba(3,9,11,${0.35 * blurA})`; g.fillRect(W.x, W.y, W.w, W.h);
  const cardOn = t < c0 ? fade(t, 0.1, hookEnd + 0.25, 0.45, 0.35) : fade(t, c0, c1 + 0.2, 0.3, 0.35);
  if (cardOn > 0) {
    const counting = t >= c0;
    const cw = counting ? 300 : 680, ch = counting ? 300 : 330;
    const lift = (1 - cardOn) * 16;
    const x = cx - cw / 2, y = cy - ch / 2 + lift + (counting ? 40 : 0);
    g.save(); g.globalAlpha = cardOn;
    g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 30; g.shadowOffsetY = 10;
    g.fillStyle = CREAM; g.beginPath(); g.roundRect(x, y, cw, ch, 18); g.fill();
    g.shadowColor = 'transparent'; g.strokeStyle = 'rgba(17,22,26,.14)'; g.lineWidth = 2; g.stroke();
    if (!counting) {
      say(g, 'EYE JUMP', cx, y + 58, 22, { weight: 600, color: '#a87a25', track: 5 });
      say(g, 'Read the left chunk,', cx, y + 122, 50, { fam: '"Instrument Serif"' });
      say(g, 'then jump to the right.', cx, y + 176, 50, { fam: '"Instrument Serif"' });
      // two bars and a hopping dot
      const by = y + 258, bw = 170, gap = 140;
      g.fillStyle = 'rgba(17,22,26,.16)'; g.beginPath(); g.roundRect(cx - gap / 2 - bw, by, bw, 14, 7); g.fill(); g.beginPath(); g.roundRect(cx + gap / 2, by, bw, 14, 7); g.fill();
      const k = (t * 1.1) % 2, f = ease((k % 1) / 0.5), dir = k < 1 ? 1 : -1;
      const ax = cx - gap / 2 - bw / 2, bx2 = cx + gap / 2 + bw / 2;
      const px = dir > 0 ? ax + (bx2 - ax) * f : bx2 + (ax - bx2) * f;
      g.fillStyle = GOLD; g.beginPath(); g.arc(px, by + 7 - Math.sin(f * Math.PI) * 34, 11, 0, 7); g.fill();
    } else if (cnt) {
      say(g, String(cnt.n), cx, y + ch / 2 + 8, 190, { fam: '"Instrument Serif"', alpha: Math.min(ramp(cnt.p, 0, 0.15), 1 - ramp(cnt.p, 0.82, 1)) });
    }
    g.restore();
  }
  lookUp(g, geo, fade(t, hookEnd, c1, 0.4, 0.3));
  return true;
}

/** Style 6: one line, then a ball that jumps across the blurred passage, then an arrow and GO. */
function drawSimple(g, plan, t, geo, W, cx, cy) {
  const [h0, h1] = plan.hook, [d0, d1] = plan.demo, [c0, c1] = plan.count, [g0, g1] = plan.go;
  // a paper wash behind the words while the passage is blurred
  const wash = 0.78 * ramp(t, 0, 0.12) * (1 - ramp(t, c0 - 0.1, c0 + 0.15));
  if (wash > 0) { g.fillStyle = `rgba(239,230,208,${wash})`; g.fillRect(W.x, W.y, W.w, W.h); }

  // 1. the question
  const qa = fade(t, h0, h1, 0.15, 0.18);
  if (qa > 0) {
    const lift = (1 - ease(ramp(t, 0, 0.25))) * 14;
    say(g, 'Can you pass', cx, cy - 50 + lift, 92, { fam: '"Instrument Serif"', alpha: qa, bold: geo.bold });
    say(g, 'this reading test?', cx, cy + 46 + lift, 92, { fam: '"Instrument Serif"', alpha: qa, bold: geo.bold });
  }

  // 2. the instruction and the ball
  const da = fade(t, d0, d1, 0.15, 0.15);
  if (da > 0) {
    // in the upper part of the screen, just under the rows the ball hops on
    const b2 = chunkBox(geo, 2, 0) || chunkBox(geo, 1, 0), ty = (b2 ? b2.y + b2.h : W.y + 260) + 120;
    say(g, 'Jump your eyes', cx, ty, 76, { fam: '"Instrument Serif"', alpha: da, bold: geo.bold });
    say(g, 'from left to right', cx, ty + 78, 76, { fam: '"Instrument Serif"', alpha: da, bold: geo.bold });
    // the ball hops chunk to chunk: row 0 left → right, row 1 left → right, ...
    const seq = [];
    for (let r = 0; r < 3 && seq.length < 6; r++) for (let c = 0; c < geo.cols; c++) { const b = chunkBox(geo, r, c); if (b) seq.push(b); }
    if (seq.length) {
      // plan.hop: seconds per jump (the ball loops over the first rows); 0 = four jumps spread over the whole part
      const step = plan.hop > 0 ? plan.hop : (d1 - d0) / Math.min(seq.length, 4);
      const hops = plan.hop > 0 ? Infinity : Math.min(seq.length, 4);
      const k = Math.max(0, (t - d0) / step), n = Math.min(hops - 1, Math.floor(k)), f = ease(clamp01((k - n) / 0.45));
      const i = n % seq.length, from = seq[(n - 1 + seq.length) % seq.length], to = seq[i];
      const moving = n > 0 && f < 1;
      const x = moving ? from.cx + (to.cx - from.cx) * f : to.cx;
      const y = (moving ? from.cy + (to.cy - from.cy) * f : to.cy) - (moving ? Math.sin(f * Math.PI) * 70 : 0);
      // a soft gold glow on the chunk the ball sits on
      g.save(); g.globalAlpha = da * (moving ? 0.35 : 1);
      g.fillStyle = 'rgba(217,164,65,.22)'; g.beginPath(); g.roundRect(to.x - 6, to.y - 4, to.w + 12, to.h + 8, 12); g.fill();
      g.restore();
      g.save(); g.globalAlpha = da;
      g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 14; g.shadowOffsetY = 6;
      g.fillStyle = GOLD; g.beginPath(); g.arc(x, y, 22, 0, 7); g.fill();
      g.restore();
    }
  }

  // 3. the arrow at the first chunk, and GO (GO fades as the reading starts)
  const first = chunkBox(geo, 0, 0);
  const aa = t < c1 ? ramp(t, c0, c0 + 0.15) : 1 - ramp(t, g0, g1);
  if (aa > 0 && first) {
    const tipX = first.cx, tipY = first.y + first.h + 14;
    const nudge = Math.abs(Math.sin((t - c0) * Math.PI * 2.5)) * 14;
    const tailY = tipY + 170;
    g.save(); g.globalAlpha = aa;
    g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = 10; g.lineCap = 'round'; g.lineJoin = 'round';
    g.translate(0, nudge);
    g.beginPath(); g.moveTo(tipX, tailY); g.lineTo(tipX, tipY + 30); g.stroke();
    g.beginPath(); g.moveTo(tipX, tipY); g.lineTo(tipX - 28, tipY + 38); g.lineTo(tipX + 28, tipY + 38); g.closePath(); g.fill();
    g.restore();
    const pop = 1 + 0.12 * (1 - ease(ramp(t, c0, c0 + 0.2)));
    g.save(); g.globalAlpha = aa; g.translate(tipX, tailY + 90 + nudge); g.scale(pop, pop);
    font(g, 900, 130); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = INK; g.strokeText('GO', 0, 0);
    g.fillStyle = GOLD; g.fillText('GO', 0, 0);
    g.restore();
  }
  return true;
}

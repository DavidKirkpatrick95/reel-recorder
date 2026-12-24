// The intro before the first chunk lights: a headline that slams in, a demo of the jump on the
// passage's first chunks, arrows from the face half pointing up at the game, then 3 · 2 · 1 and GO.
// Everything is a function of t (seconds from the start of the video), so the recorder can step it.
// The plan/beat functions are pure (client/src/lib/eyeJumpSim.test.ts checks them); drawIntro paints
// the overlay canvas over the whole 1080 × 1920 frame, and introSound plays the tick / whoosh.
import * as L from './logic.js';

export const INTRO_MIN = 3;
export const INTRO_MAX = 12;
export const GO_SEC = 0.55;
const DEMO_JUMPS = 4; // chunks lit in the demo: left, right, next row left, next row right

const PAL = { ink: '#11161a', paper: '#efe6d0', gold: '#d9a441', goldDeep: '#a87a25', teal: '#15424a', tealLit: '#3fa3a8', deep: '#03090b' };

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ramp = (t, a, b) => (b <= a ? (t >= b ? 1 : 0) : clamp01((t - a) / (b - a)));
export const easeOutCubic = (x) => 1 - Math.pow(1 - clamp01(x), 3);
/** Overshoots past 1 then settles: the "punch" of a slam or a numeral. */
export function easeOutBack(x, k = 1.9) {
  const p = clamp01(x) - 1;
  return 1 + (k + 1) * p * p * p + k * p * p;
}

/**
 * The beats for an intro of `sec` seconds. The countdown is always the last 3 s (shorter only when the
 * whole intro is under 3 s); what is left before it is split into the headline (about 30 %) and the demo.
 * Reading starts at `total`; the GO flash runs on GO_SEC past it.
 */
export function introPlan(sec) {
  const total = Math.min(INTRO_MAX, Math.max(INTRO_MIN, Number(sec) || 0));
  const countLen = Math.min(3, total);
  const c0 = total - countLen;
  const pre = c0;
  const hookEnd = Math.min(1.15, pre * 0.32);
  const demo = [hookEnd, c0];
  const step = (demo[1] - demo[0] - 0.25) / DEMO_JUMPS;
  return {
    total,
    hook: [0, hookEnd],
    demo,
    jumpStep: step,
    arrow: [Math.max(0, hookEnd - 0.25), c0 + countLen / 3],
    count: [c0, total],
    perCount: countLen / 3,
    go: [total, total + GO_SEC],
  };
}

/** Which beat is on screen at t. */
export function introBeat(plan, t) {
  if (t < plan.hook[1]) return 'hook';
  if (t < plan.demo[1]) return 'demo';
  if (t < plan.count[1]) return 'count';
  if (t < plan.go[1]) return 'go';
  return 'done';
}

/** The countdown numeral at t: n = 3, 2 or 1 and p = how far through its second (0..1). null outside. */
export function countAt(plan, t) {
  if (t < plan.count[0] || t >= plan.count[1]) return null;
  const k = Math.min(2, Math.floor((t - plan.count[0]) / plan.perCount));
  return { n: 3 - k, p: (t - plan.count[0] - k * plan.perCount) / plan.perCount };
}

/**
 * The demo highlight at t: which of the first chunks is lit (i), the one it jumped from (prev, or -1),
 * and the seconds since that jump; in the countdown, the first chunk. null when nothing is lit.
 * `available` = chunks in the passage.
 */
export function demoAt(plan, t, available = DEMO_JUMPS) {
  const n = Math.min(DEMO_JUMPS, available);
  if (n <= 0) return null;
  // in the countdown the first chunk stays lit: that is where the eyes start on GO
  if (t >= plan.count[0] && t < plan.count[1]) return { i: 0, prev: -1, since: t - plan.count[0] };
  if (plan.jumpStep <= 0.15) return null; // too short an intro for a demo
  const first = plan.demo[0] + 0.25;
  if (t < first || t >= plan.demo[1]) return null;
  const i = Math.min(n - 1, Math.floor((t - first) / plan.jumpStep));
  return { i, prev: i - 1, since: t - (first + i * plan.jumpStep) };
}

/** Blur (in stage px, on the passage), dark veil (0..1, over the top half) at t, and whether the first chunk stays sharp. */
export function veilAt(plan, t) {
  const [, h] = plan.hook;
  const [c0, c1] = plan.count;
  if (t >= c1) return { blur: 0, dim: 0, keepFirst: false };
  if (t >= c0) {
    const inn = ramp(t, c0, c0 + 0.25);
    const out = 1 - ramp(t, c1 - 0.12, c1);
    const k = inn * out;
    return { blur: 2.4 * k, dim: 0.58 * k, keepFirst: true };
  }
  // the headline: blurred and dark; clearing into the demo
  const clear = ramp(t, h, h + 0.3);
  return { blur: 3.5 * (1 - clear), dim: 0.7 * (1 - clear) * ramp(t, 0, 0.12), keepFirst: false };
}

/** The arrows' bounce: 0 at rest, up to 1 at the top of each hop (two hops a second). */
export function bounce(t, hz = 2) {
  return Math.abs(Math.sin(Math.PI * hz * t));
}

/** Countdown ticks and the GO whoosh, in seconds from the start of the video. */
export function introSoundTimes(plan) {
  if (plan.simple) return [{ t: plan.count[0], kind: 'go', n: 0 }]; // style 6: no countdown, the whoosh lands on GO
  const out = [];
  for (let k = 0; k < 3; k++) out.push({ t: plan.count[0] + k * plan.perCount, kind: 'tick', n: 3 - k });
  out.push({ t: plan.total, kind: 'go', n: 0 });
  return out;
}

/** Where a chunk of the grid sits in the 1080 × 1920 frame (the top half's stage is scaled by zoom). */
export function chunkBox(geo, row, col) {
  const { zoom, sheet, padX, gridWidth, fontSize, lineHeight, cols, grid } = geo;
  const chunk = grid[row]?.[col];
  if (chunk === undefined) return null;
  const span = L.chunkSpan(chunk, col, cols, gridWidth, fontSize);
  const gx = sheet.x + L.SHEET_BORDER + padX;
  const gy = sheet.y + L.SHEET_BORDER + L.LETTERHEAD_H + L.SHEET_PAD_Y;
  const top = gy + row * L.rowPitch(lineHeight) + 2;
  const h = lineHeight + 12;
  return { x: zoom * (gx + span.left), y: zoom * top, w: zoom * (span.right - span.left), h: zoom * h, cx: zoom * (gx + span.center), cy: zoom * (top + h / 2) };
}

// ── drawing ──

function txt(g, s, x, y, font, fill, stroke = PAL.ink, sw = 0, align = 'center') {
  g.font = font; g.textAlign = align; g.textBaseline = 'middle';
  if (sw > 0) { g.lineJoin = 'round'; g.lineWidth = sw; g.strokeStyle = stroke; g.strokeText(s, x, y); }
  g.fillStyle = fill; g.fillText(s, x, y);
}

function rrect(g, x, y, w, h, r, fresh = true) {
  if (fresh) g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

/** Two cartoon eyes whose pupils look the way the jump goes (look: -1 left .. 1 right, up: -1 .. 1). */
function eyes(g, x, y, s, look, up) {
  for (const dx of [-0.62, 0.62]) {
    const ex = x + dx * s, ey = y;
    g.beginPath();
    g.moveTo(ex - 0.55 * s, ey);
    g.quadraticCurveTo(ex, ey - 0.62 * s, ex + 0.55 * s, ey);
    g.quadraticCurveTo(ex, ey + 0.62 * s, ex - 0.55 * s, ey);
    g.closePath();
    g.fillStyle = '#fbf6ea'; g.fill(); g.lineWidth = Math.max(2, s * 0.09); g.strokeStyle = PAL.ink; g.stroke();
    const px = ex + look * 0.22 * s, py = ey + up * 0.1 * s;
    g.beginPath(); g.arc(px, py, 0.22 * s, 0, Math.PI * 2); g.fillStyle = PAL.teal; g.fill();
    g.beginPath(); g.arc(px, py, 0.11 * s, 0, Math.PI * 2); g.fillStyle = PAL.ink; g.fill();
    g.beginPath(); g.arc(px + 0.07 * s, py - 0.07 * s, 0.045 * s, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
  }
}

/** A fat arrow pointing up, its tip at (x, tipY). */
function upArrow(g, x, tipY, len, scale) {
  const hw = 62 * scale, sw = 24 * scale, hh = 78 * scale;
  g.beginPath();
  g.moveTo(x, tipY);
  g.lineTo(x + hw, tipY + hh); g.lineTo(x + sw, tipY + hh); g.lineTo(x + sw, tipY + len);
  g.lineTo(x - sw, tipY + len); g.lineTo(x - sw, tipY + hh); g.lineTo(x - hw, tipY + hh);
  g.closePath();
  g.save(); g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 18; g.shadowOffsetY = 6;
  g.fillStyle = PAL.gold; g.fill(); g.restore();
  g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = PAL.ink; g.stroke();
}

function chunkOutline(g, b, pad, color, width, alpha) {
  g.save(); g.globalAlpha = alpha; rrect(g, b.x - pad, b.y - pad, b.w + 2 * pad, b.h + 2 * pad, 14 + pad);
  g.lineWidth = width; g.strokeStyle = color; g.stroke(); g.restore();
}

/**
 * Paint the intro over the frame at t. geo: chunkBox's layout plus timeline (the passage's chunks),
 * fw/fh (1080 × 1920) and topH (960). Returns false once there is nothing left to draw.
 */
export function drawIntro(g, plan, t, geo) {
  const { fw, topH } = geo;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, g.canvas.width, g.canvas.height);
  if (t >= plan.go[1]) return false;
  const CX = 510; // a little left of centre, clear of Instagram's buttons on the right
  const beat = introBeat(plan, t);
  const b0 = geo.timeline.length ? chunkBox(geo, geo.timeline[0].row, geo.timeline[0].col) : null;

  // the dark veil over the top half (with a window over the first chunk in the countdown)
  const v = veilAt(plan, t);
  if (v.dim > 0.001) {
    g.save();
    g.fillStyle = `rgba(3,9,11,${v.dim})`;
    g.beginPath(); g.rect(0, 0, fw, topH);
    if (beat === 'count' && b0) { rrect(g, b0.x - 12, b0.y - 12, b0.w + 24, b0.h + 24, 18, false); }
    g.fill('evenodd');
    g.restore();
  }

  // ── beat 1: the headline slams in ──
  const hideHead = ramp(t, plan.hook[1], plan.hook[1] + 0.3);
  if (t < plan.hook[1] + 0.3) {
    const a = 1 - hideHead;
    const lift = -60 * easeOutCubic(hideHead);
    g.save(); g.globalAlpha = a;
    // line 1 drops in
    const p1 = easeOutCubic(ramp(t, 0, 0.22));
    g.globalAlpha = a * p1;
    txt(g, 'GET READY TO', CX, 360 + lift - 40 * (1 - p1), '700 50px Inter', PAL.paper, PAL.deep, 10);
    // line 2 slams: from 2.4× to 1× with overshoot, then a short shake
    const land = 0.12, slam = 0.3;
    const p2 = ramp(t, land, land + slam);
    if (t >= land) {
      const s = 2.4 + (1 - 2.4) * easeOutBack(p2, 1.4);
      const since = t - (land + slam);
      const shake = since > 0 ? Math.sin(since * 70) * 16 * Math.exp(-since * 9) : 0;
      g.globalAlpha = a * clamp01(p2 * 3);
      g.save(); g.translate(CX + shake, 470 + lift); g.scale(s, s);
      txt(g, 'JUMP YOUR EYES', 0, 0, '700 92px Inter', PAL.gold, PAL.ink, 16);
      g.restore();
      // the burst as it lands
      if (since > 0 && since < 0.35) {
        const q = since / 0.35;
        g.globalAlpha = a * (1 - q);
        g.strokeStyle = PAL.paper; g.lineWidth = 6; g.lineCap = 'round';
        for (let k = 0; k < 14; k++) {
          const ang = (k / 14) * Math.PI * 2 + 0.2;
          const r1 = 330 + 160 * easeOutCubic(q), r2 = r1 + 60 * (1 - q);
          g.beginPath();
          g.moveTo(CX + Math.cos(ang) * r1, 470 + lift + Math.sin(ang) * r1 * 0.42);
          g.lineTo(CX + Math.cos(ang) * r2, 470 + lift + Math.sin(ang) * r2 * 0.42);
          g.stroke();
        }
      }
    }
    // line 3: LEFT → RIGHT pill, a dot hopping left to right in the game's arc
    const p3 = ramp(t, 0.4, 0.62);
    if (p3 > 0) {
      const s = 0.4 + 0.6 * easeOutBack(p3, 2.2);
      g.globalAlpha = a * clamp01(p3 * 2);
      g.save(); g.translate(CX, 600 + lift); g.scale(s, s);
      rrect(g, -330, -58, 660, 116, 58); g.fillStyle = PAL.paper; g.fill(); g.lineWidth = 7; g.strokeStyle = PAL.ink; g.stroke();
      txt(g, 'LEFT', -205, 2, '700 58px "JetBrains Mono"', PAL.ink, PAL.ink, 0);
      txt(g, 'RIGHT', 180, 2, '700 58px "JetBrains Mono"', PAL.ink, PAL.ink, 0);
      const hop = ((t - 0.4) / 0.55) % 1;
      const x1 = -110, x2 = 60, lift2 = 40;
      const d = easeOutCubic(Math.min(1, hop / 0.6));
      g.strokeStyle = PAL.teal; g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x1, 14); g.quadraticCurveTo((x1 + x2) / 2, 14 - 2 * lift2, x2, 14); g.globalAlpha = a * 0.35 * clamp01(p3 * 2); g.stroke();
      g.globalAlpha = a * clamp01(p3 * 2);
      const bx = x1 + (x2 - x1) * d, by = 14 - 4 * lift2 * d * (1 - d);
      g.beginPath(); g.moveTo(x2 - 4, 14); g.lineTo(x2 - 22, 2); g.lineTo(x2 - 22, 26); g.closePath(); g.fillStyle = PAL.teal; g.fill();
      g.beginPath(); g.arc(bx, by, 15, 0, Math.PI * 2); g.fillStyle = PAL.gold; g.fill(); g.lineWidth = 4; g.strokeStyle = PAL.ink; g.stroke();
      g.restore();
    }
    g.restore();
  }

  // ── beat 2: the demo label follows the highlight ──
  const d = demoAt(plan, t, geo.timeline.length);
  if (beat === 'demo' && t >= plan.demo[0] + 0.15) {
    const fadeIn = easeOutCubic(ramp(t, plan.demo[0] + 0.15, plan.demo[0] + 0.45));
    const fadeOut = 1 - ramp(t, plan.demo[1] - 0.2, plan.demo[1]);
    let x = CX, look = 0, up = 0, by = 0;
    const boxes = geo.timeline.slice(0, DEMO_JUMPS).map((c) => chunkBox(geo, c.row, c.col));
    if (d && boxes[d.i]) {
      const cur = boxes[d.i], prev = d.prev >= 0 ? boxes[d.prev] : null;
      const k = prev ? easeOutCubic(d.since / 0.35) : 1;
      x = prev ? prev.cx + (cur.cx - prev.cx) * k : cur.cx;
      look = prev ? Math.sign(cur.cx - prev.cx) * (1 - k * 0.6) : 0;
      up = prev && cur.cy !== prev.cy ? 0.8 * (1 - k) : 0;
      by = Math.max(...boxes.filter(Boolean).map((b) => b.y + b.h));
      // a gold glow ring around the lit chunk, pulsing as it lands
      const land = clamp01(d.since / 0.3);
      chunkOutline(g, cur, 8 + 18 * (1 - easeOutCubic(land)), PAL.gold, 6, (1 - land * 0.6) * fadeOut);
    } else if (boxes[0]) {
      x = boxes[0].cx; by = Math.max(...boxes.filter(Boolean).map((b) => b.y + b.h));
    }
    const w = 640, h = 112;
    const lx = Math.min(fw - 130 - w / 2, Math.max(40 + w / 2, x));
    const ly = Math.max(by + 30 + h / 2, 300) + 14 * (1 - fadeIn);
    g.save(); g.globalAlpha = fadeIn * fadeOut;
    // the pointer from the label up to the highlight
    const tipX = Math.min(lx + w / 2 - 50, Math.max(lx - w / 2 + 50, x));
    g.beginPath(); g.moveTo(tipX - 20, ly - h / 2 + 2); g.lineTo(tipX, ly - h / 2 - 22); g.lineTo(tipX + 20, ly - h / 2 + 2); g.closePath();
    g.fillStyle = PAL.ink; g.fill();
    rrect(g, lx - w / 2, ly - h / 2, w, h, 26); g.fillStyle = PAL.ink; g.fill(); g.lineWidth = 4; g.strokeStyle = PAL.gold; g.stroke();
    eyes(g, lx - w / 2 + 92, ly, 58, look, up);
    txt(g, 'JUMP LIKE THIS', lx + 70, ly + 2, '700 52px Inter', PAL.paper, PAL.ink, 0);
    g.restore();
  }

  // ── the arrows: from the face half, pointing up at the game ──
  if (t >= plan.arrow[0] && t < plan.arrow[1]) {
    const pin = ramp(t, plan.arrow[0], plan.arrow[0] + 0.35);
    const pout = 1 - ramp(t, plan.arrow[1] - 0.3, plan.arrow[1]);
    const s = 0.3 + 0.7 * easeOutBack(pin, 2.4);
    const hop = 34 * bounce(t - plan.arrow[0], 2);
    g.save(); g.globalAlpha = clamp01(pin * 2) * pout;
    for (const ax of [170, 860]) {
      const tip = topH - 120 - hop;
      g.save(); g.translate(ax, tip); g.scale(s, s);
      upArrow(g, 0, 0, 250, 1);
      txt(g, 'LOOK', 0, 318, '700 60px Inter', PAL.paper, PAL.ink, 12);
      txt(g, 'HERE', 0, 384, '700 60px Inter', PAL.gold, PAL.ink, 12);
      g.restore();
    }
    g.restore();
  }

  // ── beat 3: 3 · 2 · 1 ──
  const c = countAt(plan, t);
  if (c) {
    const NY = 540, R = 186;
    // the first chunk: where your eyes go on GO
    if (b0) {
      const pulse = 0.5 + 0.5 * Math.sin((t - plan.count[0]) * Math.PI * 4);
      chunkOutline(g, b0, 10 + 8 * pulse, PAL.gold, 6, 0.95);
    }
    const inK = easeOutBack(clamp01(c.p / 0.22), 2.2);
    const outK = ramp(c.p, 0.82, 1);
    const s = (1.7 + (1 - 1.7) * inK) * (1 - 0.25 * outK);
    const alpha = clamp01(c.p / 0.08) * (1 - outK);
    // the ring drains across the second
    g.save();
    g.globalAlpha = clamp01((t - plan.count[0]) / 0.2);
    g.beginPath(); g.arc(CX, NY, R, 0, Math.PI * 2); g.fillStyle = 'rgba(3,9,11,0.55)'; g.fill();
    g.lineWidth = 16; g.strokeStyle = 'rgba(239,230,208,0.18)'; g.stroke();
    g.beginPath(); g.arc(CX, NY, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - c.p)); g.strokeStyle = PAL.gold; g.lineCap = 'round'; g.stroke();
    g.restore();
    g.save(); g.globalAlpha = alpha; g.translate(CX, NY + 8); g.scale(s, s);
    txt(g, String(c.n), 0, 0, '700 250px Inter', PAL.paper, PAL.ink, 18);
    g.restore();
    const capA = clamp01((t - plan.count[0]) / 0.25);
    g.save(); g.globalAlpha = capA;
    txt(g, 'EYES ON THE GOLD BOX', CX, NY + R + 78, '700 46px Inter', PAL.gold, PAL.ink, 10);
    txt(g, 'then jump left → right', CX, NY + R + 134, '600 42px Inter', PAL.paper, PAL.ink, 9);
    g.restore();
  }

  // ── GO! as the first chunk lights ──
  if (t >= plan.go[0] && t < plan.go[1]) {
    const q = (t - plan.go[0]) / GO_SEC;
    const s = 0.7 + 0.9 * easeOutCubic(q);
    g.save(); g.globalAlpha = 1 - q * q;
    g.translate(CX, 540); g.scale(s, s);
    txt(g, 'GO!', 0, 0, '700 230px Inter', PAL.gold, PAL.ink, 18);
    g.restore();
    if (b0) chunkOutline(g, b0, 8 + 40 * easeOutCubic(q), PAL.gold, 8, 1 - q);
  }
  return true;
}

// ── sound: a tick per numeral (higher on 1) and a whoosh on GO, synthesised so no file is needed ──
export function introSound(ac, kind, n, when, dest = ac.destination) {
  if (kind === 'tick') {
    const o = ac.createOscillator(), gn = ac.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(n === 1 ? 1320 : 880, when);
    gn.gain.setValueAtTime(0.0001, when);
    gn.gain.exponentialRampToValueAtTime(0.5, when + 0.005);
    gn.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
    o.connect(gn).connect(dest); o.start(when); o.stop(when + 0.2);
    // a soft click on top
    const o2 = ac.createOscillator(), g2 = ac.createGain();
    o2.type = 'sine'; o2.frequency.setValueAtTime(n === 1 ? 2640 : 1760, when);
    g2.gain.setValueAtTime(0.0001, when); g2.gain.exponentialRampToValueAtTime(0.18, when + 0.002); g2.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
    o2.connect(g2).connect(dest); o2.start(when); o2.stop(when + 0.08);
    return;
  }
  // whoosh: noise through a band-pass sweeping up
  const len = 0.5, rate = ac.sampleRate;
  const buf = ac.createBuffer(1, Math.ceil(len * rate), rate);
  const ch = buf.getChannelData(0);
  let seed = 1234567;
  for (let i = 0; i < ch.length; i++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; ch[i] = (seed / 0x7fffffff) * 2 - 1; }
  const src = ac.createBufferSource(); src.buffer = buf;
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
  bp.frequency.setValueAtTime(300, when); bp.frequency.exponentialRampToValueAtTime(4200, when + 0.38);
  const gn = ac.createGain();
  gn.gain.setValueAtTime(0.0001, when); gn.gain.exponentialRampToValueAtTime(0.7, when + 0.12); gn.gain.exponentialRampToValueAtTime(0.0001, when + len);
  src.connect(bp).connect(gn).connect(dest); src.start(when); src.stop(when + len);
}

/**
 * The reward when the highlight crosses a LEVEL line (David, Dec 12: "satisfying, a reward"): a soft low punch,
 * a quick bright major arpeggio that rings out, and a few sparkles on top. Each level starts a whole tone higher
 * (capped), so the climb is heard as well as seen. `level` = the level being entered (2, 3, ...).
 */
export function levelUpSound(ac, level, when, dest = ac.destination) {
  const bus = ac.createDynamicsCompressor();
  bus.threshold.value = -14; bus.ratio.value = 4; bus.attack.value = 0.002; bus.release.value = 0.2;
  const master = ac.createGain(); master.gain.value = 0.9;
  bus.connect(master).connect(dest);
  const env = (g, t0, peak, attack, decay) => {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
  };
  // the punch: a short sine drop, felt more than heard
  const k = ac.createOscillator(), kg = ac.createGain();
  k.type = 'sine'; k.frequency.setValueAtTime(180, when); k.frequency.exponentialRampToValueAtTime(60, when + 0.12);
  env(kg, when, 0.55, 0.004, 0.16); k.connect(kg).connect(bus); k.start(when); k.stop(when + 0.25);
  // the arpeggio: root, third, fifth, octave; the last note rings with a little shimmer
  const step = Math.min(10, Math.max(0, (Number(level) || 2) - 2));
  const root = 523.25 * Math.pow(2, (2 * step) / 12);
  const notes = [1, 5 / 4, 3 / 2, 2];
  notes.forEach((r, i) => {
    const t0 = when + 0.03 + i * 0.06, last = i === notes.length - 1, f = root * r;
    for (const [type, gain, det] of [['triangle', last ? 0.32 : 0.24, 0], ['sine', last ? 0.2 : 0.14, 1200]]) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t0); o.detune.setValueAtTime(det, t0);
      if (last) { const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 6; lg.gain.value = 9; lfo.connect(lg).connect(o.detune); lfo.start(t0); lfo.stop(t0 + 0.9); }
      env(g, t0, gain, 0.006, last ? 0.75 : 0.22);
      o.connect(g).connect(bus); o.start(t0); o.stop(t0 + (last ? 0.85 : 0.3));
    }
  });
  // sparkles: three tiny high pings after the top note
  [[3, 0.3], [4, 0.36], [6, 0.42]].forEach(([m, dt]) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(root * m, when + dt);
    env(g, when + dt, 0.07, 0.003, 0.25);
    o.connect(g).connect(bus); o.start(when + dt); o.stop(when + dt + 0.3);
  });
}

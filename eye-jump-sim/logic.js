// Eye Jump Advanced, ported from the ReadMaxxing app (repo ~/dev/readfastiq, origin/main,
// newest change to the game 99a52dfd, 28 Nov 2026). Pure functions only: the page (index.html)
// draws from these, and client/src/lib/eyeJumpSim.test.ts checks them.
//
// Copied line for line from the app:
//   apps/mobile/src/components/exercises/v2/eye-jump-advanced-layout.ts  (sizes, frame, sheet, arcs)
//   apps/mobile/src/components/exercises/v2/eye-jump-advanced-art.ts     (DESK colours, plate ratio, lamp spot)
//   apps/mobile/src/components/exercises/v2/eye-jump-advanced.tsx        (chunk sizes per column count, scroll target, timer text)
//   packages/core/src/chunking.ts                                        (estimateTextWidth, fitFontSize, fitChunkGrid)
//   apps/mobile/src/components/fx/fx-math.ts                             (trail timing, lamp flicker)
// Added for video (the app has none of this, it moves on taps): joining a test's levels into one
// passage and a clock that moves the highlight at a reading pace.

export const DESK = {
  wood: '#0c1e21',
  woodLift: '#1b3a3a',
  woodDeep: '#03090b',
  ink: '#11161a',
  paper: '#efe6d0',
  paperBand: '#e3d6b8',
  paperUnder: '#cfbf9b',
  inkRead: '#857a62',
  inkSoft: '#5b5546',
  gold: '#d9a441',
  goldDeep: '#a87a25',
  teal: '#15424a',
  brick: '#b5482f',
  ivory: '#efe6d0',
  sand: '#c9a978',
  lamp: '#ffd48f',
};

export const PLATE_LONG_PER_SHORT = 19.5 / 9;
export const LANDSCAPE_LAMP = { fx: 0.905, fy: 0.28 };

// ── eye-jump-advanced-layout.ts ──
export const COL_GAP = { 2: 10, 3: 7, 4: 5 };
export const HL_PAD_X = 5;
export const CELL_PADDING_X = 2 * (HL_PAD_X + 1) + 2;
export const ROW_GAP = 8;
export const PREFERRED_FONT = 15;
export const MIN_FONT = 13;
export const CHUNK_BOX_PAD_X = HL_PAD_X + 6;
const ROW_EXTRA = 20;
export const TOP_ROW_H = 44;
export const SHEET_BORDER = 2;
export const LANDSCAPE_SHEET_PAD = 11;
export const SHEET_PAD_Y = 12;
export const LETTERHEAD_H = 30;
export const JUMP_LIFT = 22;

// ── eye-jump-advanced.tsx ──
export const MAX_WORDS_PER_CHUNK = { 2: 4, 3: 3, 4: 3 };
export const TAP_MILESTONE = 10;

// ── fx-math.ts ──
export const TRAIL_MS = 620;
const TRAIL_DRAW = 340 / TRAIL_MS;
const TRAIL_TAIL = 0.45;

export function lineHeightFor(fontSize) {
  return Math.round(fontSize * 1.4);
}
export function rowHeight(lineHeight) {
  return lineHeight + ROW_EXTRA;
}
export function rowPitch(lineHeight) {
  return rowHeight(lineHeight) + ROW_GAP;
}
export function cellWidth(gridWidth, cols) {
  return gridWidth > 0 ? (gridWidth - COL_GAP[cols] * (cols - 1)) / cols : 0;
}

/** The app's stageFrame for a landscape stage (the video's top half is always wider than tall).
 *  topRow=false drops the Back / title / ? / gear row and lets the sheet use its height (not in the app). */
export function stageFrame(width, height, insets = { top: 0, bottom: 0, left: 0, right: 0 }, topRow = true) {
  const padTop = Math.max(insets.top, 8);
  const padBottom = Math.max(insets.bottom, 8);
  const padLeft = Math.max(insets.left, 12);
  const padRight = Math.max(insets.right, 12);
  const bodyTop = padTop + (topRow ? TOP_ROW_H : 0);
  return {
    landscape: width > height,
    padTop,
    padBottom,
    padLeft,
    padRight,
    row: { x: padLeft, y: padTop, w: width - padLeft - padRight, h: 36 },
    body: { x: padLeft, y: bodyTop, w: width - padLeft - padRight, h: Math.max(0, height - padBottom - bodyTop) },
  };
}

/** readingSheet, landscape branch: the paper fills the body. */
export function readingSheet(frame) {
  const sheet = frame.body;
  const padX = LANDSCAPE_SHEET_PAD;
  return {
    sheet,
    padX,
    gridWidth: Math.max(0, sheet.w - 2 * (SHEET_BORDER + padX)),
    windowH: Math.max(0, sheet.h - 2 * SHEET_BORDER - LETTERHEAD_H),
  };
}

/** platePlacement: where the painted desk sits so it covers the stage. */
export function platePlacement(width, height) {
  const landscape = width > height;
  const short = landscape ? height : width;
  const long = landscape ? width : height;
  const plateLong = short * PLATE_LONG_PER_SHORT;
  const box = (start, cross, l, s) => (landscape ? { x: start, y: cross, w: l, h: s } : { x: cross, y: start, w: s, h: l });
  if (plateLong <= long + 0.5) {
    const s = Math.max(short, long / PLATE_LONG_PER_SHORT);
    return { first: box(0, (short - s) / 2, Math.max(long, s * PLATE_LONG_PER_SHORT), s), second: null, seam: long / 2, feather: 0 };
  }
  const overlap = plateLong - long;
  return {
    first: box(0, 0, plateLong, short),
    second: box(long - plateLong, 0, plateLong, short),
    seam: long / 2,
    feather: Math.min(long * 0.24, Math.max(40, overlap * 1.5)),
  };
}

export function cellAlign(colIdx, cols) {
  if (colIdx === 0) return 'flex-start';
  if (colIdx === cols - 1) return 'flex-end';
  return 'center';
}

export function chunkSpan(chunk, colIdx, cols, gridWidth, fontSize) {
  const cellW = cellWidth(gridWidth, cols);
  const cellX = colIdx * (cellW + COL_GAP[cols]);
  const w = Math.min(cellW, estimateTextWidth(chunk, fontSize) + 2 * CHUNK_BOX_PAD_X);
  const left = colIdx === 0 ? cellX : colIdx === cols - 1 ? cellX + cellW - w : cellX + (cellW - w) / 2;
  return { left, right: left + w, center: left + w / 2 };
}

export function previousCell(grid, cell) {
  const [row, col] = cell;
  if (col > 0) return [row, col - 1];
  if (row === 0) return null;
  const above = grid[row - 1];
  return above && above.length > 0 ? [row - 1, above.length - 1] : null;
}

export function jumpArc(grid, from, to, cols, gridWidth, fontSize, rowTop) {
  const a = grid[from[0]]?.[from[1]];
  const b = grid[to[0]]?.[to[1]];
  if (a === undefined || b === undefined) return null;
  return {
    x1: chunkSpan(a, from[1], cols, gridWidth, fontSize).center,
    y1: rowTop(from[0]) + 2,
    x2: chunkSpan(b, to[1], cols, gridWidth, fontSize).center,
    y2: rowTop(to[0]) + 2,
  };
}

export function trailArc(x1, y1, x2, y2, lift = 26) {
  return { x1, y1, cx: (x1 + x2) / 2, cy: Math.min(y1, y2) - lift, x2, y2 };
}

export function trailWindow(progress) {
  const p = Math.min(1, Math.max(0, progress));
  const d = Math.min(1, p / TRAIL_DRAW);
  const end = 1 - Math.pow(1 - d, 3);
  const start = Math.max(0, end - TRAIL_TAIL);
  const fade = p <= TRAIL_DRAW ? 1 : 1 - (p - TRAIL_DRAW) / (1 - TRAIL_DRAW);
  return { start, end, alpha: Math.max(0, Math.min(1, fade)) };
}

export function lampFlicker(t, seed = 0, style = 'room') {
  if (style === 'steady') return 0.94 + 0.04 * Math.sin(t * 2.3 + seed * 2.1) + 0.02 * Math.sin(t * 7.1 + 1.7 + seed * 5.7);
  return 0.91 + 0.05 * Math.sin(t * 1.7 + seed * 2.1) + 0.03 * Math.sin(t * 11.3 + seed * 5.7) + 0.01 * Math.sin(t * 29.1 + seed);
}

/** "12.3s", the letterhead timer. */
export function formatTime(ms) {
  const s = Math.floor(ms / 1000);
  const tenths = Math.floor((ms % 1000) / 100);
  return `${s}.${tenths}s`;
}

// ── packages/core/src/chunking.ts ──
const NARROW_CHARS = "ijlft.,;:!|'’()[]{}-";
const WIDE_CHARS = 'mwMW@%';
function charWidthRatio(ch) {
  if (ch === ' ') return 0.26;
  if (NARROW_CHARS.includes(ch)) return 0.3;
  if (WIDE_CHARS.includes(ch)) return 0.88;
  if (ch >= 'A' && ch <= 'Z') return 0.66;
  if (ch >= '0' && ch <= '9') return 0.6;
  return 0.53;
}
export function estimateTextWidth(text, fontSize) {
  let em = 0;
  for (const ch of text) em += charWidthRatio(ch);
  return em * fontSize;
}
const FIT_SAFETY = 0.96;
export function fitFontSize(chunks, columnWidth, preferred, min = 9) {
  if (columnWidth <= 0 || chunks.length === 0) return preferred;
  const budget = columnWidth * FIT_SAFETY;
  let widest = 0;
  for (const chunk of chunks) widest = Math.max(widest, estimateTextWidth(chunk, preferred));
  if (widest <= budget) return preferred;
  return Math.max(min, Math.floor(((preferred * budget) / widest) * 10) / 10);
}
function packChunks(words, columnWidth, fontSize, maxWords, minWords) {
  const out = [];
  let i = 0;
  while (i < words.length) {
    let chunk = words[i];
    let count = 1;
    i++;
    while (i < words.length && count < maxWords) {
      const candidate = `${chunk} ${words[i]}`;
      if (count >= minWords && estimateTextWidth(candidate, fontSize) > columnWidth * FIT_SAFETY) break;
      chunk = candidate;
      count++;
      i++;
    }
    out.push(chunk);
  }
  return out;
}
export function fitChunkGrid(text, opts) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const cols = Math.max(1, Math.floor(opts.cols));
  const maxWords = Math.max(1, Math.floor(opts.maxWordsPerChunk));
  const minWords = Math.min(maxWords, Math.max(1, Math.floor(opts.minWordsPerChunk ?? 2)));
  const minFont = opts.minFontSize ?? 11;
  let chunks = packChunks(words, opts.columnWidth, opts.fontSize, maxWords, minWords);
  if (minWords > 1 && fitFontSize(chunks, opts.columnWidth, opts.fontSize, 0) < minFont) {
    chunks = packChunks(words, opts.columnWidth, opts.fontSize, maxWords, 1);
  }
  const rows = [];
  for (let i = 0; i < chunks.length; i += cols) rows.push(chunks.slice(i, i + cols));
  return rows;
}

// ── Video additions ──

/** One passage from all of a test's levels, in order, no level cards. Each word keeps its level's WPM. */
export function joinLevels(levels) {
  const words = [];
  for (const level of levels || []) {
    for (const w of String(level.text || '').trim().split(/\s+/).filter(Boolean)) words.push({ w, wpm: Number(level.wpm) || 300 });
  }
  return { text: words.map((x) => x.w).join(' '), words };
}

/** The test's own average pace: all its words over all its level times. */
export function averageWpm(levels) {
  let words = 0;
  let seconds = 0;
  for (const level of levels || []) {
    const n = String(level.text || '').trim().split(/\s+/).filter(Boolean).length;
    words += n;
    seconds += (n / (Number(level.wpm) || 300)) * 60;
  }
  return seconds > 0 ? Math.round(words / (seconds / 60)) : 300;
}

/** The app's grid for this passage at this sheet width (what fitChunkGrid lays out when the sheet first measures). */
export function layoutGrid(text, cols, gridWidth, preferredFont = PREFERRED_FONT, minFont = MIN_FONT) {
  const fitWidth = cellWidth(gridWidth, cols) - CELL_PADDING_X;
  const grid = fitChunkGrid(text, {
    cols,
    columnWidth: fitWidth,
    fontSize: preferredFont,
    maxWordsPerChunk: MAX_WORDS_PER_CHUNK[cols],
    minFontSize: minFont,
  });
  const fontSize = grid.length === 0 ? preferredFont : fitFontSize(grid.flat(), fitWidth, preferredFont, minFont);
  return { grid, fontSize, lineHeight: lineHeightFor(fontSize) };
}

/**
 * When each chunk lights. The app moves on taps; here the "tap" comes when the chunk's words are read
 * at the pace: one steady WPM (pace.mode 'one'), or each word at its own level's WPM (pace.mode 'levels').
 * leadIn: seconds of the app's "Tap anywhere to start" card first. Returns per-chunk [start, end) in seconds.
 */
export function buildTimeline(grid, words, pace, leadIn = 0) {
  const flat = grid.flat();
  const out = [];
  let t = Math.max(0, leadIn);
  let wi = 0;
  for (let i = 0; i < flat.length; i++) {
    const n = flat[i].split(/\s+/).filter(Boolean).length;
    let dur = 0;
    for (let k = 0; k < n; k++) {
      const wpm = pace.mode === 'levels' ? words[wi + k]?.wpm ?? pace.wpm : pace.wpm;
      dur += 60 / Math.max(30, wpm);
    }
    wi += n;
    const row = Math.floor(i / grid[0].length);
    out.push({ index: i, row, col: i - row * grid[0].length, start: t, end: t + dur });
    t += dur;
  }
  return out;
}

/** Which chunk is lit at time t (seconds). index -1 before the first tap; done after the last chunk. */
export function chunkAt(timeline, t) {
  if (timeline.length === 0 || t < timeline[0].start) return { index: -1, done: false };
  const last = timeline[timeline.length - 1];
  if (t >= last.end) return { index: timeline.length, done: true };
  let lo = 0;
  let hi = timeline.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (timeline[mid].start <= t) lo = mid;
    else hi = mid - 1;
  }
  return { index: lo, done: false };
}

/** The app's scroll target for the active row: two short lines above it, clamped to the content. */
export function scrollTargetFor(row, fontSize, lineHeight, rows, windowH) {
  const y = row * rowPitch(lineHeight);
  const want = Math.max(0, y - 2 * (fontSize * 1.4 + ROW_GAP));
  const content = 2 * SHEET_PAD_Y + rows * rowHeight(lineHeight) + Math.max(0, rows - 1) * ROW_GAP;
  return Math.min(want, Math.max(0, content - windowH));
}

export const SCROLL_MS = 300;
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** Scroll offset at time t: each row change glides (about 0.3 s, like the app's animated scrollTo) to its target. */
export function scrollAt(timeline, t, fontSize, lineHeight, rows, windowH) {
  const { index } = chunkAt(timeline, t);
  if (index < 0) return 0;
  const cur = timeline[Math.min(index, timeline.length - 1)];
  const target = scrollTargetFor(cur.row, fontSize, lineHeight, rows, windowH);
  let rowStart = cur;
  for (let i = cur.index; i >= 0 && timeline[i].row === cur.row; i--) rowStart = timeline[i];
  if (rowStart.index === 0) return target;
  // glide from the row actually read last (skips empty rows, like the one a LEVEL line sits in), never snap through them
  let pi = rowStart.index - 1;
  while (pi > 0 && timeline[pi].end <= timeline[pi].start) pi--;
  const prevRow = pi >= 0 ? timeline[pi].row : cur.row - 1;
  const prevTarget = scrollTargetFor(prevRow, fontSize, lineHeight, rows, windowH);
  // crossing an empty row takes a little longer, so the glide keeps the same speed as an ordinary row change
  const dur = (SCROLL_MS / 1000) * Math.min(2, Math.max(1, cur.row - prevRow));
  const p = Math.min(1, Math.max(0, (t - rowStart.start) / dur));
  return prevTarget + (target - prevTarget) * easeInOut(p);
}

/** The tap that leaves every tenth chunk plays the app's streak sound; the others are a haptic only. */
export function streakTimes(timeline) {
  const times = timeline.filter((c) => c.index > 0 && c.index % TAP_MILESTONE === 0).map((c) => c.start);
  if (timeline.length > 0 && timeline.length % TAP_MILESTONE === 0) times.push(timeline[timeline.length - 1].end);
  return times;
}

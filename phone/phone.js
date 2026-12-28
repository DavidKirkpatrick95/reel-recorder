/*
 * Speed Test Recorder — the phone tool.
 *
 * One 1080×1920 canvas is both what you see and what is recorded: the camera, then
 * the test drawn over it. The 3-2-1 and the drag handles are page elements on top,
 * so they never end up in the video.
 *
 * Timing runs off the clock from the moment recording starts (60000 / WPM ms per word,
 * first level card 0.533 s, later cards 0.8 s, 0.5 s pause after each level, the
 * headline held 1.5 s), so the file plays at the true speed even if the phone drops
 * a frame.
 *
 * The default text box is the viral reel's: 1080×588 with its top 862 px down the
 * 1080×1920 frame (the same box the desktop tool and its exporter use).
 */
(() => {
'use strict';

const W = 1080, H = 1920;
const BOX = { w: 1080, h: 588, top: 862 };           // the viral reel's box, in frame pixels
const BOX_ASPECT = BOX.h / BOX.w;
const HEADLINE = 'HOW FAST CAN YOU READ?';
const DEFAULT_CTA = 'COMMENT THE SECRET WORD\nTO GET ACCESS TO\nTHE APP';
const HEADLINE_HOLD = 1500, LEVEL_PAUSE = 500, END_HOLD = 4000;
const cardMs = i => (i === 0 ? 533 : 800);
const FONT_HEAD = "'Bebas Neue', Impact, sans-serif";
const FONT_WORD = "'Space Mono', ui-monospace, monospace";
const FONT_READ = "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif";

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const wordsOf = t => String(t).split(/\s+/).filter(Boolean);
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function toast(msg, ms = 2200) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), ms); }

/* ───────────── data ───────────── */
const DATA = { scripts: [], groups: [], books: [], covers: {} };
const coverImg = {};
function loadCover(name) {
  if (!DATA.covers[name]) return null;
  if (!coverImg[name]) { const i = new Image(); i.src = '../burns-sim/covers/' + DATA.covers[name]; coverImg[name] = i; }
  return coverImg[name];
}
/* every cover downloaded and decoded before any spin, so none flies past as a grey box */
function coversReady() {
  if (!DATA.books.length) return Promise.resolve();
  if (!DATA.coversReady) DATA.coversReady = Promise.all(DATA.books.map(b => { const i = loadCover(b.book); return i ? (i.decode ? i.decode() : Promise.resolve()).catch(() => {}) : null; }));
  return DATA.coversReady;
}
const coversCap = (ms = 6000) => Promise.race([coversReady(), new Promise(r => setTimeout(r, ms))]);
async function loadBurns() {
  if (DATA.burns) return;
  const tests = await fetch('../burns-sim/tests.json').then(r => r.json());
  DATA.burns = tests.filter(x => x && x.levels && x.levels.length).map(x => ({ id: x.id, name: x.name, group: x.group, secret: x.secretCode || null, book: null,
    levels: x.levels.filter(l => l && l.text && l.wpm).map((l, i) => ({ label: l.label || 'LEVEL ' + (i + 1), wpm: l.wpm, text: l.text, ...(l.plain && l.plain !== l.text ? { plain: l.plain } : {}) })) }));
  DATA.burnsGroups = [...new Set(DATA.burns.map(x => x.group))];
}
const groupsNow = () => (S.type === 'fade' ? DATA.burnsGroups || [] : DATA.groups);
async function loadData() {
  const [tests, covers] = await Promise.all([
    fetch('../test-library/tests.json').then(r => r.json()),
    fetch('../burns-sim/covers/index.json').then(r => r.json()).catch(() => ({})),
  ]);
  DATA.covers = covers;
  const slim = x => ({ id: x.id, name: x.name, group: x.group, secret: x.secretCode || null, book: x.bookName || null,
    levels: (x.levels || []).filter(l => l && l.text && l.wpm).map(l => ({ label: l.label || 'LEVEL', wpm: l.wpm, text: l.text, ...(l.plain && l.plain !== l.text ? { plain: l.plain } : {}), ...(l.wordsPerFlash > 1 ? { wordsPerFlash: l.wordsPerFlash } : {}) })) });
  const all = tests.map(slim).filter(x => x.levels.length);
  const summaries = {};
  all.filter(x => x.group === 'Book summary tests' && x.book).forEach(x => { summaries[x.book] = x.levels; });
  DATA.books = all.filter(x => x.group === 'Book tests' && x.book && covers[x.book]).map(x => ({ ...x, summary: summaries[x.book] || null }));
  DATA.books.sort((a, b) => a.book.localeCompare(b.book));
  coversReady();
  DATA.scripts = all.filter(x => x.group !== 'Book tests' && x.group !== 'Book summary tests');
  const order = ['Posted tests (proven)', 'Top script videos', 'Your scripts', 'Pasted this month', 'Eye Jump tests', 'Game tests'];
  DATA.groups = [...new Set(DATA.scripts.map(x => x.group))].sort((a, b) => {
    const ia = order.indexOf(a), ib = order.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  });
}

/* ───────────── state ───────────── */
const TYPES = [
  { id: 'simple', name: 'Simple script', desc: 'Words flash in a box over you. The classic reading speed test.' },
  { id: 'random', name: 'Random book', desc: 'The covers spin, one book lands, you read its test.' },
  { id: 'book', name: 'Pick a book', desc: 'Scroll the covers, choose the book, original or summary.' },
  { id: 'eye', name: 'Eye Jump Advanced', desc: 'The app game on top, word groups light up row by row.' },
  { id: 'fade', name: 'Fading text game', desc: 'Read before it burns: the passage fades as you go.' },
  { id: 'quiz', name: 'Have you read this book?', desc: 'Your books spin and land one by one. Tap YES or NO; the covers stack up on the left.' },
];
const defaultBox = () => ({ x: 0, y: BOX.top / H, w: 1 });
const DEFAULTS = {
  simple: { box: defaultBox(), theme: 'dark', speed: 1, countdown: true },
  random: { box: defaultBox(), theme: 'dark', speed: 1, countdown: true, strip: true },
  book:   { box: defaultBox(), theme: 'dark', speed: 1, countdown: true, strip: true },
  eye:    { layout: 'split', cols: 2, speed: 1, countdown: true, face: { x: 0.56, y: 0.6, w: 0.38 } },
  fade:   { layout: 'facebox', face: { x: 0.56, y: 0.62, w: 0.38 }, speed: 1, countdown: true },
  quiz:   { box: { x: 0.2, y: BOX.top / H, w: 0.78 }, theme: 'dark', speed: 1, countdown: true, quizCount: 10, spinSec: 2.2, spinCps: 12, stackMode: 'all' },
};
const S = {
  type: null, group: null, idx: 0, version: 'original', settings: null,
  cta: localStorage.getItem('phone-cta') || DEFAULT_CTA,
  mirror: true, facing: 'user',
};
const isBookType = () => S.type === 'random' || S.type === 'book';
const isQuiz = () => S.type === 'quiz';
/* Memory test: no reading. The covers spin, land on the book and hold it until you tap stop. */
const isMemory = () => isBookType() && !!(S.settings && S.settings.memory);
const MEMORY_HEAD = 'MEMORY TEST';
/* The headline you set (empty = none). The memory test keeps its own. */
function headText() {
  const st = S.settings || {}, v = isMemory() ? st.memHeadline : st.headline;
  return (v == null ? (isMemory() ? MEMORY_HEAD : isQuiz() ? QUIZ_HEAD : HEADLINE) : String(v)).trim();
}
/* Book spin: how long it spins, how fast covers fly past, how long the landed book stays. */
function spinCfg() {
  const st = S.settings || {};
  const sec = st.spinSec != null ? st.spinSec : (S.type === 'random' ? 2.6 : 1.4);
  const cps = st.spinCps != null ? st.spinCps : 10;
  return { ms: sec * 1000, travel: Math.max(3, Math.round(cps * sec)), landMs: (st.landSec != null ? st.landSec : 0.6) * 1000, click: st.click !== false };
}
/* the order the covers fly past in the spin: shuffled once, so the strip looks random */
let stripOrder = null;
function stripBook(n) {
  const B = DATA.books, L = B.length;
  if (n === 0) return B[S.idx];
  if (!stripOrder) { stripOrder = B.map((_, i) => i); for (let i = L - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [stripOrder[i], stripOrder[j]] = [stripOrder[j], stripOrder[i]]; } }
  let i = stripOrder[((n % L) + L) % L];
  if (i === S.idx) i = (i + 1) % L;
  return B[i];
}
/* Scripts written for one game only show up in that game's type: their words describe what that game
   shows (word groups and eye jumps, a fire, a flash), so anywhere else they would be wrong. */
const GAME_ONLY = [
  { type: 'eye',  test: x => x.group === 'Eye Jump tests' || /^game-a-/.test(x.id) },            // groups of words, eyes jumping
  { type: 'fade', test: x => /^game-b-|read-before-it-burns/.test(x.id) },                     // the fire burns the text
  { type: null,   test: x => /^game-c-|catch-the-word/.test(x.id) },                           // the word flasher (no phone type yet)
];
function fitsType(x, type) { const g = GAME_ONLY.find(r => r.test(x)); return !g || g.type === type; }
const pool = () => (S.type === 'fade' ? DATA.burns || [] : DATA.scripts).filter(x => fitsType(x, S.type));
/* the type's best fit first: the game's own scripts, then the proven tests */
const FIRST_GROUP = { eye: ['Eye Jump tests'], fade: ['Game tests'] };
function groupsFor() {
  const p = pool(), gs = groupsNow().filter(g => p.some(x => x.group === g)), first = FIRST_GROUP[S.type] || [];
  return [...first.filter(g => gs.includes(g)), ...gs.filter(g => !first.includes(g))];
}
const list = () => {
  if (isBookType() || isQuiz()) return DATA.books;
  return pool().filter(x => x.group === S.group);
};
const current = () => list()[S.idx] || list()[0];
/* level intros: "with" is the script as written; "without" drops the repeated how-you're-doing lines (levels[i].plain) */
let PLAIN = false; try { PLAIN = localStorage.getItem('phone-plain') === '1'; } catch {}
const hasPlain = sc => !!sc && (sc.levels.some(l => l.plain) || !!(sc.summary && sc.summary.some(l => l.plain)));
const levelsOf = sc => { const base = S.version === 'summary' && sc.summary ? sc.summary : sc.levels; return PLAIN ? base.map(l => (l.plain ? { ...l, text: l.plain } : l)) : base; };
function secondsOf(levels, speed = 1) {
  return (HEADLINE_HOLD + levels.reduce((s, l, i) => s + cardMs(i) + (l.wordsPerFlash > 1 ? Math.ceil(wordsOf(l.text).length / Math.round(l.wordsPerFlash)) * Math.round(l.wordsPerFlash) : wordsOf(l.text).length) * 60000 / (l.wpm * speed) + (i < levels.length - 1 ? LEVEL_PAUSE : 0), 0) + END_HOLD) / 1000;
}
function saveSettings() { try { localStorage.setItem('phone-settings-' + S.type, JSON.stringify(S.settings)); } catch {} }
function loadSettings(type) {
  const base = JSON.parse(JSON.stringify(DEFAULTS[type]));
  try { const v = JSON.parse(localStorage.getItem('phone-settings-' + type) || 'null'); if (v) return { ...base, ...v }; } catch {}
  return base;
}

/* ───────────── navigation ───────────── */
const SCREENS = { type: 's-type', script: 's-script', look: 's-look', record: 'rec', done: 's-done' };
function go(name, push = true) {
  if (name !== 'type' && !S.type) name = 'type';
  if (name !== 'record') leaveRecord();
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === SCREENS[name]));
  if (name === 'script') renderScript();
  if (name === 'look') renderLook();
  if (name === 'record') enterRecord();
  if (name === 'done') renderDone();
  if (name === 'type' && DATA) showUnsaved();
  if (push && location.hash !== '#' + name) history.pushState(null, '', '#' + name);
}
window.addEventListener('popstate', () => go((location.hash || '#type').slice(1), false));
document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => history.back()));

/* ───────────── 1. type ───────────── */
function typeIcon(id) {
  if (id === 'simple') return `<div class="ic"><span class="mini-word">read</span></div>`;
  if (id === 'random' || id === 'book') {
    const pick = DATA.books.slice(id === 'book' ? 3 : 0, id === 'book' ? 6 : 3);
    return `<div class="ic"><div class="stack">${pick.map(b => `<img src="../burns-sim/covers/${DATA.covers[b.book]}" alt="">`).join('')}</div></div>`;
  }
  if (id === 'quiz') return `<div class="ic"><div class="stack">${DATA.books.slice(6, 9).map(b => `<img src="../burns-sim/covers/${DATA.covers[b.book]}" alt="">`).join('')}</div></div>`;
  if (id === 'eye') return `<div class="ic eye"><div class="g">${'<i></i>'.repeat(4)}<i class="h"></i>${'<i></i>'.repeat(4)}</div></div>`;
  return `<div class="ic fade"><div class="l"><s>Read it</s> <s>before</s> it burns away</div></div>`;
}
function renderTypes() {
  const box = $('#types'); box.innerHTML = '';
  const tags = { simple: `${DATA.scripts.length} scripts`, random: 'Book roulette', book: `${DATA.books.length} books`, eye: 'Game on top · you below', fade: 'You in a face box', quiz: `${DATA.books.length} books · YES or NO` };
  TYPES.forEach(t => {
    const b = el('button', 'type', `${typeIcon(t.id)}<div><b>${t.name}</b><p>${t.desc}</p><span class="tag">${tags[t.id]}</span></div><span class="chev" aria-hidden="true">›</span>`);
    b.addEventListener('click', async () => {
      if (t.id === 'fade') {
        try { b.classList.add('busy'); await loadBurns(); } catch { toast('Could not load the game scripts from the Mac'); return; } finally { b.classList.remove('busy'); }
      }
      S.type = t.id; S.version = 'original';
      S.group = groupsFor()[0];
      S.idx = t.id === 'random' || t.id === 'quiz' ? Math.floor(Math.random() * DATA.books.length) : 0;
      if (t.id === 'fade') { const i = list().findIndex(x => /organic/.test(x.id)); if (i > 0) S.idx = i; }   // the organic cut (secret word) before the paid ad
      S.settings = loadSettings(t.id);
      S.justPicked = true;
      go('script');
    });
    box.appendChild(b);
  });
}

/* ───────────── 2. script ───────────── */
function renderScript() {
  const t = TYPES.find(x => x.id === S.type);
  $('#scriptTitle').textContent = t.name;
  const p = $('#picker'); p.innerHTML = '';
  if (S.type === 'random') {
    p.innerHTML = `<div class="roul" id="roul"><div class="track"></div><div class="pin"></div></div>
      <div class="spinrow"><div class="now" id="rnow"></div><button class="chip" id="respin">↻ Spin again</button></div>`;
    $('#respin').addEventListener('click', () => spin(true));
    const sl = slider('Spin length', spinCfg().ms / 1000, 0.6, 30, 0.1, v => { S.settings.spinSec = v; }, v => v.toFixed(1) + ' s', '');
    sl.style.margin = '4px 16px 10px'; p.appendChild(sl);
    p.appendChild(el('div', 'lbl', `<span>Or choose the book it lands on</span><span>${DATA.books.length} books</span>`));
    const row = el('div', 'cards'); row.id = 'landRow';
    DATA.books.forEach((b, i) => {
      const c = el('button', 'cover' + (i === S.idx ? ' on' : ''), `<img loading="lazy" src="../burns-sim/covers/${DATA.covers[b.book]}" alt="${esc(b.book)}">`);
      c.setAttribute('aria-label', 'Land on ' + b.book);
      c.addEventListener('click', () => spin(true, i));
      row.appendChild(c);
    });
    p.appendChild(row);
    memoryToggle(p);
    versionSeg(p);
    spin(S.justPicked);
    requestAnimationFrame(() => row.children[S.idx]?.scrollIntoView({ inline: 'center', block: 'nearest' }));
  } else if (S.type === 'book') {
    p.appendChild(el('div', 'lbl', `<span>Swipe the covers</span><span>${DATA.books.length} books</span>`));
    const row = el('div', 'cards');
    DATA.books.forEach((b, i) => {
      const c = el('button', 'cover' + (i === S.idx ? ' on' : ''), `<img loading="lazy" src="../burns-sim/covers/${DATA.covers[b.book]}" alt="${esc(b.book)}">`);
      c.addEventListener('click', () => { S.idx = i; row.querySelectorAll('.cover').forEach((x, j) => x.classList.toggle('on', j === i)); renderRead(true); });
      row.appendChild(c);
    });
    p.appendChild(row);
    memoryToggle(p);
    versionSeg(p);
    requestAnimationFrame(() => row.children[S.idx]?.scrollIntoView({ inline: 'center', block: 'nearest' }));
  } else if (isQuiz()) {
    const st = S.settings; st.quizPicks = st.quizPicks || [];
    const lbl = el('div', 'lbl'); p.appendChild(lbl);
    const note = el('p', 'picknote'); p.appendChild(note);
    const sl = slider('Books in the game', Math.round(st.quizCount || 10), 3, Math.min(40, DATA.books.length), 1, v => { st.quizCount = v; renderRead(false); }, v => v + ' books', 'new random picks each take');
    sl.style.margin = '4px 16px 10px';
    const grid = el('div', 'pickgrid');
    const paint = () => {
      const pk = st.quizPicks;
      lbl.innerHTML = `<span>Tap the books to land on</span><span>${pk.length ? pk.length + ' picked' : DATA.books.length + ' books'}</span>`;
      note.innerHTML = pk.length
        ? `The spin lands on these ${pk.length} in the order you tapped. All ${DATA.books.length} covers still scroll past. <button class="linkbtn" id="clearPicks">Clear picks</button>`
        : `Nothing picked: ${Math.round(st.quizCount || 10)} random books each take. All ${DATA.books.length} covers scroll past.`;
      const cb = note.querySelector('#clearPicks'); if (cb) cb.addEventListener('click', () => { st.quizPicks = []; saveSettings(); paint(); renderRead(false); });
      sl.style.display = pk.length ? 'none' : '';
      grid.querySelectorAll('.cover').forEach(c => { const i = pk.indexOf(c.dataset.book); c.classList.toggle('on', i >= 0); c.querySelector('i').textContent = i >= 0 ? i + 1 : ''; });
    };
    DATA.books.forEach(b => {
      const c = el('button', 'cover', `<img loading="lazy" src="../burns-sim/covers/${DATA.covers[b.book]}" alt="${esc(b.book)}"><i aria-hidden="true"></i>`);
      c.dataset.book = b.book; c.setAttribute('aria-label', b.book);
      c.addEventListener('click', () => { const pk = st.quizPicks, i = pk.indexOf(b.book); if (i >= 0) pk.splice(i, 1); else pk.push(b.book); saveSettings(); paint(); renderRead(false); });
      grid.appendChild(c);
    });
    p.appendChild(sl); p.appendChild(grid); paint();
  } else {
    const chips = el('div', 'chips');
    groupsFor().forEach(g => {
      const n = pool().filter(x => x.group === g).length;
      const c = el('button', 'chip2' + (g === S.group ? ' on' : ''), `${esc(g)} · ${n}`);
      c.addEventListener('click', () => { S.group = g; S.idx = 0; renderScript(); });
      chips.appendChild(c);
    });
    p.appendChild(chips);
    const row = el('div', 'cards');
    list().forEach((sc, i) => {
      const c = el('button', 'card' + (i === S.idx ? ' on' : ''), `<b>${esc(sc.name)}</b><span>${sc.levels.length} levels · ${fmt(secondsOf(levelsOf(sc)))}${sc.secret ? ' · "' + esc(sc.secret) + '"' : ''}</span>`);
      c.addEventListener('click', () => { S.idx = i; row.querySelectorAll('.card').forEach((x, j) => x.classList.toggle('on', j === i)); renderRead(true); });
      row.appendChild(c);
    });
    p.appendChild(row);
    requestAnimationFrame(() => { chips.querySelector('.on')?.scrollIntoView({ inline: 'center', block: 'nearest' }); });
  }
  introSeg(p);
  S.justPicked = false;
  renderRead(false);
}
function introSeg(p) {
  if (isQuiz()) return;
  const box = el('div', 'set');
  const b = el('button', 'tog', `<span>Level intros<small>On: the script as written, with the "you're faster than most adults" lines. Off: those repeated lines come out and only the ideas, the story and the secret word stay.</small></span><i class="sw"></i>`);
  b.id = 'introTog';
  b.setAttribute('aria-pressed', String(!PLAIN));
  b.addEventListener('click', () => {
    PLAIN = !PLAIN; try { localStorage.setItem('phone-plain', PLAIN ? '1' : '0'); } catch {}
    b.setAttribute('aria-pressed', String(!PLAIN));
    const y = $('#scriptScroll').scrollTop; renderScript(); $('#scriptScroll').scrollTop = y;
  });
  if (isMemory()) box.style.display = 'none';
  box.appendChild(b); p.appendChild(box);
}
function memoryToggle(p) {
  const box = el('div', 'set');
  const b = el('button', 'tog', `<span>Memory test<small>No reading test. The covers land on the book and hold it there while you summarize it. Recording runs until you tap stop.</small></span><i class="sw"></i>`);
  b.id = 'memoryTog';
  b.setAttribute('aria-pressed', String(isMemory()));
  b.addEventListener('click', () => {
    S.settings.memory = !S.settings.memory; saveSettings();
    b.setAttribute('aria-pressed', String(S.settings.memory));
    const seg = $('#picker .seg'); if (seg) seg.style.display = S.settings.memory ? 'none' : '';
    renderRead(true);
  });
  box.appendChild(b); p.appendChild(box);
}
function versionSeg(p) {
  const seg = el('div', 'seg', `<button data-v="original">Original test</button><button data-v="summary">Summary version</button>`);
  seg.querySelectorAll('button').forEach(b => {
    b.classList.toggle('on', b.dataset.v === S.version);
    b.addEventListener('click', () => { S.version = b.dataset.v; seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); renderRead(true); });
  });
  if (isMemory()) seg.style.display = 'none';
  p.appendChild(seg);
}
function renderRead(scrollTop) {
  const sc = current(), levels = levelsOf(sc), r = $('#readArea');
  if (isQuiz()) {
    const n = quizCount(), sec = Math.round(n * (spinCfg().ms / 1000 + 0.75 + 1.5) + 3.5);
    r.innerHTML = `<div class="about"><b>Have you read this book?</b><br>${n} of your ${DATA.books.length} books, picked at random each take. Each one spins and lands; you tap YES or NO on the camera screen, a stamp lands on the cover and it flies onto the stack on the left. Ends on your score. About ${fmt(sec)} if you answer within a second or two.</div>`;
    $('#approveMeta').innerHTML = `<em>Have you read this book?</em> · ${n} books`;
    return;
  }
  if (isMemory()) {
    const img = DATA.covers[sc.book] ? `<img src="../burns-sim/covers/${DATA.covers[sc.book]}" alt="" style="display:block;width:150px;margin:14px auto;border-radius:6px">` : '';
    r.innerHTML = `<div class="about"><b>Memory test · ${esc(sc.book)}</b><br>No words to read. In the video the covers spin and land on this book, then it stays on screen while you summarize it. Tap stop when you're done.</div>${img}`;
    $('#approveMeta').innerHTML = `<em>${esc(sc.book)}</em> · memory test`;
    if (scrollTop) $('#scriptScroll').scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  const secret = sc.secret ? String(sc.secret).toLowerCase() : null;
  const total = secondsOf(levels);
  const noSummary = isBookType() && S.version === 'summary' && !sc.summary;
  r.innerHTML = `<div class="about"><b>${esc(sc.book ? sc.book + ' · ' + (S.version === 'summary' && sc.summary ? 'summary version' : 'original test') : sc.name)}</b><br>${levels.length} levels · ${levels[0].wpm}–${levels[levels.length - 1].wpm} WPM · ${fmt(total)} long${secret ? ` · secret word <span class="secret">"${esc(sc.secret)}"</span>` : ''}${noSummary ? '<br>No summary version for this book yet: showing the original.' : ''}</div>` +
    levels.map((l, i) => {
      let txt = esc(l.text);
      if (secret && i === levels.length - 1) txt = txt.replace(new RegExp('(' + secret.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'i'), '<mark>$1</mark>');
      const secs = wordsOf(l.text).length * 60 / l.wpm;
      return `<div class="lv"><h3>${esc(l.label)} <span class="w">${l.wpm} WPM</span><span class="t">${fmt(secs)}</span></h3><p>${txt}</p></div>`;
    }).join('');
  $('#approveMeta').innerHTML = `<em>${esc(sc.book || sc.name)}</em> · ${levels.length} levels · ${fmt(total)}`;
  if (scrollTop) $('#scriptScroll').scrollTo({ top: 0, behavior: 'smooth' });
}
async function spin(animate, target) {
  if (animate) { const rn = $('#rnow'); if (rn) rn.textContent = 'Loading covers…'; await coversCap(); }
  const roul = $('#roul'); if (!roul) return;
  const track = roul.querySelector('.track');
  const B = DATA.books;
  if (animate) S.idx = target != null ? target : (S.idx + 1 + Math.floor(Math.random() * (B.length - 1))) % B.length;
  const land = $('#landRow');
  if (land) { land.querySelectorAll('.cover').forEach((x, j) => x.classList.toggle('on', j === S.idx)); land.children[S.idx]?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }
  // the same strip as the video: shuffled covers, landing on the chosen book, same length and speed
  const sc = spinCfg(), span = sc.travel;
  const items = []; for (let j = 0; j <= span + 4; j++) items.push(stripBook(j - span));
  track.innerHTML = items.map(b => `<img src="../burns-sim/covers/${DATA.covers[b.book]}" alt="">`).join('');
  const Wd = 96, mid = roul.clientWidth / 2 - 43;
  const end = mid - span * Wd;
  cancelAnimationFrame(spin.raf);
  track.style.transition = 'none';
  $('#rnow').textContent = animate ? 'Spinning…' : B[S.idx].book;
  if (!animate) { track.style.transform = `translateX(${end}px)`; renderRead(false); return; }
  if (sc.click) audioCtx();
  $('#readArea').style.opacity = .25;
  const t0 = performance.now(); let passed = 0;
  const step = () => {
    const p = Math.min(1, (performance.now() - t0) / sc.ms), pc = span * spinEase(p);
    track.style.transform = `translateX(${mid - pc * Wd}px)`;
    if (sc.click) clicksFor(passed, pc); passed = pc;
    if (p < 1) { spin.raf = requestAnimationFrame(step); return; }
    $('#rnow').textContent = B[S.idx].book; $('#readArea').style.opacity = 1; renderRead(true);
  };
  spin.raf = requestAnimationFrame(step);
  renderRead(false);
}
$('#approve').addEventListener('click', () => go('look'));

/* ───────────── 3. look ───────────── */
const WHY = {
  simple: ['Text over you', 'The viral layout: the word box across the middle of the screen, over your selfie camera. Drag or resize it on the next screen.'],
  random: ['Covers, then the test', 'The covers spin inside the box and land on the book, then the words flash in the same box over you.'],
  book: ['Covers, then the test', 'The chosen book lands in the box, then the words flash in the same box over you.'],
  eye: ['Game on top, you below', 'The app\'s Eye Jump game fills the top half; you fill the bottom half. Or you sit in a face box you can move anywhere.'],
  quiz: ['Spin, then YES or NO', 'Each spin lands on one of your books. Tap YES or NO on the camera screen (the buttons are not in the video): a stamp lands on the cover and it flies onto the stack on the left.'],
  fade: ['The real Burns game', 'The exact "Read before it burns" game from the app, with you in a face box. It records right here on your phone, game sounds and all, ready to save the moment you stop.'],
};
function opts(label, value, apply, choices, note) {
  const box = el('div', 'set');
  box.appendChild(el('div', 'h', `<span>${label}</span>${note ? `<em>${note}</em>` : ''}`));
  const row = el('div', 'opts');
  choices.forEach(([v, t, sub]) => {
    const b = el('button', 'opt' + (JSON.stringify(value) === JSON.stringify(v) ? ' on' : ''), `${t}${sub ? `<small>${sub}</small>` : ''}`);
    b.addEventListener('click', () => { apply(v); saveSettings(); row.querySelectorAll('.opt').forEach(x => x.classList.toggle('on', x === b)); drawPreview(); if (label === 'Where you are') renderLook(); });
    row.appendChild(b);
  });
  box.appendChild(row);
  return box;
}
function toggleRow(label, sub, key, dflt = key === 'click') {
  const box = el('div', 'set');
  const b = el('button', 'tog', `<span>${label}<small>${sub}</small></span><i class="sw"></i>`);
  const val = () => (S.settings[key] == null ? dflt : !!S.settings[key]);
  b.setAttribute('aria-pressed', String(val()));
  b.addEventListener('click', () => { S.settings[key] = !val(); saveSettings(); b.setAttribute('aria-pressed', String(S.settings[key])); drawPreview(); });
  box.appendChild(b); return box;
}
function renderLook() {
  const st = S.settings, w = isMemory() ? ['Memory test', 'The covers spin in the box and land on the book, then it holds there while you summarize it. Tap stop when you are done.'] : WHY[S.type], levels = levelsOf(current());
  $('#why').innerHTML = `<b>${w[0]}</b>${w[1]}<div class="pill"></div>`;
  const s = $('#settings'); s.innerHTML = '';
  if (isBookType() || isQuiz()) s.appendChild(headlineBox());
  if (S.type === 'eye') {
    s.appendChild(opts('Where you are', st.layout, v => { st.layout = v; renderLook(); }, [['split', 'Bottom half', 'game on top'], ['facebox', 'Face box', 'move it anywhere']]));
    s.appendChild(opts('Columns', st.cols || 2, v => { st.cols = v; }, [[2, '2 per row', 'beginner, bigger words'], [3, '3 per row'], [4, '4 per row']]));
    const box = el('div', 'set', `<div class="h"><span>The game</span><em>the app's Eye Jump Advanced</em></div>
      <p class="note2">The real game from ReadMaxxing: the desk, the paper sheet, the gold box and the line that jumps to the next group, with its intro, LEVEL lines and sounds. Each level runs at the script's speed.</p>`);
    if (st.layout === 'facebox') faceSettings(s);
    const a = el('a', 'btn ghost', 'Open the full Eye Jump builder ↗'); a.href = '../eye-jump-sim/index.html?test=' + encodeURIComponent(current().id); a.target = '_blank'; a.rel = 'noopener';
    box.appendChild(a); s.appendChild(box);
  } else if (S.type === 'fade') {
    const box = el('div', 'set', `<div class="h"><span>The game</span><em>exactly the Burns builder</em></div>
      <p class="note2">The real "Read before it burns" game: the painted hall, the running man, the fire, its sounds, hook and end card. Change any of it in the full builder (it saves to the Mac), then come back here.</p>`);
    const a = el('a', 'btn ghost', 'Open the full game builder ↗'); a.href = '../burns-sim/index.html?test=' + encodeURIComponent(current().id); a.target = '_blank'; a.rel = 'noopener';
    box.appendChild(a); s.appendChild(box);
    faceSettings(s);
  } else {
    const bh = BOX_ASPECT * st.box.w * W / H;
    s.appendChild(opts('Text box', round2(st.box.y), v => { st.box.y = v; }, [[round2(0.12), 'Top'], [round2(BOX.top / H), 'Middle', 'viral spot'], [round2(0.97 - bh), 'Bottom']], 'drag it later too'));
    s.appendChild(opts('Box size', st.box.w, v => { const cy = st.box.y + BOX_ASPECT * st.box.w * W / H / 2; st.box.w = v; st.box.x = (1 - v) / 2; st.box.y = Math.max(0, Math.min(1 - BOX_ASPECT * v * W / H, cy - BOX_ASPECT * v * W / H / 2)); }, [[0.7, 'Small'], [0.85, 'Medium'], [1, 'Full width', 'viral size']]));
    s.appendChild(opts('Box style', st.theme, v => { st.theme = v; delete st.boxColor; delete st.textColor; renderLook(); }, [['dark', 'Black', 'viral look'], ['light', 'White'], ['clear', 'Clear']]));
    s.appendChild(borderPicker());
    s.appendChild(colorRow('Colours', [['boxColor', 'Box', st.theme === 'light' ? '#ffffff' : '#000000'], ['textColor', 'Words + headline', st.theme === 'light' ? '#000000' : '#ffffff'], ['barColor', 'Progress bar + book frame', '#d40000']]));
    if (isQuiz()) {
      const sc = spinCfg();
      s.appendChild(slider('Spin length', sc.ms / 1000, 0.6, 30, 0.1, v => { st.spinSec = v; }, v => v.toFixed(1) + ' s', 'each book'));
      s.appendChild(slider('Spin speed', st.spinCps != null ? st.spinCps : 10, 2, 30, 1, v => { st.spinCps = v; }, v => v + ' covers a second', ''));
      const bt = el('div', 'set', `<div class="h"><span>Button words</span><em>also stamped on the cover</em></div>`);
      const row = el('div'); row.style.cssText = 'display:flex;gap:10px';
      [['btnNo', QUIZ_NO, 'Red button'], ['btnYes', QUIZ_YES, 'Green button']].forEach(([k, d, lab]) => {
        const f = el('input', 'field'); f.type = 'text'; f.maxLength = 16; f.value = st[k] != null ? st[k] : d; f.setAttribute('aria-label', lab); f.placeholder = d; f.style.flex = '1';
        f.addEventListener('input', () => { st[k] = f.value; saveSettings(); drawPreview(); });
        row.appendChild(f);
      });
      bt.appendChild(row); s.appendChild(bt);
      s.appendChild(slider('Button size', st.btnScale || 1, 0.6, 1.8, 0.05, v => { st.btnScale = v; }, v => Math.round(v * 100) + '%', 'drag them on the camera screen'));
      const rs = el('div', 'set'); const rb = el('button', 'opt', 'Headline and buttons back to where they started');
      rb.addEventListener('click', () => { delete st.headPos; delete st.btnPos; saveSettings(); drawPreview(); toast('Back to the start positions'); });
      rs.appendChild(rb); s.appendChild(rs);
      s.appendChild(opts('Stack on the left', st.stackMode || 'all', v => { st.stackMode = v; }, [['all', 'Every book', 'with a ✓ or ✗'], ['yes', 'Only YES', 'a NO flies away']]));
      s.appendChild(toggleRow('Box behind the covers', 'Off: the covers spin straight over your camera, no black box behind them', 'coverBox'));
      s.appendChild(toggleRow('Click sound', 'A tick for every cover that flies past, in the video and out loud', 'click'));
    }
    if (isBookType() && !isMemory()) s.appendChild(toggleRow('Covers spin first', S.type === 'random' ? 'The covers spin in the box and land on the book' : 'The chosen book lands in the box before level 1', 'strip'));
    if (isBookType()) {
      const sc = spinCfg();
      s.appendChild(slider('Spin length', sc.ms / 1000, 0.6, 30, 0.1, v => { st.spinSec = v; }, v => v.toFixed(1) + ' s', ''));
      s.appendChild(slider('Spin speed', st.spinCps != null ? st.spinCps : 10, 2, 30, 1, v => { st.spinCps = v; }, v => v + ' covers a second', ''));
      if (!isMemory()) s.appendChild(slider('Book stays after landing', sc.landMs / 1000, 0, 10, 0.1, v => { st.landSec = v; }, v => v.toFixed(1) + ' s', ''));
      s.appendChild(toggleRow('Box behind the covers', 'Off: the covers spin straight over your camera, no black box behind them', 'coverBox'));
      s.appendChild(toggleRow('Click sound', 'A tick for every cover that flies past, in the video and out loud', 'click'));
    }
  }
  if (!isGameType() && !isBookType() && !isQuiz()) s.appendChild(headlineBox());
  if (!isMemory() && S.type !== 'fade' && !isQuiz()) s.appendChild(opts('Speed', st.speed, v => { st.speed = v; }, [[0.9, '−10%'], [1, 'As written'], [1.1, '+10%']], 'WPM on screen stays true'));
  s.appendChild(toggleRow('3-second get-ready', '3 · 2 · 1 before recording starts, so you can get set. Not in the video.', 'countdown'));
  if (isGameType()) { drawPreview(); return; }   // the games carry their own intro and ending
  if (isQuiz()) {
    const eb = el('div', 'set', `<div class="h"><span>End screen</span><em>{yes} = books read · {n} = books in the game</em></div>`);
    const ta = el('textarea', 'field'); ta.value = st.quizEnd != null ? st.quizEnd : QUIZ_END; ta.rows = 2;
    ta.addEventListener('input', () => { st.quizEnd = ta.value; saveSettings(); drawPreview(); });
    eb.appendChild(ta); s.appendChild(eb); drawPreview(); return;
  }
  const ctaBox = el('div', 'set', `<div class="h"><span>End screen text</span><em>held 4 s</em></div>`);
  const ta = el('textarea', 'field'); ta.value = S.cta; ta.rows = 3;
  ta.addEventListener('input', () => { S.cta = ta.value; try { localStorage.setItem('phone-cta', S.cta); } catch {} });
  ctaBox.appendChild(ta); s.appendChild(ctaBox);
  drawPreview();
}
const round2 = v => Math.round(v * 1000) / 1000;
/* you in the game: the rounded box, or green screen (just you, cut out live, no background) */
const isCutout = () => isGameType() && S.settings.faceStyle === 'cutout' && !(S.type === 'eye' && S.settings.layout === 'split');
function faceSettings(s) {
  const st = S.settings;
  s.appendChild(opts('You on screen', st.faceStyle || 'box', v => { st.faceStyle = v; if (v === 'cutout') warmCutout(true); renderLook(); },
    [['box', 'Face box', 'the rounded frame'], ['cutout', 'Green screen', 'just you, no background']]));
  s.appendChild(opts(isCutout() ? 'Size' : 'Face box size', st.face.w, v => { st.face.x = Math.min(st.face.x, 1 - v); st.face.w = v; }, [[0.3, 'Small'], [0.38, 'Medium'], [0.5, 'Large'], [0.7, 'Big']], 'drag, pinch or pull the corner on the camera screen too'));
  if (isCutout()) s.appendChild(slider('Zoom on you', st.cutZoom || 1, 1, 2.2, 0.05, v => { st.cutZoom = v; }, v => v.toFixed(2) + '×', 'closer = just your head'));
}
function warmCutout(say) {
  if (!window.Cutout) return;
  if (Cutout.ready) return;
  if (say) toast('Loading green screen…');
  Cutout.load().then(() => { if (say) toast('Green screen ready'); }).catch(() => toast('Green screen could not load on this phone. Using the face box.'));
}
/* draws you where the face box is: cut out when green screen is on (the box until the cutout is ready) */
function drawYou(ctx) {
  if (isCutout() && window.Cutout && Cutout.ready && cam.video) {
    const r = faceRect();
    if (Cutout.draw(ctx, cam.video, r, S.mirror && S.facing === 'user', S.settings.cutZoom || 1)) return;
  }
  drawFaceBox(ctx);
}
function slider(label, value, min, max, step, apply, show, note) {
  const box = el('div', 'set');
  box.appendChild(el('div', 'h', `<span>${label} · <b class="val">${show(value)}</b></span>${note ? `<em>${note}</em>` : ''}`));
  const r = el('input', 'rng'); r.type = 'range'; r.min = min; r.max = max; r.step = step; r.value = value;
  r.setAttribute('aria-label', label);
  r.addEventListener('input', () => { const v = Number(r.value); apply(v); box.querySelector('.val').textContent = show(v); saveSettings(); drawPreview(); });
  box.appendChild(r); return box;
}
/* the ten border looks as live tiles, then everything about the chosen one can be changed */
function borderPicker() {
  const st = S.settings, b = borderOf(st);
  const match = (BORDER_PRESETS.find(([, , p]) => Object.keys(p).every(k2 => p[k2] === b[k2])) || [])[0];
  const box = el('div', 'set', `<div class="h"><span>Box border</span><em>${match ? 'pick a look' : 'your own version'}</em></div>`);
  const grid = el('div', 'borders');
  BORDER_PRESETS.forEach(([id, label, p]) => {
    const btn = el('button', 'btile' + (id === match ? ' on' : ''));
    const cv = el('canvas'); cv.width = 216; cv.height = 118;
    btn.append(cv, el('span', '', label));
    btn.addEventListener('click', () => { st.border = { ...p }; saveSettings(); renderLook(); });
    grid.appendChild(btn);
    tiles.push([cv, p]);
  });
  box.appendChild(grid);
  animateTiles();
  if (b.kind !== 'none') {
    const edit = el('div', 'bedit');
    const row = el('div', 'colors');
    [['color', 'Colour 1'], ['color2', 'Colour 2']].forEach(([key, lab]) => {
      const l = el('label', 'color'), inp = el('input'); inp.type = 'color'; inp.value = b[key]; inp.setAttribute('aria-label', lab);
      inp.addEventListener('input', () => { st.border = { ...borderOf(st), [key]: inp.value }; saveSettings(); drawPreview(); });
      l.append(inp, el('span', '', lab)); row.appendChild(l);
    });
    edit.appendChild(row);
    const set = (key) => v => { st.border = { ...borderOf(st), [key]: v }; };
    edit.appendChild(slider('Thickness', b.thickness, 1, 40, 1, set('thickness'), v => v + ' px'));
    edit.appendChild(slider('Rounded corners', b.radius, 0, 60, 1, set('radius'), v => v + ' px'));
    edit.appendChild(slider('Gap from the edge', b.inset, 0, 60, 1, set('inset'), v => v + ' px'));
    edit.appendChild(slider('Glow', b.glow, 0, 60, 1, set('glow'), v => v ? v + ' px' : 'off'));
    if (['sweep', 'tape', 'gradient', 'pulse', 'dashed'].includes(b.kind)) edit.appendChild(slider('Loop time', b.speed, 0.3, 6, 0.1, set('speed'), v => v.toFixed(1) + ' s', 'lower = faster'));
    box.appendChild(edit);
  }
  return box;
}
const tiles = [];
let tilesRaf = 0;
function animateTiles() {
  if (tilesRaf) return;
  const step = now => {
    for (let i = tiles.length - 1; i >= 0; i--) if (!tiles[i][0].isConnected) tiles.splice(i, 1);
    if (!tiles.length) { tilesRaf = 0; return; }
    tiles.forEach(([cv, p]) => {
      const c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height);
      const r = { x: 8, y: 8, w: cv.width - 16, h: cv.height - 16 };
      c.fillStyle = '#000'; c.fillRect(r.x, r.y, r.w, r.h);
      c.fillStyle = '#fff'; c.font = `400 34px ${FONT_HEAD}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('300', r.x + r.w / 2, r.y + r.h / 2);
      drawBorder(c, r, r.w / BOX.w * 2.2, p, now);
    });
    tilesRaf = requestAnimationFrame(step);
  };
  tilesRaf = requestAnimationFrame(step);
}
function colorRow(title, items) {
  const st = S.settings, box = el('div', 'set', `<div class="h"><span>${title}</span><em>tap a colour to change it</em></div>`);
  const row = el('div', 'colors');
  items.forEach(([key, label, dflt]) => {
    const lab = el('label', 'color');
    const inp = el('input'); inp.type = 'color'; inp.value = st[key] || dflt; inp.setAttribute('aria-label', label);
    inp.addEventListener('input', () => { st[key] = inp.value; saveSettings(); drawPreview(); });
    lab.append(inp, el('span', '', label));
    row.appendChild(lab);
  });
  const reset = el('button', 'opt', 'Reset colours');
  reset.addEventListener('click', () => { items.forEach(([key]) => delete st[key]); saveSettings(); renderLook(); });
  box.append(row, reset); return box;
}
function headlineBox() {
  const st = S.settings, key = isMemory() ? 'memHeadline' : 'headline';
  const box = el('div', 'set', `<div class="h"><span>Headline</span><em>leave empty for none</em></div>`);
  const ta = el('textarea', 'field'); ta.rows = 2; ta.value = headText(); ta.setAttribute('aria-label', 'Headline');
  ta.addEventListener('input', () => { st[key] = ta.value; saveSettings(); drawPreview(); });
  const row = el('div', 'opts');
  const none = el('button', 'opt', 'No headline'), reset = el('button', 'opt', 'Default');
  none.addEventListener('click', () => { st[key] = ''; ta.value = ''; saveSettings(); drawPreview(); });
  reset.addEventListener('click', () => { delete st[key]; ta.value = headText(); saveSettings(); drawPreview(); });
  row.append(none, reset);
  box.append(ta, row);
  box.appendChild(slider('Headline size', st.headScale || 1, 0.5, 2.5, 0.05, v => { st.headScale = v; }, v => Math.round(v * 100) + '%', 'any style'));
  box.appendChild(headStylePicker());
  return box;
}
/* the ten headline looks as tiles, then everything about the chosen one can be changed */
function headStylePicker() {
  const st = S.settings, hs = headStyleOf(st);
  const match = (HEAD_PRESETS.find(([, , p]) => Object.keys(p).every(k2 => p[k2] === hs[k2])) || [])[0];
  const wrap = el('div', 'hstyle');
  wrap.appendChild(el('div', 'h', `<span>Headline style</span><em>${match ? 'pick a look' : 'your own version'}</em>`));
  const grid = el('div', 'borders');
  const draws = [];
  HEAD_PRESETS.forEach(([id, label, p]) => {
    const btn = el('button', 'btile' + (id === match ? ' on' : ''));
    const cv = el('canvas'); cv.width = 216; cv.height = 118;
    btn.append(cv, el('span', '', label));
    btn.addEventListener('click', () => { st.headStyle = { ...p }; saveSettings(); loadHeadFont(p).then(drawPreview); renderLook(); });
    grid.appendChild(btn);
    draws.push(() => { const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      drawHeadline(c, 'HOW FAST\nCAN YOU READ?', cv.width / 2, cv.height / 2, cv.width * 0.86, cv.height * 0.8, 40, p); });
  });
  draws.forEach(d => d());
  Promise.all(HEAD_PRESETS.map(([, , p]) => loadHeadFont(p))).then(() => draws.forEach(d => d()));
  wrap.appendChild(grid);
  if (hs.id !== 'classic' || !match) {
    const edit = el('div', 'bedit');
    const set = (key) => v => { st.headStyle = { ...headStyleOf(st), [key]: v }; };
    edit.appendChild(opts('Font', hs.font, v => { set('font')(v); loadHeadFont(headStyleOf(st)).then(drawPreview); }, HEAD_FONTS.slice(0, 4)));
    edit.appendChild(opts('', hs.font, v => { set('font')(v); loadHeadFont(headStyleOf(st)).then(drawPreview); }, HEAD_FONTS.slice(4)));
    const row = el('div', 'colors');
    [['color', 'Text'], ['accent', 'Last line'], ['strokeColor', 'Outline'], ['glowColor', 'Glow'], ['highlight', 'Marker']].forEach(([key, lab]) => {
      const l = el('label', 'color'), inp = el('input'); inp.type = 'color';
      inp.value = /^#[0-9a-f]{6}$/i.test(hs[key]) ? hs[key] : (key === 'highlight' ? '#ffd400' : '#ffffff'); inp.setAttribute('aria-label', lab);
      inp.addEventListener('input', () => { st.headStyle = { ...headStyleOf(st), [key]: inp.value }; saveSettings(); drawPreview(); });
      l.append(inp, el('span', '', lab)); row.appendChild(l);
    });
    edit.appendChild(row);
    const offs = el('div', 'opts');
    [['accent', 'Last line same'], ['highlight', 'No marker']].forEach(([key, lab]) => {
      const b = el('button', 'opt', lab); b.addEventListener('click', () => { st.headStyle = { ...headStyleOf(st), [key]: '' }; saveSettings(); renderLook(); }); offs.appendChild(b);
    });
    edit.appendChild(offs);
    edit.appendChild(slider('Outline', hs.stroke, 0, 14, 0.5, set('stroke'), v => v ? v + ' px' : 'off'));
    edit.appendChild(slider('Glow', hs.glow, 0, 60, 1, set('glow'), v => v ? v + ' px' : 'off'));
    edit.appendChild(slider('Letter spacing', hs.letterSpacing, 0, 0.3, 0.01, set('letterSpacing'), v => v.toFixed(2) + ' em'));
    edit.appendChild(slider('Tilt', hs.tilt, -12, 12, 0.5, set('tilt'), v => v + '°'));
    const togs = el('div', 'opts');
    [['uppercase', 'ALL CAPS'], ['boxed', 'Ruled box']].forEach(([key, lab]) => {
      const b = el('button', 'opt' + (hs[key] ? ' on' : ''), lab);
      b.addEventListener('click', () => { st.headStyle = { ...headStyleOf(st), [key]: !headStyleOf(st)[key] }; saveSettings(); b.classList.toggle('on'); drawPreview(); });
      togs.appendChild(b);
    });
    edit.appendChild(togs);
    wrap.appendChild(edit);
  }
  return wrap;
}
function drawPreview() {
  const c = $('#prevCanvas'); if (!c) return;
  let pf = $('#prevGame');
  if (isGameType()) {
    const src = gameSrc();
    if (!pf) { pf = el('iframe', 'prevstage'); pf.id = 'prevGame'; pf.title = 'Game preview'; c.after(pf); }
    if (pf.dataset.src !== src) { pf.dataset.src = src; pf.src = src; }
    c.style.display = 'none'; pf.style.display = '';
    const pill = $('#why .pill'); if (pill) pill.textContent = S.type === 'eye' ? `${current().levels.length} levels · the app's Eye Jump · you below` : `${current().levels.length} levels · your face in a box`;
    return;
  }
  if (pf) { pf.remove(); }
  c.style.display = '';
  const ctx = c.getContext('2d');
  const tl = buildTimeline();
  // show the first word of level one, the moment people see most
  drawFrame(ctx, tl, idleT(tl), null);
  const lv = levelsOf(current());
  const pill = $('#why .pill');
  if (pill && isQuiz()) pill.textContent = `${quizCount()} books · YES or NO after each spin`;
  else if (pill && isMemory()) pill.textContent = 'Memory test · until you tap stop';
  else if (pill) pill.textContent = `${Math.round(lv[0].wpm * S.settings.speed)}→${Math.round(lv[lv.length - 1].wpm * S.settings.speed)} WPM · ${fmt(secondsOf(lv, S.settings.speed))}`;
}
$('#toCamera').addEventListener('click', () => go('record'));

/* the real games, played in a frame: Burns for the fading text, the app's Eye Jump Advanced for eye */
const isGameType = () => S.type === 'fade' || S.type === 'eye';
function gameSrc() {
  const sc = current();
  if (S.type === 'fade') return '../burns-sim/index.html?embed=1&test=' + encodeURIComponent(sc.id) + (PLAIN ? '&plain=1' : '');
  const lv = levelsOf(sc), sp = S.settings.speed || 1;
  // a LEVEL line between levels, each at the script's own speed (the levels' first and last speeds, in steps)
  const q = new URLSearchParams({ embed: '1', test: sc.id, cols: String(S.settings.cols || 2), bg: 'black', paceMode: 'lines',
    lvCount: String(lv.length), lvFrom: String(lv[0].wpm), lvTo: String(lv[lv.length - 1].wpm), speed: String(Math.round(sp * 100)), ...(PLAIN ? { plain: '1' } : {}) });
  return '../eye-jump-sim/index.html?' + q;
}
const gameRoot = () => (S.type === 'eye' ? 'frame' : 'root');

/* ───────────── timeline ───────────── */
function eyePer() { return S.settings.cols === 2 ? 3 : 2; }
function chunksOf(text, per) { const w = wordsOf(text), out = []; for (let i = 0; i < w.length; i += per) out.push(w.slice(i, i + per).join(' ')); return out; }
function buildTimeline() {
  const lv = levelsOf(current()), sp = S.settings.speed, segs = [];
  let t = 0;
  const push = (kind, dur, extra) => { segs.push({ kind, start: t, end: t + dur, ...extra }); t += dur; };
  const head = headText(), sc = spinCfg();
  if (isQuiz()) return { segs: [{ kind: 'quiz', start: 0, end: Infinity }], total: Infinity, totalWords: 0, marks: [], levels: lv, head, quiz: true };
  if (isMemory()) {
    push('spin', sc.ms, { travel: sc.travel });
    push('hold', Infinity, { travel: sc.travel });
    return { segs, total: Infinity, totalWords: 0, marks: [], levels: lv, memory: true, head };
  }
  if (isBookType() && S.settings.strip) {
    push('spin', sc.ms, { travel: sc.travel });
    if (sc.landMs > 0) push('hold', sc.landMs, { travel: sc.travel });
  }
  if (head) push('head', HEADLINE_HOLD);
  let wordBase = 0;
  const totalWords = lv.reduce((s, l) => s + wordsOf(l.text).length, 0);
  lv.forEach((l, li) => {
    push('card', cardMs(li), { li });
    const ms = 60000 / (l.wpm * sp);
    const words = wordsOf(l.text);
    if (S.type === 'eye') {
      const per = eyePer();
      chunksOf(l.text, per).forEach((c, i) => { const n = Math.min(per, words.length - i * per); push('chunk', n * ms, { li, i, text: c, done: wordBase + i * per + n }); });
    } else if ((l.wordsPerFlash || 1) > 1) {
      // levels the script says flash several words at a time ("3 words at a time"): each group holds
      // as long as its words would one by one, the way the main tool times them
      const per = Math.round(l.wordsPerFlash);
      chunksOf(l.text, per).forEach((c, i) => push('word', per * ms, { li, i, text: c, done: Math.min(words.length, (i + 1) * per) + wordBase, group: true }));
    } else {
      words.forEach((w, i) => push('word', ms, { li, i, text: w, done: wordBase + i + 1 }));
    }
    wordBase += words.length;
    if (li < lv.length - 1) push('pause', LEVEL_PAUSE, { li });
  });
  push('end', END_HOLD);
  // level boundaries for the progress bar markers
  const marks = []; let acc = 0; lv.forEach(l => { acc += wordsOf(l.text).length; marks.push(acc / totalWords); });
  return { segs, total: t, totalWords, marks, levels: lv, head };
}
/* the moment shown before recording: the landed book, or the first word */
function idleT(tl) {
  const fw = tl.segs.find(x => x.kind === 'word' || x.kind === 'chunk' || x.kind === 'hold');
  return fw ? fw.start + 1 : 0;
}
function segAt(tl, t) {
  const s = tl.segs;
  let lo = 0, hi = s.length - 1;
  if (t >= tl.total) return s[s.length - 1];
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (s[m].start <= t) lo = m; else hi = m - 1; }
  return s[lo];
}

/* ───────────── drawing ───────────── */
function boxRect() { const b = S.settings.box; const w = b.w * W; return { x: b.x * W, y: b.y * H, w, h: w * BOX_ASPECT }; }
function faceRect() { const f = S.settings.face; const w = f.w * W; return { x: f.x * W, y: f.y * H, w, h: w * 4 / 3 }; }

function drawCamera(ctx, r, round = 0) {
  const v = cam.video;
  ctx.save();
  ctx.beginPath(); roundRect(ctx, r.x, r.y, r.w, r.h, round); ctx.clip();
  if (v && v.readyState >= 2 && v.videoWidth) {
    const vw = v.videoWidth, vh = v.videoHeight, s = Math.max(r.w / vw, r.h / vh);
    const dw = vw * s, dh = vh * s;
    if (S.mirror && S.facing === 'user') { ctx.translate(r.x + r.w, 0); ctx.scale(-1, 1); ctx.drawImage(v, (r.w - dw) / 2, r.y + (r.h - dh) / 2, dw, dh); }
    else ctx.drawImage(v, r.x + (r.w - dw) / 2, r.y + (r.h - dh) / 2, dw, dh);
  } else {
    const g = ctx.createRadialGradient(r.x + r.w / 2, r.y + r.h * 0.35, 10, r.x + r.w / 2, r.y + r.h * 0.4, Math.max(r.w, r.h) * 0.7);
    g.addColorStop(0, '#5a4a40'); g.addColorStop(0.5, '#2f2a2a'); g.addColorStop(1, '#121212');
    ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = `700 ${Math.max(18, r.w * 0.035)}px ${FONT_WORD}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('YOUR CAMERA', r.x + r.w / 2, r.y + r.h * 0.25);
  }
  ctx.restore();
}
function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
/* Largest font size (≤ start) at which `text` fits `maxW` on one line. */
function fitOne(ctx, text, font, start, maxW) {
  ctx.font = font(start);
  const w = ctx.measureText(text).width;
  return w <= maxW ? start : Math.floor(start * maxW / w);
}
/* Several words per flash: one size for the whole level, the largest at which its longest group still fits
   one line, so the words never jump between big and small (the main tool does the same, referenceFlash). */
function groupPx(ctx, tl, li, k, maxW) {
  const key = li + '|' + Math.round(maxW) + '|' + k;
  const cache = tl.groupPx || (tl.groupPx = {});
  if (cache[key]) return cache[key];
  const font = p => `700 ${p}px ${FONT_WORD}`;
  let px = 96 * k;
  for (const s of tl.segs) if (s.kind === 'word' && s.group && s.li === li) px = Math.min(px, fitOne(ctx, s.text, font, px, maxW));
  if (document.fonts.check(font(20))) cache[key] = px;   // measure again once the font has loaded
  return px;
}
/* Wrap `text` (with \n as forced breaks) to `maxW`, shrinking until the block fits `maxH`. */
function fitBlock(ctx, text, font, start, maxW, maxH, lineH = 1.08) {
  for (let px = start; px >= 10; px = Math.floor(px * 0.94)) {
    ctx.font = font(px);
    const lines = [];
    String(text).split('\n').forEach(par => {
      let line = '';
      wordsOf(par).forEach(word => {
        const tryLine = line ? line + ' ' + word : word;
        if (ctx.measureText(tryLine).width <= maxW || !line) line = tryLine; else { lines.push(line); line = word; }
      });
      if (line) lines.push(line);
    });
    const widest = Math.max(...lines.map(l => ctx.measureText(l).width), 0);
    if (lines.length * px * lineH <= maxH && widest <= maxW) return { px, lines };
  }
  return { px: 10, lines: [String(text)] };
}
function drawLines(ctx, fit, cx, cy, lineH = 1.08) {
  const n = fit.lines.length, top = cy - (n * fit.px * lineH) / 2 + fit.px * lineH / 2;
  fit.lines.forEach((l, i) => ctx.fillText(l, cx, top + i * fit.px * lineH));
}

function drawFrame(ctx, tl, t, _now) {
  if (isGameType() && ctx.canvas.id === 'stage') {
    // the real game plays in a frame underneath. While recording, the game's frame is painted onto this
    // canvas too (gamepaint.js), so the video holds the game, your face box and the game's sounds
    const gf = rec && rec.t0 ? $('#gameFrame') : null;
    // the game resets to its hook the moment it ends: hold the end card frame for the last moments
    if (gf && gf.contentWindow && gf.contentWindow.__recDone) return;
    if (!(gf && window.paintGame && window.paintGame(ctx, gf, W, H, gameRoot()))) ctx.clearRect(0, 0, W, H);
    if (S.type === 'eye' && S.settings.layout === 'split') drawCamera(ctx, { x: 0, y: H / 2, w: W, h: H / 2 });
    else drawYou(ctx);
    return;
  }
  ctx.save();
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  const seg = segAt(tl, t);
  if (S.type === 'eye') drawEye(ctx, tl, t, seg);
  else if (S.type === 'fade') drawFade(ctx, tl, t, seg);
  else if (isQuiz()) { drawCamera(ctx, { x: 0, y: 0, w: W, h: H }); drawQuiz(ctx, tl, t); }
  else { drawCamera(ctx, { x: 0, y: 0, w: W, h: H }); drawBox(ctx, tl, t, seg); }
  ctx.restore();
}

/* the viral box: headline, covers, level cards, words, progress bar, end screen */
/* ── the box's border: the ten looks from the main tool's LEVELS tab (lib/boxLook.ts), drawn on the canvas ── */
const BB = b => ({ color: '#ff2a2a', color2: '#ffffff', thickness: 6, radius: 0, inset: 0, glow: 0, speed: 1.5, ...b });
const BORDER_PRESETS = [
  ['plain', 'Plain', BB({ kind: 'none' })],
  ['red-line', 'Red line', BB({ kind: 'solid', color: '#ff2a2a', thickness: 6 })],
  ['neon', 'Neon', BB({ kind: 'glow', color: '#ff2a2a', color2: '#ffd6d6', thickness: 5, radius: 18, inset: 14, glow: 30 })],
  ['runner', 'Runner', BB({ kind: 'sweep', color: '#ff2a2a', color2: '#4a0000', thickness: 6, radius: 16, inset: 12, speed: 1.4 })],
  ['gold', 'Gold frame', BB({ kind: 'double', color: '#d4af37', thickness: 14, inset: 10 })],
  ['viewfinder', 'Viewfinder', BB({ kind: 'corners', color: '#ffffff', thickness: 7, inset: 24 })],
  ['hazard', 'Hazard', BB({ kind: 'tape', color: '#ffd400', color2: '#111111', thickness: 16, speed: 1.2 })],
  ['dotted', 'Yellow dots', BB({ kind: 'dashed', color: '#ffd400', thickness: 6, radius: 14, inset: 14, speed: 1.2 })],
  ['gradient', 'Gradient', BB({ kind: 'gradient', color: '#ff7a00', color2: '#d62976', thickness: 10, radius: 22, inset: 12, speed: 3 })],
  ['film', 'Film strip', BB({ kind: 'film', color: '#151515', color2: '#e8e8e8', thickness: 16 })],
  ['pulse', 'Pulse', BB({ kind: 'pulse', color: '#ffffff', thickness: 4, radius: 10, inset: 14, glow: 24, speed: 1 })],
];
const borderOf = st => st.border || BORDER_PRESETS[0][2];
function rr(ctx, x, y, w, h, r, keep) { r = Math.max(0, Math.min(r, w / 2, h / 2)); if (!keep) ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
/* draws border b around rect r; k = px per export px; t = ms (moving looks loop on it) */
function drawBorder(ctx, r, k, b, t) {
  if (!b || b.kind === 'none') return;
  const th = Math.max(1, b.thickness * k), ins = b.inset * k, rad = b.radius * k, glow = b.glow * k;
  const x = r.x + ins, y = r.y + ins, w = r.w - 2 * ins, h = r.h - 2 * ins;
  const loop = ((t / 1000) / Math.max(0.2, b.speed)) % 1;
  ctx.save();
  ctx.shadowOffsetY = 0;
  const line = (color, width, inset = 0, blur = 0, blurColor = color) => {
    ctx.shadowBlur = blur; ctx.shadowColor = blurColor;
    ctx.strokeStyle = color; ctx.lineWidth = width;
    rr(ctx, x + inset + width / 2, y + inset + width / 2, w - 2 * inset - width, h - 2 * inset - width, Math.max(0, rad - inset - width / 2)); ctx.stroke();
  };
  const ring = (paint) => {   // fill only the band of thickness th along the edge
    ctx.save(); rr(ctx, x, y, w, h, rad); rr(ctx, x + th, y + th, w - 2 * th, h - 2 * th, Math.max(0, rad - th), true);
    ctx.clip('evenodd'); paint(); ctx.restore();
  };
  switch (b.kind) {
    case 'solid': line(b.color, th, 0, glow); break;
    case 'double': line(b.color, th / 3, 0, glow); line(b.color, th / 3, th * 2 / 3, glow); break;
    case 'dashed': {   // dots that march around the box
      ctx.setLineDash([th * 0.01, th * 2.4]); ctx.lineCap = 'round'; ctx.lineDashOffset = -loop * th * 2.41 * 4;
      line(b.color, th, 0, glow); break;
    }
    case 'glow': { const g = Math.max(glow, 4 * k); line(b.color2, th, 0, g, b.color); line(b.color2, th, 0, g * 2, b.color); break; }
    case 'pulse': ctx.globalAlpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.cos(loop * Math.PI * 2)); line(b.color, th, 0, glow); break;
    case 'sweep': ring(() => {
      ctx.fillStyle = b.color2; ctx.fillRect(x, y, w, h);
      if (ctx.createConicGradient) {
        const g = ctx.createConicGradient(loop * Math.PI * 2 - Math.PI / 2, x + w / 2, y + h / 2);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(230 / 360, 'rgba(0,0,0,0)'); g.addColorStop(320 / 360, b.color); g.addColorStop(356 / 360, '#ffffff'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      }
    }); break;
    case 'tape': ring(() => {
      ctx.fillStyle = b.color2; ctx.fillRect(x, y, w, h);
      const sw = 32 * k, period = sw * 2, shift = loop * 90 * k;
      ctx.fillStyle = b.color; ctx.beginPath();
      for (let s0 = -h - period + (shift % period); s0 < w + h; s0 += period) { ctx.moveTo(x + s0, y + h); ctx.lineTo(x + s0 + sw, y + h); ctx.lineTo(x + s0 + sw + h, y); ctx.lineTo(x + s0 + h, y); ctx.closePath(); }
      ctx.fill();
    }); break;
    case 'gradient': ring(() => {
      const off = loop * w * 2, g = ctx.createLinearGradient(x - off, 0, x - off + w * 2, 0);
      g.addColorStop(0, b.color); g.addColorStop(0.25, b.color2); g.addColorStop(0.5, b.color); g.addColorStop(0.75, b.color2); g.addColorStop(1, b.color);
      if (glow) { ctx.shadowBlur = glow; ctx.shadowColor = b.color2; }
      ctx.fillStyle = g; ctx.fillRect(x - w, y, w * 3, h);
    }); break;
    case 'film': {
      const strip = th * 2.6;
      [y, y + h - strip].forEach(yy => {
        ctx.fillStyle = b.color; ctx.fillRect(x, yy, w, strip);
        ctx.fillStyle = b.color2;
        for (let hx = x + th * 0.9; hx < x + w; hx += th * 3) rr(ctx, hx, yy + strip * 0.3, th * 1.2, strip * 0.4, 2 * k), ctx.fill();
      });
      break;
    }
    case 'corners': {
      const lx = w * 0.14, ly = h * 0.26;
      ctx.strokeStyle = b.color; ctx.lineWidth = th; ctx.lineCap = 'butt'; ctx.shadowBlur = glow; ctx.shadowColor = b.color;
      const o = th / 2;
      [[x + o, y + o, 1, 1], [x + w - o, y + o, -1, 1], [x + o, y + h - o, 1, -1], [x + w - o, y + h - o, -1, -1]].forEach(([cx, cy, dx, dy]) => {
        ctx.beginPath(); ctx.moveTo(cx + dx * lx, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * ly); ctx.stroke();
      });
      if ((t / 500 | 0) % 2 === 0) { ctx.shadowBlur = 0; ctx.fillStyle = '#ff2a2a'; ctx.beginPath(); ctx.arc(x + w - th * 2.2 - 30 * k - 9 * k, y + th * 2.2 + 9 * k, 9 * k, 0, Math.PI * 2); ctx.fill(); }
      break;
    }
  }
  ctx.restore();
}

/* ── headline styles: the ten from the main tool's LEVELS tab (lib/boxLook.ts), drawn on the canvas ── */
const HEAD_FONTS = [["'Bebas Neue', sans-serif", 'Bebas'], ["'Anton', sans-serif", 'Anton'], ["'Montserrat', sans-serif", 'Montserrat'], ["'Oswald', sans-serif", 'Oswald'],
  ["'Rajdhani', sans-serif", 'Rajdhani'], ["'Special Elite', monospace", 'Typewriter'], ["'Share Tech Mono', monospace", 'Terminal'], ["'Space Mono', monospace", 'Space Mono']];
const HS = (id, o) => ({ id, font: "'Bebas Neue', sans-serif", color: '#ffffff', accent: '', stroke: 0, strokeColor: '#000000', glow: 0, glowColor: '#ff2a2a', highlight: '', uppercase: true, letterSpacing: 0.05, tilt: 0, boxed: false, size: 1, ...o });
const HEAD_PRESETS = [
  ['classic', 'Classic', HS('classic', {})],
  ['red-punch', 'Red punch', HS('red-punch', { accent: '#ff2a2a' })],
  ['neon-sign', 'Neon sign', HS('neon-sign', { color: '#ffe8e8', glow: 28, glowColor: '#ff2a2a' })],
  ['outline', 'Outline', HS('outline', { size: 0.85, font: "'Anton', sans-serif", color: 'transparent', stroke: 3, strokeColor: '#ffffff', letterSpacing: 0.04 })],
  ['typewriter', 'Typewriter', HS('typewriter', { size: 0.75, font: "'Special Elite', monospace", uppercase: false, letterSpacing: 0.02 })],
  ['marker', 'Marker', HS('marker', { size: 0.68, font: "'Montserrat', sans-serif", color: '#000000', highlight: '#ffd400', letterSpacing: 0 })],
  ['caption', 'Caption', HS('caption', { size: 0.7, font: "'Montserrat', sans-serif", stroke: 10, strokeColor: '#000000', letterSpacing: 0 })],
  ['terminal', 'Terminal', HS('terminal', { size: 0.72, font: "'Share Tech Mono', monospace", color: '#39ff14', glow: 18, glowColor: '#39ff14', letterSpacing: 0.04 })],
  ['gold', 'Gold', HS('gold', { size: 0.85, font: "'Oswald', sans-serif", color: '#d4af37', letterSpacing: 0.12 })],
  ['stamp', 'Stamp', HS('stamp', { size: 0.78, font: "'Anton', sans-serif", color: '#ff2a2a', tilt: -4, boxed: true, letterSpacing: 0.06 })],
];
const headStyleOf = st => st.headStyle || HEAD_PRESETS[0][2];
/* the style with the headline-size slider applied (works on every style, Classic too) */
/* headline over the covers: the headline-size slider gives it more (or less) of the box and moves the covers to fit */
function headArea(r, st) {
  const extra = Math.max(-0.1, Math.min(0.3, ((st.headScale || 1) - 1) * 0.22)) * r.h;
  return { cy: r.y + r.h * 0.16 + extra / 2, maxH: r.h * 0.22 + extra, cr: { x: r.x, y: r.y + extra, w: r.w, h: r.h - extra } };
}
const headLook = st => { const hs = headStyleOf(st); return { ...hs, size: (hs.size || 1) * (st.headScale || 1) }; };
const headWeight = f => (f.includes('Montserrat') ? 800 : f.includes('Rajdhani') ? 600 : 400);
function loadHeadFont(hs) { return document.fonts.load(`${headWeight(hs.font)} 40px ${hs.font}`).catch(() => {}); }
/* the headline block centred on cx, cy within maxW × maxH; start = size at 1080 wide */
function drawHeadline(ctx, text, cx, cy, maxW, maxH, start, hs) {
  if (!hs || hs.id === 'classic') { drawLines(ctx, fitBlock(ctx, text, px => `400 ${px}px ${FONT_HEAD}`, Math.round(start * ((hs && hs.size) || 1)), maxW, maxH), cx, cy); return; }
  const tx = hs.uppercase ? String(text).toUpperCase() : String(text);
  const w8 = headWeight(hs.font), lineH = hs.highlight ? 1.25 : 1.1, pad = hs.boxed ? 0.82 : 1;
  const font = px => `${w8} ${px}px ${hs.font}`;
  const hasLS = 'letterSpacing' in ctx;
  if (hasLS) ctx.letterSpacing = `${(hs.letterSpacing * start * hs.size).toFixed(1)}px`;
  const fit = fitBlock(ctx, tx, font, Math.round(start * hs.size), maxW * pad, maxH * pad, lineH);
  if (hasLS) ctx.letterSpacing = `${(hs.letterSpacing * fit.px).toFixed(1)}px`;
  const n = fit.lines.length, lh = fit.px * lineH;
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate((hs.tilt || 0) * Math.PI / 180);
  ctx.font = font(fit.px); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const top = -(n * lh) / 2 + lh / 2;
  if (hs.boxed) {
    const bw = Math.max(...fit.lines.map(l => ctx.measureText(l).width)) + fit.px * 0.6, bh = n * lh + fit.px * 0.16;
    ctx.save(); ctx.shadowBlur = 0; ctx.strokeStyle = hs.color; ctx.lineWidth = fit.px * 0.06; ctx.strokeRect(-bw / 2, -bh / 2, bw, bh); ctx.restore();
  }
  fit.lines.forEach((l, i) => {
    const y = top + i * lh, lw = ctx.measureText(l).width;
    const fill = hs.accent && n > 1 && i === n - 1 ? hs.accent : hs.color;
    if (hs.highlight) { ctx.save(); ctx.shadowBlur = 0; ctx.fillStyle = hs.highlight; ctx.fillRect(-lw / 2 - fit.px * 0.18, y - lh / 2 + fit.px * 0.05, lw + fit.px * 0.36, lh - fit.px * 0.1); ctx.restore(); }
    if (hs.glow > 0) { ctx.shadowColor = hs.glowColor; ctx.shadowBlur = hs.glow * fit.px / 110; ctx.shadowOffsetY = 0; }
    if (hs.stroke > 0) { ctx.strokeStyle = hs.strokeColor; ctx.lineWidth = hs.stroke * 2 * fit.px / 110; ctx.strokeText(l, 0, y); }
    if (fill !== 'transparent') { ctx.fillStyle = fill; ctx.fillText(l, 0, y); if (hs.glow > 0) ctx.fillText(l, 0, y); }
  });
  ctx.restore();
  if (hasLS) ctx.letterSpacing = '0px';
}

function drawBox(ctx, tl, t, seg) {
  const r = boxRect(), k = r.w / BOX.w, st = S.settings;
  const dark = st.theme !== 'light', clear = st.theme === 'clear';
  const ink = st.textColor || (dark ? '#ffffff' : '#000000'), soft = ink;
  ctx.save();
  // the spinning covers float over the camera with no box behind them, unless the "box behind the covers" toggle is on
  const bare = clear || ((seg.kind === 'spin' || seg.kind === 'hold') && !st.coverBox);
  if (!bare) { ctx.fillStyle = st.boxColor || (dark ? '#000000' : '#ffffff'); ctx.fillRect(r.x, r.y, r.w, r.h); }
  ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
  if (bare) { ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = 18 * k; ctx.shadowOffsetY = 3 * k; }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = ink;
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  const innerW = r.w * 0.9;

  if (seg.kind === 'spin' || seg.kind === 'hold') {
    // headline on top, covers sliding underneath and landing on the book (memory test: then it stays)
    const ha = headArea(r, st), cr = tl.head ? ha.cr : r;
    if (tl.head) drawHeadline(ctx, tl.head, cx, ha.cy, innerW, ha.maxH, 96 * k, headLook(st));
    drawCovers(ctx, cr, k, seg.kind === 'hold' ? 1 : (t - seg.start) / (seg.end - seg.start), seg.travel, !tl.head);
  } else if (seg.kind === 'head') {
    drawHeadline(ctx, tl.head, cx, cy, innerW, r.h * 0.8, 110 * k, headLook(st));
  } else if (seg.kind === 'card') {
    const l = tl.levels[seg.li];
    ctx.fillStyle = soft;
    ctx.font = `400 ${fitOne(ctx, l.label, px => `400 ${px}px ${FONT_HEAD}`, 44 * k, innerW)}px ${FONT_HEAD}`;
    ctx.fillText(l.label.toUpperCase(), cx, r.y + r.h * 0.15);
    ctx.fillStyle = ink;
    const n = String(Math.round(l.wpm * st.speed));
    ctx.font = `400 ${fitOne(ctx, n, px => `400 ${px}px ${FONT_HEAD}`, 250 * k, innerW)}px ${FONT_HEAD}`;
    ctx.fillText(n, cx, r.y + r.h * 0.47);
    ctx.fillStyle = soft;
    const lab = 'W O R D S   P E R   M I N U T E';
    ctx.font = `400 ${fitOne(ctx, lab, px => `400 ${px}px ${FONT_WORD}`, 26 * k, innerW)}px ${FONT_WORD}`;
    ctx.fillText(lab, cx, r.y + r.h * 0.82);
  } else if (seg.kind === 'word') {
    const px = seg.group ? groupPx(ctx, tl, seg.li, k, innerW) : fitOne(ctx, seg.text, p => `700 ${p}px ${FONT_WORD}`, 96 * k, innerW);
    ctx.font = `700 ${px}px ${FONT_WORD}`;
    ctx.fillText(seg.text, cx, r.y + r.h * 0.45);
  } else if (seg.kind === 'end') {
    const f = fitBlock(ctx, S.cta || DEFAULT_CTA, px => `400 ${px}px ${FONT_HEAD}`, 96 * k, innerW, r.h * 0.8, 1.12);
    drawLines(ctx, f, cx, cy, 1.12);
  }
  if (seg.kind === 'card' || seg.kind === 'word' || seg.kind === 'pause') drawBar(ctx, r, k, tl, seg);
  ctx.restore();
  if (!bare || clear) drawBorder(ctx, r, k, borderOf(st), t);
}
function drawBar(ctx, r, k, tl, seg) {
  const y = r.y + r.h * 0.735, x0 = r.x, x1 = r.x + r.w, h = Math.max(3, 8 * k);
  const done = seg.kind === 'word' ? seg.done : seg.kind === 'pause' || seg.kind === 'card' ? doneBefore(tl, seg) : 0;
  const f = Math.min(1, done / tl.totalWords);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  const barC = S.settings.barColor || '#d40000';
  ctx.globalAlpha = 0.22; ctx.fillStyle = barC; ctx.fillRect(x0, y - h / 2, x1 - x0, h); ctx.globalAlpha = 1;
  ctx.fillStyle = barC; ctx.fillRect(x0, y - h / 2, (x1 - x0) * f, h);
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.font = `700 ${Math.max(10, 20 * k)}px ${FONT_WORD}`;
  tl.marks.slice(0, -1).forEach((m, i) => { const x = x0 + (x1 - x0) * m; ctx.fillRect(x - 1, y - h, 2, h * 2); ctx.fillText(String(i + 1), x, y - h - 14 * k); });
}
function doneBefore(tl, seg) {
  let d = 0;
  for (const s of tl.segs) { if (s.start >= seg.start) break; if (s.kind === 'word' || s.kind === 'chunk') d = s.done; }
  return d;
}
const spinEase = p => 1 - Math.pow(1 - Math.min(1, Math.max(0, p)), 3);
/* covers that have crossed the centre so far: one click each */
function coversPassed(tl, t) {
  const seg = segAt(tl, t);
  if (seg.kind === 'spin') return seg.travel * spinEase((t - seg.start) / (seg.end - seg.start));
  if (seg.kind === 'hold') return seg.travel;
  return null;
}
function drawCovers(ctx, r, k, p, travelCovers = 26, big = false, o = {}) {
  const ch = r.h * (big ? 0.8 : 0.6), cw = ch * 2 / 3, gap = 22 * k, y = r.y + (big ? r.h * 0.1 : r.h * 0.34);
  const ease = spinEase(p), step = cw + gap;
  const offset = travelCovers * step * (1 - ease);   // the strip slides this far before it lands
  const cx = r.x + r.w / 2;
  const n0 = Math.floor((offset - r.w / 2 - cw) / step) - 1, n1 = Math.ceil((offset + r.w / 2) / step) + 1;
  for (let n = n0; n <= n1; n++) {
    const x = cx - cw / 2 + n * (cw + gap) - offset;
    if (x > r.x + r.w || x + cw < r.x) continue;
    const book = stripBook(n);
    const img = loadCover(book.book);
    const centre = Math.abs(x + cw / 2 - cx) < cw / 2;
    if (centre && o.skip) continue;
    ctx.globalAlpha = (centre ? 1 : 0.55) * (o.fade != null ? o.fade : 1);
    if (img && img.complete && img.naturalWidth) ctx.drawImage(img, x, y, cw, ch);
    else { ctx.fillStyle = '#222'; ctx.fillRect(x, y, cw, ch); }
  }
  ctx.globalAlpha = 1;
  if (!o.skip && (p >= 1 || ease > 0.995)) { ctx.strokeStyle = S.settings.barColor || '#d40000'; ctx.lineWidth = 8 * k; ctx.strokeRect(cx - cw / 2 - 6 * k, y - 6 * k, cw + 12 * k, ch + 12 * k); }
}

/* ───────────── "Have you read this book?": spin, land, YES or NO, the covers stack up on the left ───────────── */
const QUIZ_HEAD = 'HAVE YOU READ\nTHIS BOOK?';
const QUIZ_END = '{yes} / {n}\nBOOKS READ';
const QUIZ_ANIM = 750, QUIZ_END_MS = 3500;
const QZ = { order: [], round: 0, phase: 'idle', p0: 0, ans: [], passed: 0, stopping: false };
/* your picks (book names, in the order tapped); none picked = random books each take */
function quizPicks() { const st = S.settings || {}; return (st.quizPicks || []).map(n => DATA.books.findIndex(b => b.book === n)).filter(i => i >= 0); }
function quizCount() { const pk = quizPicks(); if (pk.length) return pk.length; return Math.max(1, Math.min(DATA.books.length, Math.round((S.settings && S.settings.quizCount) || 10))); }
function quizReset() {
  const idx = DATA.books.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  const pk = quizPicks();
  Object.assign(QZ, { order: pk.length ? pk : idx.slice(0, quizCount()), round: 0, phase: 'spin', p0: 0, ans: [], passed: 0, stopping: false });
  stripOrder = null; S.idx = QZ.order[0]; quizButtons();
}
function quizStep(t) {
  const sc = spinCfg();
  if (QZ.phase === 'spin') {
    const p = (t - QZ.p0) / sc.ms;
    if (sc.click) { const pc = sc.travel * spinEase(p); clicksFor(QZ.passed, pc); QZ.passed = pc; }
    if (p >= 1) { QZ.phase = 'wait'; QZ.p0 = t; quizButtons(); }
  } else if (QZ.phase === 'anim' && t - QZ.p0 >= QUIZ_ANIM) {
    if (QZ.ans.length < QZ.order.length) { QZ.round++; S.idx = QZ.order[QZ.round]; QZ.phase = 'spin'; QZ.p0 = t; QZ.passed = 0; }
    else { QZ.phase = 'end'; QZ.p0 = t; }
    quizButtons();
  } else if (QZ.phase === 'end' && t - QZ.p0 >= QUIZ_END_MS && !QZ.stopping) { QZ.stopping = true; stopRecording(true); }
}
function quizAnswer(yes) {
  if (!rec || !rec.t0) { toast('Start recording first, then answer after each spin'); return; }
  if (QZ.phase !== 'wait') return;
  QZ.ans.push({ bi: QZ.order[QZ.round], yes }); QZ.phase = 'anim'; QZ.p0 = performance.now() - rec.t0;
  quizSound(yes); quizButtons();
}
function quizButtons() { const g = $('#grabBtns'); if (g) g.classList.toggle('live', !!(rec && rec.t0 && QZ.phase === 'wait')); }
/* the headline floats free over the camera (drag it anywhere); YES / NO sit under the covers, in the video too */
function quizHeadPos(st, r) { return st.headPos ? { x: st.headPos.x * W, y: st.headPos.y * H } : { x: r.x + r.w / 2, y: Math.max(230, r.y - 215) }; }
function quizHeadW(p) { return Math.min(W * 0.96, 2 * Math.min(p.x, W - p.x) - 30); }
function quizHeadRect(st, r) { const p = quizHeadPos(st, r), h = Math.min(760, 400 * (st.headScale || 1)), w = quizHeadW(p); return { x: p.x - w / 2, y: p.y - h / 2, w, h }; }
const QB = { w: 230, h: 96, gap: 28 };
const QUIZ_YES = 'READ IT', QUIZ_NO = 'NOT YET';
function quizLabel(st, yes) { const v = yes ? st.btnYes : st.btnNo; return v != null && v.trim() ? v.trim() : (yes ? QUIZ_YES : QUIZ_NO); }
function quizBtnRects(st, r) {
  const c = st.btnPos ? { x: st.btnPos.x * W, y: st.btnPos.y * H } : { x: r.x + r.w / 2, y: Math.min(H - 300, r.y + r.h + 85) };
  const k = st.btnScale || 1, w = QB.w * k, h = QB.h * k, g = QB.gap * k;
  return { no: { x: c.x - g / 2 - w, y: c.y - h / 2, w, h }, yes: { x: c.x + g / 2, y: c.y - h / 2, w, h }, all: { x: c.x - g / 2 - w, y: c.y - h / 2, w: 2 * w + g, h }, c };
}
function drawQuizButtons(ctx, st, r, q, t) {
  if (q.phase === 'end') return;
  const R = quizBtnRects(st, r), live = q.phase === 'wait';
  const last = q.phase === 'anim' ? q.ans[q.ans.length - 1] : null, pa = last ? Math.min(1, (t - q.p0) / 300) : 1;
  [['no', quizLabel(st, false), '#c81e1e'], ['yes', quizLabel(st, true), '#169c46']].forEach(([key, lab, col]) => {
    const b = R[key], pressed = !!last && last.yes === (key === 'yes') && pa < 1, sc = pressed ? 0.88 + 0.12 * pa : 1;
    ctx.save();
    ctx.globalAlpha = live || pressed ? 1 : 0.6;
    ctx.translate(b.x + b.w / 2, b.y + b.h / 2); ctx.scale(sc, sc);
    ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
    ctx.fillStyle = col; rr(ctx, -b.w / 2, -b.h / 2, b.w, b.h, b.h * 0.3); ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.lineWidth = Math.max(3, b.h * 0.05); ctx.strokeStyle = '#ffffff'; ctx.stroke();
    if (pressed) { ctx.fillStyle = `rgba(255,255,255,${(0.45 * (1 - pa)).toFixed(3)})`; ctx.fill(); }
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let fpx = Math.round(b.h * 0.55); ctx.font = `400 ${fpx}px ${FONT_HEAD}`;
    const tw = ctx.measureText(lab).width; if (tw > b.w * 0.86) { fpx = Math.floor(fpx * b.w * 0.86 / tw); ctx.font = `400 ${fpx}px ${FONT_HEAD}`; }
    ctx.fillText(lab, 0, b.h * 0.04);
    ctx.restore();
  });
}
/* a bright two-note ding for YES, a low buzz for NO, into the video and out loud */
function quizSound(yes) {
  const c = audioCtx(); if (!c) return;
  const now = c.currentTime;
  (yes ? [[880, 0], [1320, 0.09]] : [[170, 0], [128, 0.12]]).forEach(([f, d]) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = yes ? 'sine' : 'square'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, now + d);
    g.gain.exponentialRampToValueAtTime(yes ? 0.35 : 0.16, now + d + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + d + (yes ? 0.38 : 0.24));
    o.connect(g); g.connect(c.destination); if (audio.bus) g.connect(audio.bus);
    o.start(now + d); o.stop(now + d + 0.45);
  });
}
/* where the n-th stacked cover sits: a pile down the left edge, each new cover over the bottom of the last so
   every title and ✓/✗ stays in sight, squeezed to fit every book in the game */
const STACK_TOP = 360;
function stackSlot(i, n) {
  const w = 170, h = 255, x = 26, bottom = H - 380;
  const step = n > 1 ? Math.min(h * 0.6, (bottom - STACK_TOP - h) / (n - 1)) : 0;
  return { x, y: STACK_TOP + i * step, w, h };
}
function landedRect(r, big) { const h = r.h * (big ? 0.8 : 0.6), w = h * 2 / 3; return { x: r.x + r.w / 2 - w / 2, y: r.y + (big ? r.h * 0.1 : r.h * 0.34), w, h }; }
function drawCoverAt(ctx, book, x, y, w, h) {
  const img = loadCover(book.book);
  if (img && img.complete && img.naturalWidth) ctx.drawImage(img, x, y, w, h); else { ctx.fillStyle = '#222'; ctx.fillRect(x, y, w, h); }
}
function drawBadge(ctx, yes, cx, cy, rad) {
  ctx.save(); ctx.shadowBlur = 0;
  ctx.fillStyle = yes ? '#18a94e' : '#d62020'; ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = rad * 0.2; ctx.stroke();
  ctx.lineWidth = rad * 0.28; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
  if (yes) { ctx.moveTo(cx - rad * 0.45, cy + rad * 0.02); ctx.lineTo(cx - rad * 0.1, cy + rad * 0.38); ctx.lineTo(cx + rad * 0.48, cy - rad * 0.36); }
  else { const d = rad * 0.38; ctx.moveTo(cx - d, cy - d); ctx.lineTo(cx + d, cy + d); ctx.moveTo(cx + d, cy - d); ctx.lineTo(cx - d, cy + d); }
  ctx.stroke(); ctx.restore();
}
/* the look-screen preview: the book landed, three books already on the stack */
function quizSample() { const B = DATA.books; return [1, 2, 3].map((d, i) => ({ bi: (S.idx + d) % B.length, yes: i !== 2 })); }
const easeIO = p => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
function drawQuiz(ctx, tl, t) {
  const st = S.settings, r = boxRect(), k = r.w / BOX.w, sc = spinCfg();
  const preview = !(rec && rec.t0) || QZ.phase === 'idle';
  const q = preview ? { phase: 'wait', p0: 0, ans: quizSample() } : QZ;
  const n = preview ? quizCount() : QZ.order.length;
  const onlyYes = st.stackMode === 'yes';
  const dark = st.theme !== 'light', clear = st.theme === 'clear', ink = st.textColor || (dark ? '#ffffff' : '#000000');
  const cr = r;
  const big = true, a = q.phase === 'anim' ? Math.min(1, (t - q.p0) / QUIZ_ANIM) : 0;
  const yesN = q.ans.filter(x => x.yes).length;
  // the box: headline on top, the covers spinning and landing underneath; the score at the end
  ctx.save();
  const bare = clear || (q.phase !== 'end' && !st.coverBox);
  if (!bare) { ctx.fillStyle = st.boxColor || (dark ? '#000000' : '#ffffff'); ctx.fillRect(r.x, r.y, r.w, r.h); }
  ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
  if (bare) { ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = 18 * k; ctx.shadowOffsetY = 3 * k; }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = ink;
  const cx = r.x + r.w / 2, innerW = r.w * 0.9;
  if (q.phase === 'end') {
    const txt = String(st.quizEnd != null ? st.quizEnd : QUIZ_END).replace(/\{yes\}/g, yesN).replace(/\{no\}/g, q.ans.length - yesN).replace(/\{n\}/g, n);
    drawLines(ctx, fitBlock(ctx, txt, px => `400 ${px}px ${FONT_HEAD}`, 150 * k, innerW, r.h * 0.8, 1.05), cx, r.y + r.h / 2, 1.05);
  } else {
    if (q.phase === 'spin') drawCovers(ctx, cr, k, (t - q.p0) / sc.ms, sc.travel, big);
    else drawCovers(ctx, cr, k, 1, sc.travel, big, q.phase === 'anim' ? { skip: true, fade: 1 - a } : {});
  }
  ctx.restore();
  if (!bare || clear) drawBorder(ctx, r, k, borderOf(st), t);
  if (tl.head) {
    const hp = quizHeadPos(st, r);
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 4;
    ctx.fillStyle = st.textColor || '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    drawHeadline(ctx, tl.head, hp.x, hp.y, quizHeadW(hp), Math.min(760, 400 * (st.headScale || 1)), 210, headLook(st));
    ctx.restore();
  }
  // the stack on the left
  const flying = q.phase === 'anim' ? q.ans[q.ans.length - 1] : null;
  const stacked = q.ans.filter(x => x !== flying && (!onlyYes || x.yes));
  const slots = onlyYes ? n : n;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 4;
  stacked.forEach((x, i) => {
    const s = stackSlot(i, slots);
    drawCoverAt(ctx, DATA.books[x.bi], s.x, s.y, s.w, s.h);
    if (!onlyYes) drawBadge(ctx, x.yes, s.x + s.w - 12, s.y + 26, 26);
  });
  ctx.restore();
  if (q.ans.length && q.phase !== 'end') {
    ctx.save(); ctx.font = `400 46px ${FONT_HEAD}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.fillStyle = '#ffffff';
    const lab = onlyYes ? `READ ${yesN}` : `✓ ${yesN}   ✗ ${q.ans.length - yesN}`;
    ctx.strokeText(lab, 28, STACK_TOP - 20); ctx.fillText(lab, 28, STACK_TOP - 20); ctx.restore();
  }
  drawQuizButtons(ctx, st, r, q, t);
  // the answered cover: stamped YES or NO, then it flies to the stack (or off to the right when only YES stacks)
  if (flying) {
    const from = landedRect(cr, big), book = DATA.books[flying.bi];
    const keep = !onlyYes || flying.yes;
    const to = keep ? stackSlot(stacked.length, slots) : { x: W + 60, y: from.y + 260, w: from.w * 0.7, h: from.h * 0.7 };
    const m = a < 0.35 ? 0 : easeIO((a - 0.35) / 0.65);
    const x = from.x + (to.x - from.x) * m, y = from.y + (to.y - from.y) * m, w = from.w + (to.w - from.w) * m, h = from.h + (to.h - from.h) * m;
    ctx.save();
    ctx.globalAlpha = keep ? 1 : 1 - m * 0.9;
    ctx.translate(x + w / 2, y + h / 2); ctx.rotate((keep ? -6 : 18) * m * Math.PI / 180);
    ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6;
    drawCoverAt(ctx, book, -w / 2, -h / 2, w, h);
    // the stamp pops in over the cover, then shrinks into the badge
    const pop = a < 0.18 ? easeIO(a / 0.18) * 1.15 : a < 0.3 ? 1.15 - (a - 0.18) / 0.12 * 0.15 : 1;
    const rad = Math.max(24, (w * 0.3) * pop);
    drawBadge(ctx, flying.yes, m > 0 ? (w / 2 - 12) * m : 0, m > 0 ? (-h / 2 + 26) * m : (-h * 0.08), m > 0 ? rad + (26 - (onlyYes ? 0 : 0) - rad) * m : rad);
    if (a < 0.4) {
      ctx.globalAlpha = Math.min(1, (0.4 - a) / 0.1);
      const stamp = quizLabel(S.settings, flying.yes); let spx = Math.round(w * 0.46 * pop); ctx.font = `400 ${spx}px ${FONT_HEAD}`;
      const sw = ctx.measureText(stamp).width; if (sw > w * 0.94) { spx = Math.floor(spx * w * 0.94 / sw); ctx.font = `400 ${spx}px ${FONT_HEAD}`; }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = w * 0.045; ctx.strokeStyle = '#000'; ctx.fillStyle = flying.yes ? '#3dff7a' : '#ff4a4a';
      ctx.strokeText(stamp, 0, h * 0.3); ctx.fillText(stamp, 0, h * 0.3);
    }
    ctx.restore();
  }
}

/* Eye Jump: the paper sheet, word groups lighting up row by row */
const eyeScroll = { y: 0, li: -1 };
function drawEye(ctx, tl, t, seg) {
  const st = S.settings, split = st.layout === 'split';
  const G = { x: 0, y: 0, w: W, h: split ? H / 2 : H };
  if (split) drawCamera(ctx, { x: 0, y: H / 2, w: W, h: H / 2 });
  const EC = { bg: st.eyeBg || '#0c1e21', paper: st.eyePaper || '#efe6d0', ink: st.eyeInk || '#11161a', read: st.eyeRead || '#857a62' };
  ctx.fillStyle = EC.bg; ctx.fillRect(G.x, G.y, G.w, G.h);
  const k = G.w / 1080;
  const sx = G.x + G.w * 0.05, sy = G.y + G.h * (split ? 0.07 : 0.05), sw = G.w * 0.9, sh = G.h * (split ? 0.87 : 0.9);
  ctx.fillStyle = EC.paper; ctx.fillRect(sx, sy, sw, sh);
  ctx.strokeStyle = EC.ink; ctx.lineWidth = 4 * k; ctx.strokeRect(sx, sy, sw, sh);
  const li = seg.li != null ? seg.li : 0, l = tl.levels[li];
  const bandH = 70 * k;
  ctx.fillStyle = EC.paper; ctx.fillRect(sx, sy, sw, bandH); ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(sx, sy, sw, bandH);
  ctx.fillStyle = EC.ink; ctx.fillRect(sx, sy + bandH - 3 * k, sw, 3 * k);
  ctx.fillStyle = EC.ink; ctx.font = `700 ${30 * k}px ${FONT_WORD}`; ctx.textBaseline = 'middle';
  ctx.textAlign = 'left'; ctx.fillText(seg.kind === 'head' && tl.head ? tl.head : l.label, sx + 24 * k, sy + bandH / 2);
  ctx.textAlign = 'right'; ctx.fillText(`${Math.round(l.wpm * st.speed)} WPM`, sx + sw - 24 * k, sy + bandH / 2);
  // rows
  const cols = st.cols, per = eyePer(), pad = 26 * k, gap = 18 * k, rowH = 92 * k;
  const chunks = chunksOf(l.text, per);
  const cellW = (sw - pad * 2 - gap * (cols - 1)) / cols;
  const area = { x: sx, y: sy + bandH, w: sw, h: sh - bandH };
  const cur = seg.kind === 'chunk' ? seg.i : seg.kind === 'pause' || seg.kind === 'end' ? chunks.length : -1;
  if (eyeScroll.li !== li) { eyeScroll.li = li; eyeScroll.y = 0; }
  const curRow = Math.max(0, Math.floor(Math.max(cur, 0) / cols));
  const target = Math.max(0, pad + curRow * rowH - area.h * 0.3);
  eyeScroll.y += (target - eyeScroll.y) * 0.25;
  ctx.save(); ctx.beginPath(); ctx.rect(area.x, area.y, area.w, area.h); ctx.clip();
  ctx.textAlign = 'center';
  chunks.forEach((c, i) => {
    const row = Math.floor(i / cols), col = i % cols;
    const x = sx + pad + col * (cellW + gap), y = area.y + pad + row * rowH - eyeScroll.y;
    if (y + rowH < area.y || y > area.y + area.h) return;
    const px = fitOne(ctx, c, p => `500 ${p}px ${FONT_READ}`, 40 * k, cellW * 0.92);
    if (i === cur) { ctx.fillStyle = EC.ink; ctx.beginPath(); roundRect(ctx, x, y, cellW, rowH * 0.78, 10 * k); ctx.fill(); ctx.fillStyle = EC.paper; }
    else ctx.fillStyle = i < cur ? EC.read : EC.ink;
    ctx.font = `500 ${px}px ${FONT_READ}`;
    ctx.fillText(c, x + cellW / 2, y + rowH * 0.39);
  });
  ctx.restore();
  if (seg.kind === 'card') bigCard(ctx, G, tl, seg);
  if (seg.kind === 'head') headCard(ctx, G, tl.head);
  if (seg.kind === 'end') endCard(ctx, G);
  if (!split) drawFaceBox(ctx);
}

/* Fading text: the passage fades behind the reading point */
const fadeLayout = { key: '', words: [], lineH: 0 };
const fadeScroll = { y: 0 };
function drawFade(ctx, tl, t, seg) {
  const st = S.settings, bottom = st.layout === 'bottom';
  const P = { x: 0, y: 0, w: W, h: bottom ? H * 0.6 : H };
  if (bottom) drawCamera(ctx, { x: 0, y: P.h, w: W, h: H - P.h });
  const g = ctx.createRadialGradient(W / 2, P.h * 0.3, 20, W / 2, P.h * 0.4, P.h * 0.9);
  g.addColorStop(0, '#2a1c12'); g.addColorStop(0.8, '#0b0806'); ctx.fillStyle = g; ctx.fillRect(P.x, P.y, P.w, P.h);
  const k = W / 1080, li = seg.li != null ? seg.li : 0, l = tl.levels[li];
  const px = 54 * k, lineH = px * 1.75, left = W * 0.07, maxW = W * 0.86, top = P.h * (bottom ? 0.14 : 0.12);
  ctx.font = `500 ${px}px ${FONT_READ}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const key = li + '|' + S.idx + '|' + S.version + '|' + bottom;
  if (fadeLayout.key !== key) {
    fadeLayout.key = key; fadeLayout.words = []; fadeScroll.y = 0;
    let x = 0, y = 0; const space = ctx.measureText(' ').width;
    wordsOf(l.text).forEach(w => { const ww = ctx.measureText(w).width; if (x > 0 && x + ww > maxW) { x = 0; y += lineH; } fadeLayout.words.push({ w, x, y }); x += ww + space; });
  }
  ctx.fillStyle = '#d9a441'; ctx.font = `700 ${30 * k}px ${FONT_WORD}`;
  ctx.fillText(`${l.label} · ${Math.round(l.wpm * st.speed)} WPM`, left, P.h * 0.06);
  ctx.font = `500 ${px}px ${FONT_READ}`;
  const cur = seg.kind === 'word' ? seg.i : seg.kind === 'pause' || seg.kind === 'end' ? fadeLayout.words.length : -1;
  const curY = cur >= 0 && fadeLayout.words[Math.min(cur, fadeLayout.words.length - 1)] ? fadeLayout.words[Math.min(cur, fadeLayout.words.length - 1)].y : 0;
  const target = Math.max(0, curY - (P.h - top) * 0.28);
  fadeScroll.y += (target - fadeScroll.y) * 0.2;
  ctx.save(); ctx.beginPath(); ctx.rect(P.x, top - px, P.w, P.h - top + px); ctx.clip();
  // when each word was read, so it can fade over 0.7 s
  const levelWordSegs = tl.segs.filter(s => s.kind === 'word' && s.li === li);
  fadeLayout.words.forEach((wd, i) => {
    const y = top + wd.y - fadeScroll.y + px;
    if (y < top - px || y > P.h + px) return;
    let alpha = 1, color = '#efe6d0';
    if (i < cur) { const endT = levelWordSegs[i] ? levelWordSegs[i].end : 0; alpha = Math.max(0.08, 1 - (t - endT) / 700 * 0.92); }
    if (i === cur && seg.kind === 'word') { color = '#ffc04a'; ctx.shadowColor = 'rgba(255,150,40,.7)'; ctx.shadowBlur = 24 * k; } else ctx.shadowBlur = 0;
    ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.fillText(wd.w, left + wd.x, y);
  });
  ctx.restore(); ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  if (seg.kind === 'card') bigCard(ctx, P, tl, seg);
  if (seg.kind === 'head') headCard(ctx, P, tl.head);
  if (seg.kind === 'end') endCard(ctx, P);
  if (!bottom) drawFaceBox(ctx);
}
function drawFaceBox(ctx) {
  const r = faceRect(), k = W / 1080;
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 24 * k; ctx.fillStyle = '#fff';
  ctx.beginPath(); roundRect(ctx, r.x - 7 * k, r.y - 7 * k, r.w + 14 * k, r.h + 14 * k, 30 * k); ctx.fill(); ctx.restore();
  drawCamera(ctx, r, 24 * k);
}
function bigCard(ctx, R, tl, seg) {
  const l = tl.levels[seg.li], k = R.w / 1080;
  ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(R.x, R.y, R.w, R.h);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
  ctx.font = `400 ${fitOne(ctx, l.label, p => `400 ${p}px ${FONT_HEAD}`, 150 * k, R.w * 0.9)}px ${FONT_HEAD}`;
  ctx.fillText(l.label.toUpperCase(), R.x + R.w / 2, R.y + R.h * 0.45);
  ctx.fillStyle = '#ff5252'; ctx.font = `700 ${34 * k}px ${FONT_WORD}`;
  ctx.fillText(`${Math.round(l.wpm * S.settings.speed)} WPM`, R.x + R.w / 2, R.y + R.h * 0.45 + 110 * k);
}
function headCard(ctx, R, text) {
  if (!text) return;
  const k = R.w / 1080; ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(R.x, R.y, R.w, R.h);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
  drawLines(ctx, fitBlock(ctx, text, p => `400 ${p}px ${FONT_HEAD}`, 130 * k, R.w * 0.86, R.h * 0.5), R.x + R.w / 2, R.y + R.h * 0.45);
}
function endCard(ctx, R) {
  const k = R.w / 1080; ctx.fillStyle = 'rgba(0,0,0,.82)'; ctx.fillRect(R.x, R.y, R.w, R.h);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
  drawLines(ctx, fitBlock(ctx, S.cta || DEFAULT_CTA, p => `400 ${p}px ${FONT_HEAD}`, 110 * k, R.w * 0.86, R.h * 0.6, 1.12), R.x + R.w / 2, R.y + R.h * 0.45, 1.12);
}

/* ───────────── click sound ─────────────
 * The tick from the desktop tool's roulette (lib/rouletteClicks.ts): 32 ms of noise
 * through a 2100 Hz band-pass, one per cover that crosses the centre. It plays out
 * loud and, while recording, goes straight into the video's sound track too. */
const audio = { ctx: null, buf: null, mix: null, bus: null, micNode: null, hum: null };
function audioCtx() {
  if (!audio.ctx) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    audio.ctx = new C();
    const n = Math.floor(audio.ctx.sampleRate * 0.032), b = audio.ctx.createBuffer(1, n, audio.ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2);
    audio.buf = b;
  }
  if (audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
  return audio.ctx;
}
function tick(gain = 0.7) {
  const c = audioCtx(); if (!c || gain <= 0) return;
  audio.ticks = (audio.ticks || 0) + 1;
  const src = c.createBufferSource(); src.buffer = audio.buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2100; f.Q.value = 0.9;
  const a = c.createGain(); a.gain.value = gain;
  src.connect(f).connect(a); a.connect(c.destination);
  if (audio.bus) a.connect(audio.bus);
  src.start();
}
/* clicks for however many covers crossed since last frame, capped so it never machine-guns */
function clicksFor(prev, next) {
  if (prev == null || next == null) return;
  const n = Math.min(4, Math.floor(next) - Math.floor(prev));
  for (let i = 0; i < n; i++) tick(0.7 / (i + 1));
}
document.addEventListener('pointerdown', () => { if (audio.ctx) audioCtx(); }, { capture: true });

/* ───────────── camera ───────────── */
const cam = { video: null, stream: null, mic: null, error: null };
async function startCamera() {
  stopCamera();
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    cam.error = 'insecure'; showCamWarn(); return;
  }
  // a 'playback' audio session (set by an older build) blocks the camera and mic on iPhone: hand it back to Safari
  try { if (navigator.audioSession && navigator.audioSession.type !== 'auto') navigator.audioSession.type = 'auto'; } catch {}
  // try the best camera first, then simpler asks, so one refused setting never leaves you without a camera
  const tries = [
    { video: { facingMode: S.facing, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } }, audio: { echoCancellation: true, noiseSuppression: true } },
    { video: { facingMode: S.facing }, audio: true },
    { video: true, audio: true },
    { video: { facingMode: S.facing }, audio: false },
  ];
  let stream = null, first = null;
  for (const c of tries) {
    try { stream = await navigator.mediaDevices.getUserMedia(c); break; }
    catch (e) { first = first || e; if (e && e.name === 'NotAllowedError' && !c.audio) break; }
  }
  try {
    if (!stream) throw first || new Error('none');
    cam.stream = stream;
    cam.noMic = !stream.getAudioTracks().length;
    const v = cam.video || document.createElement('video');
    v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.srcObject = stream;
    cam.video = v; await v.play().catch(() => {});
    cam.error = null; showCamWarn();
  } catch (e) {
    cam.error = e && e.name || 'error'; showCamWarn();
  }
}
function stopCamera() { if (cam.stream) cam.stream.getTracks().forEach(t => t.stop()); cam.stream = null; if (cam.video) cam.video.srcObject = null; }
function showCamWarn() {
  const w = $('#camWarn');
  if (!cam.error) { w.hidden = true; return; }
  w.hidden = false;
  w.innerHTML = cam.error === 'insecure'
    ? `<b>The camera needs the secure link.</b><br>iPhone only opens the camera on https. Open <a href="https://Davids-MacBook.local:3443/phone/">https://Davids-MacBook.local:3443/phone/</a> (first time: install the certificate, see the start screen).`
    : cam.error === 'NotAllowedError'
      ? `<b>Camera not allowed.</b><br>Tap aA in the address bar → Website Settings → Camera and Microphone → Allow, then come back.`
      : cam.error === 'NotReadableError' || cam.error === 'AbortError'
        ? `<b>The camera is busy.</b><br>Close any app or other Safari tab using it (FaceTime, Instagram, Camera), then tap Try again.`
        : `<b>Camera not available</b> (${esc(cam.error)}). You can still preview the test.`;
  const b = el('button', 'opt', 'Try again'); b.style.marginTop = '8px';
  b.addEventListener('click', () => startCamera()); w.appendChild(el('br')); w.appendChild(b);
}

/* ───────────── 4. record screen ───────────── */
let loop = 0, tlLive = null, rec = null;
function enterRecord() {
  if (S.settings && S.settings.headStyle) loadHeadFont(S.settings.headStyle);
  const sc = current(), lv = levelsOf(sc);
  $('#recInfo').textContent = isQuiz() ? `Have you read this book? · ${quizCount()} books · YES or NO after each spin` : isMemory() ? `${sc.book} · memory test · tap stop when done` : `${sc.book || sc.name} · ${lv.length} levels · ${fmt(secondsOf(lv, S.settings.speed))}`;
  $('#cdToggle').setAttribute('aria-pressed', String(S.settings.countdown));
  $('#rec').classList.remove('rec-on');
  $('#rec').classList.toggle('quiz', isQuiz());   // small record button in the corner, clear of YES / NO
  const movable = !(S.type === 'eye' && S.settings.layout === 'split');
  $('#grab').style.display = movable ? '' : 'none';
  const h = $('#hint'); h.style.display = movable ? '' : 'none';
  h.textContent = isQuiz() ? 'Drag the headline, the box or the buttons anywhere · tap a button to answer while recording' : isCutout() ? 'Green screen: drag yourself anywhere · pinch or pull the corner to resize' : S.type === 'eye' || S.type === 'fade' ? 'Drag your face box anywhere · pinch or pull the corner to resize' : 'Drag the box anywhere · pinch or pull the red corner to resize';
  h.classList.remove('off'); clearTimeout(enterRecord.t); enterRecord.t = setTimeout(() => h.classList.add('off'), 4000);
  tlLive = buildTimeline();
  QZ.phase = 'idle'; quizButtons();
  let gf = $('#gameFrame');
  if (isGameType()) {
    const src = gameSrc();
    if (!gf) { gf = el('iframe'); gf.id = 'gameFrame'; gf.title = 'The game'; $('#stageFit').prepend(gf); }
    if (gf.dataset.src !== src) { gf.dataset.src = src; gf.src = src; }
    $('#stage').classList.add('overgame');
  } else { gf?.remove(); $('#stage').classList.remove('overgame'); }
  startCamera();
  if (isCutout()) warmCutout(false);
  placeGrab();
  cancelAnimationFrame(loop);
  const ctx = $('#stage').getContext('2d');
  const frame = () => {
    let t;
    if (rec && rec.t0) t = performance.now() - rec.t0;
    else t = idleT(tlLive);   // idle: show a word so you can place the box
    drawFrame(ctx, tlLive, t);
    if (rec && rec.t0) {
      if (isQuiz()) { quizStep(t); if (!rec) { loop = requestAnimationFrame(frame); return; } }
      if (!isQuiz() && spinCfg().click) { const pc = coversPassed(tlLive, t); clicksFor(rec.passed, pc); rec.passed = pc; }
      $('#recTime').textContent = fmt(t / 1000);
      if (rec.fade) {
        const gw = $('#gameFrame')?.contentWindow;
        if (gw && gw.__recDone && !rec.ending) { rec.ending = true; rec.timers.push(setTimeout(() => stopRecording(true), 300)); }
      } else if (t >= tlLive.total + 300) { stopRecording(true); }
    }
    loop = requestAnimationFrame(frame);
  };
  loop = requestAnimationFrame(frame);
  window.addEventListener('resize', placeGrab);
}
function leaveRecord() {
  cancelAnimationFrame(loop); loop = 0;
  if (rec) stopRecording(false);
  $('#gameFrame')?.remove();
  stopCamera();
  window.removeEventListener('resize', placeGrab);
}

/* the drag/pinch target sits over the box (or face box), in screen pixels */
function movableRect() { return S.type === 'eye' || S.type === 'fade' ? faceRect() : boxRect(); }
/* the stage is always exactly 9:16, as big as the space allows, so what you see is the recording */
function sizeStage() {
  const wrap = $('#stageWrap'), fit = $('#stageFit');
  const ww = wrap.clientWidth, wh = wrap.clientHeight; if (!ww || !wh) return;
  const w = Math.min(ww, wh * W / H);
  fit.style.width = w + 'px'; fit.style.height = w * H / W + 'px';
}
function placeGrab() {
  sizeStage();
  const fit = $('#stageFit'), g = $('#grab'), s = fit.clientWidth / W;
  const r = movableRect();
  g.style.left = r.x * s + 'px'; g.style.top = r.y * s + 'px'; g.style.width = r.w * s + 'px'; g.style.height = r.h * s + 'px';
  placeQuizGrabs();
}
/* Have you read this book?: drag the headline or the YES / NO pair anywhere (not while recording); tap YES or NO to answer */
function placeQuizGrabs() {
  const fit = $('#stageFit'); if (!fit) return;
  let gh = $('#grabHead'), gb = $('#grabBtns');
  if (!gh) { gh = el('div', 'qgrab'); gh.id = 'grabHead'; gh.setAttribute('aria-label', 'Headline: drag to move'); fit.appendChild(gh); quizDrag(gh, 'head'); }
  if (!gb) { gb = el('div', 'qgrab qbtns'); gb.id = 'grabBtns'; gb.setAttribute('aria-label', 'Answer buttons: tap to answer, drag to move'); fit.appendChild(gb); quizDrag(gb, 'btns'); }
  const on = isQuiz() && S.settings;
  gh.style.display = on && headText() ? '' : 'none'; gb.style.display = on ? '' : 'none';
  if (!on) return;
  const s = fit.clientWidth / W, r = boxRect();
  const put = (e, q) => { e.style.left = q.x * s + 'px'; e.style.top = q.y * s + 'px'; e.style.width = q.w * s + 'px'; e.style.height = q.h * s + 'px'; };
  put(gh, quizHeadRect(S.settings, r)); put(gb, quizBtnRects(S.settings, r).all);
}
function quizDrag(elm, kind) {
  // one finger: drag (or tap YES / NO); two fingers: pinch to resize. Moving and resizing are off while recording.
  const pts = new Map(); let d = null, pinch = null;
  const key = kind === 'head' ? 'headScale' : 'btnScale', lim = kind === 'head' ? [0.4, 2.5] : [0.5, 1.8];
  const dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  elm.addEventListener('pointerdown', e => {
    e.stopPropagation(); elm.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const r = boxRect(), s = $('#stageFit').clientWidth / W;
    if (pts.size === 2 && !rec) { pinch = { d0: dist(), v0: S.settings[key] || 1 }; if (d) d.moved = true; return; }
    const c = kind === 'head' ? quizHeadPos(S.settings, r) : quizBtnRects(S.settings, r).c;
    d = { x: e.clientX, y: e.clientY, c, s, moved: false };
    if (!rec) { elm.classList.add('dragging'); $('#hint').classList.add('off'); }
  });
  elm.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (rec) return;
    if (pinch && pts.size >= 2) {
      S.settings[key] = Math.max(lim[0], Math.min(lim[1], pinch.v0 * dist() / pinch.d0));
      placeQuizGrabs(); return;
    }
    if (!d || pinch) return;
    const dx = (e.clientX - d.x) / d.s, dy = (e.clientY - d.y) / d.s;
    if (!d.moved && Math.hypot(dx, dy) < 14) return;
    d.moved = true;
    const p = { x: Math.max(0.04, Math.min(0.96, (d.c.x + dx) / W)), y: Math.max(0.03, Math.min(0.97, (d.c.y + dy) / H)) };
    if (kind === 'head') S.settings.headPos = p; else S.settings.btnPos = p;
    placeQuizGrabs();
  });
  const end = e => {
    const had = pts.delete(e.pointerId);
    if (!had) return;
    if (pts.size) return;   // wait for the last finger
    elm.classList.remove('dragging');
    if (pinch || (d && d.moved)) saveSettings();
    else if (d && kind === 'btns' && e.type === 'pointerup') {
      const R = quizBtnRects(S.settings, boxRect()), box = $('#stageFit').getBoundingClientRect();
      quizAnswer((e.clientX - box.left) / d.s >= R.c.x);
    }
    d = null; pinch = null;
  };
  elm.addEventListener('pointerup', end);
  elm.addEventListener('pointercancel', end);
}
(function draggable() {
  const g = $('#grab'), handle = $('#handle'), pts = new Map(); let start = null;
  const pos = () => (S.type === 'eye' || S.type === 'fade' ? S.settings.face : S.settings.box);
  const aspect = () => (S.type === 'eye' || S.type === 'fade' ? 4 / 3 : BOX_ASPECT);
  const minW = () => (S.type === 'eye' || S.type === 'fade' ? 0.22 : 0.45);
  const clamp = p => {
    p.w = Math.max(minW(), Math.min(1, p.w));
    const hFrac = p.w * aspect() * W / H;
    p.x = Math.max(0, Math.min(1 - p.w, p.x));
    p.y = Math.max(0, Math.min(1 - hFrac, p.y));
  };
  g.addEventListener('pointerdown', e => {
    if (rec) return;
    g.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    g.classList.add('dragging'); $('#hint').classList.add('off');
    const l = [...pts.values()];
    start = { p: { ...pos() }, dist: l.length > 1 ? Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y) : 0, mode: l.length > 1 ? 'pinch' : e.target === handle ? 'corner' : 'move', at: { x: e.clientX, y: e.clientY } };
    e.preventDefault();
  });
  g.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId) || !start) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const fit = $('#stageFit').getBoundingClientRect(), p = pos(), l = [...pts.values()];
    if (start.mode === 'pinch' && l.length > 1) {
      const d = Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y), nw = start.p.w * d / (start.dist || d);
      p.x = start.p.x - (nw - start.p.w) / 2; p.y = start.p.y - (nw - start.p.w) * aspect() * W / H / 2; p.w = nw;
    } else if (start.mode === 'corner') {
      p.w = start.p.w + (e.clientX - start.at.x) / fit.width;
    } else {
      p.x = start.p.x + (e.clientX - start.at.x) / fit.width;
      p.y = start.p.y + (e.clientY - start.at.y) / fit.height;
    }
    clamp(p); placeGrab();
  });
  const end = e => {
    pts.delete(e.pointerId);
    if (!pts.size) { g.classList.remove('dragging'); start = null; saveSettings(); }
    else { const l = [...pts.values()]; start = { p: { ...pos() }, dist: 0, mode: 'move', at: l[0] }; }
  };
  g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
})();

$('#cdToggle').addEventListener('click', () => { S.settings.countdown = !S.settings.countdown; saveSettings(); $('#cdToggle').setAttribute('aria-pressed', String(S.settings.countdown)); toast(S.settings.countdown ? '3-second get-ready on' : 'Get-ready off: starts right away'); });
$('#flip').addEventListener('click', () => { if (rec) return; S.facing = S.facing === 'user' ? 'environment' : 'user'; startCamera(); });
$('#recBack').addEventListener('click', () => { if (rec) { stopRecording(false); toast('Recording cancelled'); } else history.back(); });
$('#recBtn').addEventListener('click', () => { if (rec) { rec.byTap = true; stopRecording(true); } else beginRecording(); });

function pickMime() {
  const opts = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
  return opts.find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
}
async function beginRecording() {
  if (!window.MediaRecorder || !$('#stage').captureStream) { toast('This browser cannot record. Use Safari on iPhone.'); return; }
  tlLive = buildTimeline();
  rec = { t0: 0, chunks: [], recorder: null, timers: [], passed: 0 };
  audioCtx();   // unlock sound on this tap (iPhone needs a tap)
  if (isBookType() || isQuiz()) { toast('Loading covers…'); await coversCap(); if (!rec) return; }
  if (isQuiz()) quizReset();
  $('#rec').classList.add('rec-on');
  try { rec.wake = await navigator.wakeLock?.request('screen'); } catch {}
  if (isGameType()) {
    const gw = $('#gameFrame')?.contentWindow;
    if (!gw || !gw.__embedPlay) { stopRecording(false); toast('The game is still loading. Try again in a moment.'); return; }
    if (!cam.stream) { stopRecording(false); toast('The camera is not on.'); return; }
  }
  const startNow = () => { try { startRec(); } catch (e) { const why = (e && (e.name + ': ' + e.message)) || 'error'; stopRecording(false); recProblem(`The recorder could not start (${why}). Screenshot this for Claude.`); } };
  const startRec = () => {
    if (!rec) return;
    const stream = $('#stage').captureStream(30);
    let mixed = false;
    try {
      const c = audioCtx();
      if (c && c.createMediaStreamDestination) {
        /* one steady stereo bus → limiter → recording. Mic and clicks join the bus, never the
           recording directly, and a silent source keeps it running, so the sound track keeps
           one shape for the whole take (clicks wired straight in cut the AAC track short). */
        audio.mix = c.createMediaStreamDestination();
        audio.bus = c.createGain();
        audio.bus.channelCount = 2; audio.bus.channelCountMode = 'explicit'; audio.bus.channelInterpretation = 'speakers';
        const lim = c.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.1;
        audio.bus.connect(lim).connect(audio.mix);
        if (c.createConstantSource) { audio.hum = c.createConstantSource(); audio.hum.offset.value = 0; audio.hum.connect(audio.bus); audio.hum.start(); }
        if (cam.stream && cam.stream.getAudioTracks().length) { audio.micNode = c.createMediaStreamSource(cam.stream); audio.micNode.connect(audio.bus); }
        audio.mix.stream.getAudioTracks().forEach(tr => stream.addTrack(tr));
        mixed = true;
      }
    } catch { audio.mix = null; }
    if (!mixed) cam.stream?.getAudioTracks().forEach(tr => stream.addTrack(tr));
    const mimeType = pickMime();
    let r;
    try { r = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), videoBitsPerSecond: 10_000_000 }); }
    catch { r = new MediaRecorder(stream); }
    rec.recorder = r; rec.mime = r.mimeType || mimeType || 'video/mp4';
    const box = rec;   // keep a handle: stopRecording clears `rec` before the last chunk arrives
    r.ondataavailable = e => { if (e.data && e.data.size) box.chunks.push(e.data); };
    // if the phone ends the recording itself mid-take, go straight to saving it
    r.onstop = () => { if (rec === box) { box.why = 'the phone stopped the recorder'; stopRecording(true); } };
    r.onerror = e => { box.why = 'recorder error ' + ((e && e.error && e.error.name) || ''); if (rec === box) { toast('The phone interrupted the recording: saving what was recorded'); stopRecording(true); } };
    r.start(1000);
    eyeScroll.li = -1; fadeLayout.key = '';
    if (isGameType()) {
      // the game plays through this page's audio engine and into the recording's bus, then starts
      const gw = $('#gameFrame').contentWindow;
      gw.__audioCtx = audio.ctx; gw.__audioOut = audio.bus || null;
      gw.__embedPlay(); rec.fade = true;
    }
    rec.t0 = performance.now();
  };
  if (!S.settings.countdown) return startNow();
  const c = $('#count'), b = $('#countN'); let n = 3;
  const step = () => {
    if (!rec) return;
    if (n === 0) { c.classList.remove('on'); return startNow(); }
    c.classList.add('on'); b.textContent = n; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
    n--; rec.timers.push(setTimeout(step, 1000));
  };
  step();
}
/* a take that could not be saved: say why, on screen, until tapped */
function recProblem(msg) {
  const w = $('#camWarn'); w.hidden = false; w.innerHTML = `<b>The take was not saved.</b><br>${esc(msg)}`;
  const b = el('button', 'opt', 'OK'); b.style.marginTop = '8px'; b.addEventListener('click', () => showCamWarn());
  w.appendChild(el('br')); w.appendChild(b);
}
function stopRecording(keep) {
  const r = rec; if (!r) return;
  rec = null; quizButtons();
  if (r.fade) { try { $('#gameFrame')?.contentWindow.__embedStop?.(); } catch {} }
  r.timers.forEach(clearTimeout);
  $('#count').classList.remove('on'); $('#rec').classList.remove('rec-on');
  try { r.wake?.release(); } catch {}
  if (!r.recorder) { if (keep) recProblem(`The recorder never started${r.why ? ' (' + r.why + ')' : ''}. Screenshot this for Claude.`); return; }
  const finish = () => {
    if (r.finished) return; r.finished = true;
    try { audio.micNode?.disconnect(); audio.hum?.stop(); audio.bus?.disconnect(); } catch {}
    audio.micNode = null; audio.mix = null; audio.bus = null; audio.hum = null;
    if (!keep) return;
    if (!r.chunks.length) { recProblem(`The phone gave back no video (${r.why || 'stopped'} · recorder ${r.recorder.state} · ${r.mime || '?'} · ${Math.round((performance.now() - (r.t0 || performance.now())) / 1000)} s recorded). Screenshot this for Claude.`); return; }
    const type = r.mime.split(';')[0];
    const blob = new Blob(r.chunks, { type });
    const sc = current();
    const slug = String(sc.book || sc.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
    const d = new Date(), stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
    S.last = { blob, name: `${slug}-${stamp}.${type === 'video/mp4' ? 'mp4' : 'webm'}`, secs: (performance.now() - r.t0) / 1000 };
    go('done');
    keepLast(S.last);   // a copy on the phone, so a take is never lost even if the page closes
    // you tapped stop: straight to Save Video while that tap still counts. The test ended by itself:
    // ask with a big Save button (iPhone needs a tap before it lets a page save a video)
    // the big Save button always shows; a tap on stop also opens the share sheet straight away
    askSave();
    if (r.byTap) { const L = S.last; offerSave().then(() => { if (L.saved && S.last === L) $('#savePrompt').hidden = true; }); }
  };
  // the phone can stop the recorder by itself (camera or mic interrupted): keep what it recorded
  if (r.recorder.state === 'inactive') { finish(); return; }
  r.recorder.onstop = () => setTimeout(finish, 50);   // the last chunk lands just before stop
  // a long take can take the phone several seconds to hand back: wait up to 20 s, then save what there is
  const waitFor = Date.now();
  const late = () => { if (r.finished) return; if (r.chunks.length && Date.now() - waitFor > 6000) finish(); else if (Date.now() - waitFor > 20000) { r.why = 'no data after 20 s'; finish(); } else setTimeout(late, 1000); };
  setTimeout(late, 1000);
  try { r.recorder.requestData?.(); } catch {}
  try { r.recorder.stop(); } catch { r.why = 'stop failed'; finish(); }
}

/* ───────────── 5. done ───────────── */
function renderDone() {
  const v = $('#doneVideo'), L = S.last;
  if (!L) { go('type'); return; }
  if (L.fade) return renderFadeDone(L);
  $('#saveBtn').disabled = false; $('#downloadLink').hidden = false; $('#savePrompt').hidden = true;
  if (v.src) URL.revokeObjectURL(v.src);
  v.src = URL.createObjectURL(L.blob);
  const a = $('#downloadLink'); a.href = v.src; a.download = L.name;
  const sc = current();
  $('#doneMeta').innerHTML = `${esc(sc.book || sc.name)}<br>${fmt(L.secs)} · 1080×1920 · ${(L.blob.size / 1e6).toFixed(1)} MB`;
}
/* the fading game: send the camera clip to the Mac, which records the game and puts you in */
function renderFadeDone(L) {
  const v = $('#doneVideo'), meta = $('#doneMeta'), save = $('#saveBtn'), dl = $('#downloadLink');
  v.removeAttribute('src'); v.load(); save.disabled = true; dl.hidden = true;
  if (L.job && L.ready) { showFadeResult(L); return; }
  if (L.job) { pollFade(L); return; }
  const f = L.fade, q = new URLSearchParams({ test: f.test, fx: f.face.x.toFixed(4), fy: f.face.y.toFixed(4), fw: f.face.w.toFixed(4), mirror: f.mirror ? '1' : '0' });
  const xhr = new XMLHttpRequest();
  xhr.open('POST', '/api/phone-fade/render?' + q);
  xhr.setRequestHeader('Content-Type', L.blob.type || 'video/mp4');
  xhr.upload.onprogress = e => { if (e.lengthComputable) meta.innerHTML = `Sending your clip to the Mac… ${Math.round(e.loaded / e.total * 100)}%`; };
  xhr.onload = () => {
    let res = {}; try { res = JSON.parse(xhr.responseText); } catch {}
    if (xhr.status !== 200 || !res.id) { meta.innerHTML = `Could not send it to the Mac: ${esc(res.error || ('HTTP ' + xhr.status))}. <br>Tap Record again to retry.`; return; }
    L.job = res.id; pollFade(L);
  };
  xhr.onerror = () => { meta.innerHTML = 'Could not reach the Mac. Is it awake? Tap Record again to retry.'; };
  meta.innerHTML = 'Sending your clip to the Mac…';
  xhr.send(L.blob);
}
function pollFade(L) {
  clearTimeout(pollFade.t);
  fetch('/api/phone-fade/status?id=' + encodeURIComponent(L.job)).then(r => r.json()).then(s => {
    if (S.last !== L) return;
    if (s.ready) { L.ready = true; showFadeResult(L); return; }
    $('#doneMeta').innerHTML = `${esc(s.message || 'Working…')}<br><small>The Mac records the game frame by frame, so it takes a few minutes. It will text you the video too.</small>`;
    if (s.state !== 'error') pollFade.t = setTimeout(() => pollFade(L), 2500);
  }).catch(() => { pollFade.t = setTimeout(() => pollFade(L), 4000); });
}
function showFadeResult(L) {
  const url = '/api/phone-fade/file?id=' + encodeURIComponent(L.job);
  const v = $('#doneVideo'); v.src = url;
  const dl = $('#downloadLink'); dl.href = url; dl.download = L.name; dl.hidden = false;
  $('#saveBtn').disabled = false;
  $('#doneMeta').innerHTML = `${esc(current().name)}<br>Made on the Mac · 1080×1920 · also texted to you`;
}
/* iPhone pages can't write to Photos themselves: the share sheet's "Save Video" is the one tap that does it */
async function offerSave() {
  const L = S.last; if (!L || !L.blob || L.fade) return false;
  const file = new File([L.blob], L.name, { type: L.blob.type });
  if (!(navigator.canShare && navigator.canShare({ files: [file] }))) { $('#downloadLink').click(); return true; }
  try { await navigator.share({ files: [file] }); markSaved(L); return true; }
  catch (e) { return e && e.name === 'AbortError'; }   // you closed the sheet yourself: don't ask again
}
function askSave() { const p = $('#savePrompt'); if (p) p.hidden = false; }
$('#spSave').addEventListener('click', async () => { $('#savePrompt').hidden = true; await offerSave(); });
$('#spLater').addEventListener('click', () => { $('#savePrompt').hidden = true; toast('It stays here until your next take: Save to Photos any time'); });

/* the last take, kept in the phone's browser storage until the next one */
function idb() { return new Promise((res, rej) => { const q = indexedDB.open('phone-recorder', 1); q.onupgradeneeded = () => q.result.createObjectStore('takes'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
async function keepLast(L) { try { const db = await idb(); db.transaction('takes', 'readwrite').objectStore('takes').put({ blob: L.blob, name: L.name, secs: L.secs, at: Date.now(), saved: false, title: current().book || current().name }, 'last'); } catch {} }
async function markSaved(L) { L.saved = true; try { const db = await idb(); const os = db.transaction('takes', 'readwrite').objectStore('takes'); const g = os.get('last'); g.onsuccess = () => { if (g.result && g.result.name === L.name) os.put({ ...g.result, saved: true }, 'last'); }; } catch {} }
async function loadLast() { try { const db = await idb(); return await new Promise(res => { const g = db.transaction('takes').objectStore('takes').get('last'); g.onsuccess = () => res(g.result || null); g.onerror = () => res(null); }); } catch { return null; } }
/* on the first screen: a take that was never saved gets a Save button */
async function showUnsaved() {
  const t = await loadLast(), box = $('#lastTake'); if (!box) return;
  if (!t || t.saved || !t.blob) { box.hidden = true; return; }
  const when = new Date(t.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  box.hidden = false;
  box.innerHTML = `<b>Not saved yet</b><span>${esc(t.title || t.name)} · ${fmt(t.secs || 0)} · recorded ${when}</span>`;
  const b = el('button', 'btn', 'Save to Photos'); box.appendChild(b);
  b.addEventListener('click', async () => { S.last = { blob: t.blob, name: t.name, secs: t.secs }; if (await offerSave()) box.hidden = true; });
}
$('#saveBtn').addEventListener('click', async () => {
  const L = S.last; if (!L) return;
  if (L.fade && L.ready && !L.final) {
    toast('Getting the video…');
    try { L.final = await (await fetch('/api/phone-fade/file?id=' + encodeURIComponent(L.job))).blob(); } catch { toast('Could not get the video'); return; }
  }
  if (L.fade && L.final) {
    const file = new File([L.final], L.name.replace(/\.\w+$/, '.mp4'), { type: 'video/mp4' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) { if (e && e.name !== 'AbortError') toast('Could not open the share sheet'); } }
    else $('#downloadLink').click();
    return;
  }
  const file = new File([L.blob], L.name, { type: L.blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); markSaved(L); } catch (e) { if (e && e.name !== 'AbortError') toast('Could not open the share sheet'); }
  } else { $('#downloadLink').click(); }
});
$('#again').addEventListener('click', () => go('record'));
$('#newTest').addEventListener('click', () => { S.type = null; go('type'); });

/* ───────────── start ───────────── */
async function boot() {
  if (!window.isSecureContext) {
    const n = $('#secureNote'); n.hidden = false;
    n.innerHTML = `<b>For the camera, use the secure link:</b> <a href="https://Davids-MacBook.local:3443/phone/">https://Davids-MacBook.local:3443/phone/</a>.<br>First time on this phone: <a href="/phone-ca.crt">install the certificate</a>, then Settings → General → VPN &amp; Device Management → install it, then Settings → General → About → Certificate Trust Settings → turn it on.`;
  }
  try {
    await loadData();
  } catch (e) {
    $('#types').innerHTML = `<p class="loading">Could not load the scripts (${esc(e.message || e)}). Is the tool running on the Mac?</p>`;
    return;
  }
  await Promise.all([
    document.fonts.load(`400 40px 'Bebas Neue'`), document.fonts.load(`700 40px 'Space Mono'`), document.fonts.load(`500 40px 'Plus Jakarta Sans'`),
  ].map(p => p.catch(() => {})));
  renderTypes();
  showUnsaved();
  history.replaceState(null, '', '#type');
  // expose for checks
  window.__phone = { S, QZ, quizAnswer, quizReset, groupPx, fitOne, buildTimeline, segAt, BOX, W, H, audio, cam, drawBox, loadHeadFont, headStyleOf };
}
boot();
})();

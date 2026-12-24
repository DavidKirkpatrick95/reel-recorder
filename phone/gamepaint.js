/* Paints the Burns game (same-origin iframe) onto the phone's 1080×1920 recording canvas, every frame.
 * The game is mostly canvases (hallway, runner, fire, fading passage, intro effects): those are copied
 * as they are. The rest is page elements (hook, cover, 3·2·1, level card, progress bar, end card, arrow):
 * this walks them and redraws their boxes, gradients, glows, images and text at full size, using the
 * positions and styles the browser already worked out, so animations come along for free.
 * Not covered: pseudo-elements (the little burst when a level marker pops) and rotations. */
(function () {
  const svgCache = new Map();

  function parseColor(c) { return c && c !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(c) ? c : null; }
  function firstShadow(s) {
    if (!s || s === 'none') return null;
    // computed form: "rgba(255, 120, 30, 0.65) 0px 0px 8px 0px, ..." (colour first)
    const m = s.match(/^(rgba?\([^)]*\)|#[0-9a-f]+|\w+)\s+(-?[\d.]+)px\s+(-?[\d.]+)px(?:\s+([\d.]+)px)?/i);
    return m ? { color: m[1], x: +m[2], y: +m[3], blur: +(m[4] || 0) } : null;
  }
  function splitTop(s) { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && !d) { out.push(cur.trim()); cur = ''; } else cur += ch; } if (cur.trim()) out.push(cur.trim()); return out; }
  function gradient(ctx, img, x, y, w, h) {
    const m = img.match(/linear-gradient\((.*)\)\s*$/); if (!m) return null;
    const parts = splitTop(m[1]); let ang = 180;
    if (/^to /.test(parts[0]) || /deg$/.test(parts[0])) {
      const d = parts.shift();
      ang = /deg$/.test(d) ? parseFloat(d) : { 'to top': 0, 'to right': 90, 'to bottom': 180, 'to left': 270, 'to top right': 45, 'to bottom right': 135, 'to bottom left': 225, 'to top left': 315 }[d] ?? 180;
    }
    const a = ang * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a), half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
    const cx = x + w / 2, cy = y + h / 2, g = ctx.createLinearGradient(cx - dx * half, cy - dy * half, cx + dx * half, cy + dy * half);
    parts.forEach((p, i) => {
      const mm = p.match(/^(.*?)(?:\s+(-?[\d.]+)%)?$/);
      const pos = mm[2] != null ? +mm[2] / 100 : parts.length > 1 ? i / (parts.length - 1) : 0;
      try { g.addColorStop(Math.min(1, Math.max(0, pos)), mm[1]); } catch {}
    });
    return g;
  }
  function rrect(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function svgImage(el) {
    let src = el.outerHTML;
    if (!/xmlns=/.test(src)) src = src.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    let im = svgCache.get(src);
    if (!im) { im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src); svgCache.set(src, im); if (svgCache.size > 80) svgCache.delete(svgCache.keys().next().value); }
    return im.complete && im.naturalWidth ? im : null;
  }

  /* a ::before / ::after that is an absolutely placed coloured box (the rule behind a LEVEL label) */
  function pseudo(ctx, el, which, x, y, w, h, k, win) {
    const ps = win.getComputedStyle(el, which);
    if (!ps || ps.content === 'none' || ps.content === 'normal' || ps.position !== 'absolute' || ps.display === 'none') return;
    const bg = parseColor(ps.backgroundColor); if (!bg) return;
    const px = (v) => (v === 'auto' || v === '' ? null : parseFloat(v));
    const L = px(ps.left), R = px(ps.right), T = px(ps.top), B = px(ps.bottom), PW = px(ps.width), PH = px(ps.height), mt = parseFloat(ps.marginTop) || 0, ml = parseFloat(ps.marginLeft) || 0;
    const ew = w / k, eh = h / k;   // the element's own size in its CSS pixels
    const pw = PW != null ? PW : ew - (L || 0) - (R || 0), ph = PH != null ? PH : eh - (T || 0) - (B || 0);
    const pl = L != null ? L : R != null ? ew - R - pw : 0, pt = T != null ? T : B != null ? eh - B - ph : 0;
    ctx.save(); ctx.globalAlpha *= +ps.opacity || 1; ctx.fillStyle = bg;
    rrect(ctx, x + (pl + ml) * k, y + (pt + mt) * k, pw * k, ph * k, (parseFloat(ps.borderTopLeftRadius) || 0) * k); ctx.fill(); ctx.restore();
  }
  /* svg made of paths (the jump trail): drawn directly, dashes included, so a path that changes every frame shows at once */
  function svgPaths(ctx, svg, r, M, k, win) {
    const shapes = svg.querySelectorAll('path'); if (!shapes.length || svg.querySelector('rect,circle,ellipse,line,polyline,polygon,text,image')) return false;
    const vb = svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.width ? svg.viewBox.baseVal : null;
    const sx = vb ? r.width * M.s / vb.width : k, sy = vb ? r.height * M.s / vb.height : k;
    ctx.save();
    ctx.translate((r.left - M.left) * M.s - (vb ? vb.x * sx : 0), (r.top - M.top) * M.s - (vb ? vb.y * sy : 0)); ctx.scale(sx, sy);
    shapes.forEach((p) => {
      const d = p.getAttribute('d'); if (!d) return;
      const cs = win.getComputedStyle(p), path = new Path2D(d);
      const op = (+cs.opacity || 0) * (parseFloat(p.getAttribute('opacity') ?? '1')); if (op <= 0.003) return;
      ctx.save(); ctx.globalAlpha *= op;
      const fill = parseColor(cs.fill); if (fill && fill !== 'none') { ctx.fillStyle = fill; ctx.fill(path); }
      const stroke = parseColor(cs.stroke);
      if (stroke && stroke !== 'none') {
        ctx.strokeStyle = stroke; ctx.lineWidth = parseFloat(cs.strokeWidth) || 1; ctx.lineCap = cs.strokeLinecap || 'butt'; ctx.lineJoin = cs.strokeLinejoin || 'miter';
        const da = cs.strokeDasharray && cs.strokeDasharray !== 'none' ? cs.strokeDasharray.split(/[ ,]+/).map(parseFloat).filter((v) => !isNaN(v)) : null;
        if (da && da.length) {
          // pathLength="1" means the dash numbers are fractions of the whole path
          const pl = parseFloat(p.getAttribute('pathLength')), len = pl > 0 && p.getTotalLength ? p.getTotalLength() / pl : 1;
          ctx.setLineDash(da.map((v) => v * len)); ctx.lineDashOffset = (parseFloat(cs.strokeDashoffset) || 0) * len;
        }
        ctx.stroke(path);
      }
      ctx.restore();
    });
    ctx.restore();
    return true;
  }

  function paintText(ctx, node, cs, M, k, win) {
    const raw = node.nodeValue; if (!raw || !raw.trim()) return;
    const tt = cs.textTransform, text = tt === 'uppercase' ? raw.toUpperCase() : tt === 'lowercase' ? raw.toLowerCase() : raw;
    const size = parseFloat(cs.fontSize) * k;
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${size}px ${cs.fontFamily}`;
    ctx.fillStyle = cs.color; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const sh = firstShadow(cs.textShadow);
    if (sh) { ctx.shadowColor = sh.color; ctx.shadowBlur = sh.blur * k; ctx.shadowOffsetX = sh.x * k; ctx.shadowOffsetY = sh.y * k; }
    const spaced = cs.letterSpacing && cs.letterSpacing !== 'normal' && parseFloat(cs.letterSpacing) !== 0;
    const range = win.document.createRange(), rx = spaced ? /\S/g : /\S+/g;
    let m;
    while ((m = rx.exec(raw))) {
      range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
      const rs = range.getClientRects(); if (!rs.length) continue;
      const r = rs[0], piece = text.substr(m.index, m[0].length);
      ctx.fillText(piece, (r.left - M.left) * M.s, (r.top - M.top + r.height / 2) * M.s);
    }
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
  }

  function paintEl(ctx, el, op, M, win, fb = 0) {
    if (el.hidden) return;
    const cs = win.getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    const o = op * (+cs.opacity || 0); if (o < 0.004) return;
    const r = el.getBoundingClientRect();
    const x = (r.left - M.left) * M.s, y = (r.top - M.top) * M.s, w = r.width * M.s, h = r.height * M.s;
    const k = (el.offsetWidth ? r.width / el.offsetWidth : 1) * M.s;   // this element's own scale (transforms included)
    const tag = el.tagName, rad = (parseFloat(cs.borderTopLeftRadius) || 0) * k;
    const bm = /blur\(([\d.]+)px\)/.exec(cs.filter || '');
    const blurPx = fb + (bm ? +bm[1] * k : 0);   // a CSS blur also blurs everything inside the element
    const setBlur = () => { if (blurPx > 0.05 && 'filter' in ctx) ctx.filter = `blur(${blurPx.toFixed(2)}px)`; };
    // the element's own paint: alpha, blend, blur apply here
    ctx.save();
    ctx.globalAlpha = o;
    if (cs.mixBlendMode && cs.mixBlendMode !== 'normal') ctx.globalCompositeOperation = cs.mixBlendMode;
    setBlur();
    const bg = parseColor(cs.backgroundColor), bgi = cs.backgroundImage && cs.backgroundImage !== 'none' ? cs.backgroundImage : null;
    if ((bg || bgi) && w > 0 && h > 0) {
      const sh = firstShadow(cs.boxShadow);
      if (sh) { ctx.shadowColor = sh.color; ctx.shadowBlur = sh.blur * k; ctx.shadowOffsetX = sh.x * k; ctx.shadowOffsetY = sh.y * k; }
      if (bg) { ctx.fillStyle = bg; rrect(ctx, x, y, w, h, rad); ctx.fill(); }
      if (bgi) { const g = gradient(ctx, bgi, x, y, w, h); if (g) { ctx.fillStyle = g; rrect(ctx, x, y, w, h, rad); ctx.fill(); } }
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
    }
    const bw = parseFloat(cs.borderTopWidth) || 0, bc = bw > 0 && cs.borderTopStyle !== 'none' ? parseColor(cs.borderTopColor) : null;
    if (bc && w > 0 && h > 0) { const lw = bw * k; ctx.strokeStyle = bc; ctx.lineWidth = lw; rrect(ctx, x + lw / 2, y + lw / 2, w - lw, h - lw, Math.max(0, rad - lw / 2)); ctx.stroke(); }
    for (const pe of ['::before', '::after']) pseudo(ctx, el, pe, x, y, w, h, k, win);
    if (tag === 'CANVAS') {
      if (el.width && el.height && w > 0 && h > 0) { try { ctx.drawImage(el, x, y, w, h); } catch {} }
    } else if (tag === 'IMG') {
      if (el.complete && el.naturalWidth) { if (rad) { rrect(ctx, x, y, w, h, rad); ctx.clip(); } try { ctx.drawImage(el, x, y, w, h); } catch {} }
    } else if (tag.toLowerCase() === 'svg') {
      if (!svgPaths(ctx, el, r, M, k, win)) { const im = svgImage(el); if (im) ctx.drawImage(im, x, y, w, h); }
    }
    ctx.restore();
    if (tag === 'CANVAS' || tag === 'IMG' || tag.toLowerCase() === 'svg') return;
    // children: inside this element's clip, in paint order (a z-index lifts positioned ones above the rest)
    ctx.save();
    if (cs.overflow === 'hidden' || cs.overflowX === 'hidden') { rrect(ctx, x, y, w, h, rad); ctx.clip(); }
    const kids = [];
    el.childNodes.forEach((n, i) => {
      if (n.nodeType === 3) kids.push({ n, z: 0, i });
      else if (n.nodeType === 1) { const z = parseInt(win.getComputedStyle(n).zIndex, 10); kids.push({ n, z: isNaN(z) ? 0 : z, i }); }
    });
    kids.sort((a, b) => a.z - b.z || a.i - b.i);
    for (const c of kids) {
      if (c.n.nodeType === 3) { ctx.save(); ctx.globalAlpha = o; setBlur(); paintText(ctx, c.n, cs, M, k, win); ctx.restore(); }
      else paintEl(ctx, c.n, o, M, win, blurPx);
    }
    ctx.restore();
  }

  /** Draw the game's frame (#root inside the iframe) to fill W×H of ctx. Returns false when the game isn't there. */
  window.paintGame = function (ctx, iframe, W, H, rootId = 'root') {
    let win, root;
    try { win = iframe.contentWindow; root = win.document.getElementById(rootId); } catch { return false; }
    if (!root) return false;
    const R = root.getBoundingClientRect(); if (!R.width) return false;
    const M = { left: R.left, top: R.top, s: W / R.width };
    ctx.save();
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    paintEl(ctx, root, 1, M, win);
    ctx.restore();
    return true;
  };
})();

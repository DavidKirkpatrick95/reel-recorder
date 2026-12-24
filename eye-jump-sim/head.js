// The floating head: David's green-screen clip, trimmed to head and shoulders, keyed, and placed in
// the bottom half over a scene. headBox() is shared by the page (live preview) and
// scripts/record-eye-jump-sim.mts (ffmpeg composite), so the preview and the export put him in the
// same place. Keying follows ffmpeg's chromakey (UV distance, similarity, blend) + despill (green).

export const HALF_W = 1080;
export const HALF_H = 960;

export const KEY_DEFAULTS = { color: '#00b140', sim: 0.14, blend: 0.08, spill: true };
export const TRIM_DEFAULTS = { side: 0.18, top: 0.04, bottom: 0.3 };

/** Where the trimmed clip lands in the bottom half (pixels of the 1080 x 960 half).
 *  place = { x: centre 0..1 across, y: neck (bottom of the clip) 0..1 down, size: clip height / 960 }.
 *  vw/vh: the clip's displayed size (after rotation). */
export function headBox(place, trim, vw, vh) {
  const side = clamp(trim.side, 0, 0.45), top = clamp(trim.top, 0, 0.9), bottom = clamp(trim.bottom, 0, 0.9 - top);
  const crop = { x: side * vw, y: top * vh, w: (1 - 2 * side) * vw, h: (1 - top - bottom) * vh };
  const h = Math.max(20, place.size * HALF_H);
  const w = h * (crop.w / crop.h);
  const x = place.x * HALF_W - w / 2;
  const y = place.y * HALF_H - h;
  return { x, y, w, h, crop, neck: { x: place.x * HALF_W, y: place.y * HALF_H, w, h } };
}

export function clamp(v, a, b) { return Math.min(b, Math.max(a, Number(v))); }

export function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  const n = m ? parseInt(m[1], 16) : 0x00b140;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** The ffmpeg filter chain for the head (input: the clip, already started at the offset). */
export function ffmpegHeadFilter(place, trim, key, vw, vh, mirror, fps) {
  const b = headBox(place, trim, vw, vh);
  const even = (n) => Math.max(2, Math.round(n / 2) * 2);
  const c = b.crop;
  const parts = [
    `crop=${even(c.w)}:${even(c.h)}:${Math.round(c.x)}:${Math.round(c.y)}`,
    `chromakey=0x${(key.color || '#00b140').replace('#', '')}:${key.sim}:${key.blend}`,
    'format=rgba',
    key.spill ? 'despill=type=green:mix=0.5:expand=0:alpha=0' : null,
    `scale=${even(b.w)}:${even(b.h)}`,
    mirror ? 'hflip' : null,
    `fps=${fps}`,
    'setpts=PTS-STARTPTS',
  ].filter(Boolean);
  return { chain: parts.join(','), x: Math.round(b.x), y: Math.round(b.y) };
}

/** Browser only: a WebGL keyer that draws the trimmed, keyed clip into its own canvas. */
export function createKeyer() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { premultipliedAlpha: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const vs = `attribute vec2 p; varying vec2 uv; uniform vec4 crop; uniform float mirror;
    void main(){ vec2 q = (p + 1.0) * 0.5; uv = vec2(crop.x + (mirror > 0.5 ? 1.0 - q.x : q.x) * crop.z, crop.y + (1.0 - q.y) * crop.w); gl_Position = vec4(p, 0.0, 1.0); }`;
  const fs = `precision mediump float; varying vec2 uv; uniform sampler2D tex; uniform vec2 key; uniform float sim; uniform float blend; uniform float spill; uniform vec2 texel;
    vec2 toUV(vec3 c){ return vec2(-0.148*c.r - 0.291*c.g + 0.439*c.b + 0.5, 0.439*c.r - 0.368*c.g - 0.071*c.b + 0.5); }
    void main(){
      float d = 0.0;
      for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
        vec2 k = toUV(texture2D(tex, uv + vec2(float(i), float(j)) * texel).rgb) - key;
        d += sqrt(dot(k, k) / 2.0);
      }
      d /= 9.0;
      float a = blend > 0.0001 ? clamp((d - sim) / blend, 0.0, 1.0) : (d > sim ? 1.0 : 0.0);
      vec3 c = texture2D(tex, uv).rgb;
      if (spill > 0.5) c.g = min(c.g, (c.r + c.b) * 0.5);
      gl_FragColor = vec4(c, a);
    }`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog); gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const U = (n) => gl.getUniformLocation(prog, n);
  return {
    canvas,
    /** Draws the keyed clip at w x h; returns the canvas, or null if the video has no frame yet. */
    draw(video, box, trim, key, mirror) {
      if (!video || video.readyState < 2 || !video.videoWidth) return null;
      const w = Math.max(2, Math.round(box.w)), h = Math.max(2, Math.round(box.h));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
      const vw = video.videoWidth, vh = video.videoHeight;
      gl.uniform4f(U('crop'), box.crop.x / vw, box.crop.y / vh, box.crop.w / vw, box.crop.h / vh);
      gl.uniform1f(U('mirror'), mirror ? 1 : 0);
      const [r, g, b] = hexToRgb(key.color).map((v) => v / 255);
      gl.uniform2f(U('key'), -0.148 * r - 0.291 * g + 0.439 * b + 0.5, 0.439 * r - 0.368 * g - 0.071 * b + 0.5);
      gl.uniform1f(U('sim'), Number(key.sim)); gl.uniform1f(U('blend'), Number(key.blend)); gl.uniform1f(U('spill'), key.spill ? 1 : 0);
      gl.uniform2f(U('texel'), 1 / vw, 1 / vh);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return canvas;
    },
  };
}

/** Stand-in when there is no clip yet: a grey head-and-shoulders silhouette in the head box. */
export function drawPlaceholder(g, box) {
  const { x, y, w, h } = box;
  g.save();
  g.fillStyle = 'rgba(40,44,52,0.92)';
  g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 4; g.setLineDash([14, 10]);
  const cx = x + w / 2;
  const rx = Math.min(w * 0.3, h * 0.2), ry = rx * 1.25, hy = y + h * 0.08 + ry;
  g.beginPath();
  g.ellipse(cx, hy, rx, ry, 0, Math.PI * 0.62, Math.PI * 2.38);
  g.lineTo(cx + rx * 0.45, hy + ry * 1.2);
  g.quadraticCurveTo(x + w * 0.95, hy + ry * 1.35, x + w, y + h);
  g.lineTo(x, y + h);
  g.quadraticCurveTo(x + w * 0.05, hy + ry * 1.35, cx - rx * 0.45, hy + ry * 1.2);
  g.closePath(); g.fill(); g.stroke();
  g.setLineDash([]);
  g.fillStyle = '#fff'; g.font = `700 ${Math.round(Math.max(18, w * 0.09))}px Inter`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('YOU', cx, hy);
  g.restore();
}

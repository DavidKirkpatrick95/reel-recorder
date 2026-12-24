/* Green screen without a green screen: cuts you out of the selfie camera live, on the phone.
 * Google's MediaPipe selfie segmenter (mediapipe/, Apache-2.0) finds the person in each camera frame;
 * the mask's edge is softened and only you are drawn, with no background, wherever the face box is.
 * Cutout.load() once, then Cutout.draw(ctx, video, rect, mirror, zoom) every frame. */
(function () {
  const C = { ready: false, loading: null, error: null, seg: null, maskCv: null, maskCtx: null, img: null, tmp: null, lastVT: -1, lastTs: 0 };

  C.load = function () {
    if (C.loading) return C.loading;
    C.loading = (async () => {
      const { FilesetResolver, ImageSegmenter } = await import('../phone/mediapipe/vision_bundle.mjs');
      const files = await FilesetResolver.forVisionTasks('../phone/mediapipe/wasm');
      const make = (delegate) => ImageSegmenter.createFromOptions(files, {
        baseOptions: { modelAssetPath: '../phone/mediapipe/selfie_segmenter.tflite', delegate },
        runningMode: 'VIDEO', outputCategoryMask: false, outputConfidenceMasks: true,
      });
      try { C.seg = await make('GPU'); } catch (e) { C.seg = await make('CPU'); }
      C.ready = true;
    })().catch((e) => { C.error = e; C.loading = null; throw e; });
    return C.loading;
  };

  /* one segmentation per new camera frame; returns true when a mask is ready to use */
  function update(video) {
    if (!C.ready || !video || video.readyState < 2 || !video.videoWidth) return !!C.img;
    if (video.currentTime === C.lastVT && C.img) return true;
    C.lastVT = video.currentTime;
    C.lastTs = Math.max(C.lastTs + 1, Math.round(performance.now()));
    let res;
    try { res = C.seg.segmentForVideo(video, C.lastTs); } catch (e) { return !!C.img; }
    try {
      const m = res && res.confidenceMasks && res.confidenceMasks[0];
      if (!m) return !!C.img;
      const w = m.width, h = m.height, f = m.getAsFloat32Array();
      if (!C.maskCv || C.maskCv.width !== w || C.maskCv.height !== h) {
        C.maskCv = document.createElement('canvas'); C.maskCv.width = w; C.maskCv.height = h;
        C.maskCtx = C.maskCv.getContext('2d'); C.img = C.maskCtx.createImageData(w, h);
        for (let i = 0; i < w * h; i++) { C.img.data[i * 4] = 255; C.img.data[i * 4 + 1] = 255; C.img.data[i * 4 + 2] = 255; }
      }
      const d = C.img.data;
      // a soft edge: below 0.3 is background, above 0.7 is you, a smooth ramp between
      for (let i = 0; i < w * h; i++) { let a = (f[i] - 0.3) / 0.4; a = a <= 0 ? 0 : a >= 1 ? 1 : a * a * (3 - 2 * a); d[i * 4 + 3] = a * 255; }
      C.maskCtx.putImageData(C.img, 0, 0);
    } finally { try { res && res.close && res.close(); } catch (e) {} }
    return true;
  }

  /* draws you, cut out, filling rect the way the face box would (cover fit, zoomed toward your head) */
  C.draw = function (ctx, video, r, mirror, zoom = 1) {
    if (!update(video)) return false;
    const w = Math.max(2, Math.round(r.w)), h = Math.max(2, Math.round(r.h));
    if (!C.tmp) C.tmp = document.createElement('canvas');
    if (C.tmp.width !== w || C.tmp.height !== h) { C.tmp.width = w; C.tmp.height = h; }
    const g = C.tmp.getContext('2d'), vw = video.videoWidth, vh = video.videoHeight;
    const s = Math.max(w / vw, h / vh) * Math.max(1, zoom), dw = vw * s, dh = vh * s;
    const dx = (w - dw) / 2, dy = (h - dh) * 0.3;   // zooming in keeps the top of the frame (your head) in view
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h);
    if (mirror) { g.translate(w, 0); g.scale(-1, 1); }
    g.drawImage(video, dx, dy, dw, dh);
    g.globalCompositeOperation = 'destination-in'; g.imageSmoothingEnabled = true;
    g.drawImage(C.maskCv, dx, dy, dw, dh);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = Math.max(8, w * 0.03); ctx.shadowOffsetY = Math.max(2, w * 0.008);
    ctx.drawImage(C.tmp, r.x, r.y, w, h);
    ctx.restore();
    return true;
  };

  window.Cutout = C;
})();

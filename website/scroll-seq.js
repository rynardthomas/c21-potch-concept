/* Century 21 SA concept: De Leer's scroll story as rendered frames (Blender, Cycles), played on a 2D canvas as the
 * page scrolls, the way Apple's product pages do. story.js calls draw(u) with the master timeline's time; the frames
 * cover chapters 1-3 (0 - 7.6) and the live three.js scene takes over for the map.
 *
 * Frames: window.DELEER_SEQ (deleer-seq.js) lists two sets, d (16:9, desktop and landscape) and m (tall, phones and
 * portrait tablets). WebP with alpha, so the stage's own gradient shows through. The first frame loads at once; the
 * rest load coarse to fine (every 16th, 8th, 4th...) so scrubbing early always finds a frame close to the right one.
 */
window.Seq = (function () {
  "use strict";

  function create(canvas, man) {
    const portrait = window.innerWidth <= 720 || window.innerWidth / window.innerHeight < 0.8;
    const L = (portrait ? man.m : man.d) || man.d || man.m;
    if (!canvas || !L) return null;
    const ctx = canvas.getContext("2d");
    const n = L.n;
    const imgs = new Array(n);
    const ok = new Uint8Array(n);
    let want = 0, shown = -1, ready = false, w = 0, h = 0;
    const listeners = [];

    const src = (i) => L.path + String(i + 1).padStart(4, "0") + ".webp";

    // load order: frame 0 first, then coarse to fine
    const order = [0];
    const seen = new Uint8Array(n);
    seen[0] = 1;
    for (let step = 16; step >= 1; step = step >> 1) {
      for (let i = 0; i < n; i += step) if (!seen[i]) { seen[i] = 1; order.push(i); }
    }
    if (!seen[n - 1]) order.push(n - 1);
    let next = 0, busy = 0, max = 1;          // one at a time until the page has loaded, then six
    function pump() {
      while (busy < max && next < order.length) {
        const i = order[next++];
        const im = new Image();
        im.decoding = "async";
        busy++;
        im.onload = () => {
          busy--;
          ok[i] = 1;
          if (i === 0 && !ready) { ready = true; listeners.forEach((f) => f()); }
          if (Math.abs(i - want) < Math.abs(shownDist())) paint(true);
          pump();
        };
        im.onerror = () => { busy--; pump(); };
        im.src = src(i);
        imgs[i] = im;
      }
    }
    function shownDist() { return shown < 0 ? 1e9 : shown - want; }

    function nearest(i) {
      for (let d = 0; d < n; d++) {
        if (i - d >= 0 && ok[i - d]) return i - d;
        if (i + d < n && ok[i + d]) return i + d;
      }
      return -1;
    }

    function resize() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = Math.round(canvas.clientWidth * dpr), ch = Math.round(canvas.clientHeight * dpr);
      if (cw !== w || ch !== h) {
        w = canvas.width = cw;
        h = canvas.height = ch;
        shown = -1;
        paint(true);
      }
    }

    function paint(force) {
      const i = nearest(want);
      if (i < 0 || (i === shown && !force)) return;
      const im = imgs[i];
      const s = Math.max(w / L.w, h / L.h);               // cover, centred
      const dw = L.w * s, dh = L.h * s;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh);
      shown = i;
    }

    function draw(u) {
      want = Math.max(0, Math.min(n - 1, Math.round((u / man.u_end) * (n - 1))));
      paint(false);
    }

    // the first frame now; the rest once the page itself has loaded
    pump();
    const all = () => { max = 6; pump(); };
    if (document.readyState === "complete") all();
    else window.addEventListener("load", all, { once: true });
    window.addEventListener("resize", resize);
    resize();

    return {
      draw,
      resize,
      get ready() { return ready; },
      onReady(f) { if (ready) f(); else listeners.push(f); },
      uEnd: man.u_end,
      layout: L === man.m ? "m" : "d",
    };
  }

  return { create };
})();

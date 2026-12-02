/* Century 21 SA concept: De Leer's scroll story as rendered frames (Blender, Cycles), played on a 2D canvas as the
 * page scrolls, the way Apple's product pages do. story.js calls draw(u) with the master timeline's time; the frames
 * cover chapters 1-3 (0 - 7.6) and the live three.js scene takes over for the map.
 *
 * Frames: window.DELEER_SEQ (deleer-seq.js) lists two sets, d (16:9, desktop and landscape) and m (tall, phones and
 * portrait tablets), each at the screen's own resolution (2880 wide for a Retina laptop, 1170 for an iPhone) and opaque.
 *
 * Smoothness:
 *  - loading starts at once, nearest the reader first (and ahead of them), several at a time;
 *  - a frame only counts as loaded once it is decoded, so drawing it never stalls on a decode;
 *  - the frames either side of the current one are kept as decoded bitmaps, so scrubbing through them is just a copy.
 */
window.Seq = (function () {
  "use strict";

  function create(canvas, man) {
    const portrait = window.innerWidth <= 720 || window.innerWidth / window.innerHeight < 0.8;
    const L = (portrait ? man.m : man.d) || man.d || man.m;
    if (!canvas || !L) return null;
    const ctx = canvas.getContext("2d", { alpha: false });
    const n = L.n;
    const imgs = new Array(n);
    const asked = new Uint8Array(n);
    const ok = new Uint8Array(n);
    const bmp = new Array(n);                  // decoded bitmaps near the reader
    const KEEP = portrait ? 5 : 8;             // frames either side kept decoded
    let want = 0, shown = -1, ready = false, w = 0, h = 0;
    const listeners = [];

    const src = (i) => L.path + String(i + 1).padStart(4, "0") + ".webp";

    // the next frame to fetch: the nearest one not yet asked for, ahead of the reader before behind
    function pick() {
      if (!asked[0]) return 0;
      for (let d = 0; d < n; d++) {
        if (want + d < n && !asked[want + d]) return want + d;
        if (d < 4) continue;                   // a few frames' head start forwards
        if (want - (d - 4) >= 0 && !asked[want - (d - 4)]) return want - (d - 4);
      }
      for (let i = 0; i < n; i++) if (!asked[i]) return i;
      return -1;
    }

    let busy = 0;
    const max = navigator.connection && /2g|3g/.test(navigator.connection.effectiveType || "") ? 3 : 6;
    function pump() {
      while (busy < max) {
        const i = pick();
        if (i < 0) return;
        asked[i] = 1;
        busy++;
        const im = new Image();
        im.decoding = "async";
        im.src = src(i);
        imgs[i] = im;
        im.decode().then(() => {
          ok[i] = 1;
          if (i === 0 && !ready) { ready = true; listeners.forEach((f) => f()); }
          keepNear();
          if (Math.abs(i - want) < Math.abs(shown < 0 ? 1e9 : shown - want)) paint(true);
        }, () => {}).finally(() => { busy--; pump(); });
      }
    }

    // keep a window of decoded bitmaps around the reader, free the rest
    function keepNear() {
      if (!window.createImageBitmap) return;
      for (let i = 0; i < n; i++) {
        const near = Math.abs(i - want) <= KEEP;
        if (near && ok[i] && !bmp[i]) {
          bmp[i] = "pending";
          createImageBitmap(imgs[i]).then((b) => {
            if (Math.abs(i - want) <= KEEP + 2) { bmp[i] = b; if (i === nearest(want) && shown !== i) paint(true); }
            else { b.close(); bmp[i] = undefined; }
          }, () => { bmp[i] = undefined; });
        } else if (!near && bmp[i] && bmp[i] !== "pending") {
          bmp[i].close();
          bmp[i] = undefined;
        }
      }
    }

    function nearest(i) {
      for (let d = 0; d < n; d++) {
        if (i - d >= 0 && ok[i - d]) return i - d;
        if (i + d < n && ok[i + d]) return i + d;
      }
      return -1;
    }

    function resize() {
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const cw = Math.round(canvas.clientWidth * dpr), ch = Math.round(canvas.clientHeight * dpr);
      if (cw !== w || ch !== h) {
        w = canvas.width = cw;
        h = canvas.height = ch;
        ctx.imageSmoothingQuality = "high";
        shown = -1;
        paint(true);
      }
    }

    function paint(force) {
      const i = nearest(want);
      if (i < 0 || (i === shown && !force)) return;
      const im = bmp[i] && bmp[i] !== "pending" ? bmp[i] : imgs[i];
      const s = Math.max(w / L.w, h / L.h);               // cover, centred
      const dw = L.w * s, dh = L.h * s;
      ctx.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh);
      shown = i;
    }

    let lastKeep = -1;
    function draw(u) {
      want = Math.max(0, Math.min(n - 1, Math.round((u / man.u_end) * (n - 1))));
      if (want !== lastKeep) { lastKeep = want; keepNear(); }
      paint(false);
    }

    pump();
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

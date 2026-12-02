/* Century 21 SA concept: the scroll story on the home page.
 *
 * GSAP ScrollTrigger scrubs one master timeline across the tall #story section.
 * The timeline tweens plain numbers in Scene.state (and the camera); the scene redraws
 * every frame from those numbers. Lenis smooths the wheel; touch scrolling stays native.
 *
 * Chapters (timeline seconds, not real seconds):
 *   0.0 – 1.1   Hero: one De Leer studio floats as an exploded drawing over its own 1:25 lay-out
 *   1.0 – 4.8   Built from the drawing: floor, brick and plaster in courses, windows, kitchenette and bathroom, furniture
 *   4.8 – 7.6   Drone rise: the site comes up and the other 189 units rise block by block, the count climbs to 190
 *   7.6 – 10.4  The town: rings at 1, 2 and 3 km round De Leer, with NWU, Mediclinic, the mall and the golf course
 */
window.Story = (function () {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  let scene = null;
  let stageActive = true;
  // The rendered frames hand over to the live scene at the drone view: the frames fade out between these timeline
  // times while the live scene, already at the same camera, starts drawing underneath.
  let seq = null;
  let liveScene = true;
  let storyTime = () => 0;
  const SEQ_OUT = [7.45, 7.85];

  function handover(u) {
    if (!seq) return;
    seq.draw(u);
    const fade = Math.min(1, Math.max(0, (u - SEQ_OUT[0]) / (SEQ_OUT[1] - SEQ_OUT[0])));
    liveScene = !seq.ready || u >= SEQ_OUT[0] - 0.05;
    $("#seq").style.opacity = seq.ready ? String(1 - fade) : "0";
    $("#scene").style.opacity = liveScene ? "1" : "0";
  }
  // De Leer Student Hub: Oudebrug Street, Van der Hoff Park Ext 80 (OpenStreetMap; approximate, about 100 m)
  const DELEER_AT = (window.C21Listings && C21Listings.PLACES.deLeer) || { lat: -26.6834, lon: 27.1002 };

  function init() {
    const root = document.documentElement;
    root.classList.add("js");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const canAnimate = !!(window.gsap && window.ScrollTrigger);

    if (!canAnimate) {
      root.classList.add("static-story");
      finishIntro();
      return;
    }
    gsap.registerPlugin(ScrollTrigger, SplitText);

    const dev = C21.developments[0];
    const webgl = window.THREE && Scene.supported();
    if (webgl) {
      try {
        scene = Scene.create($("#scene"), {
          dev,
          developments: C21.developments,
          mapPins: mapPins(),
          home: DELEER_AT,
          mobile: window.matchMedia("(max-width: 720px)").matches,
        });
      } catch (err) {
        console.error(err);
        scene = null;
      }
    }
    if (!scene) root.classList.add("no-webgl");

    buildLabels();
    wireLiveUpdates();

    if (reduced) {
      staticStory();
      finishIntro();
      return;
    }

    // Chapters 1-3 as rendered frames (scroll-seq.js); the live scene draws the map
    // On trial: only with ?seq in the address. Everyone else gets the live scene, drawn at the screen's own resolution.
    const trySeq = new URLSearchParams(location.search).has("seq");
    seq = trySeq && window.Seq && window.DELEER_SEQ ? Seq.create($("#seq"), window.DELEER_SEQ) : null;
    if (!seq) root.classList.add("no-seq");

    const lenis = smoothScroll();
    playIntro(lenis);
    storyTimeline();
    pageMotion();
    magnetic();
    window.addEventListener("resize", () => scene && scene.resize());
    if (window.ScrollTrigger) ScrollTrigger.config({ ignoreMobileResize: true });
  }

  /* ---------- Smooth scroll (wheel and trackpad; touch stays native) ---------- */
  function smoothScroll() {
    if (!window.Lenis) return null;
    const lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    // In-page links (#sell, #pick-plot) glide instead of jumping
    $$('a[href^="#"]').forEach((a) => {
      const id = a.getAttribute("href");
      if (id.length < 2) return;
      a.addEventListener("click", (e) => {
        const el = document.querySelector(id);
        if (!el) return;
        e.preventDefault();
        lenis.scrollTo(el, { offset: -80 });
      });
    });
    return lenis;
  }

  /* ---------- Intro: wordmark, then the curtain lifts ---------- */
  function playIntro(lenis) {
    const intro = $("#intro");
    if (lenis) lenis.stop();
    window.scrollTo(0, 0);
    const word = SplitText.create(".intro-word", { type: "chars", mask: "chars" });
    const hero = SplitText.create("#hero-title", { type: "lines", mask: "lines" });
    gsap.set(".ch-hero .kicker, .hero-sub, .scroll-cue", { autoAlpha: 0, y: 16 });

    gsap.timeline({
      defaults: { ease: "expo.out" },
      onComplete() {
        intro.classList.add("done");
        if (lenis) lenis.start();
      },
    })
      .from(word.chars, { yPercent: 110, duration: 0.9, stagger: 0.035 })
      .from(".intro-rule", { scaleX: 0, duration: 0.9 }, "-=0.6")
      .from(".intro-sub", { autoAlpha: 0, y: 8, duration: 0.6 }, "-=0.6")
      .to(".intro-mark", { autoAlpha: 0, y: -20, duration: 0.5, ease: "power2.in" }, "+=0.25")
      .to(intro, { yPercent: -100, duration: 0.9, ease: "expo.inOut" }, "-=0.1")
      .from(hero.lines, { yPercent: 110, duration: 1.1, stagger: 0.09 }, "-=0.55")
      .to(".ch-hero .kicker, .hero-sub, .scroll-cue", { autoAlpha: 1, y: 0, duration: 0.8, stagger: 0.08 }, "-=0.8");
  }

  function finishIntro() {
    const intro = $("#intro");
    if (intro) intro.classList.add("done");
  }

  /* ---------- Camera positions for each chapter ---------- */
  function cameraKeys(narrow) {
    // Metres round the hero unit (its centre is the origin; x east, z south)
    const p = scene ? scene.plot15 : { x: 0, y: 0, z: 0 };
    const e = scene ? scene.estate : { x: 11.7, y: 0, z: -26.3 };
    const at = (dx, dy, dz, tx, ty, tz) => ({ x: p.x + dx, y: p.y + dy, z: p.z + dz, tx: p.x + tx, ty: p.y + ty, tz: p.z + tz });
    const aspect = window.innerWidth / window.innerHeight;
    const wideFit = Math.min(2.6, Math.max(1, 1.3 / aspect)); // pull back on tall phone screens
    return {
      // the exploded unit stands about 8 m tall; the camera looks at its middle
      hero: narrow ? at(21, 17, 30, 0, 3.4, 0) : at(13, 9.5, 16.5, 0, 2.6, 0),
      build: narrow ? at(-15, 13, 21, 0, 1.2, 0) : at(-8.5, 7, 11.5, 0, 0.8, 0),
      drone: { x: e.x + 95, y: 115 * wideFit, z: e.z + 140 * wideFit, tx: e.x, ty: 0, tz: e.z },
      // The whole town: De Leer is at the origin; NWU, Mediclinic, the mall and the golf course lie south and west
      map: narrow
        ? { x: -600, y: 12500, z: 2100 + 3800, tx: -600, ty: 0, tz: 2100 }
        : { x: -550, y: 6200 * wideFit, z: 2000 + 5200 * wideFit, tx: -550, ty: 0, tz: 2000 },
    };
  }

  /* ---------- The master timeline ---------- */
  function storyTimeline() {
    const header = $("#header");
    const steps = $$("#build-steps li");
    const riseCount = $("#rise-count");
    const riseNoun = $("#rise-noun");
    const bar = $("#progress-bar");
    let lastLeft = -1;
    let lastStep = -1;

    // The header goes light once the story has scrolled past
    ScrollTrigger.create({
      trigger: "#story",
      start: "top top",
      end: "bottom 80px",
      onLeave: () => header.classList.remove("on-dark"),
      onEnterBack: () => header.classList.add("on-dark"),
      onToggle: (self) => { stageActive = self.isActive || self.progress < 0.01; },
    });

    const mm = gsap.matchMedia();
    mm.add({ narrow: "(max-width: 720px)", wide: "(min-width: 721px)" }, (ctx) => {
      const keys = cameraKeys(ctx.conditions.narrow);
      const s = scene ? scene.state : { cam: {} };
      Object.assign(s.cam, keys.hero);
      if (scene) Object.assign(s, { assemble: 0, site: 0, rise: 0, terrain: 0, pins: 0, shift: 1 });

      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: "#story",
          start: "top top",
          end: "bottom bottom",
          scrub: 1,
          onUpdate(self) { bar.style.transform = `scaleX(${self.progress})`; },
        },
      });

      // Chapter 1 → 2
      tl.to(".ch-hero", { autoAlpha: 0, y: -60, duration: 0.6, ease: "power2.in" }, 0.5)
        .to(s, { assemble: 1, duration: 3.6 }, 1.0)
        .to(s.cam, { ...keys.build, duration: 3.8, ease: "sine.inOut" }, 0.9)
        .fromTo(".ch-build", { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: "power2.out" }, 1.15)
        .to(s, { site: 1, duration: 1.0, ease: "power1.inOut" }, 4.0)
        .to(".ch-build", { autoAlpha: 0, y: -40, duration: 0.5, ease: "power2.in" }, 4.6);

      // Chapter 3: drone rise
      tl.to(s.cam, { ...keys.drone, duration: 2.6, ease: "power2.inOut" }, 4.8)
        .to(s, { shift: 0, duration: 1.2, ease: "power1.inOut" }, 4.8)
        .to(s, { rise: 1, duration: 1.6 }, 5.8)
        .fromTo(".ch-rise", { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: "power2.out" }, 5.3)
        .to(".ch-rise", { autoAlpha: 0, y: -40, duration: 0.4, ease: "power2.in" }, 7.5);

      // Chapter 4: the map
      tl.to(s.cam, { x: keys.map.x, y: keys.map.y, z: keys.map.z, duration: 2.5, ease: "expo.in" }, 7.6)
        .to(s.cam, { tx: keys.map.tx, ty: keys.map.ty, tz: keys.map.tz, duration: 2.5, ease: "power3.in" }, 7.6)
        .to(s, { terrain: 1, duration: 1.4, ease: "power1.in" }, 8.4)
        .to(s, { pins: 1, duration: 1.2 }, 9.3)
        .fromTo(".ch-map", { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: "power2.out" }, 9.4)
        .to({}, { duration: 0.4 }, 10.5); // a short hold on the finished map, then straight on down the page

      storyTime = () => tl.time();
      handover(tl.time());

      // Text that follows the 3D: build steps and the homes-left count
      tl.eventCallback("onUpdate", () => {
        handover(tl.time());
        if (!scene) return;
        const a = s.assemble;
        const step = a < 0.4 ? 0 : a < 0.58 ? 1 : a < 0.76 ? 2 : 3;
        if (step !== lastStep) {
          steps.forEach((li, i) => li.classList.toggle("on", i <= step));
          lastStep = step;
        }
        const count = scene.builtCount();
        if (count !== lastLeft) {
          riseCount.textContent = count;
          if (riseNoun) riseNoun.textContent = count === 1 ? "unit" : "units";
          lastLeft = count;
        }
      });

      return () => { lastStep = -1; lastLeft = -1; };
    });

    if (seq) seq.onReady(() => handover(storyTime()));

    // Draw the scene every frame while the stage is on screen (not while the rendered frames cover it)
    if (scene) {
      gsap.ticker.add((time, deltaMs) => {
        if (!stageActive) return;
        scene.update(Math.min(deltaMs, 50) / 1000);
        if (liveScene && scene.render(deltaMs)) placeLabels();
      });
    }
  }

  /* ---------- HTML labels pinned to the 3D map ---------- */
  let pinEls = [];
  let townEls = [];
  /* The map's pins: De Leer and the places students ask about, with straight-line distances and a small icon each */
  const ICONS = {
    uni: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 1.5 9 12 14l8.5-4.05V16h1.5V9L12 4Zm-6 8.2V16c0 1.7 2.7 3.5 6 3.5s6-1.8 6-3.5v-3.8L12 15l-6-2.8Z"/></svg>',
    hospital: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm5 4v3H7v4h3v3h4v-3h3v-4h-3V7h-4Z"/></svg>',
    mall: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7V6a5 5 0 0 1 10 0v1h3l-1 14H5L4 7h3Zm2 0h6V6a3 3 0 0 0-6 0v1Zm-1 3a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm8 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"/></svg>',
    golf: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2h2v1.2l8 3.3-8 3.3V17.1c2.9.3 5 1.4 5 2.9 0 1.7-2.7 3-6 3s-6-1.3-6-3c0-1.2 1.3-2.2 3-2.7V2Zm8 17.5a1.5 1.5 0 1 0 0 .01Z"/></svg>',
  };
  function mapPins() {
    const P = (window.C21Listings && C21Listings.PLACES) || {};
    const at = DELEER_AT;
    const km = (q) => {
      const r = Math.PI / 180, dLat = (q.lat - at.lat) * r, dLon = (q.lon - at.lon) * r * Math.cos(((q.lat + at.lat) / 2) * r);
      return 6371 * Math.hypot(dLat, dLon);
    };
    const short = window.innerWidth <= 720;   // phones get shorter labels so they fit beside their dots
    const d = (q) => { const k = km(q); const t = k < 10 ? k.toFixed(1) : Math.round(k); return short ? `${t} km` : `about ${t} km`; };
    const marks = [
      P.nwu && { kind: "place", icon: "uni", label: short ? "NWU" : "North-West University", dist: d(P.nwu), lat: P.nwu.lat, lon: P.nwu.lon, link: true },
      P.hospital && { kind: "place", icon: "hospital", label: "Mediclinic", dist: d(P.hospital), lat: P.hospital.lat, lon: P.hospital.lon, link: true },
      P.mall && { kind: "place", icon: "mall", label: short ? "Mall" : "Mooirivier Mall", dist: d(P.mall), lat: P.mall.lat, lon: P.mall.lon, link: true },
      P.golf && { kind: "place", icon: "golf", label: short ? "Golf" : "Golf course", dist: d(P.golf), lat: P.golf.lat, lon: P.golf.lon, link: true },
    ].filter(Boolean);
    return [{ kind: "home", label: "De Leer", dist: "190 units", lat: at.lat, lon: at.lon }].concat(marks);
  }



  function buildLabels() {
    const layer = $("#labels");
    if (!layer || !scene) return;
    pinEls = scene.pinScreens().map((p) => {
      const a = document.createElement(p.href ? "a" : "span");
      a.className = "pin" + (p.home ? " main" : "") + (p.kind === "place" ? " place" : "");
      if (p.href) a.href = p.href;
      a.className += p.icon ? " has-ic" : "";
      a.innerHTML = `${p.icon && ICONS[p.icon] ? `<i class="pin-ic pin-ic-${p.icon}">${ICONS[p.icon]}</i>` : ""}<b>${p.label}</b>${p.dist ? `<span class="n">${p.dist}</span>` : ""}`;
      if (p.href) a.setAttribute("aria-label", p.kind === "suburb" ? `${p.label}: ${p.dist}` : `${p.label}, ${p.dist}`);
      a.tabIndex = -1;
      layer.appendChild(a);
      return a;
    });
  }

  let atMap = false;
  function placeLabels() {
    if (!scene || !pinEls.length) return;
    const st = scene.state;
    // Phones: lift the dark shade at the bottom of the screen once the map is showing
    const nowMap = st.terrain > 0.4;
    if (nowMap !== atMap) { atMap = nowMap; const stg = document.getElementById("stage"); if (stg) stg.classList.toggle("at-map", atMap); }
    if (st.terrain < 0.02) {
      if (pinEls[0].style.opacity !== "0") pinEls.forEach((el) => (el.style.opacity = "0"));
      return;
    }
    // Place labels so they never cover the chapter text or each other.
    // De Leer goes first, then places, then suburbs; a label that would collide tries other spots.
    const pad = 12, W = window.innerWidth, H = window.innerHeight;
    const boxes = [];
    const copy = document.querySelector(".ch-map");
    if (copy && getComputedStyle(copy).opacity > 0.1) {
      [...copy.children].forEach((c) => { const r = c.getBoundingClientRect(); if (r.width) boxes.push({ x: r.left - 8, y: r.top - 8, w: r.width + 16, h: r.height + 16 }); });
    }
    const hit = (b) => boxes.some((o) => b.x < o.x + o.w && b.x + b.w > o.x && b.y < o.y + o.h && b.y + b.h > o.y);
    const pins = scene.pinScreens().map((p, i) => ({ p, i }));
    const rank = (q) => (q.p.home ? 0 : q.p.kind === "place" ? 1 : 2);
    pins.sort((a, b) => rank(a) - rank(b));
    pins.forEach(({ p, i }) => {
      const el = pinEls[i];
      const show = p.t > 0.05 && !p.behind;
      el.style.opacity = show ? String(Math.min(1, p.t * 1.4)) : "0";
      el.style.pointerEvents = show ? "auto" : "none";
      el.tabIndex = show && el.tagName === "A" ? 0 : -1;
      if (!show) return;
      const w = el.offsetWidth, h = el.offsetHeight;
      const first = p.place === "right" ? [p.x + 18, p.y - h / 2] : p.place === "below" ? [p.x - w / 2, p.y + 24] : [p.x - w / 2, p.y - h];
      const tries = [first, [p.x - w / 2, p.y - h - 6], [p.x - w / 2, p.y + 22], [p.x + 18, p.y - h / 2], [p.x - w - 18, p.y - h / 2],
        [p.x - w / 2, p.y - 2 * h - 10], [p.x - w / 2, p.y + h + 28]];
      for (let k = 1; k <= 4; k++) tries.push([p.x + 18, p.y - h / 2 - k * (h + 6)], [p.x + 18, p.y - h / 2 + k * (h + 6)]);
      let best = null;
      for (const [tx, ty] of tries) {
        const b = { x: Math.min(Math.max(tx, pad), W - w - pad), y: Math.min(Math.max(ty, 70), H - h - pad), w, h };
        if (!hit(b)) { best = b; break; }
        if (!best) best = b;
      }
      boxes.push({ x: best.x - 4, y: best.y - 4, w: best.w + 8, h: best.h + 8 });
      el.style.transform = `translate3d(${best.x}px, ${best.y}px, 0)`;
    });
  }

  /* ---------- Reduced motion: a still, finished scene and plain text ---------- */
  function staticStory() {
    document.documentElement.classList.add("static-story");
    if (!scene) return;
    const keys = cameraKeys(window.innerWidth <= 720);
    Object.assign(scene.state, { assemble: 1, site: 1, rise: 1, terrain: 0, pins: 0, shift: 0 });
    Object.assign(scene.state.cam, keys.drone);
    const draw = () => { scene.resize(); scene.update(0); scene.render(); };
    draw();
    window.addEventListener("resize", draw);
    const count = $("#rise-count");
    if (count) count.textContent = scene.total;
  }

  /* ---------- Motion for the rest of the page ---------- */
  function pageMotion() {
    // Headings set themselves line by line
    $$(".section h2, .pick-h").forEach((h) => {
      const split = SplitText.create(h, { type: "lines", mask: "lines" });
      gsap.from(split.lines, {
        yPercent: 105, duration: 1, ease: "expo.out", stagger: 0.08,
        scrollTrigger: { trigger: h, start: "top 85%", once: true },
      });
    });

    // Blocks rise in as they arrive
    ScrollTrigger.batch(".reveal, .picker .facts, .picker .seg, .picker .actions, .plan-col", {
      start: "top 88%",
      once: true,
      onEnter: (els) => gsap.fromTo(els, { autoAlpha: 0, y: 36 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: "expo.out", stagger: 0.08, overwrite: true }),
    });
    gsap.set(".reveal, .picker .facts, .picker .seg, .picker .actions, .plan-col", { autoAlpha: 0 });

    // Kinetic type: two rows sliding against each other with the scroll
    $$(".kinetic-row").forEach((row) => {
      const dir = Number(row.dataset.dir) || -1;
      gsap.fromTo(row, { xPercent: dir < 0 ? 0 : -30 }, {
        xPercent: dir < 0 ? -30 : 0, ease: "none",
        scrollTrigger: { trigger: ".kinetic", start: "top bottom", end: "bottom top", scrub: 0.6 },
      });
    });

    // Films: the art inside each frame moves at its own speed
    $$(".parallax .frame").forEach((frame) => {
      const speed = Number(frame.dataset.speed) || 1;
      gsap.fromTo(frame.querySelector(".frame-art"), { yPercent: -9 * speed }, {
        yPercent: 9 * speed, ease: "none",
        scrollTrigger: { trigger: frame, start: "top bottom", end: "bottom top", scrub: true },
      });
      gsap.from(frame, {
        y: 60 * speed, autoAlpha: 0, duration: 1.1, ease: "expo.out",
        scrollTrigger: { trigger: frame, start: "top 90%", once: true },
      });
    });

    // Fonts and the plan SVG change heights after load: measure again
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());
    window.addEventListener("load", () => ScrollTrigger.refresh());
  }

  /* ---------- Buttons that lean toward the pointer ---------- */
  function magnetic() {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    $$(".magnetic, .actions .btn").forEach((btn) => {
      const xTo = gsap.quickTo(btn, "x", { duration: 0.5, ease: "power3.out" });
      const yTo = gsap.quickTo(btn, "y", { duration: 0.5, ease: "power3.out" });
      btn.addEventListener("pointermove", (e) => {
        const r = btn.getBoundingClientRect();
        xTo((e.clientX - (r.left + r.width / 2)) * 0.25);
        yTo((e.clientY - (r.top + r.height / 2)) * 0.35);
      });
      btn.addEventListener("pointerleave", () => { xTo(0); yTo(0); });
    });
  }

  /* ---------- De Leer has no live plot feed yet: nothing to follow ---------- */
  function wireLiveUpdates() {}

  return { init };
})();

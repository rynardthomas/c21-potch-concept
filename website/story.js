/* Century 21 SA concept: the scroll story on the home page.
 *
 * GSAP ScrollTrigger scrubs one master timeline across the tall #story section.
 * The timeline tweens plain numbers in Scene.state (and the camera); the scene redraws
 * every frame from those numbers. Lenis smooths the wheel; touch scrolling stays native.
 *
 * Chapters (timeline seconds, not real seconds):
 *   0.0 – 1.1   Hero: one De Leer unit floats in pieces
 *   1.0 – 4.8   Everything in 30.5 m²: the unit assembles, its light comes on
 *   4.8 – 7.6   Drone rise: the blocks go up around the courtyard, the unit count climbs to 190
 *   7.6 – 10.4  The neighbourhood: walking rings at 80, 400 and 650 m with the places De Leer lists
 */
window.Story = (function () {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  let scene = null;
  let stageActive = true;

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
          deLeer: window.C21Listings ? C21Listings.PLACES.deLeer : null,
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
    // Distances are in metres around the hero unit (first floor, north block)
    const p = scene ? scene.plot15 : { x: 2, y: 3.1, z: -24.5 };
    const at = (dx, dy, dz, tx, ty, tz) => ({ x: p.x + dx, y: p.y + dy, z: p.z + dz, tx: p.x + tx, ty: p.y + ty, tz: p.z + tz });
    const aspect = window.innerWidth / window.innerHeight;
    const wideFit = Math.min(2.6, Math.max(1, 1.3 / aspect)); // pull back on tall phone screens
    return {
      hero: narrow ? at(18, 12, 25, 0, 1.2, 0) : at(14, 9.5, 19, 0, 1.2, 0),
      build: narrow ? at(-11, 9, 15, 0, 1.0, 0) : at(-8, 7.5, 11.5, 0, 1.0, 0),
      drone: { x: 18, y: 78 * wideFit, z: 92 * wideFit, tx: 0, ty: 0, tz: 0 },
      // The map sits low in the frame so the chapter title has the top-left corner
      // On phones the camera swings round to look west, so the long east–west spread runs down the screen
      // The whole town: De Leer is at the origin, the centre of Potch about 2.5 km south-west of it
      map: narrow
        ? { x: -600, y: 13500, z: -400 + 4000, tx: -600, ty: 0, tz: -400 }
        : { x: -2300, y: 6400 * wideFit, z: 1300 + 5600 * wideFit, tx: -2300, ty: 0, tz: 1300 },
    };
  }

  /* ---------- The master timeline ---------- */
  function storyTimeline() {
    const header = $("#header");
    const steps = $$("#build-steps li");
    const riseCount = $("#rise-count");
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
        .to({}, { duration: 1.8 }, 10.1); // hold on the finished map so people can tap the pins

      // Text that follows the 3D: build steps and the homes-left count
      tl.eventCallback("onUpdate", () => {
        if (!scene) return;
        const a = s.assemble;
        const step = a < 0.24 ? 0 : a < 0.56 ? 1 : a < 0.82 ? 2 : 3;
        if (step !== lastStep) {
          steps.forEach((li, i) => li.classList.toggle("on", i <= step));
          lastStep = step;
        }
        const count = scene.builtCount();
        if (count !== lastLeft) {
          riseCount.textContent = count;
          lastLeft = count;
        }
      });

      return () => { lastStep = -1; lastLeft = -1; };
    });

    // Draw the scene every frame while the stage is on screen
    if (scene) {
      gsap.ticker.add((time, deltaMs) => {
        if (!stageActive) return;
        scene.update(Math.min(deltaMs, 50) / 1000);
        if (scene.render(deltaMs)) placeLabels();
      });
    }
  }

  /* ---------- HTML labels pinned to the 3D map ---------- */
  let pinEls = [];
  let townEls = [];
  /* The map's pins: every suburb with homes for sale (live from the app), De Leer, and landmarks */
  function mapPins() {
    const P = (window.C21Listings && C21Listings.PLACES) || {};
    const at = P.deLeer || { lat: -26.6838, lon: 27.0999 };
    // De Leer plus the landmarks students and parents ask about. Walking figures are De Leer's own;
    // driving distances are measured on the map from De Leer's approximate position.
    const short = window.innerWidth <= 720;   // phones get shorter labels so they fit beside their dots
    const marks = [
      P.nwu && { kind: "place", label: short ? "NWU" : "North-West University", dist: short ? "650 m" : "650 m · 8 min walk", lat: P.nwu.lat, lon: P.nwu.lon, link: true },
      P.junction && { kind: "place", label: short ? "Junction" : "Mooirivier Junction", dist: short ? "80 m" : "80 m · 1 min walk", lat: P.junction.lat, lon: P.junction.lon, link: true },
      P.hospital && { kind: "place", label: "Mediclinic", dist: short ? "2 km" : "about 2 km", lat: P.hospital.lat, lon: P.hospital.lon, link: true },
      P.mall && { kind: "place", label: short ? "Mall" : "Mooirivier Mall", dist: short ? "3 km" : "about 3 km", lat: P.mall.lat, lon: P.mall.lon, link: true },
    ].filter(Boolean);
    return [{ kind: "home", label: "De Leer", dist: "190 units", lat: at.lat, lon: at.lon, href: "#de-leer" }].concat(marks);
  }



  function buildLabels() {
    const layer = $("#labels");
    if (!layer || !scene) return;
    pinEls = scene.pinScreens().map((p) => {
      const a = document.createElement(p.href ? "a" : "span");
      a.className = "pin" + (p.home ? " main" : "") + (p.kind === "place" ? " place" : "");
      if (p.href) a.href = p.href;
      a.innerHTML = `<b>${p.label}</b>${p.dist ? `<span class="n">${p.dist}</span>` : ""}`;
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

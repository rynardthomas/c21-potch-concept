/* Century 21 SA concept: the scroll story on the home page.
 *
 * GSAP ScrollTrigger scrubs one master timeline across the tall #story section.
 * The timeline tweens plain numbers in Scene.state (and the camera); the scene redraws
 * every frame from those numbers. Lenis smooths the wheel; touch scrolling stays native.
 *
 * Chapters (timeline seconds, not real seconds):
 *   0.0 – 1.1   Hero: the house floats in pieces
 *   1.0 – 4.8   Built in front of you: parts fly together, lights come on
 *   4.8 – 7.6   Drone rise: the other homes go up, the homes-left count drops
 *   7.6 – 10.4  The map: the region fades in and the development pins land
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
    const p = scene ? scene.plot15 : { x: -9.05, y: 0, z: -5.15 };
    const at = (dx, dy, dz, tx, ty, tz) => ({ x: p.x + dx, y: dy, z: p.z + dz, tx: p.x + tx, ty, tz: p.z + tz });
    const aspect = window.innerWidth / window.innerHeight;
    const wideFit = Math.min(2.6, Math.max(1, 1.3 / aspect)); // pull back on tall phone screens
    return {
      hero: narrow ? at(6.2, 4.4, 10.4, 0, 1.3, 0) : at(5.4, 3.6, 7.8, 0, 1.15, 0),
      build: narrow ? at(-5.2, 3.0, 7.4, 0, 0.5, 0) : at(-4.6, 2.5, 5.6, 0, 0.5, 0),
      drone: { x: 1.5, y: 31 * wideFit, z: 29 * wideFit, tx: -1, ty: 0, tz: 0 },
      // The map sits low in the frame so the chapter title has the top-left corner
      // On phones the camera swings round to look west, so the long east–west spread runs down the screen
      map: narrow
        ? { x: 2500, y: 3300, z: 110, tx: -290, ty: 0, tz: 110 }
        : { x: 300, y: 2000 * wideFit, z: -250 + 1700 * wideFit, tx: 300, ty: 0, tz: -250 },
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
        .to({}, { duration: 0.6 }, 10.1); // a short hold on the finished map

      // Text that follows the 3D: build steps and the homes-left count
      tl.eventCallback("onUpdate", () => {
        if (!scene) return;
        const a = s.assemble;
        const step = a < 0.24 ? 0 : a < 0.56 ? 1 : a < 0.82 ? 2 : 3;
        if (step !== lastStep) {
          steps.forEach((li, i) => li.classList.toggle("on", i <= step));
          lastStep = step;
        }
        const left = 48 - scene.builtCount();
        if (left !== lastLeft) {
          riseCount.textContent = left;
          lastLeft = left;
        }
      });

      return () => { lastStep = -1; lastLeft = -1; };
    });

    // Draw the scene every frame while the stage is on screen
    if (scene) {
      gsap.ticker.add((time, deltaMs) => {
        if (!stageActive) return;
        scene.update(Math.min(deltaMs, 50) / 1000);
        scene.render();
        placeLabels();
      });
    }
  }

  /* ---------- HTML labels pinned to the 3D map ---------- */
  let pinEls = [];
  let townEls = [];
  function buildLabels() {
    const layer = $("#labels");
    if (!layer) return;
    pinEls = C21.developments.map((d, i) => {
      const a = document.createElement("a");
      a.className = "pin" + (i === 0 ? " main" : "");
      a.href = i === 0 ? "development.html" : "#pick-plot";
      a.dataset.id = d.id;
      a.innerHTML = `<b>${d.name}</b><span class="n">${d.left} left</span>`;
      a.setAttribute("aria-label", `${d.name}, ${d.area}: ${d.left} of ${d.total} homes left`);
      a.tabIndex = -1;
      layer.appendChild(a);
      return a;
    });
    townEls = ["Potchefstroom", "Klerksdorp", "Parys", "Vereeniging"].map((name) => {
      const s = document.createElement("span");
      s.className = "town";
      s.textContent = name;
      layer.appendChild(s);
      return s;
    });
  }

  function placeLabels() {
    if (!scene || !pinEls.length) return;
    const narrowView = window.innerWidth <= 720;
    const st = scene.state;
    if (st.terrain < 0.02) {
      if (pinEls[0].style.opacity !== "0") pinEls.concat(townEls).forEach((el) => (el.style.opacity = "0"));
      return;
    }
    scene.pinScreens().forEach((p, i) => {
      const el = pinEls[i];
      const show = p.t > 0.05 && !p.behind;
      el.style.opacity = show ? String(Math.min(1, p.t * 1.4)) : "0";
      el.style.pointerEvents = show ? "auto" : "none";
      el.tabIndex = show ? 0 : -1;
      // Bult Studios is a few kilometres from Mooirivier Mews: its label sits to the right
      const place = p.id !== "bult-studios" ? "translate(-50%, -100%)"
        : narrowView ? "translate(calc(-100% - 18px), 14px)" : "translate(18px, 18px)";
      el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) ${place}`;
    });
    scene.townScreens().forEach((t, i) => {
      const el = townEls[i];
      el.style.opacity = t.behind ? "0" : String(st.terrain * 0.9);
      el.style.transform = `translate3d(${t.x}px, ${t.y}px, 0) translate(-50%, 8px)`;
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
    const left = $("#rise-count");
    if (left) left.textContent = C21.developments[0].left;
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

  /* ---------- A plot reserved in the agent app shows up here ---------- */
  function wireLiveUpdates() {
    window.addEventListener("c21:plot", (e) => {
      const { n, status } = e.detail;
      if (scene) {
        scene.setPlotStatus(n, status);
        if (!stageActive) { scene.update(0); }
      }
      const dev = C21.developments[0];
      const pin = pinEls[0];
      if (pin) pin.querySelector(".n").textContent = `${dev.left} left`;
    });
  }

  return { init };
})();

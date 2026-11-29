/* Century 21 SA concept: shared behaviour for the inner pages.
   - The header is dark over the night opening and turns light once you scroll past it.
   - Sections marked .reveal fade up once as they come into view.
   - Lenis smooths wheel scrolling, as on the home page (touch stays native).
   All of it switches off under reduced motion. */
window.Inner = (function () {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function header() {
    const head = document.getElementById("header");
    const night = document.querySelector(".night");
    if (!head || !night) return;
    const io = new IntersectionObserver(([e]) => head.classList.toggle("on-dark", e.isIntersecting), {
      rootMargin: "-72px 0px 0px 0px",
    });
    io.observe(night);
  }

  function reveal() {
    const els = document.querySelectorAll(".reveal");
    if (reduced || !("IntersectionObserver" in window)) return els.forEach((el) => el.classList.add("in"));
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add("in");
        io.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    els.forEach((el) => io.observe(el));
  }

  function smooth() {
    if (reduced || !window.Lenis) return;
    const lenis = new Lenis({ lerp: 0.12, smoothWheel: true });
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
    window.__lenis = lenis;
  }

  function init() {
    document.documentElement.classList.add("js");
    header();
    reveal();
    smooth();
  }

  return { init, reduced };
})();

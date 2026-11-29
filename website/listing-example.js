/* Century 21 SA concept: a listing you walk through.
 *
 * The floor plan is the navigation: pick a room and the big frame shows that room
 * (an arise photo in production), with the agent's one-line note. Play steps through the
 * house room by room, like the 60-second film. The show-day countdown and the bond
 * sentence are live.
 */
window.Listing = (function () {
  const { fmtR, dayLabel, hh } = window.C21;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const SHOW = [14, 16];
  const rooms = {
    street:   { k: "From the street", t: "Face brick, on a quiet street", p: "Four minutes' drive from the North-West University main campus.", photo: 1, art: 1 },
    garden:   { k: "Garden · north-facing", t: "Lawn, old trees and a borehole", p: "The borehole runs the irrigation, so the lawn stays green in a dry winter.", photo: 21, art: 4 },
    stoep:    { k: "Stoep", t: "Covered stoep with a built-in braai", p: "Faces north, so it gets winter sun and summer shade.", photo: 18, art: 2 },
    living:   { k: "Living · 38 m²", t: "Open-plan living and dining", p: "Doors fold back onto the stoep, so the room and the garden become one.", photo: 4, art: 1 },
    kitchen:  { k: "Kitchen · 14 m²", t: "Granite tops and a gas hob", p: "The window over the sink looks straight onto the garden.", photo: 7, art: 4 },
    scullery: { k: "Scullery", t: "Separate scullery", p: "Space for a dishwasher and a washing machine, out of sight of the living room.", photo: 9, art: 3 },
    main:     { k: "Main bedroom · 16 m²", t: "En-suite and walk-in cupboard", p: "The quietest room in the house, at the back away from the street.", photo: 11, art: 2 },
    ensuite:  { k: "En-suite", t: "Shower, bath and double basin", p: "Renovated in 2023.", photo: 13, art: 3 },
    bed2:     { k: "Bedroom 2 · 12 m²", t: "Built-in cupboards", p: "Fits a double bed and a desk.", photo: 14, art: 1 },
    bed3:     { k: "Bedroom 3 · 11 m²", t: "Garden view", p: "Works as a nursery or a study.", photo: 15, art: 4 },
    bath:     { k: "Bathroom", t: "Full family bathroom", p: "Shared by bedrooms 2 and 3.", photo: 16, art: 3 },
    garage:   { k: "Garage · 42 m²", t: "Double garage with a workshop corner", p: "Automated door, and room for a third car on the paving outside.", photo: 19, art: 2 },
  };
  const tourOrder = ["street", "garden", "stoep", "living", "kitchen", "scullery", "main", "ensuite", "bed2", "bed3", "bath", "garage"];
  let current = "street";
  let tourTimer = null;

  /* ---------- Rooms ---------- */
  function show(id, fromTour) {
    if (!rooms[id] || id === current) return;
    current = id;
    const r = rooms[id];
    $$(".floor .room").forEach((g) => {
      const on = g.dataset.room === id;
      g.classList.toggle("on", on);
      g.setAttribute("aria-pressed", String(on));
    });
    // Cross-fade the picture: the new art fades in over the old one
    const old = $("#art");
    const next = document.createElement("span");
    next.className = `art art-${r.art} out`;
    next.id = "art";
    old.removeAttribute("id");
    old.after(next);
    requestAnimationFrame(() => requestAnimationFrame(() => next.classList.remove("out")));
    setTimeout(() => old.remove(), 300);

    const cap = $("#cap");
    cap.classList.add("swap");
    setTimeout(() => {
      $("#cap-k").textContent = r.k;
      $("#cap-t").textContent = r.t;
      $("#cap-p").textContent = r.p;
      $("#cam").textContent = `Photo ${r.photo} of 24 · arise`;
      cap.classList.remove("swap");
    }, 160);
    if (!fromTour) stopTour();
  }

  function wireRooms() {
    const list = $$(".floor .room");
    list.forEach((g) => {
      const r = rooms[g.dataset.room];
      g.setAttribute("aria-label", r ? r.k : g.dataset.room);
      g.setAttribute("aria-pressed", "false");
      g.addEventListener("click", () => show(g.dataset.room));
      g.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); show(g.dataset.room); }
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          const i = tourOrder.indexOf(g.dataset.room);
          const n = tourOrder[(i + (e.key === "ArrowRight" ? 1 : -1) + tourOrder.length) % tourOrder.length];
          const target = list.find((x) => x.dataset.room === n);
          if (target) { target.focus(); show(n); } else show(n);
        }
      });
    });
  }

  /* ---------- Walkthrough: steps through the house like the film ---------- */
  function startTour() {
    const btn = $("#tour");
    btn.hidden = true;
    let i = Math.max(0, tourOrder.indexOf(current));
    const step = () => {
      i = (i + 1) % tourOrder.length;
      show(tourOrder[i], true);
      if (i === tourOrder.length - 1) { stopTour(); return; }
      tourTimer = setTimeout(step, 2600);
    };
    tourTimer = setTimeout(step, 400);
  }
  function stopTour() {
    clearTimeout(tourTimer);
    tourTimer = null;
    $("#tour").hidden = false;
  }

  /* ---------- Show-day countdown ---------- */
  function nextShow(now) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
    const end = new Date(d); end.setHours(SHOW[1], 0, 0, 0);
    if (now >= end) d.setDate(d.getDate() + 7);
    return d;
  }
  function countdown() {
    const now = new Date();
    const day = nextShow(now);
    const start = new Date(day); start.setHours(SHOW[0], 0, 0, 0);
    const end = new Date(day); end.setHours(SHOW[1], 0, 0, 0);
    const isToday = day.toDateString() === now.toDateString();
    $("#show-tag").textContent = `On show ${isToday ? "today" : dayLabel(day)} · ${hh(SHOW[0])}–${hh(SHOW[1])}`;
    const el = $("#countdown");
    if (now >= start && now < end) {
      el.innerHTML = `<span class="now-dot" aria-hidden="true"></span><b>Open now</b> until ${hh(SHOW[1])}`;
      return;
    }
    const mins = Math.round((start - now) / 60000);
    const d = Math.floor(mins / 1440), h = Math.floor((mins % 1440) / 60), m = mins % 60;
    const left = d > 0 ? `${d} ${d === 1 ? "day" : "days"} ${h}h` : h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m} min`;
    el.innerHTML = `Doors open in <b>${left}</b>`;
  }

  /* ---------- The bond, as a sentence ---------- */
  function bond() {
    const PRICE = 2150000;
    const parse = (v) => Number(String(v).replace(/[^\d.]/g, "")) || 0;
    const dep = $("#dep"), yrs = $("#yrs"), rate = $("#rate"), out = $("#monthly");
    const fit = (i) => i.style.setProperty("--w", Math.max(2, i.value.length));
    const calc = () => {
      [dep, yrs, rate].forEach(fit);
      const loan = Math.max(PRICE - parse(dep.value), 0);
      const r = parse(rate.value) / 100 / 12;
      const n = parse(yrs.value) * 12;
      if (!n) { out.textContent = "R0"; return; }
      const m = r ? (loan * r) / (1 - Math.pow(1 + r, -n)) : loan / n;
      out.textContent = fmtR(Math.round(m));
    };
    [dep, yrs, rate].forEach((i) => {
      i.addEventListener("input", calc);
      i.addEventListener("focus", () => i.select());
    });
    dep.addEventListener("blur", () => { dep.value = fmtR(parse(dep.value)); calc(); });
    calc();
  }

  function init() {
    wireRooms();
    $("#tour").addEventListener("click", startTour);
    countdown();
    setInterval(countdown, 30000);
    bond();
  }
  return { init };
})();

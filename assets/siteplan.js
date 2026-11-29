/* Draws a development's site plan as SVG and makes open plots selectable.
   Used by the website (home page, development page) and the agent app (Development Hub).
   opts.theme: "light" (default) or "dark" (the development page's night hero).
   opts.draw: true draws the plan line by line on arrival (CSS in inner.css does the motion). */

window.SitePlan = function (container, plots, opts = {}) {
  const NS = "http://www.w3.org/2000/svg";
  const id = opts.id || "p";
  const C = opts.theme === "dark"
    ? {
        site: "#1F1F20", siteLine: "rgba(190,175,135,0.35)", road: "#2C2C2E", roadDash: "#3C3C3F",
        park: "#232A24", tree: "#33402F", club: "#1F1F20", clubLine: "rgba(190,175,135,0.45)",
        mark: "#A9A79F", hatchBg: "#262628", hatchLine: "#353538",
        open: "#1C1C1D", openLine: "#BEAF87", reserved: "#6E6447", reservedLine: "#BEAF87", soldLine: "#3A3A3D",
        selected: "#BEAF87",
      }
    : {
        site: "#FFFFFF", siteLine: "#CFCCC4", road: "#E3E1DB", roadDash: "#FFFFFF",
        park: "#E4ECE4", tree: "#C9D8C9", club: "#FFFFFF", clubLine: "#CFCCC4",
        mark: "#5C5B57", hatchBg: "#ECEAE4", hatchLine: "#CFCCC4",
        open: "#FFFFFF", openLine: "#7A6842", reserved: "#D9CCA8", reservedLine: "#BEAF87", soldLine: "#CFCCC4",
        selected: "#BEAF87",
      };

  const el = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };

  const svg = el("svg", { viewBox: "0 0 800 584", role: "group", "aria-label": opts.label || "Site plan" });
  const defs = el("defs", {}, svg);
  const hatch = el("pattern", { id: "hatch-" + id, width: 5, height: 5, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
  el("rect", { width: 5, height: 5, fill: C.hatchBg }, hatch);
  el("line", { x1: 0, y1: 0, x2: 0, y2: 5, stroke: C.hatchLine, "stroke-width": 2 }, hatch);

  // pathLength="1" lets CSS draw any outline with one dash value
  const line = { class: "site-line", pathLength: 1 };

  // Site boundary
  el("rect", { ...line, x: 20, y: 20, width: 760, height: 544, rx: 6, fill: C.site, stroke: C.siteLine, "stroke-width": 1.5 }, svg);

  // Loop road + entrance
  el("path", { d: "M0 290 H60", stroke: C.road, "stroke-width": 28, fill: "none" }, svg);
  el("rect", { x: 60, y: 122, width: 680, height: 318, rx: 22, fill: "none", stroke: C.road, "stroke-width": 26 }, svg);
  el("rect", { x: 60, y: 122, width: 680, height: 318, rx: 22, fill: "none", stroke: C.roadDash, "stroke-width": 1, "stroke-dasharray": "10 10" }, svg);

  // Park and clubhouse inside the loop
  el("rect", { x: 92, y: 318, width: 616, height: 92, rx: 4, fill: C.park }, svg);
  for (let i = 0; i < 14; i++) el("circle", { cx: 120 + i * 44, cy: 364 + (i % 2 ? 14 : -14), r: 9, fill: C.tree }, svg);
  el("rect", { ...line, x: 360, y: 340, width: 80, height: 48, rx: 3, fill: C.club, stroke: C.clubLine }, svg);
  const t1 = el("text", { x: 400, y: 368, "text-anchor": "middle", class: "map-label" }, svg); t1.textContent = "CLUBHOUSE";
  const t2 = el("text", { x: 34, y: 278, class: "map-label" }, svg); t2.textContent = "GATE";

  // North arrow + scale
  el("path", { d: "M752 52 l8 20 l-8 -5 l-8 5 z", fill: C.mark }, svg);
  const tn = el("text", { x: 752, y: 90, "text-anchor": "middle", class: "map-label" }, svg); tn.textContent = "N";
  el("path", { d: "M610 552 h100 M610 548 v8 M660 550 v4 M710 548 v8", stroke: C.mark, "stroke-width": 1.2, fill: "none" }, svg);
  const ts = el("text", { x: 716, y: 556, class: "map-label" }, svg); ts.textContent = "40 m";

  // Plot positions
  const pos = (n) => {
    const i = (n - 1) % 12;
    if (n <= 12) return { x: 76 + i * 54, y: 38, w: 50, h: 70 };         // outer top
    if (n <= 24) return { x: 92 + i * 51.5, y: 152, w: 48, h: 74 };       // inner row A
    if (n <= 36) return { x: 92 + i * 51.5, y: 230, w: 48, h: 74 };       // inner row B
    return { x: 76 + i * 54, y: 454, w: 50, h: 70 };                      // outer bottom
  };

  const fillFor = (p) => (p.status === "sold" ? `url(#hatch-${id})` : p.status === "reserved" ? C.reserved : C.open);
  const strokeFor = (p) => (p.status === "available" ? C.openLine : p.status === "reserved" ? C.reservedLine : C.soldLine);
  const canPick = (p) => p.status === "available" || opts.allPlotsSelectable;

  const nodes = new Map();
  let selected = null;

  function paint(node) {
    const { g, p } = node;
    const shape = g.querySelector(".plot-shape");
    shape.setAttribute("fill", selected === p.n ? C.selected : fillFor(p));
    shape.setAttribute("stroke", strokeFor(p));
    shape.setAttribute("stroke-width", p.status === "available" ? 1.5 : 1);
    g.classList.remove("is-available", "is-reserved", "is-sold");
    g.classList.add("is-" + p.status);
    g.classList.toggle("selected", selected === p.n);
    const statusWord = p.status === "available" ? "open" : p.status;
    g.setAttribute("aria-label", `Plot ${p.n}, ${p.beds} bedrooms, ${statusWord}`);
    if (canPick(p)) {
      g.setAttribute("tabindex", "0");
      g.setAttribute("role", "button");
    } else {
      g.removeAttribute("tabindex");
      g.removeAttribute("role");
    }
  }

  plots.forEach((p, i) => {
    const { x, y, w, h } = pos(p.n);
    const g = el("g", { class: "plot", "data-n": p.n, style: `--i:${i}` }, svg);
    el("rect", { class: "plot-shape", pathLength: 1, x, y, width: w, height: h, rx: 2 }, g);
    const lab = el("text", { class: "plot-label", x: x + w / 2, y: y + h / 2 + 4, "text-anchor": "middle" }, g);
    lab.textContent = p.n;
    g.addEventListener("click", () => canPick(p) && api.select(p.n));
    g.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && canPick(p)) { e.preventDefault(); api.select(p.n); }
    });
    const node = { g, p };
    nodes.set(p.n, node);
    paint(node);
  });

  container.appendChild(svg);
  if (opts.draw) container.classList.add("draw");

  const api = {
    select(n) {
      const prev = selected;
      selected = n;
      if (prev && nodes.get(prev)) paint(nodes.get(prev));
      const cur = nodes.get(n);
      if (!cur) return;
      paint(cur);
      opts.onSelect && opts.onSelect(cur.p);
    },
    setBeds(beds) {
      let count = 0;
      nodes.forEach(({ g, p }) => {
        const match = !beds || p.beds === beds;
        g.classList.toggle("dim", !match);
        if (match && p.status === "available") count++;
      });
      return count;
    },
    refresh(n, status) {
      const cur = nodes.get(n);
      if (!cur) return;
      cur.p.status = status;
      paint(cur);
    },
  };
  return api;
};

/* Odometer: rolls only the digits that change, up when the number grows */
window.rollNumber = function (el, value) {
  const prev = parseInt(el.dataset.v || el.textContent, 10) || 0;
  const s = String(value);
  const old = String(prev).padStart(s.length, " ");
  const dir = value >= prev ? "up" : "down";
  el.dataset.v = value;
  el.classList.add("odo");
  el.setAttribute("aria-label", s);
  el.innerHTML = "";
  [...s].forEach((d, i) => {
    const span = document.createElement("span");
    span.textContent = d;
    span.setAttribute("aria-hidden", "true");
    if (old[i] !== d && value !== prev) span.className = dir;
    el.appendChild(span);
  });
};

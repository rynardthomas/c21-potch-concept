/* Century 21 SA website concept — page behaviour */
window.Site = (function () {
  const { developments, fmtR, listing } = window.C21;
  const dev = developments[0];
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Plot changes made in the agent app (see assets/live.js) apply before anything is drawn
  if (window.C21Live) C21Live.apply(dev);

  let toastTimer;
  function toast(text) {
    const t = $("#toast");
    if (!t) return;
    t.textContent = text;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.hidden = true), 5000);
  }

  /* Keep a page in step with the sales office: when the agent app reserves or frees a plot,
     the plan, the homes-left count and anything else that listens (the 3D scene) update. */
  function followSalesOffice(plan, countEl, onChange) {
    if (!window.C21Live) return;
    C21Live.on((change) => {
      if (change.type === "reset") return location.reload();
      if (change.type !== "plot") return;
      const p = dev.plots.find((x) => x.n === change.n);
      if (!p || p.status === change.status) return;
      p.status = change.status;
      dev.left = dev.plots.filter((x) => x.status === "available").length;
      plan.refresh(p.n, p.status);
      const pressed = document.querySelector('.seg button[aria-pressed="true"]');
      const n = plan.setBeds(pressed ? Number(pressed.dataset.beds) : 0);
      if (countEl) rollNumber(countEl, n);
      window.dispatchEvent(new CustomEvent("c21:plot", { detail: { n: p.n, status: p.status } }));
      const pill = $("#live-pill");
      if (pill) { pill.classList.add("flash"); setTimeout(() => pill.classList.remove("flash"), 2400); }
      toast(p.status === "available"
        ? `Plot ${p.n} is open again. ${dev.left} homes left.`
        : `Plot ${p.n} was just reserved at the sales office. ${dev.left} homes left.`);
      if (onChange) onChange(p);
    });
  }

  function plotSummary(p) {
    return `${p.beds} bed · ${p.baths} bath · ${p.size} m² · ready ${p.ready}`;
  }

  // Bedroom filter shared by home and development page
  function wireFilter(plan, countEl) {
    document.querySelectorAll(".seg button").forEach((b) => {
      b.addEventListener("click", () => {
        document.querySelectorAll(".seg button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        const n = plan.setBeds(Number(b.dataset.beds));
        if (countEl) rollNumber(countEl, n);
      });
    });
  }

  function home() {
    // The home page story is De Leer now; the Mooirivier plot picker only runs if its plan is on the page
    if (!$("#plan")) { renderLedger(); return; }
    const pick = $("#pick");
    const left = $("#left");
    left.dataset.v = dev.left;
    const plan = SitePlan($("#plan"), dev.plots, {
      id: "home",
      label: "Site plan of Mooirivier Mews. Open plots can be selected.",
      onSelect(p) {
        pick.innerHTML = `
          <div class="pick-body">
            <div class="pick-title">Plot ${p.n} · ${p.name} <span class="tag available">Open</span></div>
            <div class="pick-meta">${fmtR(p.price)} · ${plotSummary(p)}</div>
          </div>
          <a class="btn btn-gold" href="development.html?plot=${p.n}#reserve">Reserve a viewing</a>`;
        $("#visit").href = `development.html?plot=${p.n}#reserve`;
      },
    });
    wireFilter(plan, left);
    rollNumber(left, dev.left);
    followSalesOffice(plan, left, renderLedger);
    renderLedger();
  }

  function renderLedger() {
    const rows = developments.map((d, i) => {
      const pct = Math.round((d.left / d.total) * 100); // bar shows what's still open
      const href = i === 0 ? "development.html" : "#";
      return `<tr class="row-link" data-href="${href}">
        <td><div class="dev-name"><a href="${href}">${d.name}</a></div><div class="dev-area">${d.area}</div></td>
        <td class="hide-sm">${d.kind}</td>
        <td><div class="left-bar"><span class="bar" aria-hidden="true"><i style="width:${pct}%"></i></span><span><b>${d.left}</b> of ${d.total}</span></div></td>
        <td class="right">${fmtR(d.from)}</td>
        <td class="right hide-sm">${d.ready}</td>
      </tr>`;
    });
    $("#ledger").innerHTML = rows.join("");
    document.querySelectorAll("tr.row-link").forEach((tr) =>
      tr.addEventListener("click", (e) => { if (e.target.tagName !== "A") location.href = tr.dataset.href; })
    );
  }


  /* Floor plans as small drawings, one per unit type, with how many of each are still open */
  const FP = {
    A: [["LIVING · KITCHEN", 10, 10, 100, 80], ["BATH", 10, 90, 50, 40], ["ENTRY", 60, 90, 50, 40], ["BED 1", 110, 10, 80, 60], ["BED 2", 110, 70, 80, 60]],
    B: [["LIVING · KITCHEN", 10, 10, 100, 80], ["BATH", 10, 90, 50, 40], ["ENTRY", 60, 90, 50, 40], ["BED 1", 110, 10, 80, 50], ["EN-SUITE", 110, 60, 80, 25], ["BED 2", 110, 85, 80, 45]],
    C: [["LIVING", 10, 10, 75, 70], ["KITCHEN", 85, 10, 45, 70], ["BATH", 10, 80, 40, 50], ["BED 3", 50, 80, 80, 50], ["BED 1", 130, 10, 60, 60], ["EN-SUITE", 130, 70, 60, 20], ["BED 2", 130, 90, 60, 40]],
  };
  function renderFloorPlans() {
    const box = $("#fp-grid");
    if (!box) return;
    box.innerHTML = Object.entries(C21.unitTypes).map(([k, t]) => {
      const open = dev.plots.filter((p) => p.type === k && p.status === "available").length;
      const all = dev.plots.filter((p) => p.type === k).length;
      const rooms = FP[k].map(([n, x, y, w, h]) =>
        `<rect class="inner" x="${x}" y="${y}" width="${w}" height="${h}"/><text x="${x + w / 2}" y="${y + h / 2 + 3}" text-anchor="middle">${n}</text>`).join("");
      return `<article class="fp">
        <div class="fp-top"><h3>${t.name}</h3><span class="tag ${open ? "available" : "sold"}">${open} of ${all} open</span></div>
        <svg viewBox="0 0 200 140" role="img" aria-label="Indicative floor plan, ${t.name}">${rooms}<rect x="10" y="10" width="180" height="120"/></svg>
        <div><div class="price">From ${fmtR(t.price)}</div><div class="meta">${t.beds} bed · ${t.baths} bath · ${t.size} m²</div></div>
      </article>`;
    }).join("");
  }

  function development() {
    const card = $("#unit");
    const sel = $("#plot-select");
    const left = $("#left");
    left.dataset.v = dev.left;

    // Reservation form options: open plots only
    sel.innerHTML = `<option value="">No preference</option>` +
      dev.plots.filter((p) => p.status === "available")
        .map((p) => `<option value="${p.n}">Plot ${p.n} · ${p.beds} bed · ${fmtR(p.price)}</option>`).join("");

    const planBox = $("#plan");
    const dark = planBox.classList.contains("dark");
    const plan = SitePlan(planBox, dev.plots, {
      id: "dev",
      theme: dark ? "dark" : "light",
      draw: dark, // the plan draws itself on the night opening
      label: "Site plan of Mooirivier Mews. Open plots can be selected.",
      onSelect(p) {
        card.innerHTML = `
          <div class="pick-body">
            <h3>Plot ${p.n} <span class="tag available">Open</span></h3>
            <div class="price">${fmtR(p.price)}</div>
            <dl class="kv">
              <dt>Unit</dt><dd>${p.name}</dd>
              <dt>Bedrooms</dt><dd>${p.beds}</dd>
              <dt>Bathrooms</dt><dd>${p.baths}</dd>
              <dt>Size</dt><dd>${p.size} m²</dd>
              <dt>Keys from</dt><dd>${p.ready}</dd>
            </dl>
            <a class="btn btn-gold" style="width:100%" href="#reserve" id="reserve-this">Reserve a viewing for plot ${p.n}</a>
          </div>`;
        sel.value = String(p.n);
      },
    });
    wireFilter(plan, left);
    rollNumber(left, dev.left);
    followSalesOffice(plan, left, (p) => {
      // Keep the reservation form honest: only open plots can be asked for
      const opt = sel.querySelector(`option[value="${p.n}"]`);
      if (p.status !== "available" && opt) opt.remove();
      renderFloorPlans();
    });

    renderFloorPlans();

    const params = new URLSearchParams(location.search);
    if (params.get("plot")) plan.select(Number(params.get("plot")));

    // Reservation form: validate on submit, keep what was typed
    const form = $("#reserve-form");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = form.name.value.trim();
      const phone = form.phone.value.replace(/[\s()-]/g, "");
      const err = $("#form-err");
      if (!name || !/^(\+27|0)\d{9}$/.test(phone)) {
        err.textContent = !name ? "Add your name so the agent knows who to ask for." : "Use a South African number, like 082 123 4567.";
        (!name ? form.name : form.phone).focus();
        return;
      }
      const btn = form.querySelector("button[type=submit]");
      btn.disabled = true;
      const t = setTimeout(() => (btn.textContent = "Sending…"), 300);
      setTimeout(() => {
        clearTimeout(t);
        const plot = sel.value ? `plot ${sel.value}` : "a home";
        // The request lands in the agent's Lead Desk (live in the concept, the database in production)
        if (window.C21Live) {
          C21Live.addLead({
            name,
            phone: form.phone.value.trim(),
            plot: sel.value ? Number(sel.value) : null,
            development: dev.name,
            when: form.when ? form.when.value : "",
          });
        }
        $("#reserve-box").innerHTML = `
          <div class="done-state pick-body">
            <h3><span class="tag ok">Request sent</span></h3>
            <p style="margin:0;font-size:18px">Thanks, ${esc(name.split(" ")[0])}. An agent from Century 21 Potchefstroom will WhatsApp ${esc(form.phone.value.trim())} to set a time to see ${plot}.</p>
            <p class="hint" style="margin:0">Nothing is reserved until you've seen the home and signed with the agent.</p>
          </div>`;
      }, 900);
    });
  }

  function listingPage() {
    const f = $("#calc");
    const out = $("#monthly");
    const parse = (v) => Number(String(v).replace(/[^\d.]/g, "")) || 0;
    const calc = () => {
      const price = parse(f.price.value);
      const dep = parse(f.deposit.value);
      const rate = parse(f.rate.value) / 100 / 12;
      const n = parse(f.years.value) * 12;
      const loan = Math.max(price - dep, 0);
      const m = rate ? (loan * rate) / (1 - Math.pow(1 + rate, -n)) : loan / n;
      out.textContent = n ? fmtR(Math.round(m)) : "R0";
    };
    f.addEventListener("input", calc);
    f.price.addEventListener("blur", () => (f.price.value = fmtR(parse(f.price.value))));
    f.deposit.addEventListener("blur", () => (f.deposit.value = fmtR(parse(f.deposit.value))));
    calc();
  }

  return { home, development, listing: listingPage };
})();

/* Century 21 Potchefstroom website: the office's listings on every page.
 *
 * Listings come from assets/listings.js (the office's data) with every change from the agent app
 * applied through assets/live.js: price changes, under offer / sold, show days and new listings.
 * Every form on the website sends its request to the app's Lead Desk the same way.
 */
window.Office = (function () {
  const L = window.C21Listings;
  const live = window.C21Live || null;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtR = (n) => "R" + Math.round(n).toLocaleString("en-ZA").replace(/\s| /g, ",");
  const TYPES = ["House", "Apartment", "Townhouse", "Vacant Land", "Farm", "Commercial", "Industrial"];
  const PRICES = [100000, 150000, 200000, 250000, 300000, 350000, 400000, 450000, 500000, 600000, 700000, 800000, 900000, 1000000, 1250000, 1500000, 1750000, 2000000, 2500000, 3000000, 3500000, 4000000, 4500000, 5000000, 6000000, 7000000, 8000000, 9000000, 10000000, 15000000];

  /** All listings as the website should show them right now */
  function homes() {
    const list = live ? live.listings(L.homes) : L.homes.slice();
    return list.map(decorate);
  }
  function decorate(h) {
    if (h._d) return h;
    const IMG = L.IMG;
    const what = h.type === "Apartment" ? "Apartment / Flat" : h.type;
    return {
      ...h,
      _d: true,
      title: h.title || `${h.beds} Bedroom ${what} ${h.kind === "rent" ? "To Rent" : "For Sale"} in ${h.suburb}`,
      photoUrls: h.photoUrls || (h.photos || []).map((p) => IMG(p)),
      thumbUrl: h.thumbUrl || (h.photos && h.photos[0] ? IMG(h.photos[0], "Crop600x400") : ""),
      art: h.art || 1 + (String(h.key).length % 4),
    };
  }
  const byKey = (key) => homes().find((h) => h.key === key);

  function priceLabel(h) {
    return h.kind === "rent" ? `${fmtR(h.price)} pm` : fmtR(h.price);
  }
  function sizeLabel(h) {
    if (h.floor && h.erf && h.floor !== h.erf) return `${h.floor.toLocaleString("en-ZA")} m² · erf ${h.erf.toLocaleString("en-ZA")} m²`;
    const m = h.floor || h.erf;
    return m ? `${m.toLocaleString("en-ZA").replace(/\s| /g, ",")} m²` : "";
  }
  function statusTag(h) {
    if (h.status === "sold") return `<span class="tag sold">Sold</span>`;
    if (h.status === "offer") return `<span class="tag reserved">Under offer</span>`;
    if (h.onShow) return `<span class="tag brass">On show ${esc(showLabel(h.onShow))}</span>`;
    if (h.fromApp) return `<span class="tag brass">New</span>`;
    if (h.badge) return `<span class="tag">${esc(h.badge)}</span>`;
    return "";
  }

  /* Show days: { date: "2026-12-06", start: 14, end: 16 } */
  const hh = (h) => String(Math.floor(h)).padStart(2, "0") + ":" + String(Math.round((h % 1) * 60)).padStart(2, "0");
  function showDate(s) { const d = new Date(s.date + "T00:00:00"); return d; }
  function showLabel(s) {
    const d = showDate(s);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const day = d.getTime() === today.getTime() ? "today" : d.toLocaleDateString("en-ZA", { weekday: "short" }) + " " + d.getDate() + " " + d.toLocaleDateString("en-ZA", { month: "short" });
    return `${day} ${hh(s.start)}–${hh(s.end)}`;
  }

  function card(h) {
    const pic = h.thumbUrl
      ? `<img src="${esc(h.thumbUrl)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">`
      : "";
    const rooms = [h.beds && `${h.beds} bed`, h.baths && `${h.baths} bath`, h.parking && `${h.parking} parking`].filter(Boolean).join(" · ");
    return `<article class="home-card${h.status === "sold" ? " done" : ""}" data-key="${esc(h.key)}">
      <a class="pic" href="listing.html?key=${encodeURIComponent(h.key)}" tabindex="-1" aria-hidden="true"><span class="art art-${h.art}"></span>${pic}${statusTag(h)}<span class="ref">${esc(h.suburb)}</span></a>
      <div class="body">
        <div class="price">${priceLabel(h)}</div>
        <h3><a href="listing.html?key=${encodeURIComponent(h.key)}">${esc(h.title)}</a></h3>
        <div class="meta">${rooms}${sizeLabel(h) ? " · " + sizeLabel(h) : ""}</div>
      </div>
    </article>`;
  }

  /* ---------- Requests to the office (all land in the app's Lead Desk) ---------- */
  const phoneOk = (v) => /^(\+27|0)\d{9}$/.test(String(v).replace(/[\s()-]/g, ""));
  const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v).trim());
  function send(lead) {
    if (live) return live.addLead(lead);
    return lead;
  }

  /** Wire a form: validate on submit, keep what was typed, show a pending state, then a done state */
  function wireForm(form, { fields, build, done, errEl }) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      for (const [name, test, msg] of fields) {
        const el = form.elements[name];
        if (!test(el.value)) { errEl.textContent = msg; el.focus(); return; }
      }
      errEl.textContent = "";
      const btn = form.querySelector("[type=submit]");
      btn.disabled = true;
      const t = setTimeout(() => (btn.textContent = "Sending…"), 300);
      setTimeout(() => {
        clearTimeout(t);
        const lead = send(build(form));
        done(form, lead);
        const box = form.parentElement || form;
        if (!box.querySelector(".concept-note")) {
          const n = document.createElement("p");
          n.className = "concept-note muted";
          n.style.cssText = "font-size:13px;margin:10px 0 0;opacity:.8";
          n.textContent = "Concept demo: this went to the demo office app in this browser only. Nothing was sent to Century 21.";
          box.appendChild(n);
        }
      }, 700);
    });
  }

  /* ---------- Search form (same filters as the office's current site) ---------- */
  function searchForm(opts = {}) {
    const p = new URLSearchParams(location.search);
    const kind = opts.kind || p.get("kind") || "sale";
    const sel = (v, cur) => (String(v) === String(cur) ? " selected" : "");
    const priceOpts = (cur) => `<option value="">Any</option>` + PRICES.map((v) => `<option value="${v}"${sel(v, cur)}>${fmtR(v)}</option>`).join("");
    return `<form class="finder" action="property.html" method="get" role="search">
      <input type="hidden" name="kind" value="${kind}">
      <label><span>Type</span><select class="field" name="type"><option value="">Any</option>${TYPES.map((t) => `<option${sel(t, p.get("type"))}>${t}</option>`).join("")}</select></label>
      <label><span>Suburb</span><select class="field" name="suburb"><option value="">Anywhere</option>${suburbs().map((s) => `<option${sel(s, p.get("suburb"))}>${esc(s)}</option>`).join("")}</select></label>
      <label><span>Min price</span><select class="field" name="min">${priceOpts(p.get("min"))}</select></label>
      <label><span>Max price</span><select class="field" name="max">${priceOpts(p.get("max"))}</select></label>
      <label><span>Beds</span><select class="field" name="beds"><option value="">Any</option>${[1, 2, 3, 4, 5].map((b) => `<option value="${b}"${sel(b, p.get("beds"))}>${b}+</option>`).join("")}</select></label>
      <button class="btn btn-gold" type="submit">Search</button>
    </form>`;
  }
  function suburbs() {
    return [...new Set(homes().map((h) => h.suburb))].sort();
  }

  /* ---------- Header and footer, the same on every page ---------- */
  function header(current) {
    const links = [["index.html", "Home", "home"], ["property.html?kind=sale", "For Sale", "sale"], ["property.html?kind=rent", "To Rent", "rent"], ["on-show.html", "On Show", "show"], ["index.html#de-leer", "De Leer", "deleer"], ["office.html", "About Us", "about"], ["office.html#contact", "Contact", "contact"]];
    return `<div class="concept-bar"><div class="wrap"><span><b>Concept only</b>: a redesign idea by arise productions, not the official Century 21 Potchefstroom website. Forms send nothing.</span><span>${L.fromExport ? "Listings from the office export" : `First ${L.homes.length} real listings from century21potch.co.za · ${L.OFFICE.totals.sale} for sale load with the office export`}</span></div></div>
    <header class="site-header on-dark" id="header">
      <div class="wrap">
        <a class="logo" href="index.html" aria-label="Century 21 Potchefstroom home"><span class="word">CENTURY 21</span><span class="sub">Potchefstroom</span></a>
        <nav class="nav" aria-label="Main">${links.map(([h, t, k]) => `<a href="${h}"${k === current ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</nav>
        <div class="header-end"><a class="btn btn-quiet" href="office.html#value">Sell with us</a><button class="btn btn-quiet menu-btn" type="button" aria-label="Open menu" aria-expanded="false">Menu</button></div>
      </div>
      <nav class="mobile-nav" id="mobile-nav" aria-label="Main" hidden>${links.map(([h, t]) => `<a href="${h}">${t}</a>`).join("")}<a href="office.html#value">Sell with us</a></nav>
    </header>`;
  }
  function footer() {
    return `<footer class="site-footer">
      <div class="wrap">
        <div class="foot-grid">
          <div><h4>Century 21 Potchefstroom</h4><ul><li><a href="tel:${L.OFFICE.telHref}">Tel ${L.OFFICE.tel}</a></li><li><a href="office.html#contact">Send us a message</a></li><li><a href="office.html#alerts">Email alerts</a></li></ul></div>
          <div><h4>Property</h4><ul><li><a href="property.html?kind=sale">For sale</a></li><li><a href="property.html?kind=rent">To rent</a></li><li><a href="on-show.html">On show</a></li><li><a href="index.html#de-leer">De Leer</a></li></ul></div>
          <div><h4>The office</h4><ul><li><a href="office.html">About us</a></li><li><a href="office.html#team">Meet the team</a></li><li><a href="${L.OFFICE.site}" target="_blank" rel="noopener">Current website</a></li></ul></div>
        </div>
        <div class="foot-note"><span>Concept prepared for Century 21 Potchefstroom by arise productions.</span><span>Street map © OpenStreetMap contributors.</span></div>
      </div>
    </footer>`;
  }
  function mountChrome(current) {
    const top = document.getElementById("chrome-top");
    const bottom = document.getElementById("chrome-bottom");
    if (top) top.outerHTML = header(current);
    if (bottom) bottom.outerHTML = footer();
    const btn = document.querySelector(".menu-btn");
    const nav = document.getElementById("mobile-nav");
    if (btn && nav) btn.addEventListener("click", () => {
      const open = nav.hidden;
      nav.hidden = !open;
      btn.setAttribute("aria-expanded", String(open));
      btn.textContent = open ? "Close" : "Menu";
    });
  }

  /* When the agent app changes a listing, pages that show listings redraw */
  function onChange(fn) {
    if (!live) return;
    live.on((c) => {
      if (c.type === "reset") return location.reload();
      if (c.type === "listing") fn(c);
    });
  }

  return { L, homes, byKey, card, priceLabel, sizeLabel, statusTag, showLabel, hh, fmtR, esc, send, wireForm, phoneOk, emailOk, searchForm, suburbs, mountChrome, onChange, TYPES };
})();

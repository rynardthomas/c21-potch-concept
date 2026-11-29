/* Century 21 Potchefstroom: one listing, drawn from the office's data (listing.html?key=…).
   Gallery, the property overview, a live show-day countdown, the bond as one sentence,
   and an enquiry form that lands in the agent app's Lead Desk. */
window.ListingPage = (function () {
  const O = window.Office;
  const { esc, fmtR, priceLabel, sizeLabel, statusTag, showLabel, hh, L } = O;
  const $ = (s, r = document) => r.querySelector(s);
  const key = new URLSearchParams(location.search).get("key");
  let h = null;
  let idx = 0;

  function render() {
    h = O.byKey(key) || O.homes()[0];
    document.title = `${h.title} | ${fmtR(h.price)} | Century 21 Potchefstroom (concept)`;
    const kindLink = `property.html?kind=${h.kind}`;
    $("#lp-crumbs").innerHTML = `<a href="${kindLink}">${h.kind === "rent" ? "To rent" : "For sale"}</a> / ${esc(h.town)} / <a href="${kindLink}&suburb=${encodeURIComponent(h.suburb)}">${esc(h.suburb)}</a>${h.id ? ` · <span class="mono">${esc(h.id)}</span>` : ""}`;
    $("#lp-title").textContent = h.title;
    $("#lp-sub").textContent = `${h.town}, ${h.suburb}`;
    $("#lp-price").textContent = priceLabel(h);
    $("#lp-rooms").textContent = [h.beds && `${h.beds} bed`, h.baths && `${h.baths} bath`, h.parking && `${h.parking} parking`].filter(Boolean).join(" · ");
    $("#lp-tags").innerHTML = statusTag(h) + `<span class="countdown" id="countdown" aria-live="polite"></span>`;
    countdown();

    // Gallery
    const photos = h.photoUrls || [];
    idx = Math.min(idx, Math.max(0, photos.length - 1));
    $("#gal").innerHTML = photos.length
      ? `<img class="main" id="gal-img" src="${esc(photos[idx])}" alt="Photo ${idx + 1} of ${photos.length}: ${esc(h.title)}">
         <button class="nav-btn prev" type="button" aria-label="Previous photo">‹</button>
         <button class="nav-btn next" type="button" aria-label="Next photo">›</button>
         <span class="tag dark count" id="gal-count">${idx + 1} of ${photos.length}</span>`
      : `<span class="art art-${h.art}"></span><div class="none"><div>Photos load with the office export.${h.id ? `<br><a href="${esc(h.sourceUrl)}" target="_blank" rel="noopener">See this home's photos on the current site</a>` : ""}</div></div>`;
    $("#thumbs").innerHTML = photos.map((u, i) => `<button type="button" data-i="${i}" aria-label="Photo ${i + 1}"${i === idx ? ' aria-current="true"' : ""}><img src="${esc(u)}" alt="" loading="lazy"></button>`).join("");
    if (photos.length) {
      const go = (n) => { idx = (n + photos.length) % photos.length; showPhoto(photos); };
      $(".prev").addEventListener("click", () => go(idx - 1));
      $(".next").addEventListener("click", () => go(idx + 1));
      $("#thumbs").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => go(Number(b.dataset.i))));
      $("#gal").addEventListener("keydown", (e) => { if (e.key === "ArrowRight") go(idx + 1); if (e.key === "ArrowLeft") go(idx - 1); });
    }

    // Property overview: the same rows as the office's current listing pages
    const rows = [
      ["Listing number", h.id || "In the export"],
      ["Type of property", h.type === "Apartment" ? "Apartment / Flat" : h.type],
      ["Bedrooms", h.beds], ["Bathrooms", h.baths], ["Parking", h.parking],
      ["Floor area", h.floor ? `${h.floor.toLocaleString("en-ZA")} m²` : ""],
      ["Erf size", h.erf && h.erf !== h.floor ? `${h.erf.toLocaleString("en-ZA")} m²` : ""],
      ["Price per m²", h.floor && h.kind === "sale" ? fmtR(h.price / h.floor) : ""],
      ["Levies", h.levy ? fmtR(h.levy) : ""], ["Rates and taxes", h.rates ? fmtR(h.rates) : ""],
      ["Pets allowed", h.pets || ""],
    ].filter(([, v]) => v !== "" && v != null && v !== 0);
    $("#overview").innerHTML = `<h2>Property overview</h2><dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`;

    $("#lp-heading").textContent = h.heading ? h.heading.charAt(0).toUpperCase() + h.heading.slice(1) : "About this home";
    $("#lp-desc").innerHTML = `<p>${esc(h.desc || "")}</p>`;
    $("#lp-features").innerHTML = (h.features || []).map((x) => `<li>${esc(x)}</li>`).join("");
    $("#lp-src").innerHTML = h.id && !h.fromApp
      ? `From Century 21 Potchefstroom's current website, listing ${esc(h.id)}. <a href="${esc(h.sourceUrl)}" target="_blank" rel="noopener">Open it there</a>.`
      : h.fromApp ? "Published from the agent app." : "";

    if (h.kind === "sale") bond(); else $("#lp-bond").innerHTML = "";
    enquire();
  }

  function showPhoto(photos) {
    const img = $("#gal-img");
    img.style.opacity = "0";
    setTimeout(() => { img.src = photos[idx]; img.alt = `Photo ${idx + 1} of ${photos.length}: ${h.title}`; img.style.opacity = "1"; }, 120);
    $("#gal-count").textContent = `${idx + 1} of ${photos.length}`;
    $("#thumbs").querySelectorAll("button").forEach((b) => b.toggleAttribute("aria-current", Number(b.dataset.i) === idx));
  }

  /* ---------- Show-day countdown (set by the agent in the app) ---------- */
  function countdown() {
    const el = $("#countdown");
    if (!el) return;
    if (!h.onShow || h.status === "sold") { el.innerHTML = ""; return; }
    const d = new Date(h.onShow.date + "T00:00:00");
    const start = new Date(d); start.setHours(Math.floor(h.onShow.start), (h.onShow.start % 1) * 60, 0, 0);
    const end = new Date(d); end.setHours(Math.floor(h.onShow.end), (h.onShow.end % 1) * 60, 0, 0);
    const now = new Date();
    if (now >= end) { el.textContent = "Show day is over"; return; }
    if (now >= start) { el.innerHTML = `<span class="now-dot" aria-hidden="true"></span><b>Open now</b> until ${hh(h.onShow.end)}`; return; }
    const mins = Math.round((start - now) / 60000);
    const dd = Math.floor(mins / 1440), hr = Math.floor((mins % 1440) / 60), m = mins % 60;
    el.innerHTML = `Doors open in <b>${dd > 0 ? `${dd} ${dd === 1 ? "day" : "days"} ${hr}h` : hr > 0 ? `${hr}h ${String(m).padStart(2, "0")}m` : `${m} min`}</b>`;
  }

  /* ---------- The bond, as one sentence ---------- */
  function bond() {
    const dep0 = Math.round(h.price * 0.1 / 1000) * 1000;
    $("#lp-bond").innerHTML = `<h2 class="h" style="margin-top:var(--s7)">What it costs each month</h2>
      <p class="bond-line" style="font-size:clamp(24px,2.4vw,34px)">With <input id="dep" aria-label="Deposit" inputmode="numeric" value="${fmtR(dep0)}"> down over
      <input id="yrs" aria-label="Years" inputmode="numeric" value="20"> years at <input id="rate" aria-label="Interest rate in percent" inputmode="decimal" value="10.5">%,
      this home costs about <span class="answer" id="monthly"></span> a month${h.levy || h.rates ? `, plus ${fmtR((h.levy || 0) + (h.rates || 0))} in levies and rates` : ""}.</p>
      <p class="hint">An estimate on ${fmtR(h.price)}. Tap the underlined numbers to change them, and use the rate your bank offers you.</p>`;
    const parse = (v) => Number(String(v).replace(/[^\d.]/g, "")) || 0;
    const dep = $("#dep"), yrs = $("#yrs"), rate = $("#rate"), out = $("#monthly");
    const calc = () => {
      [dep, yrs, rate].forEach((i) => i.style.setProperty("--w", Math.max(2, i.value.length)));
      const loan = Math.max(h.price - parse(dep.value), 0);
      const r = parse(rate.value) / 100 / 12, n = parse(yrs.value) * 12;
      out.textContent = n ? fmtR(r ? (loan * r) / (1 - Math.pow(1 + r, -n)) : loan / n) : "R0";
    };
    [dep, yrs, rate].forEach((i) => { i.addEventListener("input", calc); i.addEventListener("focus", () => i.select()); });
    dep.addEventListener("blur", () => { dep.value = fmtR(parse(dep.value)); calc(); });
    calc();
  }

  /* ---------- Enquiry: lands in the agent app's Lead Desk ---------- */
  function enquire() {
    const agent = h.agent && L.AGENTS[h.agent];
    const who = agent ? agent.name : "Century 21 Potchefstroom";
    $("#enquire").innerHTML = `
      <div class="agent">
        ${agent ? `<img class="agent-photo" src="${esc(agent.photo)}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'avatar',textContent:'${agent.name.split(" ").map((x) => x[0]).join("")}'}))">` : `<div class="avatar" aria-hidden="true">21</div>`}
        <div><div class="a-name">${esc(who)}</div><div class="a-meta">${agent ? esc(agent.role) : `Tel ${L.OFFICE.tel}`}</div></div>
      </div>
      ${h.status === "sold" ? `<p style="margin:var(--s4) 0 0">This home is sold. <a href="property.html?kind=${h.kind}&suburb=${encodeURIComponent(h.suburb)}">See others in ${esc(h.suburb)}</a>.</p>` : `
      <form id="enq" novalidate>
        <label>Your name<input class="field" name="name" autocomplete="name"></label>
        <label>Cellphone<input class="field" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="082 123 4567"></label>
        <label>Message<textarea class="field" name="message">Please send me more information about this ${h.type.toLowerCase()} in ${esc(h.suburb)}${h.id ? ` (${esc(h.id)})` : ""}.</textarea></label>
        <p class="err-msg" id="enq-err" role="alert" style="margin:0"></p>
        <button class="btn btn-primary" type="submit">Contact ${esc(agent ? agent.name.split(" ")[0] : "the office")}</button>
        ${h.onShow ? `<a class="btn btn-quiet" href="on-show.html?add=${encodeURIComponent(h.key)}">Add to my Sunday</a>` : ""}
      </form>`}`;
    const form = $("#enq");
    if (!form) return;
    O.wireForm(form, {
      errEl: $("#enq-err"),
      fields: [["name", (v) => v.trim(), "Add your name so the agent knows who to ask for."], ["phone", O.phoneOk, "Use a South African number, like 082 123 4567."]],
      build: (f) => ({ topic: "enquiry", name: f.name.value.trim(), phone: f.phone.value.trim(), message: f.message.value.trim(), listing: h.key, development: h.title, price: h.price, agent: h.agent || "" }),
      done: (f) => {
        $("#enquire").insertAdjacentHTML("beforeend", "");
        f.outerHTML = `<div class="done-state pick-body" style="margin-top:var(--s4)"><h3><span class="tag ok">Sent</span></h3><p style="margin:0">Thanks, ${esc(f.name.value.trim().split(" ")[0])}. ${esc(agent ? agent.name : "An agent")} will contact you on ${esc(f.phone.value.trim())}.</p></div>`;
      },
    });
  }

  function init() {
    render();
    setInterval(countdown, 30000);
    // Price, status or show day changed in the agent app: redraw, keep the photo
    O.onChange((c) => { if (c.key === (h && h.key)) render(); });
  }
  return { init };
})();

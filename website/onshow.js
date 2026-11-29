/* Century 21 SA concept: the Buy page as a Sunday timetable.
 *
 * Every home on show this Sunday sits in its start-time slot. Tick the ones you like and
 * "Your Sunday" puts them in order: you arrive at each when it opens (or 15 minutes after
 * the last one), stay half an hour, and we warn you if you'd get there after it closes.
 * Booking sends one viewing request per home to the agents (the Lead Desk in the agent app).
 */
window.OnShow = (function () {
  const { showDay, dayLabel, hh } = window.C21;
  const { fmtR } = window.Office;
  // The office's homes with a show day on the coming show day, as set by agents in the app
  const day0 = showDay();
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const homes = window.Office.homes()
    .filter((h) => h.onShow && h.onShow.date === iso(day0) && h.status !== "sold")
    .map((h) => ({ ...h, ref: h.key, show: [h.onShow.start, h.onShow.end], page: `listing.html?key=${encodeURIComponent(h.key)}` }));
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const DAY_START = 13, DAY_END = 18;   // the ruler
  const STAY = 0.5, DRIVE = 0.25;       // half an hour per home, 15 minutes between homes
  const picked = new Set();
  let mode = "show", beds = 0, query = "";

  const day = showDay();
  const now = new Date();
  const isToday = day.toDateString() === now.toDateString();
  const nowH = isToday ? now.getHours() + now.getMinutes() / 60 : -1;

  const onShow = homes.filter((h) => h.show);
  const isDone = (h) => h.show && nowH >= h.show[1];
  const isOpen = (h) => h.show && nowH >= h.show[0] && nowH < h.show[1];
  const matches = (h) =>
    (!beds || h.beds >= beds) &&
    (!query || (h.suburb + " " + h.ref + " " + h.title).toLowerCase().includes(query));

  function showTag(h) {
    if (!h.show) return `<span class="tag">Private viewing</span>`;
    if (isDone(h)) return `<span class="tag">Shown today</span>`;
    if (isOpen(h)) return `<span class="tag brass">Open now · until ${hh(h.show[1])}</span>`;
    return `<span class="tag ${isToday ? "brass" : ""}">On show ${hh(h.show[0])}–${hh(h.show[1])}</span>`;
  }

  /* ---------- Hero: the afternoon at a glance ---------- */
  function renderDay() {
    const span = DAY_END - DAY_START;
    $("#day-rows").innerHTML = onShow.map((h) => {
      const left = ((h.show[0] - DAY_START) / span) * 100;
      const width = ((h.show[1] - h.show[0]) / span) * 100;
      const cls = [picked.has(h.ref) ? "picked" : "", isDone(h) ? "done" : ""].join(" ");
      return `<button type="button" class="day-bar ${cls}" data-ref="${h.ref}" style="margin-left:${left}%;width:${width}%"
        aria-pressed="${picked.has(h.ref)}" ${isDone(h) ? "disabled" : ""}
        aria-label="${esc(h.title)}, on show ${hh(h.show[0])} to ${hh(h.show[1])}, ${fmtR(h.price)}">
        <span class="mono">${hh(h.show[0])}</span><span class="name">${esc(h.suburb)}</span><span class="sub" style="color:inherit;opacity:.7">· ${fmtR(h.price)}</span></button>`;
    }).join("") + (nowH >= DAY_START && nowH <= DAY_END
      ? `<div class="day-now" style="left:${((nowH - DAY_START) / span) * 100}%"><span>Now ${hh(nowH)}</span></div>` : "");
    $$(".day-bar").forEach((b) => b.addEventListener("click", () => toggle(b.dataset.ref)));
  }

  /* ---------- Timetable ---------- */
  function card(h) {
    const done = isDone(h);
    const on = picked.has(h.ref);
    const href = h.page || "#";
    const rooms = h.beds ? `${h.beds} bed · ${h.baths} bath` : "";
    return `<article class="home-card ${on ? "picked" : ""} ${done ? "done" : ""}" data-ref="${h.ref}">
      <a class="pic" href="${href}" tabindex="-1" aria-hidden="true"><span class="art art-${h.art}"></span>${h.thumbUrl ? `<img src="${esc(h.thumbUrl)}" alt="" loading="lazy" onerror="this.remove()">` : ""}${showTag(h)}<span class="ref">${esc(h.suburb)}</span></a>
      <div class="body">
        <div class="price">${fmtR(h.price)}</div>
        <h3><a href="${href}">${esc(h.title)}</a></h3>
        <div class="meta">${rooms}</div>
        ${h.show ? `<button type="button" class="btn btn-quiet add" data-ref="${h.ref}" aria-pressed="${on}" ${done ? "disabled" : ""}>${on ? "On your Sunday" : "Add to my Sunday"}</button>` : ""}
      </div>
    </article>`;
  }

  function renderTable() {
    const box = $("#timetable");
    if (mode === "all") {
      const list = homes.filter(matches);
      box.innerHTML = list.length
        ? `<div class="slot"><div class="slot-time"><b>${list.length}</b><span>homes for sale</span></div><div class="slot-homes">${list.map(card).join("")}</div></div>`
        : `<p class="empty-slot">No homes match. Try fewer bedrooms or another suburb.</p>`;
    } else {
      const starts = [...new Set(onShow.map((h) => h.show[0]))].sort((a, b) => a - b);
      const html = starts.map((s) => {
        const list = onShow.filter((h) => h.show[0] === s && matches(h));
        if (!list.length) return "";
        const over = list.every(isDone);
        return `<div class="slot ${over ? "over" : ""}">
          <div class="slot-time"><b>${hh(s)}</b><span>${over ? "shown today" : `${list.length} ${list.length === 1 ? "home opens" : "homes open"}`}</span></div>
          <div class="slot-homes">${list.map(card).join("")}</div>
        </div>`;
      }).join("");
      box.innerHTML = html || `<p class="empty-slot">No homes on show match. Try fewer bedrooms, or see all homes.</p>`;
    }
    $$(".add", box).forEach((b) => b.addEventListener("click", () => toggle(b.dataset.ref)));
  }

  /* ---------- Your Sunday ---------- */
  function plan() {
    const list = onShow.filter((h) => picked.has(h.ref)).sort((a, b) => a.show[0] - b.show[0] || a.show[1] - b.show[1]);
    let t = Math.max(nowH, 0);
    let prevEnd = -Infinity;
    return list.map((h) => {
      const arrive = Math.max(h.show[0], prevEnd + DRIVE, t);
      prevEnd = arrive + STAY;
      return { h, arrive, late: arrive + STAY > h.show[1] };
    });
  }

  function renderRoute() {
    const route = $("#route");
    const steps = plan();
    route.hidden = steps.length === 0;
    if (!steps.length) return;
    $("#r-title").innerHTML = `Your Sunday<span>${steps.length} ${steps.length === 1 ? "home" : "homes"} · ${dayLabel(day)}</span>`;
    $("#r-list").innerHTML = steps.map((s) =>
      `<li class="${s.late ? "late" : ""}"><span class="mono">${hh(s.arrive)}</span>${esc(s.h.suburb)}</li>`).join("");
    const late = steps.find((s) => s.late);
    $("#r-warn").textContent = late
      ? `You'd reach ${late.h.suburb} at ${hh(late.arrive)}, too close to when it closes at ${hh(late.h.show[1])}. Drop a home or swap one for a later show.`
      : "";
  }

  function toggle(ref) {
    const h = homes.find((x) => x.ref === ref);
    if (!h || !h.show || isDone(h)) return;
    picked.has(ref) ? picked.delete(ref) : picked.add(ref);
    // Update in place so nothing jumps
    $$(`.day-bar[data-ref="${ref}"]`).forEach((b) => { b.classList.toggle("picked", picked.has(ref)); b.setAttribute("aria-pressed", picked.has(ref)); });
    $$(`.home-card[data-ref="${ref}"]`).forEach((c) => c.classList.toggle("picked", picked.has(ref)));
    $$(`.add[data-ref="${ref}"]`).forEach((b) => { b.setAttribute("aria-pressed", picked.has(ref)); b.textContent = picked.has(ref) ? "On your Sunday" : "Add to my Sunday"; });
    renderRoute();
  }

  /* ---------- Booking sheet ---------- */
  let lastFocus = null;
  function openSheet() {
    const steps = plan();
    lastFocus = document.activeElement;
    $("#sheet-body").innerHTML = `
      <h2 id="sheet-title">Book ${steps.length === 1 ? "this viewing" : `these ${steps.length} viewings`}</h2>
      <p class="muted" style="margin:0">Each agent gets your name and the time you'll arrive, so someone is at the door.</p>
      <ol class="plan-list">${steps.map((s) => `<li><span class="mono">${hh(s.arrive)}</span><span>${esc(s.h.title)}</span></li>`).join("")}</ol>
      <form id="book" novalidate>
        <label>Your name<input class="field" name="name" autocomplete="name"></label>
        <label>Cellphone<input class="field" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="082 123 4567"></label>
        <p class="err-msg" id="book-err" role="alert" style="margin:0"></p>
        <div class="row-btns"><button class="btn btn-primary" type="submit">Send to the agents</button><button class="btn btn-quiet" type="button" data-close>Not yet</button></div>
      </form>`;
    $("#sheet").hidden = false;
    $("#sheet-back").hidden = false;
    setTimeout(() => $("#book [name=name]").focus(), 50);
    $("[data-close]", $("#sheet")).addEventListener("click", closeSheet);
    $("#book").addEventListener("submit", (e) => {
      e.preventDefault();
      const f = e.target;
      const name = f.name.value.trim();
      const phone = f.phone.value.replace(/[\s()-]/g, "");
      if (!name || !/^(\+27|0)\d{9}$/.test(phone)) {
        $("#book-err").textContent = !name ? "Add your name so the agents know who to expect." : "Use a South African number, like 082 123 4567.";
        (!name ? f.name : f.phone).focus();
        return;
      }
      const btn = f.querySelector("[type=submit]");
      btn.disabled = true;
      const t = setTimeout(() => (btn.textContent = "Sending…"), 300);
      setTimeout(() => {
        clearTimeout(t);
        steps.forEach((s) => window.C21Live && C21Live.addLead({
          topic: "showday", name, phone: f.phone.value.trim(), plot: null, listing: s.h.key,
          development: s.h.title, when: `${dayLabel(day)} ${hh(s.arrive)}`,
        }));
        $("#sheet-body").innerHTML = `
          <h2 id="sheet-title"><span class="tag ok">Booked</span></h2>
          <p style="font-size:18px;margin:var(--s3) 0 var(--s5)">Thanks, ${esc(name.split(" ")[0])}. ${steps.length === 1 ? "The agent knows" : `All ${steps.length} agents know`} you're coming. They'll WhatsApp ${esc(f.phone.value.trim())} with the address on Sunday morning.</p>
          <button class="btn btn-primary" type="button" data-close>Done</button>`;
        $("[data-close]", $("#sheet")).addEventListener("click", closeSheet);
        $("[data-close]", $("#sheet")).focus();
      }, 900);
    });
  }
  function closeSheet() {
    $("#sheet").hidden = true;
    $("#sheet-back").hidden = true;
    if (lastFocus) lastFocus.focus();
  }

  function init() {
    const n = onShow.filter((h) => !isDone(h)).length;
    $("#show-count").textContent = isToday && n < onShow.length ? n : onShow.length;
    $("#buy-when").textContent = isToday ? (n < onShow.length ? "this afternoon still." : "today.") : "this Sunday.";
    if (isToday && n === 0) $("#buy-title").innerHTML = `Today's show day is done. <span class="gold">Next one is Sunday.</span>`;
    $("#buy-kicker").textContent = `Show day · Potchefstroom · ${dayLabel(day)}`;

    const params = new URLSearchParams(location.search);
    if (params.get("add")) { const h = homes.find((x) => x.key === params.get("add")); if (h && h.show && !isDone(h)) picked.add(h.ref); }

    renderDay();
    renderTable();
    renderRoute();

    if (!homes.length) {
      $("#buy-title").innerHTML = `No show days set <span class="gold">for ${isToday ? "today" : dayLabel(day)} yet.</span>`;
      $("#buy-lead").textContent = "Agents set show days in the agent app. They appear here the moment they're saved.";
      $("#timetable").innerHTML = `<div class="empty-box"><h2>Nothing on show yet.</h2><p>Browse every home for sale, or get an email when new ones come on the market.</p><a class="btn btn-primary" href="property.html?kind=sale">Homes for sale</a> <a class="btn btn-quiet" href="office.html#alerts">Email alerts</a></div>`;
    }
    if (window.C21Live) C21Live.on((c) => { if (c.type === "listing" || c.type === "reset") location.reload(); });
    $$('[data-mode]').forEach((b) => b.addEventListener("click", () => {
      mode = b.dataset.mode;
      $$('[data-mode]').forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      renderTable();
    }));
    $$('#beds button').forEach((b) => b.addEventListener("click", () => {
      beds = Number(b.dataset.beds);
      $$('#beds button').forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      renderTable();
    }));


    $("#r-book").addEventListener("click", openSheet);
    $("#sheet-back").addEventListener("click", closeSheet);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#sheet").hidden) closeSheet(); });
  }

  return { init };
})();

/* Century 21 Agent — clickable concept. All data is sample data; AI output is pre-written
   to show the flow. In production, Lead Desk, Listing Studio and Seller Report call a model,
   and every message to a client waits for the agent's approval. */
(function () {
  const { fmtR, developments } = window.C21;
  const OL = window.C21Listings;                       // the office's listings (assets/listings.js)
  const WEB = "../website/";
  const $ = (s, r = document) => r.querySelector(s);
  const live = window.C21Live || null;
  // Plot changes already made (here or in another tab) apply before the first screen draws
  if (live) live.apply(developments[0]);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ---------- Icons: one line set, 1.75 stroke ---------- */
  const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const icons = {
    today: I('<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/>'),
    leads: I('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>'),
    deals: I('<path d="M3 12h4l3-7 4 14 3-7h4"/>'),
    studio: I('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="m21 16-5-5-8 8"/>'),
    reports: I('<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>'),
    fica: I('<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>'),
    devs: I('<path d="M3 21V9l6-4 6 4v12M15 13h6v8M7 13h4M7 17h4"/>'),
    more: I('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'),
    mic: I('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  };

  /* ---------- Sample data ---------- */
  const STAGES = ["Enquiry", "Viewing", "Offer", "FICA", "Bond", "Transfer", "Keys"];
  const deals = [
    { id: "steyn", who: "Johan and Marietjie Steyn", what: "Selling 22 Wolmarans St, Baillie Park", stage: 5, next: "Lodged at the deeds office 20 Nov", days: 8 },
    { id: "mokoena", who: "Thabo and Lerato Mokoena", what: "Buying plot 23, Mooirivier Mews", stage: 4, next: "Bond approval expected Wed", days: 6 },
    { id: "khumalo", who: "Naledi Khumalo", what: "Buying flat 7, Die Bult", stage: 3, next: "Proof of address missing", days: 3, flag: "err" },
    { id: "venter", who: "Karin Venter", what: "Offer on 9 Esselen St, Potchefstroom Central", stage: 2, next: "Seller answers by Mon 12:00", days: 1 },
    { id: "vanrooyen", who: "Pieter van Rooyen", what: "Selling C21P-4471, Grimbeeck Park", stage: 1, next: "On show Sun 14:00–16:00", days: 12 },
    { id: "dlamini", who: "Sipho Dlamini", what: "Enquiry on C21P-4471 via Property24", stage: 0, next: "Lead Desk booked Sun 14:30", days: 0 },
  ];

  const leads = [
    {
      id: "dlamini", name: "Sipho Dlamini", source: "Property24", state: "Viewing booked", tag: "ok",
      msgs: [
        { from: "in", who: "Sipho", at: "Fri 21:14", text: "Hi, is the 3 bed in Grimbeeck Park still available? We're relocating from Rustenburg in February." },
        { from: "out", who: "Lead Desk", at: "Fri 21:14", text: "Hi Sipho, yes, it's still available at R2,150,000. It's on show this Sunday from 14:00 to 16:00. What budget are you working with, and do you have bond pre-approval yet?" },
        { from: "in", who: "Sipho", at: "Fri 21:20", text: "Around R2.2m. Pre-approved through our bank last month." },
        { from: "out", who: "Lead Desk", at: "Fri 21:20", text: "Great. I've booked you for 14:30 on Sunday with the listing agent, who'll WhatsApp you the address on Sunday morning." },
      ],
      facts: { Budget: "About R2,200,000", Area: "Grimbeeck Park", "Bond pre-approval": "Says yes, letter not seen", Moving: "February 2027", Viewing: "Sun 29 Nov, 14:30" },
    },
    {
      id: "pretorius", name: "Ruan Pretorius", source: "WhatsApp", state: "Draft waiting", tag: "warn",
      msgs: [
        { from: "in", who: "Ruan", at: "Sat 07:52", text: "Goeie môre, is die huis in Grimbeeck Park nog beskikbaar? Ons het 'n voorafgoedkeuring van R2,1m." },
      ],
      draft: "Goeie môre Ruan, ja, die huis is nog beskikbaar. Dit is Sondag van 14:00 tot 16:00 op skou. Pas 15:00 vir julle?",
      facts: { Budget: "R2,100,000 pre-approved", Area: "Grimbeeck Park", Language: "Afrikaans", Viewing: "Not booked yet" },
    },
    {
      id: "naidoo", name: "Priya Naidoo", source: "Website", state: "Handed to you", tag: "",
      msgs: [
        { from: "in", who: "Priya", at: "Sat 06:40", text: "Can you tell me if the seller will accept R1.9m for the Grimbeeck house?" },
        { from: "out", who: "Lead Desk", at: "Sat 06:40", text: "Thanks Priya. Offers go straight to the agent, so I've passed your question to the listing agent, who'll reply this morning." },
      ],
      facts: { Budget: "R1,900,000", Area: "Grimbeeck Park", Note: "Price question — agent only" },
    },
  ];

  const fica = [
    {
      id: "khumalo", name: "Naledi Khumalo", role: "Buyer · flat 7, Die Bult", state: "1 missing", tag: "err",
      checks: [
        ["ID verified", "Smart ID card, checked against Home Affairs", "ok", "Done 26 Nov"],
        ["Proof of address", "Not older than 3 months", "err", "Missing"],
        ["Source of funds", "Bank statement, 3 months", "ok", "Done 26 Nov"],
        ["Sanctions screening", "Targeted financial sanctions list", "ok", "Clear 27 Nov"],
        ["Risk rating", "From the office's risk programme", "ok", "Low"],
      ],
      trail: [
        ["27 Nov 10:42", "Sanctions screening run — no match. By Lead Desk, checked by the agent."],
        ["26 Nov 16:05", "Bank statement uploaded by Naledi through her secure link."],
        ["26 Nov 15:58", "ID verified by the agent."],
        ["26 Nov 15:51", "Secure upload link sent to Naledi on WhatsApp."],
      ],
    },
    { id: "mokoena", name: "Thabo and Lerato Mokoena", role: "Buyers · plot 23", state: "Complete", tag: "ok" },
    { id: "venter", name: "Karin Venter", role: "Buyer · 9 Esselen St", state: "Not started", tag: "warn" },
  ];

  /* ---------- Leads that arrive from the website ---------- */
  // A viewing request sent on the website's development page becomes a Lead Desk conversation.
  function websiteLeads() {
    if (!live) return [];
    return live.leads().map((w) => {
      const first = String(w.name).split(" ")[0];
      const at = live.when(w.at);
      const topic = w.topic || "development";
      const ask = {
        enquiry: w.message || `Please send me more information about ${w.development}.`,
        showday: `I'd like to see ${w.development} on show day, around ${(w.when || "").split(" ").pop()}.`,
        valuation: `What is my home in ${w.suburb || "Potchefstroom"} worth? Please call me.`,
        contact: w.message || "Please contact me.",
        development: `Viewing request for ${w.plot ? `plot ${w.plot}` : "a home"} at ${w.development || "the development"}. Please WhatsApp me on ${w.phone}.`,
      }[topic];
      const reply = {
        enquiry: `Hi ${first}, thanks for asking about ${w.development}. The listing agent will contact you on ${w.phone} today.`,
        showday: `Hi ${first}, you're booked for ${w.when}. The agent will WhatsApp you the address on Sunday morning.`,
        valuation: `Hi ${first}, thanks. An agent will call you with recent sales in ${w.suburb || "your suburb"} and a price range.`,
        contact: `Hi ${first}, thanks for your message. The office will reply today.`,
        development: `Hi ${first}, thanks for asking. An agent from Century 21 Potchefstroom will WhatsApp you today to set a time.`,
      }[topic];
      const label = { enquiry: "Listing enquiry", showday: "Show-day booking", valuation: "Valuation", contact: "Website message", development: "Development viewing" }[topic];
      const facts = { Phone: w.phone, Request: label };
      if (w.development) facts[topic === "valuation" ? "Suburb" : "About"] = topic === "valuation" ? (w.suburb || "") : w.development;
      if (w.price) facts.Price = fmtR(w.price);
      if (w.when) facts.Time = w.when;
      if (w.plot) facts.Plot = `Plot ${w.plot}`;
      facts.Received = at;
      return {
        id: w.id, name: w.name, source: "Website", state: label, tag: "warn", fromWeb: true, listing: w.listing,
        msgs: [{ from: "in", who: first, at, text: ask }, { from: "out", who: "Lead Desk", at, text: reply }],
        facts,
      };
    });
  }
  const allLeads = () => websiteLeads().concat(leads);

  /* ---------- The office's listings, with every change made here ---------- */
  const officeHomes = () => (live ? live.listings(OL.homes) : OL.homes);
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const sunday = () => C21.showDay();
  const hh = (h) => String(Math.floor(h)).padStart(2, "0") + ":" + String(Math.round((h % 1) * 60)).padStart(2, "0");
  const dayLabel = (d) => `${d.toLocaleDateString("en-ZA", { weekday: "short" })} ${d.getDate()} ${d.toLocaleDateString("en-ZA", { month: "short" })}`;
  const thumb = (h) => (h.photos && h.photos[0] ? OL.IMG(h.photos[0], "Crop600x400") : "");
  const statusTag = (h) => h.status === "sold" ? `<span class="tag sold">Sold</span>` : h.status === "offer" ? `<span class="tag reserved">Under offer</span>` : `<span class="tag available">Active</span>`;
  const titleOf = (h) => h.title || `${h.beds} Bedroom ${h.type === "Apartment" ? "Apartment / Flat" : h.type} ${h.kind === "rent" ? "To Rent" : "For Sale"} in ${h.suburb}`;
  const alertMatches = (h) => (live ? live.alerts().filter((a) => live.matches(a, h)) : []);

  /* ---------- Shell ---------- */
  icons.list = I('<path d="M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>');
  icons.bell = I('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>');
  // [id, label, icon, count, group]. office-screens.js adds the rest before the app starts.
  const routes = [
    ["today", "Today", icons.today, null, "My day"],
    ["listings", "Listings", icons.list, null, "Selling"],
    ["leads", "Lead Desk", icons.leads, () => 2 + websiteLeads().length, "Selling"],
    ["deals", "Deals", icons.deals, null, "Selling"],
    ["studio", "New listing", icons.studio, null, "Marketing"],
    ["alerts", "Email alerts", icons.bell, () => (live ? live.alerts().length : 0), "Marketing"],
    ["reports", "Seller reports", icons.reports, null, "Selling"],
    ["fica", "FICA Vault", icons.fica, null, "Office"],
    ["devs", "Developments", icons.devs, null, "Selling"],
  ];
  const GROUPS = ["My day", "Selling", "Rentals", "Marketing", "Office"];
  // Phone tab bar: four main screens and More
  const tabs = [["today", "Today", icons.today], ["listings", "Listings", icons.list], ["leads", "Leads", icons.leads], ["deals", "Deals", icons.deals], ["more", "More", icons.more]];
  const persona = { name: "Office", org: "Century 21 Potchefstroom", initials: "21", extra: "" };

  function navLink([id, label, ic, n], cur) {
    const c = typeof n === "function" ? n() : n;
    return `<a href="#${id}" ${cur === id ? 'aria-current="page"' : ""}>${ic}${label}${c ? `<span class="count">${c}</span>` : ""}</a>`;
  }
  function shell(cur) {
    $("#side").innerHTML = `
      <div class="brand"><div class="word">CENTURY 21</div><div class="sub">Potchefstroom · office app</div></div>
      <div class="nav-scroll">${GROUPS.map((g) => {
        const items = routes.filter((r) => (r[4] || "Selling") === g);
        return items.length ? `<div class="nav-group"><div class="nav-h">${g}</div>${items.map((r) => navLink(r, cur)).join("")}</div>` : "";
      }).join("")}
      <a class="site-link" href="${WEB}index.html" target="_blank" rel="noopener">Open the website ↗</a></div>
      <div class="me"><div class="avatar">${esc(persona.initials)}</div><div><div class="n">${esc(persona.name)}</div><div class="o">${esc(persona.org)}</div></div></div>
      ${persona.extra}
      <p class="concept-note">${live ? `<span class="link-note"><i></i>Linked to the website</span> · ` : ""}Concept by arise productions · sample data${live ? ` · <button type="button" class="linkish" id="reset-demo">Reset demo</button>` : ""}</p>`;
    const reset = $("#reset-demo");
    if (reset) reset.addEventListener("click", () => { window.dispatchEvent(new Event("c21-reset")); live.reset(); });
    const inMore = !tabs.some(([id]) => id === cur && id !== "more");
    $("#tabbar").innerHTML = tabs.map(([id, label, ic]) => `<a href="#${id}" ${cur === id || (id === "more" && inMore) ? 'aria-current="page"' : ""}>${ic}${label}</a>`).join("");
    window.dispatchEvent(new CustomEvent("c21-shell", { detail: cur }));
  }

  /* ---------- Toast with Undo ---------- */
  let toastTimer, undoFn;
  function toast(text, onUndo) {
    const t = $("#toast");
    $("#toast-text").textContent = text;
    $("#toast-undo").style.display = onUndo ? "" : "none";
    undoFn = onUndo;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.hidden = true), 5000);
  }
  $("#toast-undo").addEventListener("click", () => { undoFn && undoFn(); $("#toast").hidden = true; });

  /* Pending state: shows only after 300ms, holds at least 500ms once shown */
  function pending(btn, label, ms, done) {
    const original = btn.textContent;
    btn.disabled = true;
    let shownAt = 0;
    const t = setTimeout(() => { btn.textContent = label; shownAt = Date.now(); }, 300);
    setTimeout(() => {
      clearTimeout(t);
      const wait = shownAt ? Math.max(0, 500 - (Date.now() - shownAt)) : 0;
      setTimeout(() => { btn.disabled = false; btn.textContent = original; done(); }, wait);
    }, ms);
  }

  const dealLine = (stage) => `
    <div class="line" aria-label="Stage ${stage + 1} of 7: ${STAGES[stage]}">${STAGES.map((_, i) => `<span class="st ${i < stage ? "done" : i === stage ? "now" : ""}"></span>`).join("")}</div>
    <div class="line-labels" aria-hidden="true">${STAGES.map((s, i) => `<span class="${i === stage ? "now" : ""}">${s}</span>`).join("")}</div>`;

  /* ---------- Screens ---------- */
  const screens = {};

  screens.today = () => {
    const web = websiteLeads();
    const homes = officeHomes();
    const sun = sunday();
    const shows = homes.filter((h) => h.onShow && h.onShow.date === ymd(sun) && h.status !== "sold");
    const active = homes.filter((h) => h.status !== "sold" && h.kind === "sale").length;
    const subs = live ? live.alerts().length : 0;
    const now = new Date();
    return `
    <header class="page-head"><div><p class="kicker mono">Century 21 Potchefstroom</p><h1>${now.toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long" })}</h1><p>${web.length ? `${web.length} new ${web.length === 1 ? "request" : "requests"} from the website.` : "No new website requests yet."} ${shows.length ? `${shows.length} ${shows.length === 1 ? "home is" : "homes are"} on show ${dayLabel(sun)}.` : `Nothing is on show ${dayLabel(sun)} yet.`}</p></div></header>
    <div class="stat-row">
      <a class="card stat" href="#listings"><b>${active}</b><span>homes for sale on the website</span></a>
      <a class="card stat" href="#listings/show"><b>${shows.length}</b><span>on show ${dayLabel(sun)}</span></a>
      <a class="card stat" href="#leads"><b>${web.length}</b><span>website requests</span></a>
      <a class="card stat" href="#alerts"><b>${subs}</b><span>email-alert sign-ups</span></a>
    </div>
    <h2 class="h2">Needs you</h2>
    <div class="needs">
      ${web.slice(0, 3).map((w) => `<a class="card need web" href="#leads/${w.id}"><div><div class="t">${esc(w.name)}: ${esc(w.state.toLowerCase())}</div><div class="d">${esc(w.facts.About || w.facts.Suburb || "")} · ${esc(w.facts.Received)}</div></div><span class="tag warn">New</span></a>`).join("")}
      ${shows.length ? "" : `<a class="card need" href="#listings/show"><div><div class="t">Set this Sunday's show days</div><div class="d">They appear on the website's On Show page the moment you save them</div></div><span class="arrow" aria-hidden="true">→</span></a>`}
      <a class="card need" href="#fica"><div><div class="t">Naledi Khumalo is missing proof of address</div><div class="d">Her bond can't go to the bank until FICA is complete</div></div><span class="tag err">FICA</span></a>
      <a class="card need" href="#reports"><div><div class="t">Pieter van Rooyen's weekly report is ready to check</div><div class="d">Written from your 3 viewing voice notes this week</div></div><span class="arrow" aria-hidden="true">→</span></a>
    </div>
    <h2 class="h2">Clients <span class="tiny" style="font-weight:400">sample clients</span></h2>
    <div class="card deals">${deals.map((d) => `
      <a class="deal" href="#deals/${d.id}">
        <div><div class="who">${d.who}</div><div class="what">${d.what}</div></div>
        <div>${dealLine(d.stage)}</div>
        <div class="next">${d.flag ? `<span class="tag err" style="margin-bottom:4px">Blocked</span><br>` : ""}${d.next}</div>
      </a>`).join("")}
    </div>`;
  };

  /* ---------- Listings: every change here shows on the website at once ---------- */
  let listFilter = { q: "", kind: "sale", status: "" };
  screens.listings = (sub) => {
    const homes = officeHomes();
    const sun = sunday();
    const showMode = sub === "show";
    const list = homes.filter((h) => (listFilter.kind ? h.kind === listFilter.kind : true) &&
      (!listFilter.status || h.status === listFilter.status) &&
      (!listFilter.q || `${titleOf(h)} ${h.suburb} ${h.id}`.toLowerCase().includes(listFilter.q.toLowerCase())));
    const sel = !showMode && homes.find((h) => h.key === sub);
    return `
    <header class="page-head"><div><p class="kicker mono">${homes.filter((h) => h.kind === "sale").length} for sale · ${homes.filter((h) => h.kind === "rent").length} to rent in this concept</p><h1>Listings</h1><p>Change a price, mark a home under offer or sold, or set a show day. The website updates the moment you save.</p></div>
      <a class="btn btn-primary" href="#studio">New listing</a></header>
    <div class="list-tools">
      <label class="vh" for="lq">Search listings</label><input class="field" id="lq" placeholder="Suburb, type or listing number" value="${esc(listFilter.q)}">
      <div class="seg" role="group" aria-label="Sale or rent">${[["sale", "For sale"], ["rent", "To rent"], ["", "All"]].map(([v, t]) => `<button type="button" data-kind="${v}" aria-pressed="${listFilter.kind === v}">${t}</button>`).join("")}</div>
      <select class="field" id="lstatus" aria-label="Status" style="max-width:200px"><option value="">Any status</option><option value="active"${listFilter.status === "active" ? " selected" : ""}>Active</option><option value="offer"${listFilter.status === "offer" ? " selected" : ""}>Under offer</option><option value="sold"${listFilter.status === "sold" ? " selected" : ""}>Sold</option></select>
    </div>
    <div class="panes wide-right listing-panes${sel || showMode ? " has-sel" : ""}">
      <div class="card ltable" role="list">${list.length ? list.map((h) => `
        <a class="lrow ${sel && sel.key === h.key ? "sel" : ""}" role="listitem" href="#listings/${encodeURIComponent(h.key)}">
          <span class="lthumb">${thumb(h) ? `<img src="${thumb(h)}" alt="" loading="lazy" onerror="this.remove()">` : ""}</span>
          <span class="lmain"><b>${esc(titleOf(h))}</b><span>${esc(h.suburb)}${h.id ? ` · ${esc(h.id)}` : ""}${h.fromApp ? " · added here" : ""}</span></span>
          <span class="lprice">${fmtR(h.price)}${h.kind === "rent" ? " pm" : ""}</span>
          <span class="ltags">${statusTag(h)}${h.onShow && h.onShow.date === ymd(sun) ? `<span class="tag brass">On show ${hh(h.onShow.start)}</span>` : ""}</span>
        </a>`).join("") : `<div class="pad muted">No listings match.</div>`}
      </div>
      <div class="card pad editor" id="editor">${sel ? editorHTML(sel) : showMode ? showPlanner(homes) : `<p class="muted" style="margin:0">Pick a listing to change its price, status or show day.</p>`}</div>
    </div>`;
  };

  function editorHTML(h) {
    const sun = sunday();
    const on = h.onShow && h.onShow.date === ymd(sun);
    const hours = [12, 13, 14, 15, 16, 17, 18];
    const opt = (v, cur) => hours.map((x) => `<option value="${x}"${x === cur ? " selected" : ""}>${hh(x)}</option>`).join("");
    const matches = alertMatches(h);
    return `
      <div class="tiny">${h.id ? `Listing ${esc(h.id)}` : h.fromApp ? "Added in the app" : "From the office website"}</div>
      <h2 class="ed-title">${esc(titleOf(h))}</h2>
      <form id="ed" novalidate>
        <label>Price${h.kind === "rent" ? " per month" : ""}<input class="field num" name="price" inputmode="numeric" value="${fmtR(h.price)}"></label>
        <fieldset class="seg-field"><legend>Status</legend>
          <div class="seg" role="group">${[["active", "Active"], ["offer", "Under offer"], ["sold", "Sold"]].map(([v, t]) => `<button type="button" data-status="${v}" aria-pressed="${(h.status || "active") === v}">${t}</button>`).join("")}</div>
        </fieldset>
        <fieldset class="seg-field"><legend>Show day</legend>
          <label class="switch"><span>On show ${dayLabel(sun)}</span><input type="checkbox" name="show"${on ? " checked" : ""}><span class="track"></span></label>
          <div class="show-times"${on ? "" : " hidden"}>
            <label>From<select class="field" name="start">${opt(0, on ? h.onShow.start : 14)}</select></label>
            <label>Until<select class="field" name="end">${opt(0, on ? h.onShow.end : 16)}</select></label>
          </div>
        </fieldset>
        <p class="err-msg" id="ed-err" role="alert" style="margin:0"></p>
        <div class="row-btns"><button class="btn btn-primary" type="submit">Save to website</button><a class="btn btn-quiet" href="${WEB}listing.html?key=${encodeURIComponent(h.key)}" target="_blank" rel="noopener">View on website ↗</a></div>
      </form>
      ${matches.length ? `<div class="match-note"><b>${matches.length} email-alert ${matches.length === 1 ? "sign-up matches" : "sign-ups match"} this home.</b> <button type="button" class="linkish" id="notify">Email them now</button></div>` : ""}`;
  }

  function showPlanner(homes) {
    const sun = sunday();
    const on = homes.filter((h) => h.onShow && h.onShow.date === ymd(sun) && h.status !== "sold").sort((a, b) => a.onShow.start - b.onShow.start);
    return `<div class="tiny">Show day</div><h2 class="ed-title">${dayLabel(sun)}</h2>
      ${on.length ? `<ol class="miles">${on.map((h) => `<li class="done"><span class="pt"></span><a href="#listings/${encodeURIComponent(h.key)}">${esc(titleOf(h))}</a><span class="when">${hh(h.onShow.start)}–${hh(h.onShow.end)}</span></li>`).join("")}</ol>`
        : `<p class="muted">Nothing on show yet. Pick a listing on the left and switch on "On show ${dayLabel(sun)}".</p>`}
      <a class="btn btn-quiet" href="${WEB}on-show.html" target="_blank" rel="noopener" style="margin-top:var(--s3)">See the website's On Show page ↗</a>`;
  }

  /* ---------- New listing: publish straight to the website ---------- */
  screens.studio = () => {
    const subs = Object.keys(OL.SUBURBS).concat(["Heilige Akker", "Kannoniers Park", "De Land Estate", "Potchefstroom Rural"]).sort();
    return `
    <header class="page-head"><div><p class="kicker mono">Listing Studio</p><h1>New listing</h1><p>Fill in the facts, let Listing Studio write the first draft, check it, and publish. It goes live on the website straight away.</p></div></header>
    <div class="panes studio-panes">
      <form class="card pad new-form" id="nl" novalidate>
        <div class="seg" role="group" aria-label="Sale or rent"><button type="button" data-k="sale" aria-pressed="true">For sale</button><button type="button" data-k="rent" aria-pressed="false">To rent</button></div>
        <div class="two">
          <label>Type<select class="field" name="type">${["House", "Townhouse", "Apartment", "Vacant Land", "Farm", "Commercial"].map((t) => `<option>${t}</option>`).join("")}</select></label>
          <label>Suburb<select class="field" name="suburb">${subs.map((x) => `<option>${esc(x)}</option>`).join("")}</select></label>
        </div>
        <label><span id="price-label">Price</span><input class="field num" name="price" inputmode="numeric" placeholder="R1,250,000"></label>
        <div class="three">
          <label>Bedrooms<input class="field num" name="beds" inputmode="numeric" value="3"></label>
          <label>Bathrooms<input class="field num" name="baths" inputmode="decimal" value="2"></label>
          <label>Parking<input class="field num" name="parking" inputmode="numeric" value="2"></label>
        </div>
        <div class="two">
          <label>Floor area m²<input class="field num" name="floor" inputmode="numeric"></label>
          <label>Erf size m²<input class="field num" name="erf" inputmode="numeric"></label>
        </div>
        <label>What makes it stand out<input class="field" name="notes" placeholder="Pool, solar, close to NWU, pet friendly"></label>
        <p class="err-msg" id="nl-err" role="alert" style="margin:0"></p>
        <button class="btn btn-quiet" type="button" id="write">Write the description</button>
      </form>
      <div class="card" id="studio-out"><div class="pad muted">The heading and description appear here for you to check and edit before publishing.</div></div>
    </div>`;
  };

  /* ---------- Email alerts from the website ---------- */
  screens.alerts = () => {
    const list = live ? live.alerts() : [];
    const homes = officeHomes();
    return `
    <header class="page-head"><div><p class="kicker mono">From the website</p><h1>Email alerts</h1><p>People who asked to hear about new listings. When you publish a home that matches, you'll see it here and on the listing.</p></div></header>
    ${list.length ? `<div class="card ltable">${list.map((a) => {
      const n = homes.filter((h) => h.status !== "sold" && live.matches(a, h)).length;
      return `<div class="lrow static"><span class="lmain"><b>${esc(a.email)}</b><span>${esc(a.label || "new listings")}</span></span><span class="lprice">${n} ${n === 1 ? "match" : "matches"}</span><span class="ltags"><span class="tiny">${live.when(a.at)}</span></span></div>`;
    }).join("")}</div>`
      : `<div class="card pad"><p class="muted" style="margin:0">No sign-ups yet. They arrive from "Email me" on the website's results pages and the About Us page.</p></div>`}`;
  };

  screens.leads = (sub) => {
    const list = allLeads();
    const l = list.find((x) => x.id === sub) || (list[0].fromWeb ? list[0] : leads[1]);
    return `
    <header class="page-head"><div><h1>Lead Desk</h1><p>Answers portal, website and WhatsApp leads within a minute, day and night, then hands them to you.</p></div></header>
    <div class="panes">
      <div class="card list" role="listbox" aria-label="Conversations">${list.map((x) => `
        <button class="list-item" role="option" aria-selected="${x.id === l.id}" data-go="#leads/${x.id}">
          <span class="top"><span class="nm">${esc(x.name)}</span><span class="tag ${x.tag}">${x.state}</span></span>
          <span class="pv">${x.source} · ${esc(x.msgs[x.msgs.length - 1].text)}</span>
        </button>`).join("")}
      </div>
      <div class="panes lead-panes">
        <div class="card">
          <div class="thread" id="thread">${l.msgs.map(msgHTML).join("")}</div>
          ${l.draft ? `
          <div class="draft" id="draft">
            <div class="draft-label"><span>Lead Desk drafted this reply in Afrikaans</span><span class="tag warn">Needs your OK</span></div>
            <label class="vh" for="draft-text">Reply</label>
            <textarea id="draft-text">${esc(l.draft)}</textarea>
            <div class="row-btns"><button class="btn btn-primary" id="approve">Send reply</button><button class="btn btn-quiet" id="take">I'll answer myself</button></div>
          </div>` : ""}
        </div>
        <div class="stack">
          <div class="card pad"><div class="tiny" style="margin-bottom:var(--s3)">What Lead Desk found out</div>
            <dl class="facts-list">${Object.entries(l.facts).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
          </div>
          <div class="card pad">
            <label class="switch"><span>Draft only<span class="tiny" style="display:block">You approve every reply before it's sent</span></span><input type="checkbox" id="draft-only" checked><span class="track"></span></label>
          </div>
          <p class="tiny">Lead Desk never discusses price, offers or bond advice. Those go to you.</p>
        </div>
      </div>
    </div>`;
  };
  function msgHTML(m, isNew) {
    return `<div class="msg ${m.from}${isNew ? " new" : ""}"><span class="meta">${m.who} · ${m.at}</span>${esc(m.text)}</div>`;
  }

  screens.deals = (sub) => {
    const d = deals.find((x) => x.id === sub) || deals[0];
    const miles = d.id === "steyn"
      ? [["Offer to purchase signed", "02 Oct", "done"], ["Buyer's bond approved", "21 Oct", "done"], ["Transfer documents signed", "04 Nov", "done"], ["Lodged at the deeds office", "20 Nov", "now"], ["Registration", "about 4 Dec", ""], ["Keys handed over", "", ""]]
      : STAGES.map((s, i) => [s, "", i < d.stage ? "done" : i === d.stage ? "now" : ""]);
    return `
    <header class="page-head"><div><h1>Deals</h1><p>Every client from first enquiry to keys. Buyers and sellers see the same line on their tracker link.</p></div></header>
    <div class="panes wide-right">
      <div class="card deals">${deals.map((x) => `
        <a class="deal compact ${x.id === d.id ? "sel" : ""}" href="#deals/${x.id}">
          <div><div class="who">${x.who}</div><div class="what">${x.what}</div></div>
          <div>${dealLine(x.stage)}</div>
        </a>`).join("")}
      </div>
      <div class="card pad">
        <div class="tiny">${d.what}</div>
        <h2 style="font-size:20px;margin:4px 0 var(--s4);font-weight:600">${d.who}</h2>
        <ol class="miles">${miles.map(([t, w, s]) => `<li class="${s}"><span class="pt"></span><span>${t}</span><span class="when">${w}</span></li>`).join("")}</ol>
        <div class="row-btns" style="margin-top:var(--s4)"><button class="btn btn-quiet" id="share">Copy tracker link</button></div>
      </div>
    </div>`;
  };

  screens.reports = () => `
    <header class="page-head"><div><h1>Seller reports</h1><p>Written from your viewing voice notes and the portal numbers. Sent every Monday unless you hold it.</p></div></header>
    <div class="panes report-panes">
      <div>
        <div class="tiny" style="margin-bottom:var(--s3)">Your voice notes this week · C21P-4471</div>
        <div class="card notes">
          <div class="note"><div class="when">Tue 24 Nov 17:30</div><div class="small">Young couple, loved the garden, worried the third bedroom is small for a nursery.</div></div>
          <div class="note"><div class="when">Thu 26 Nov 12:15</div><div class="small">Retired buyer from Klerksdorp, wants single level. Asked about the borehole yield.</div></div>
          <div class="note"><div class="when">Fri 27 Nov 16:00</div><div class="small">Investor, comparing with Baillie Park. Thinks the price is about R100k high.</div></div>
        </div>
      </div>
      <div class="card report" id="report">
        <div class="to">To Pieter van Rooyen · WhatsApp · week of 23 November</div>
        <h3>Your home this week</h3>
        <div class="stats">
          <div><b>412</b><span>portal views, +18% vs last week</span></div>
          <div><b>9</b><span>enquiries</span></div>
          <div><b>3</b><span>viewings</span></div>
        </div>
        <p>Three buyers saw the house this week. All of them liked the garden and the borehole. One couple asked whether the third bedroom is big enough for a nursery, and one investor felt the price is about R100,000 above similar homes in Baillie Park.</p>
        <p>Six buyers are booked for Sunday's show day, so I suggest we keep the price where it is until after Sunday and look at the feedback together on Monday.</p>
        <p class="muted" style="margin-bottom:var(--s5)">Your agent at Century 21 Potchefstroom</p>
        <div class="row-btns"><button class="btn btn-primary" id="send-report">Send to Pieter</button><button class="btn btn-quiet">Edit</button></div>
      </div>
    </div>`;

  screens.fica = (sub) => {
    const c = fica.find((x) => x.id === sub) || fica[0];
    return `
    <header class="page-head"><div><h1>FICA Vault</h1><p>Client due diligence with a timestamped record of who did what, kept for five years.</p></div></header>
    <div class="panes">
      <div class="card list" role="listbox" aria-label="Clients">${fica.map((x) => `
        <button class="list-item" role="option" aria-selected="${x.id === c.id}" data-go="#fica/${x.id}">
          <span class="top"><span class="nm">${x.name}</span><span class="tag ${x.tag}">${x.state}</span></span>
          <span class="pv">${x.role}</span>
        </button>`).join("")}
      </div>
      ${c.checks ? `
      <div class="stack">
        <div class="card checks">${c.checks.map(([t, d, s, v]) => `
          <div class="check"><div><div class="c-t">${t}</div><div class="c-d">${d}</div></div>
          ${s === "err" ? `<button class="btn btn-quiet" id="request">Ask Naledi again</button>` : `<span class="tag ${s}">${v}</span>`}</div>`).join("")}
        </div>
        <div class="card pad"><div class="tiny" style="margin-bottom:var(--s3)">Audit trail</div>
          <ol class="trail" id="trail">${c.trail.map(([ts, t]) => `<li><span class="ts">${ts}</span><span>${t}</span></li>`).join("")}</ol>
        </div>
      </div>` : `<div class="card pad muted">${c.state === "Complete" ? "Everything is in. The file is ready for an inspection." : "Send Karin a secure upload link to start."}</div>`}
    </div>`;
  };

  screens.devs = () => {
    const dev = developments[0];
    const counts = () => ({
      open: dev.plots.filter((p) => p.status === "available").length,
      res: dev.plots.filter((p) => p.status === "reserved").length,
      sold: dev.plots.filter((p) => p.status === "sold").length,
    });
    const c = counts();
    return `
    <header class="page-head"><div><p class="kicker mono">Example development · sample data</p><h1>Mooirivier Mews</h1><p>How a development sells plot by plot: reserving a plot here updates the example development page on the website at once.</p></div>
      <div class="dev-stats"><div><b><span id="c-open">${c.open}</span></b>open</div><div><b><span id="c-res">${c.res}</span></b>reserved</div><div><b>${c.sold}</b>sold</div></div>
    </header>
    <div class="panes wide-right">
      <div class="card pad"><div class="plan" id="plan"></div>
        <div class="legend" style="margin-top:var(--s3)" aria-hidden="true"><span><i class="l-av"></i>Open</span><span><i class="l-re"></i>Reserved</span><span><i class="l-so"></i>Sold</span></div>
      </div>
      <div class="card pad" id="plot-panel" aria-live="polite"><p class="muted" style="margin:0">Pick any plot to see who it's reserved or sold to, or to reserve an open one for a client.</p></div>
    </div>`;
  };

  screens.more = () => `
    <header class="page-head"><div><h1>More</h1></div></header>
    ${GROUPS.map((g) => {
      const items = routes.filter((r) => (r[4] || "Selling") === g && !tabs.some(([id]) => id === r[0]));
      return items.length ? `<h2 class="h2">${g}</h2><div class="needs">${items.map(([id, label, , n]) => {
        const c = typeof n === "function" ? n() : n;
        return `<a class="card need" href="#${id}"><div class="t">${label}</div>${c ? `<span class="tag warn">${c}</span>` : `<span class="arrow" aria-hidden="true">→</span>`}</a>`;
      }).join("")}</div>` : "";
    }).join("")}`;

  /* ---------- Behaviour per screen ---------- */
  const bind = {
    leads(sub) {
      const btn = $("#approve");
      if (!btn) return;
      const lead = leads.find((x) => x.id === (sub || "pretorius"));
      btn.addEventListener("click", () => {
        const text = $("#draft-text").value.trim();
        if (!text) return $("#draft-text").focus();
        const m = { from: "out", who: "You via Lead Desk", at: "Sat 08:05", text };
        lead.msgs.push(m);
        delete lead.draft;
        lead.state = "Replied"; lead.tag = "ok";
        $("#thread").insertAdjacentHTML("beforeend", msgHTML(m, true));
        const draftEl = $("#draft"); draftEl.remove();
        toast("Reply sent to Ruan", () => {
          lead.msgs.pop(); lead.draft = text; lead.state = "Draft waiting"; lead.tag = "warn"; render();
        });
      });
      $("#take").addEventListener("click", () => { $("#draft-text").value = ""; $("#draft-text").focus(); });
    },
    deals() {
      $("#share").addEventListener("click", () => toast("Tracker link copied. Clients see the same line, without internal notes."));
    },
    studio() {
      const f = $("#nl");
      let kind = "sale";
      f.querySelectorAll("[data-k]").forEach((b) => b.addEventListener("click", () => {
        kind = b.dataset.k;
        f.querySelectorAll("[data-k]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        $("#price-label").textContent = kind === "rent" ? "Rent per month" : "Price";
      }));
      const num = (v) => Number(String(v).replace(/[^\d.]/g, "")) || 0;
      f.price.addEventListener("blur", () => { if (num(f.price.value)) f.price.value = fmtR(num(f.price.value)); });
      const btn = $("#write");
      btn.addEventListener("click", () => {
        const err = $("#nl-err");
        const price = num(f.price.value), beds = num(f.beds.value);
        if (!price) { err.textContent = "Add the price, like R1,250,000."; f.price.focus(); return; }
        err.textContent = "";
        const facts = { kind, type: f.type.value, suburb: f.suburb.value, price, beds, baths: num(f.baths.value), parking: num(f.parking.value), floor: num(f.floor.value) || undefined, erf: num(f.erf.value) || undefined };
        const notes = f.notes.value.split(/[,;]/).map((x) => x.trim()).filter(Boolean);
        const out = $("#studio-out");
        out.innerHTML = `<div class="skel" aria-label="Writing the description">${"<i></i>".repeat(8)}</div>`;
        pending(btn, "Writing…", 1100, () => {
          // A first draft from the facts. In production Listing Studio uses a model; the agent always checks it.
          const what = facts.type === "Apartment" ? "apartment" : facts.type.toLowerCase();
          const heading = `${facts.beds} bedroom ${what} in ${facts.suburb}`;
          const size = facts.floor ? ` with ${facts.floor} m² of living space` : facts.erf ? ` on a ${facts.erf} m² erf` : "";
          const extra = notes.length ? ` Highlights: ${notes.join(", ")}.` : "";
          const desc = `A ${facts.beds} bedroom, ${facts.baths} bathroom ${what} in ${facts.suburb}, Potchefstroom${size}. ${facts.parking ? `Parking for ${facts.parking}.` : ""}${extra} ${kind === "rent" ? "Available to rent through Century 21 Potchefstroom." : "Contact Century 21 Potchefstroom to arrange a viewing."}`.replace(/\s+/g, " ").trim();
          out.innerHTML = `<div class="pad stack">
              <div class="tiny">First draft. Check every fact before you publish.</div>
              <label class="stack small" style="font-weight:500">Heading<input class="field" id="nl-head" value="${esc(heading.charAt(0).toUpperCase() + heading.slice(1))}"></label>
              <label class="stack small" style="font-weight:500">Description<textarea class="field" id="nl-desc" style="min-height:170px;padding:var(--s3);line-height:1.5">${esc(desc)}</textarea></label>
              <div class="row-btns"><button class="btn btn-primary" id="publish" type="button">Publish to website</button></div>
            </div>`;
          $("#publish").addEventListener("click", (e) => {
            const h = live ? live.addListing({ ...facts, status: "active", heading: $("#nl-head").value.trim(), desc: $("#nl-desc").value.trim(), photos: [], town: "Potchefstroom", agent: "" }) : null;
            e.target.disabled = true;
            const matches = h ? alertMatches(h) : [];
            out.innerHTML = `<div class="pad stack"><h2 class="ed-title" style="display:flex;gap:var(--s3);align-items:center">Published <span class="tag ok">Live</span></h2>
              <p style="margin:0">It's on the website now${kind === "sale" ? ", at the top of Latest homes for sale" : " under To Rent"}.${matches.length ? ` <b>${matches.length} email-alert ${matches.length === 1 ? "sign-up matches" : "sign-ups match"}.</b>` : ""}</p>
              <div class="row-btns">${h ? `<a class="btn btn-quiet" href="${WEB}listing.html?key=${encodeURIComponent(h.key)}" target="_blank" rel="noopener">View on website ↗</a><a class="btn btn-quiet" href="#listings/${encodeURIComponent(h.key)}">Set a show day</a>` : ""}</div></div>`;
            toast("Published to the website");
          });
        });
      });
    },
    listings(sub) {
      const q = $("#lq");
      q.addEventListener("input", () => { listFilter.q = q.value; const pos = q.selectionStart; render(); const n = $("#lq"); n.focus(); n.setSelectionRange(pos, pos); });
      document.querySelectorAll("[data-kind]").forEach((b) => b.addEventListener("click", () => { listFilter.kind = b.dataset.kind; render(); }));
      $("#lstatus").addEventListener("change", (e) => { listFilter.status = e.target.value; render(); });
      const f = $("#ed");
      if (!f) return;
      const h = officeHomes().find((x) => x.key === sub);
      let status = h.status || "active";
      f.querySelectorAll("[data-status]").forEach((b) => b.addEventListener("click", () => {
        status = b.dataset.status;
        f.querySelectorAll("[data-status]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      }));
      f.show.addEventListener("change", () => (f.querySelector(".show-times").hidden = !f.show.checked));
      const num = (v) => Number(String(v).replace(/[^\d.]/g, "")) || 0;
      f.price.addEventListener("blur", () => { if (num(f.price.value)) f.price.value = fmtR(num(f.price.value)); });
      f.addEventListener("submit", (e) => {
        e.preventDefault();
        const price = num(f.price.value);
        const start = Number(f.start.value), end = Number(f.end.value);
        if (!price) { $("#ed-err").textContent = "Add a price, like R1,250,000."; f.price.focus(); return; }
        if (f.show.checked && end <= start) { $("#ed-err").textContent = "The show has to end after it starts."; f.end.focus(); return; }
        const before = { price: h.price, status: h.status || "active", onShow: h.onShow || null };
        const patch = { price, status, onShow: f.show.checked && status !== "sold" ? { date: ymd(sunday()), start, end } : null };
        if (live) live.patchListing(h.key, patch, "Office");
        render();
        toast("Saved. The website shows it now.", () => { if (live) live.patchListing(h.key, before, "Office"); render(); });
      });
      const notify = $("#notify");
      if (notify) notify.addEventListener("click", () => { notify.outerHTML = "<span>Emails queued.</span>"; toast("Alert emails queued for this listing"); });
    },
    reports() {
      $("#send-report").addEventListener("click", (e) => {
        e.target.disabled = true; e.target.textContent = "Sent";
        toast("Report sent to Pieter on WhatsApp", () => { e.target.disabled = false; e.target.textContent = "Send to Pieter"; });
      });
    },
    fica() {
      const r = $("#request");
      if (!r) return;
      r.addEventListener("click", () => {
        r.outerHTML = `<span class="tag warn">Asked 08:07</span>`;
        $("#trail").insertAdjacentHTML("afterbegin", `<li><span class="ts">28 Nov 08:07</span><span>Upload link for proof of address sent to Naledi again by the agent.</span></li>`);
        fica[0].trail.unshift(["28 Nov 08:07", "Upload link for proof of address sent to Naledi again by the agent."]);
        fica[0].checks[1][2] = "warn"; fica[0].checks[1][3] = "Asked 08:07";
      });
    },
    devs() {
      const dev = developments[0];
      const panel = $("#plot-panel");
      const owners = { reserved: "Reserved for Thabo and Lerato Mokoena until 4 Dec", sold: "Sold · transfer in progress" };
      const plan = SitePlan($("#plan"), dev.plots, {
        id: "app", allPlotsSelectable: true, label: "Mooirivier Mews site plan",
        onSelect(p) {
          const tag = p.status === "available" ? `<span class="tag available">Open</span>` : `<span class="tag ${p.status}">${p.status === "sold" ? "Sold" : "Reserved"}</span>`;
          panel.innerHTML = `
            <div class="pick-body">
              <h2 style="font-size:20px;font-weight:600;margin:0 0 var(--s2);display:flex;gap:var(--s3);align-items:center">Plot ${p.n} ${tag}</h2>
              <div style="font-size:24px;font-weight:600;font-variant-numeric:tabular-nums;margin-bottom:var(--s4)">${fmtR(p.price)}</div>
              <dl class="facts-list" style="margin-bottom:var(--s5)"><dt>Unit</dt><dd>${p.name}</dd><dt>Rooms</dt><dd>${p.beds} bed · ${p.baths} bath</dd><dt>Size</dt><dd>${p.size} m²</dd><dt>Keys from</dt><dd>${p.ready}</dd></dl>
              ${p.status === "available" ? `
                <label class="stack small" style="font-weight:500">Reserve for
                  <select class="field" id="client"><option>Karin Venter</option><option>Sipho Dlamini</option><option>Ruan Pretorius</option></select>
                </label>
                <button class="btn btn-primary" id="reserve" style="width:100%;margin-top:var(--s3)">Reserve plot ${p.n} for 7 days</button>` :
                `<p class="muted small" style="margin:0">${owners[p.status]}</p>`}
            </div>`;
          const btn = $("#reserve");
          if (btn) btn.addEventListener("click", () => {
            const who = $("#client").value;
            plan.refresh(p.n, "reserved"); updateCounts();
            if (live) live.setPlot(p.n, "reserved", who); // the website shows one home fewer, straight away
            panel.innerHTML = `<div class="pick-body"><h2 style="font-size:20px;font-weight:600;margin:0 0 var(--s2)">Plot ${p.n} <span class="tag reserved">Reserved</span></h2><p class="muted" style="margin:0">Held for ${who} until 5 Dec. The website now shows one home fewer.</p></div>`;
            toast(`Plot ${p.n} reserved for ${who}`, () => {
              plan.refresh(p.n, "available"); updateCounts(); plan.select(p.n);
              if (live) live.setPlot(p.n, "available", who);
            });
          });
        },
      });
      // Changes made in another tab of the agent app
      if (live) devsUnsub = live.on((change) => {
        if (change.type !== "plot") return;
        const p = dev.plots.find((x) => x.n === change.n);
        if (p && p.status !== change.status) { plan.refresh(p.n, change.status); updateCounts(); }
      });
      function updateCounts() {
        rollNumber($("#c-open"), dev.plots.filter((x) => x.status === "available").length);
        rollNumber($("#c-res"), dev.plots.filter((x) => x.status === "reserved").length);
      }
    },
  };

  /* ---------- Router ---------- */
  let devsUnsub = null;
  function render() {
    if (devsUnsub) { devsUnsub(); devsUnsub = null; }
    const [id, sub] = (location.hash.slice(1) || "today").split("/");
    const key = screens[id] ? id : "today";
    shell(key);
    $("#main").innerHTML = screens[key](sub);
    document.title = `${(routes.find((r) => r[0] === key) || ["", "More"])[1]} · Century 21 Potchefstroom office app (concept)`;
    document.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => (location.hash = b.dataset.go)));
    bind[key] && bind[key](sub);
    window.dispatchEvent(new CustomEvent("c21-render", { detail: { id: key, sub } }));
  }
  window.addEventListener("hashchange", () => { render(); $("#main").focus({ preventScroll: true }); window.scrollTo(0, 0); });

  // A viewing request from the website arrives while the app is open
  if (live) live.on((change) => {
    if (change.type === "reset") return location.reload();
    const [id] = (location.hash.slice(1) || "today").split("/");
    if (change.type === "alert") { if (id === "today" || id === "alerts") render(); else shell(id); toast(`New email-alert sign-up: ${change.alert.email}`); return; }
    if (change.type === "listing") { if (["today", "listings"].includes(id)) render(); return; }
    if (change.type !== "lead") return;
    if (id === "today" || id === "leads") render(); else shell(id);
    toast(`New website request from ${change.lead.name}`);
  });

  // Shared with the other app files (office-data.js, assistant.js, office-screens.js)
  window.C21App = {
    screens, bind, routes, tabs, persona, render, toast, pending, esc, icons, I,
    officeHomes, websiteLeads, allLeads, leads, deals, fica, STAGES, dealLine, fmtR,
    live, OL, WEB, titleOf, thumb, statusTag, sunday, ymd, dayLabel, hh, alertMatches,
    start() { render(); },
  };
})();

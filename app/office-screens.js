/* Century 21 Potchefstroom office app: the screens for running the office.
 *
 * Today (one per role: agent, principal, rentals), Contacts, Mandates and valuations, Rentals,
 * Marketing, Team, Compliance and Money, plus the transfer detail on Deals.
 * Data: office-data.js (sample). Drafts and the chat: assistant.js.
 */
(function () {
  const A = window.C21App, O = window.C21Office, AI = window.C21Assistant;
  const { esc } = A;
  const fmtR = O.fmtR;
  const $ = (s, r = document) => r.querySelector(s);
  const I = A.I;
  const icon = {
    contacts: I('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>'),
    mandates: I('<path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4M10 17l2 2 4-4"/>'),
    rentals: I('<rect x="3" y="11" width="18" height="10" rx="1"/><path d="M7 11V7a5 5 0 0 1 10 0v4M12 15v2"/>'),
    marketing: I('<path d="M3 11v2a1 1 0 0 0 1 1h3l6 4V6L7 10H4a1 1 0 0 0-1 1zM17 8a5 5 0 0 1 0 8"/>'),
    team: I('<circle cx="12" cy="7" r="3.5"/><path d="M5 21a7 7 0 0 1 14 0"/>'),
    shield: I('<path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z"/><path d="m9 12 2 2 4-4"/>'),
    money: I('<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v6M18 9v6"/>'),
  };
  const ago = (d) => { const m = Math.max(0, Math.round((Date.now() - new Date(d)) / 6e4)); return m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d`; };
  const time = (d) => d.toTimeString().slice(0, 5);
  const tagFor = (s) => ({ ok: "ok", warn: "warn", err: "err" }[s] || "");
  const kpi = (n, label, href, tone = "") => `<a class="card stat ${tone}" ${href ? `href="${href}"` : ""}><b>${n}</b><span>${label}</span></a>`;
  const compact = (list) => list.length ? `<div class="draft-list compact">${list.map((d) => AI.card(d, { compact: true })).join("")}</div>` : `<div class="card pad muted">All caught up.</div>`;

  /* ================= Today, one per role ================= */
  const leadsWaiting = () => {
    const web = A.websiteLeads().map((w) => ({ name: w.name, what: w.facts.Request, at: A.live ? new Date(A.live.leads().find((x) => x.id === w.id).at) : new Date(), go: "#leads/" + w.id }));
    return web.concat([{ name: "Ruan Pretorius", what: "WhatsApp · Grimbeeck Park", at: O.at(0, 7, 52), go: "#leads/pretorius", draft: true }]);
  };
  function speedToLead() {
    const l = leadsWaiting();
    return `<div class="card s2l">${l.map((x) => {
      const mins = (Date.now() - x.at) / 6e4, tone = mins < 5 ? "ok" : mins < 30 ? "warn" : "err";
      return `<a class="s2l-row" href="${x.go}"><span class="s2l-clock ${tone}">${ago(x.at)}</span><div><b>${esc(x.name)}</b><span>${esc(x.what)}${x.draft ? " · reply drafted" : ""}</span></div><span class="arrow" aria-hidden="true">→</span></a>`;
    }).join("")}</div><p class="tiny" style="margin-top:var(--s2)">Time since the lead arrived. Under 5 minutes is green: the first agent to answer usually gets the viewing.</p>`;
  }
  const agentToday = () => {
    const me = AI.me(), drafts = AI.open(), hot = drafts.filter((d) => d.priority === 1);
    const myDeals = O.commissions.filter((c) => c.agent === me.id && !c.paid);
    const earn = myDeals.reduce((t, c) => t + c.price * c.pct / 100 * c.split / 100, 0);
    return `
    <header class="page-head"><div><p class="kicker mono">${new Date().toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long" })}</p>
      <h1>Good day, ${esc(me.first)}.</h1>
      <p class="brief">${O.diary.length} appointments today, the first at ${time(O.diary[0].at)}. ${drafts.length} drafts are ready to send, ${hot.length} of them first. ${leadsWaiting().length} ${leadsWaiting().length === 1 ? "lead is" : "leads are"} waiting for a reply.</p></div>
      <a class="btn btn-primary" href="#assistant">Review ${drafts.length} drafts</a></header>
    <div class="today-grid">
      <section><h2 class="h2">Send these first</h2>${compact(hot.slice(0, 4))}</section>
      <section><h2 class="h2">Leads waiting</h2>${speedToLead()}
        <h2 class="h2">Your day</h2><div class="card diary">${O.diary.map((d) => `<div class="drow"><span class="dtime">${time(d.at)}</span><div><b>${esc(d.what)}</b><span>${esc(d.where)}</span></div></div>`).join("")}</div></section>
    </div>
    <div class="stat-row" style="margin-top:var(--s6)">
      ${kpi(O.agent(me.id).stats.listings, "your listings", "#listings")}
      ${kpi(myDeals.length, "deals on the way to transfer", "#deals")}
      ${kpi(fmtR(earn), "your share of commission coming", "#money")}
      ${kpi(O.agent(me.id).stats.replyMins + " min", "your average first reply", "#team")}
    </div>
    <h2 class="h2">Clients</h2>
    <div class="card deals">${A.deals.slice(0, 4).map((d) => `<a class="deal" href="#deals/${d.id}"><div><div class="who">${d.who}</div><div class="what">${d.what}</div></div><div>${A.dealLine(d.stage)}</div><div class="next">${d.flag ? `<span class="tag err" style="margin-bottom:4px">Blocked</span><br>` : ""}${d.next}</div></a>`).join("")}</div>`;
  };
  const principalToday = () => {
    const due = O.commissions.filter((c) => !c.paid);
    const flags = O.compliance.filter((c) => c.state !== "ok");
    const soon = O.mandates.filter((m) => O.daysUntil(m.end) <= 21 || !m.signed);
    return `
    <header class="page-head"><div><p class="kicker mono">Office pulse · ${new Date().toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long" })}</p>
      <h1>Good day, Marius.</h1>
      <p class="brief">${fmtR(due.reduce((t, c) => t + c.price * c.pct / 100, 0))} commission is on its way across ${due.length} deals. ${flags.length} compliance items need attention. Average first reply to leads: ${Math.round(O.agents.reduce((t, a) => t + a.stats.replyMins, 0) / O.agents.length)} minutes.</p></div>
      <a class="btn btn-primary" href="#assistant">Review drafts</a></header>
    <div class="stat-row">
      ${kpi(A.officeHomes().filter((h) => h.kind === "sale" && h.status !== "sold").length + " / 424", "for sale (concept / office)", "#listings")}
      ${kpi(fmtR(due.reduce((t, c) => t + c.price, 0)), "in deals to transfer", "#money")}
      ${kpi(O.compliance.filter((c) => c.state === "err").length, "compliance blocker", "#compliance", "bad")}
      ${kpi(O.rentals.filter((r) => r.arrearsDays).length, "tenant in arrears", "#rentals")}
    </div>
    <div class="today-grid">
      <section><h2 class="h2">Compliance</h2><div class="card checks">${flags.map((c) => `<a class="check" href="${c.go || "#compliance"}"><div><div class="c-t">${c.area}</div><div class="c-d">${esc(c.value)}</div></div><span class="tag ${tagFor(c.state)}">${c.state === "err" ? "Fix now" : "Check"}</span></a>`).join("")}</div>
        <h2 class="h2">Mandates</h2><div class="card checks">${soon.map((m) => `<a class="check" href="#mandates"><div><div class="c-t">${esc(m.property)}</div><div class="c-d">${esc(m.seller)} · ${O.agent(m.agent).name}</div></div><span class="tag ${m.signed ? (O.daysUntil(m.end) < 0 ? "err" : "warn") : "err"}">${!m.signed ? "Not signed" : O.daysUntil(m.end) < 0 ? "Lapsed" : `${O.daysUntil(m.end)} days left`}</span></a>`).join("")}</div></section>
      <section><h2 class="h2">The team today</h2>${teamTable(true)}
        <h2 class="h2">Your drafts</h2>${compact(AI.open().slice(0, 3))}</section>
    </div>`;
  };
  const rentalsToday = () => {
    const R = O.rentals;
    return `
    <header class="page-head"><div><p class="kicker mono">Rentals · ${new Date().toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long" })}</p>
      <h1>Good day, Lize.</h1>
      <p class="brief">97% of this month's rent is in. 1 tenant is late, 1 geyser burst this morning, 1 lease is inside its renewal notice window, and 1 family moves out next week.</p></div>
      <a class="btn btn-primary" href="#assistant">Review ${AI.open().length} drafts</a></header>
    <div class="stat-row">${kpi("97%", "rent collected", "#rentals")}${kpi("61", "managed rentals", "#rentals")}${kpi(fmtR(702300), "deposits in trust", "#rentals")}${kpi(R.filter((r) => r.status === "vetting").length, "application to approve", "#rentals")}</div>
    <h2 class="h2">Send these first</h2>${compact(AI.open().filter((d) => d.priority === 1))}`;
  };
  A.screens.today = () => ({ agent: agentToday, principal: principalToday, rentals: rentalsToday }[AI.me().view])();

  /* ================= Team and compliance ================= */
  function teamTable(short) {
    return `<div class="card table-wrap"><table class="tbl"><thead><tr><th>Practitioner</th><th class="num">First reply</th><th class="num">Listings</th>${short ? "" : `<th class="num">Viewings (30 d)</th><th class="num">Sold (90 d)</th><th>FFC</th><th class="num">CPD</th>`}</tr></thead><tbody>
      ${O.agents.map((a) => `<tr><td><b>${esc(a.name)}</b>${a.real ? "" : ` <span class="tiny">sample</span>`}<div class="tiny">${esc(a.role)}</div></td>
        <td class="num"><span class="tag ${a.stats.replyMins <= 5 ? "ok" : a.stats.replyMins <= 20 ? "warn" : "err"}">${a.stats.replyMins} min</span></td>
        <td class="num">${a.stats.rentals ? a.stats.rentals + " rentals" : a.stats.listings}</td>
        ${short ? "" : `<td class="num">${a.stats.viewings}</td><td class="num">${a.stats.sold}</td>
        <td><span class="tag ${a.ffc.status === "valid" ? "ok" : a.ffc.status === "renewal" ? "warn" : "err"}">${a.ffc.status === "valid" ? "Valid" : a.ffc.status === "renewal" ? "Waiting on PPRA" : "Missing"}</span></td>
        <td class="num"><span class="bar" style="--p:${a.cpd.done / a.cpd.need}"></span> ${a.cpd.done}/${a.cpd.need}</td>`}</tr>`).join("")}
    </tbody></table></div>`;
  }
  A.screens.team = () => `
    <header class="page-head"><div><h1>Team</h1><p>Speed to lead, activity and paperwork for every practitioner. Gail is on the office's website; the others are sample people.</p></div></header>
    ${teamTable(false)}
    <p class="tiny" style="margin-top:var(--s3)">First reply: average time from a lead arriving to the agent's first message, last 30 days. CPD: points this cycle (sample target).</p>`;
  A.screens.compliance = () => `
    <header class="page-head"><div><h1>Compliance</h1><p>Everything an inspection by the PPRA or the FIC would ask for, in one place, with the problems first.</p></div></header>
    <div class="card checks">${O.compliance.slice().sort((a, b) => "erwaok".indexOf(a.state.slice(0, 2)) - "erwaok".indexOf(b.state.slice(0, 2))).map((c) => `
      <${c.go ? `a href="${c.go}"` : "div"} class="check"><div><div class="c-t">${c.area}</div><div class="c-d">${esc(c.detail)}</div><div class="small" style="margin-top:4px">${esc(c.value)}</div></div><span class="tag ${tagFor(c.state)}">${c.state === "ok" ? "In order" : c.state === "err" ? "Fix now" : "Check"}</span></${c.go ? "a" : "div"}>`).join("")}</div>
    <p class="tiny" style="margin-top:var(--s3)">Sample statuses for the pitch. In production each line is checked automatically from the files in the app.</p>`;

  /* ================= Contacts ================= */
  A.screens.contacts = () => `
    <header class="page-head"><div><h1>Contacts</h1><p>Past clients, landlords and the people who refer business. The app watches for the moments that matter: anniversaries, birthdays, and signs someone may sell.</p></div></header>
    <div class="card checks">${O.contacts.map((c) => `
      <div class="check"><div><div class="c-t">${esc(c.name)} <span class="tag">${esc(c.tag)}</span></div><div class="c-d">${esc(c.note)}</div>
        ${c.signal ? `<div class="signal">${esc(c.signal)}</div>` : ""}${c.event ? `<div class="signal">${esc(c.event.label)} ${c.event.in ? "tomorrow" : "today"}</div>` : ""}</div>
        <button class="btn btn-quiet" type="button" data-ask="${esc(c.name)}">Draft a message</button></div>`).join("")}</div>`;
  A.bind.contacts = () => document.querySelectorAll("[data-ask]").forEach((b) => b.addEventListener("click", () => {
    const n = b.dataset.ask;
    const id = /Patel/.test(n) ? "signal-patel" : /Joubert/.test(n) ? "anniv-joubert" : /Nel/.test(n) ? "quote-nel" : "";
    if (id) location.hash = "#assistant/" + id; else AI.openWith("Who should I call today?");
  }));

  /* ================= Mandates and valuations ================= */
  A.screens.mandates = () => `
    <header class="page-head"><div><h1>Mandates and valuations</h1><p>Every seller's mandate with its end date, and valuation requests with a market report ready before you arrive.</p></div></header>
    <h2 class="h2">Valuation requests</h2>
    <div class="card checks">${O.valuations.map((v) => `<div class="check"><div><div class="c-t">${esc(v.owner)} · ${esc(v.suburb)}</div><div class="c-d">${v.beds} bed, ${v.size} m² · ${esc(v.notes)} · ${esc(v.source)}</div><div class="signal">${esc(AI.cmaDoc(v).text)}</div></div>
      ${v.id === "v1" ? `<a class="btn btn-quiet" href="#assistant/cma-steyn">Open report</a>` : `<button class="btn btn-quiet" type="button" data-cma="${v.id}">Make report</button>`}</div>`).join("")}</div>
    <h2 class="h2">Mandates</h2>
    <div class="card table-wrap"><table class="tbl"><thead><tr><th>Property</th><th>Seller</th><th>Type</th><th class="num">Price</th><th class="num">Days on market</th><th class="num">Enquiries</th><th>Ends</th></tr></thead><tbody>
      ${O.mandates.map((m) => { const left = O.daysUntil(m.end); return `<tr><td><b>${esc(m.property)}</b><div class="tiny">${O.agent(m.agent).name}</div></td><td>${esc(m.seller)}</td><td>${m.type === "sole" ? "Sole" : "Open"}</td><td class="num">${fmtR(m.price)}</td><td class="num">${m.daysOn}</td><td class="num">${m.enquiries}</td>
        <td>${!m.signed ? `<span class="tag err">Not signed</span>` : left < 0 ? `<span class="tag err">Lapsed ${-left} d ago</span>` : left <= 21 ? `<span class="tag warn">${left} days</span>` : `<span class="tag ok">${O.fmtDate(m.end)}</span>`}</td></tr>`; }).join("")}
    </tbody></table></div>`;
  A.bind.mandates = () => document.querySelectorAll("[data-cma]").forEach((b) => b.addEventListener("click", () => {
    const v = O.valuations.find((x) => x.id === b.dataset.cma);
    const id = "cma-" + v.id;
    const st = AI.state();
    if (!AI.build().some((d) => d.id === id)) st.extra.push({ id, owner: AI.me().id, group: "Sellers", kind: "doc", to: v.owner, via: "Email", subject: `Market valuation: ${v.suburb}`, html: AI.cmaDoc(v).html, why: "Made from the valuation request.", uses: ["Office listings"], priority: 2 });
    try { localStorage.setItem("c21-ai-v1", JSON.stringify(st)); } catch (e) {}
    location.hash = "#assistant/" + id;
  }));

  /* ================= Rentals ================= */
  const rentState = { vetting: "Waiting for the landlord", job: "Waiting for the landlord" };
  A.screens.rentals = () => {
    const R = O.rentals;
    const label = { renewal: ["Renewal notice due", "warn"], arrears: ["Rent late", "err"], "moving-out": ["Moving out", "warn"], maintenance: ["Urgent repair", "err"], vetting: ["Application", "warn"] };
    return `
    <header class="page-head"><div><h1>Rentals</h1><p>99 rentals on the website, 61 fully managed. These need someone this week.</p></div></header>
    <div class="stat-row">${kpi("97%", "rent collected this month")}${kpi(fmtR(702300), "deposits in an interest-bearing trust account")}${kpi("3", "leases ending in 90 days")}${kpi("1", "open maintenance job")}</div>
    <div class="card checks">${R.map((r) => `
      <div class="check"><div><div class="c-t">${esc(r.unit)}</div><div class="c-d">${esc(r.tenant)} · landlord ${esc(r.landlord)} · ${fmtR(r.rent)} a month · lease ends ${O.fmtDate(r.end)}</div>
        ${r.status === "renewal" ? `<div class="signal">${O.businessDays(r.end)} business days left: inside the 40–80 day notice window (Consumer Protection Act)</div>` : ""}
        ${r.status === "arrears" ? `<div class="signal">${fmtR(r.owed)} outstanding, ${r.arrearsDays} days late</div>` : ""}
        ${r.status === "moving-out" ? `<div class="signal">Joint move-out inspection ${O.fmtDate(r.inspection)} · deposit ${fmtR(r.deposit)} plus interest</div>` : ""}
        ${r.status === "maintenance" ? `<div class="signal">${esc(r.job.what)} · reported ${time(r.job.when)} · quote ${fmtR(r.job.quote)} · ${rentState.job}</div>` : ""}
        ${r.status === "vetting" ? `<div class="vet">${Object.entries(r.vetting).map(([k, v]) => `<span><b>${k === "id" ? "ID" : k[0].toUpperCase() + k.slice(1)}</b> ${esc(v)}</span>`).join("")}</div><div class="signal">${rentState.vetting}</div>` : ""}
      </div><span class="tag ${label[r.status][1]}">${label[r.status][0]}</span></div>`).join("")}</div>
    <h2 class="h2">Drafts for rentals</h2>${compact(AI.build().filter((d) => d.group === "Rentals" && !AI.state().status[d.id]))}`;
  };
  A.bind.rentals = () => AI.wireCards($("#main"), () => A.render());

  /* ================= Marketing ================= */
  A.screens.marketing = () => {
    const M = O.marketing;
    return `
    <header class="page-head"><div><h1>Marketing</h1><p>Portals, content shoots and posts for every listing, so nothing goes live half-done.</p></div><a class="btn btn-primary" href="#studio">New listing</a></header>
    <h2 class="h2">Portals</h2>
    <div class="card checks">${M.portals.map((p) => `<div class="check"><div><div class="c-t">${p.name}</div><div class="c-d">${p.live} live · ${esc(p.note)}</div></div><span class="tag ${p.issues ? "warn" : "ok"}">${p.issues ? p.issues + " to fix" : "In sync"}</span></div>`).join("")}</div>
    <h2 class="h2">Photo and film shoots <span class="tiny">by arise productions</span></h2>
    <div class="card checks">${M.shoots.map((s) => `<div class="check"><div><div class="c-t">${esc(s.property)}</div><div class="c-d">${esc(s.what)}${s.when ? " · " + s.when.toLocaleDateString("en-ZA", { weekday: "short", day: "numeric", month: "short" }) + " " + time(s.when) : ""}</div></div>
      ${s.status === "booked" ? `<span class="tag ok">Booked</span>` : `<button class="btn btn-quiet" type="button" data-book>Book a shoot</button>`}</div>`).join("")}</div>
    <h2 class="h2">This week's posts</h2>
    <div class="card checks">${M.posts.map((p) => `<div class="check"><div><div class="c-t">${esc(p.what)}</div><div class="c-d">${O.fmtDate(O.at(p.day))} · ${esc(p.channel)}</div></div>
      ${p.status === "draft" ? `<a class="btn btn-quiet" href="#assistant/post-show">Review draft</a>` : `<span class="tag ${p.status === "scheduled" ? "ok" : ""}">${p.status === "scheduled" ? "Scheduled" : "Idea"}</span>`}</div>`).join("")}</div>`;
  };
  A.bind.marketing = () => { const b = document.querySelector("[data-book]"); if (b) b.addEventListener("click", () => { b.outerHTML = `<span class="tag warn">Requested</span>`; A.toast("Shoot request sent to arise productions (demo)"); }); };

  /* ================= Money ================= */
  A.screens.money = () => {
    const C = O.commissions;
    const fee = (c) => c.price * c.pct / 100;
    return `
    <header class="page-head"><div><h1>Money</h1><p>Commission from offer to payment, the agent's split, and what's held in trust.</p></div></header>
    <div class="stat-row">${kpi(fmtR(C.filter((c) => !c.paid).reduce((t, c) => t + fee(c), 0)), "commission on its way (excl. VAT)")}${kpi(fmtR(C.filter((c) => c.paid).reduce((t, c) => t + fee(c), 0)), "paid this month")}${kpi(fmtR(275600), "sales deposits held in trust")}${kpi("Reconciled", "trust account, November")}</div>
    <div class="card table-wrap"><table class="tbl"><thead><tr><th>Deal</th><th>Agent</th><th class="num">Price</th><th class="num">Commission</th><th class="num">Agent's share</th><th>Status</th></tr></thead><tbody>
      ${C.map((c) => `<tr><td><b>${esc(c.deal)}</b></td><td>${O.agent(c.agent).name}</td><td class="num">${fmtR(c.price)}</td><td class="num">${fmtR(fee(c))}<div class="tiny">${c.pct}% + VAT ${fmtR(fee(c) * O.VAT)}</div></td><td class="num">${fmtR(fee(c) * c.split / 100)}<div class="tiny">${c.split}%</div></td><td><span class="tag ${c.paid ? "ok" : /Registered/.test(c.status) ? "warn" : ""}">${esc(c.status)}</span></td></tr>`).join("")}
    </tbody></table></div>`;
  };

  /* ================= Deals: the transfer path ================= */
  const baseDeals = A.screens.deals;
  A.screens.deals = (sub) => {
    const html = baseDeals(sub);
    const d = A.deals.find((x) => x.id === sub) || A.deals[0];
    const t = O.transfers[d.id];
    if (!t) return html;
    const fee = t.price * t.commission / 100;
    const extra = `<div class="card pad xfer">
        <div class="tiny">Offer to transfer</div>
        <ol class="miles">${t.steps.map(([s, w, st]) => `<li class="${st}"><span class="pt"></span><span>${s}</span><span class="when">${w}</span></li>`).join("")}</ol>
        <dl class="facts-list" style="margin-top:var(--s4)"><dt>Price</dt><dd>${fmtR(t.price)}</dd><dt>Deposit in trust</dt><dd>${t.deposit ? fmtR(t.deposit) : "None (100% bond)"}</dd><dt>Conveyancer</dt><dd>${esc(t.conveyancer)}</dd><dt>Bond</dt><dd>${esc(t.originator)}</dd><dt>Commission</dt><dd>${fmtR(fee)} + VAT</dd><dt>Agent</dt><dd>${O.agent(t.agent).name}</dd></dl>
        <div class="row-btns" style="margin-top:var(--s4)"><button class="btn btn-quiet" type="button" id="ask-deal">Ask the assistant</button></div>
      </div>`;
    return html + `<div class="xfer-wrap">${extra}</div>`;
  };
  const baseBindDeals = A.bind.deals;
  A.bind.deals = (sub) => { baseBindDeals && baseBindDeals(sub); const b = $("#ask-deal"); if (b) b.addEventListener("click", () => AI.openWith("Where do the deals stand?")); };
  A.bind.today = () => AI.wireCards($("#main"), () => A.render());

  /* ================= Menu ================= */
  const add = (r, at) => (at == null ? A.routes.push(r) : A.routes.splice(at, 0, r));
  add(["contacts", "Contacts", icon.contacts, null, "Selling"]);
  add(["mandates", "Mandates", icon.mandates, () => O.mandates.filter((m) => !m.signed || O.daysUntil(m.end) <= 21).length, "Selling"]);
  add(["rentals", "Rentals", icon.rentals, () => O.rentals.filter((r) => ["arrears", "maintenance"].includes(r.status)).length, "Rentals"]);
  add(["marketing", "Marketing", icon.marketing, null, "Marketing"]);
  add(["team", "Team", icon.team, null, "Office"]);
  add(["compliance", "Compliance", icon.shield, () => O.compliance.filter((c) => c.state === "err").length, "Office"]);
  add(["money", "Money", icon.money, null, "Office"]);
  // Order the menu by group and a sensible order inside each group
  const devs = A.routes.find((r) => r[0] === "devs"); if (devs) devs[4] = "Hidden";   // the old sample development stays reachable by link only
  const ORDER = ["today", "assistant", "leads", "listings", "contacts", "mandates", "deals", "reports", "devs", "rentals", "marketing", "studio", "alerts", "team", "compliance", "fica", "money"];
  A.routes.sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0]));
})();

/* Century 21 Potchefstroom office app: the assistant.
 *
 * Every morning it prepares the messages, letters, quotes and valuations the office would
 * otherwise type by hand, from what's already in the app: leads, listings, mandates, deals,
 * leases and contacts. Nothing goes to a client until a person approves it.
 *
 * Pitch version: the drafts and answers are written by rules from the app's own data, so it
 * runs free and offline. In production the same queue and chat call a language model
 * (Claude) with the same data and the same "approve before send" rule.
 */
window.C21Assistant = (function () {
  const A = window.C21App, O = window.C21Office;
  const { esc } = A;
  const fmtR = O.fmtR;
  const $ = (s, r = document) => r.querySelector(s);
  const STORE = "c21-ai-v1";

  /* ---------- Saved state: who's using the app, what was sent or skipped ---------- */
  const blank = () => ({ persona: "gail", status: {}, edits: {}, log: [], extra: [] });
  let state = (() => { try { return { ...blank(), ...JSON.parse(localStorage.getItem(STORE) || "{}") }; } catch (e) { return blank(); } })();
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* private mode: keep in memory */ } };
  window.addEventListener("c21-reset", () => { try { localStorage.removeItem(STORE); } catch (e) {} });

  const PERSONAS = {
    gail: { id: "gail", name: "Gail Chihanga", first: "Gail", org: "Agent · Century 21 Potchefstroom", initials: "GC", view: "agent" },
    marius: { id: "marius", name: "Marius Botha", first: "Marius", org: "Principal · Century 21 Potchefstroom", initials: "MB", view: "principal" },
    lize: { id: "lize", name: "Lize du Plessis", first: "Lize", org: "Rentals · Century 21 Potchefstroom", initials: "LD", view: "rentals" },
  };
  const me = () => PERSONAS[state.persona] || PERSONAS.gail;
  function setPersona(id) {
    state.persona = id; save();
    Object.assign(A.persona, { name: me().name, org: me().org, initials: me().initials });
    A.render();
  }

  /* ---------- Helpers ---------- */
  const homes = () => A.officeHomes();
  const sale = () => homes().filter((h) => h.kind === "sale" && h.status !== "sold");
  const first = (name) => String(name).replace(/^(Dr|Mr|Mrs|Ms)\s+/, "").split(/\s| and /)[0];
  const median = (xs) => { const s = xs.slice().sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0; };
  const round = (n, to) => Math.round(n / to) * to;
  const greet = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };

  /* ---------- Valuation (CMA) from the office's own listings ---------- */
  // Uses asking prices of similar homes for sale now. In production: sold prices from Lightstone / the deeds office.
  function cma({ suburb, beds, size }) {
    const all = sale().filter((h) => h.type !== "Vacant Land");
    let comps = all.filter((h) => h.suburb === suburb && Math.abs((h.beds || 0) - beds) <= 1);
    if (comps.length < 3) comps = comps.concat(all.filter((h) => !comps.includes(h) && Math.abs((h.beds || 0) - beds) <= 1)).slice(0, 5);
    comps = comps.slice(0, 5);
    const perM2 = comps.filter((h) => h.floor).map((h) => h.price / h.floor);
    const mid = size && perM2.length >= 2 ? median(perM2) * size : median(comps.map((h) => h.price));
    const lo = round(mid * 0.94, 10000), hi = round(mid * 1.06, 10000);
    return { comps, lo, hi, list: round(mid * 1.02, 5000), perM2: perM2.length ? round(median(perM2), 100) : 0 };
  }
  function cmaDoc(v) {
    const r = cma(v);
    const rows = r.comps.map((h) => `<tr><td>${esc(A.titleOf(h))}</td><td>${h.floor ? h.floor + " m²" : "–"}</td><td class="num">${fmtR(h.price)}</td></tr>`).join("");
    return {
      html: `<p class="doc-k">Market valuation · ${esc(v.suburb)}, Potchefstroom</p>
        <h3>What ${esc(v.owner ? first(v.owner) + "'s" : "this")} home could sell for</h3>
        <p>${v.beds} bedroom home${v.size ? `, about ${v.size} m²` : ""}${v.notes ? `. ${esc(v.notes)}` : ""}.</p>
        <div class="doc-range"><div><span>Likely selling range</span><b>${fmtR(r.lo)} – ${fmtR(r.hi)}</b></div><div><span>Suggested asking price</span><b>${fmtR(r.list)}</b></div></div>
        <table class="doc-table"><thead><tr><th>Similar homes on the market now</th><th>Size</th><th class="num">Asking</th></tr></thead><tbody>${rows}</tbody></table>
        <p class="doc-note">Based on ${r.comps.length} similar homes Century 21 Potchefstroom has for sale${r.perM2 ? ` (about ${fmtR(r.perM2)} per m²)` : ""}. Asking prices, not sold prices: the final valuation adds recent sales from the deeds office. This is a market opinion, not a sworn valuation.</p>`,
      text: `Likely selling range ${fmtR(r.lo)} – ${fmtR(r.hi)}. Suggested asking price ${fmtR(r.list)}. Based on ${r.comps.length} similar homes for sale.`,
      r,
    };
  }

  /* ---------- Quotes ---------- */
  // Office rates are sample numbers, editable in production settings.
  function commissionQuote({ owner, price, pct = 6.5 }) {
    const fee = price * pct / 100, vat = fee * O.VAT;
    return {
      html: `<p class="doc-k">Quote · selling your home</p>
        <h3>${owner ? esc(first(owner)) + ", here's" : "Here's"} what selling with us costs</h3>
        <table class="doc-table"><tbody>
          <tr><td>Asking price</td><td class="num">${fmtR(price)}</td></tr>
          <tr><td>Commission, ${pct}% (only paid when the sale registers)</td><td class="num">${fmtR(fee)}</td></tr>
          <tr><td>VAT, 15%</td><td class="num">${fmtR(vat)}</td></tr>
          <tr class="tot"><td>Total, paid from the sale at transfer</td><td class="num">${fmtR(fee + vat)}</td></tr>
          <tr><td>You'd receive about (before bond cancellation and clearance costs)</td><td class="num">${fmtR(price - fee - vat)}</td></tr>
        </tbody></table>
        <p>Included: professional photos and a 45-second film by arise productions, Property24 and Private Property, our website and email alerts, Sunday show days, weekly seller reports, and FICA handled for you.</p>
        <p class="doc-note">Valid for 30 days. Commission is negotiable and set in the signed mandate.</p>`,
      total: fee + vat,
    };
  }
  function rentalQuote({ landlord, rent, plan = "full" }) {
    const pct = plan === "full" ? 10 : 0, monthly = rent * pct / 100, letting = rent * 0.5;
    return {
      html: `<p class="doc-k">Quote · managing your rental</p>
        <h3>${landlord ? esc(first(landlord)) + ", here's" : "Here's"} what ${plan === "full" ? "full management" : "finding a tenant"} costs</h3>
        <table class="doc-table"><tbody>
          <tr><td>Monthly rent</td><td class="num">${fmtR(rent)}</td></tr>
          <tr><td>Finding and vetting the tenant (once-off, half a month's rent)</td><td class="num">${fmtR(letting)}</td></tr>
          ${plan === "full" ? `<tr><td>Full management, 10% of rent a month</td><td class="num">${fmtR(monthly)}</td></tr>` : ""}
          <tr><td>VAT, 15% on our fees</td><td class="num">${fmtR((letting + monthly) * O.VAT)}</td></tr>
          <tr class="tot"><td>First month in total</td><td class="num">${fmtR((letting + monthly) * (1 + O.VAT))}</td></tr>
          ${plan === "full" ? `<tr><td>Every month after that</td><td class="num">${fmtR(monthly * (1 + O.VAT))}</td></tr>` : ""}
        </tbody></table>
        <p>${plan === "full" ? "Included: rent collection, arrears follow-up, inspections in and out, maintenance with your approval, the deposit in an interest-bearing account, and a monthly statement." : "Included: marketing, viewings, credit and reference checks, the lease, and the move-in inspection."}</p>
        <p class="doc-note">Sample office rates for the concept. Valid for 30 days.</p>`,
    };
  }

  /* ---------- The morning's drafts ---------- */
  // Each draft: id, owner (persona id or "office"), group, kind (whatsapp | email | doc), to, via, subject, body or html, why, uses, go
  function build() {
    const out = [];
    const add = (d) => out.push({ priority: 2, ...d });
    const M = O.mandates, R = O.rentals;

    // Leads: answer fast (Ruan wrote in Afrikaans)
    add({ id: "lead-ruan", owner: "gail", group: "Buyers", kind: "whatsapp", to: "Ruan Pretorius", via: "WhatsApp", priority: 1,
      body: "Goeie môre Ruan, ja, die huis in Grimbeeck Park is nog beskikbaar teen R2,150,000. Dit is Sondag van 14:00 tot 16:00 op skou. Pas 15:00 vir julle? Stuur gerus julle voorafgoedkeuringsbrief, dan kan ek dit vir die verkoper wys.",
      why: "He asked in Afrikaans at 07:52 and is pre-approved for R2.1m. Leads answered within 5 minutes are far more likely to book a viewing.", uses: ["Lead Desk", "Listing 117778647", "Show day"], go: "#leads/pretorius" });
    A.websiteLeads().forEach((w) => {
      const f = first(w.name), t = w.facts.Request;
      add({ id: "web-" + w.id, owner: "gail", group: "Buyers", kind: "whatsapp", to: w.name, via: `WhatsApp ${w.facts.Phone}`, priority: 1,
        body: t === "Valuation"
          ? `Hi ${f}, it's Gail from Century 21 Potchefstroom. Thanks for asking what your home is worth. I've pulled the homes like yours for sale in ${w.facts.Suburb || "your area"}. Could I pop round on Thursday at 10:00 or Friday at 15:00 to see it? It takes about 30 minutes.`
          : `Hi ${f}, it's Gail from Century 21 Potchefstroom. Thanks for your interest in ${w.facts.About || "the home"}. I can show it to you on Thursday at 17:30 or Saturday at 10:00. Which suits you? Are you already pre-approved for a bond, or should I put you in touch with a bond originator?`,
        why: `${t} from the website, ${w.facts.Received}. The website already sent an automatic thank-you; this is your personal follow-up.`, uses: ["Website", t], go: "#leads/" + w.id });
    });

    // Sellers
    const m1 = M[0];
    add({ id: "report-pieter", owner: "gail", group: "Sellers", kind: "email", to: m1.seller, via: m1.email, subject: "Your home this week: 412 views and 3 viewings",
      body: `Hi Pieter,\n\nThree buyers saw the house this week and all of them liked the garden and the borehole. 412 people looked at it online (18% more than last week) and 9 asked about it.\n\nOne couple wondered if the third bedroom is big enough for a nursery, and an investor felt the price is about R100,000 above similar homes in Baillie Park.\n\nSix buyers are booked for Sunday's show day. I suggest we keep the price until after Sunday and decide together on Monday.\n\nKind regards\nGail Chihanga\nCentury 21 Potchefstroom · 018 100 0041`,
      why: "Weekly seller report, written from your 3 viewing voice notes and the portal numbers. Sellers who hear from their agent every week stay with the agent.", uses: ["Voice notes", "Portal stats", "Show day"], go: "#reports" });
    add({ id: "mandate-pieter", owner: "gail", group: "Sellers", kind: "email", to: m1.seller, via: m1.email, subject: "Extending your mandate before Sunday's show day",
      body: `Hi Pieter,\n\nYour sole mandate with us ends on ${O.fmtDate(m1.end)}, ${O.daysUntil(m1.end)} days from now. With six buyers booked for Sunday, I'd like to keep marketing without a gap.\n\nI've attached a 60-day extension at the same price and terms. You can sign it on your phone in a minute.\n\nKind regards\nGail`,
      why: `Sole mandate ends in ${O.daysUntil(m1.end)} days. If it lapses, the listing has to come off the portals.`, uses: ["Mandate", "e-signature link"], go: "#mandates" });
    const m4 = M[3];
    add({ id: "sign-sarel", owner: "gail", group: "Sellers", kind: "whatsapp", to: m4.seller, via: "WhatsApp", priority: 1,
      body: `Hi Sarel, Gail here. Your townhouse is getting good interest (13 enquiries already). For the paperwork, please sign the mandate here before we meet at 14:00: [secure signing link]. It's the same 7% we discussed. Thanks!`,
      why: "This listing is live without a signed mandate on file. The office shouldn't market a property without one.", uses: ["Mandate", "Listing 117823369"], go: "#mandates" });
    const v1 = O.valuations[0];
    const c1 = cmaDoc(v1);
    add({ id: "cma-steyn", owner: "gail", group: "Sellers", kind: "doc", to: v1.owner, via: "Email + print for 09:00 visit", subject: `Market valuation: ${v1.suburb}`, priority: 1,
      html: c1.html, why: `For your 09:00 valuation visit. Built from ${c1.r.comps.length} similar homes the office has for sale.`, uses: ["Website valuation request", "Office listings"], go: "#mandates" });
    add({ id: "quote-steyn", owner: "gail", group: "Sellers", kind: "doc", to: v1.owner, via: "Email after the visit", subject: "Quote: selling your home",
      html: commissionQuote({ owner: v1.owner, price: c1.r.list, pct: 6.5 }).html, why: "Ready for after the valuation, using the suggested asking price. Change the % before you send it.", uses: ["Valuation", "Office commission rate"], go: "#mandates" });

    // Deals
    add({ id: "fica-naledi", owner: "gail", group: "Buyers", kind: "whatsapp", to: "Naledi Khumalo", via: "WhatsApp", priority: 1,
      body: "Hi Naledi, Gail here. We're nearly there! The bank needs one last thing before your bond can go in: a proof of address from the last 3 months (a utility bill or bank statement is fine). You can upload it safely here: [secure upload link]. Shout if you need help.",
      why: "Her bond application is waiting on FICA. Bond approval is due within 21 days of the offer.", uses: ["FICA Vault", "Offer to purchase"], go: "#fica" });
    add({ id: "conv-steyn", owner: "marius", group: "Deals", kind: "email", to: "Sample & Partners Attorneys", via: "conveyancing@example.co.za", subject: "Steyn / 22 Wolmarans St: registration date?",
      body: "Good morning\n\nThe transfer of 22 Wolmarans St, Baillie Park (Steyn) was lodged on 20 November. Could you let us know the expected registration date, so we can plan the keys and moving day with both parties?\n\nPlease also confirm that our commission invoice is on your statement of account.\n\nKind regards\nMarius Botha\nCentury 21 Potchefstroom",
      why: "Lodged 10 days ago. Registration usually follows within 7–10 working days of lodgement.", uses: ["Deal tracker", "Commission"], go: "#deals/steyn" });

    // Sphere
    add({ id: "anniv-joubert", owner: "gail", group: "Past clients", kind: "whatsapp", to: "Willem and Mari Joubert", via: "WhatsApp", priority: 3,
      body: "Hi Willem and Mari! Two years in your home today. Happy home anniversary from all of us at Century 21 Potchefstroom. If you ever want to know what it's worth now, I'm happy to send a quick update.",
      why: "Home anniversary today. Past clients are the cheapest source of the next listing.", uses: ["Contacts"], go: "#contacts" });
    add({ id: "signal-patel", owner: "gail", group: "Past clients", kind: "whatsapp", to: "Dr Ayesha Patel", via: "WhatsApp", priority: 2,
      body: "Hi Ayesha, Gail from Century 21 Potchefstroom. I noticed a few lovely homes coming up in Baillie Park. Are you thinking of buying again? I can set up an alert so you see new ones before they go on the portals.",
      why: "She searched Baillie Park homes on the website 4 times this week and is renting at the moment.", uses: ["Website searches", "Contacts"], go: "#contacts" });

    // Rentals
    const r1 = R[0], bd = O.businessDays(r1.end);
    add({ id: "renew-ndlovu", owner: "lize", group: "Rentals", kind: "email", to: r1.tenant, via: r1.tenantEmail, subject: "Your lease ends on " + O.fmtDate(r1.end) + ": would you like to renew?",
      body: `Dear Johannes\n\nYour lease for ${r1.unit} ends on ${O.fmtDate(r1.end)}. Your landlord is happy to renew for another 12 months at ${fmtR(Math.round(r1.rent * 1.06 / 50) * 50)} a month (a 6% increase).\n\nPlease let us know by ${O.fmtDate(O.at(21))} whether you'd like to renew or move out. If we don't hear from you, the lease will continue month to month on the same terms.\n\nKind regards\nLize du Plessis\nCentury 21 Potchefstroom Rentals`,
      why: `Lease ends in ${bd} business days. The Consumer Protection Act says tenants must be told 40–80 business days before a fixed-term lease ends.`, uses: ["Lease", "Landlord's instruction"], go: "#rentals", priority: 1 });
    const r2 = R[1];
    add({ id: "arrears-radebe", owner: "lize", group: "Rentals", kind: "whatsapp", to: r2.tenant, via: "WhatsApp", priority: 1,
      body: `Hi Mpho, this is Lize from Century 21 Potchefstroom Rentals. We haven't received this month's rent of ${fmtR(r2.owed)} for ${r2.unit} yet. If it's already paid, please send the proof of payment. If something's come up, let's talk today so we can agree on a plan.`,
      why: `Rent is ${r2.arrearsDays} days late. A friendly message now avoids a formal letter of demand later.`, uses: ["Rent roll"], go: "#rentals" });
    const r4 = R[3];
    add({ id: "maint-patel", owner: "lize", group: "Rentals", kind: "whatsapp", to: r4.landlord + " (landlord)", via: "WhatsApp", priority: 1,
      body: `Hi Ayesha, Lize here. The geyser at ${r4.unit} started leaking into the ceiling this morning. The plumber can replace it today for ${fmtR(r4.job.quote)} (quote attached). Your insurance may cover it; I can log the claim for you. May I go ahead?`,
      why: "Urgent maintenance needs the landlord's approval before work starts.", uses: ["Maintenance log", "Plumber's quote"], go: "#rentals" });
    const r3 = R[2];
    add({ id: "inspect-botha", owner: "lize", group: "Rentals", kind: "email", to: r3.tenant, via: r3.tenantEmail, subject: "Your move-out inspection",
      body: `Dear Botha family\n\nYour lease at ${r3.unit} ends on ${O.fmtDate(r3.end)}. We'd like to do the move-out inspection together with you on ${O.fmtDate(r3.inspection)} at 10:00.\n\nWe'll compare the house with the move-in inspection report, and your deposit of ${fmtR(r3.deposit)} plus interest will be refunded within 14 days of your move-out if there's no damage.\n\nKind regards\nLize du Plessis`,
      why: "The Rental Housing Act asks for a joint inspection within 3 days before the tenant moves out.", uses: ["Lease", "Move-in report", "Deposit account"], go: "#rentals" });
    add({ id: "quote-nel", owner: "lize", group: "Rentals", kind: "doc", to: "Frikkie Nel (landlord)", via: "Email", subject: "Quote: full management for your Die Bult flats", priority: 3,
      html: rentalQuote({ landlord: "Frikkie Nel", rent: 5800, plan: "full" }).html, why: "Two of his leases end in January. A full-management offer now could bring all three flats to the office.", uses: ["Contacts", "Rent roll"], go: "#rentals" });

    // Office
    add({ id: "ffc-kabelo", owner: "marius", group: "Office", kind: "email", to: "Kabelo Sithole", via: "kabelo@example.co.za", subject: "Your Fidelity Fund Certificate", priority: 1,
      body: "Hi Kabelo\n\nWe don't have a valid Fidelity Fund Certificate on file for you yet. Until it's issued you can't earn commission on a sale, so please upload it to the app this week, or let me know if the PPRA application is stuck and we'll sort it out together.\n\nThanks\nMarius",
      why: "No certificate on file. Commission can't be paid to a practitioner without one.", uses: ["Team compliance"], go: "#team" });
    add({ id: "inv-kerk", owner: "marius", group: "Office", kind: "email", to: "Sample & Partners Attorneys", via: "accounts@example.co.za", subject: "Commission: 14 Kerk St (registered 24 Nov)",
      body: `Good morning\n\nThe transfer of 14 Kerk St, Potchefstroom Central registered on 24 November. Please find our commission invoice attached: ${fmtR(1650000 * 0.06)} plus VAT of ${fmtR(1650000 * 0.06 * O.VAT)}, total ${fmtR(1650000 * 0.06 * (1 + O.VAT))}.\n\nKind regards\nCentury 21 Potchefstroom`,
      why: "Registered 6 days ago and not paid yet.", uses: ["Commission tracker"], go: "#money" });

    // Marketing
    add({ id: "post-show", owner: "gail", group: "Marketing", kind: "email", to: "Instagram + Facebook", via: "Social post", subject: "Show day post", priority: 3,
      body: "On show this Sunday, 14:00–16:00 📍 Grimbeeck Park\n\n3 bedrooms, a garden made for the kids and a borehole that keeps it green all year. R2,150,000.\n\nSee you there. Or WhatsApp us on 018 100 0041 to book your own time.\n\n#Potchefstroom #ShowDay #Century21",
      why: "Show-day posts go out on Thursday to fill Sunday's sign-in sheet.", uses: ["Listing 117778647", "Show day"], go: "#marketing" });

    return out.concat(state.extra || []);
  }

  const visibleTo = (d, who = state.persona, all = false) => all || d.owner === who || (who === "marius" && d.owner === "office");
  const open = (opts = {}) => build().filter((d) => !state.status[d.id] && visibleTo(d, state.persona, opts.all)).sort((a, b) => a.priority - b.priority);
  const count = () => open().length;

  /* ---------- One draft, ready to approve ---------- */
  const KIND = { whatsapp: "WhatsApp", email: "Email", doc: "Document" };
  function card(d, { compact = false } = {}) {
    const body = state.edits[d.id] ?? d.body;
    return `<article class="draft-card k-${d.kind}" data-draft="${d.id}">
      <header>
        <span class="dc-kind">${KIND[d.kind]}</span>
        <div class="dc-to"><b>${esc(d.to)}</b><span>${esc(d.via || "")}</span></div>
        ${d.priority === 1 ? `<span class="tag warn">Do first</span>` : ""}
      </header>
      ${d.subject ? `<div class="dc-subj">${esc(d.subject)}</div>` : ""}
      ${compact ? (d.kind === "doc" ? "" : `<p class="dc-peek">${esc((body || "").split("\n").find((l) => l.trim().length > 30) || "")}</p>`) :
        d.kind === "doc" ? `<div class="doc">${d.html}</div>` :
        `<label class="vh" for="t-${d.id}">Message to ${esc(d.to)}</label><textarea class="dc-text" id="t-${d.id}" rows="${Math.min(12, Math.max(4, Math.ceil(body.length / 70) + body.split("\n").length))}">${esc(body)}</textarea>`}
      <p class="dc-why"><b>Why now:</b> ${esc(d.why)}</p>
      ${compact ? "" : `<div class="dc-uses">${(d.uses || []).map((u) => `<span>${esc(u)}</span>`).join("")}</div>`}
      <div class="row-btns">
        ${compact ? `<button class="btn btn-primary" data-open="${d.id}" type="button">Review</button>` :
        `<button class="btn btn-primary" data-send="${d.id}" type="button">${d.kind === "doc" ? "Approve and email" : "Approve and send"}</button>
         ${d.kind === "doc" ? `<button class="btn btn-quiet" data-print="${d.id}" type="button">Print / PDF</button>` : ""}
         ${d.go ? `<a class="btn btn-quiet" href="${d.go}">Open</a>` : ""}`}
        <button class="btn btn-quiet" data-skip="${d.id}" type="button">Not now</button>
      </div>
    </article>`;
  }
  function wireCards(root, after) {
    root.querySelectorAll("[data-send]").forEach((b) => b.addEventListener("click", () => send(b.dataset.send, root, after)));
    root.querySelectorAll("[data-skip]").forEach((b) => b.addEventListener("click", () => decide(b.dataset.skip, "skipped", after)));
    root.querySelectorAll("[data-print]").forEach((b) => b.addEventListener("click", () => printDoc(b.dataset.print)));
    root.querySelectorAll("[data-open]").forEach((b) => b.addEventListener("click", () => (location.hash = "#assistant/" + b.dataset.open)));
    root.querySelectorAll(".dc-text").forEach((t) => t.addEventListener("input", () => { state.edits[t.id.slice(2)] = t.value; save(); }));
  }
  function send(id, root, after) {
    const d = build().find((x) => x.id === id);
    const t = root.querySelector(`#t-${CSS.escape(id)}`);
    if (t && !t.value.trim()) { t.focus(); return; }
    decide(id, "sent", after);
    state.log.unshift({ id, to: d.to, kind: d.kind, subject: d.subject || "", at: new Date().toISOString(), by: me().name });
    state.log = state.log.slice(0, 50); save();
    A.toast(`${d.kind === "whatsapp" ? "WhatsApp sent" : d.kind === "doc" ? "Emailed" : "Email sent"} to ${d.to} (demo)`, () => {
      delete state.status[id]; state.log.shift(); save(); after && after();
    });
  }
  function decide(id, how, after) {
    state.status[id] = how; save();
    if (how === "skipped") A.toast("Moved out of today's list", () => { delete state.status[id]; save(); after && after(); });
    after && after();
  }
  function printDoc(id) {
    const d = build().find((x) => x.id === id);
    const w = window.open("", "_blank");
    if (!w) { A.toast("Allow pop-ups to print"); return; }
    w.document.write(`<!doctype html><title>${esc(d.subject || "Document")}</title><link rel="stylesheet" href="../assets/tokens.css"><link rel="stylesheet" href="app.css"><body class="print-doc"><div class="doc-head"><b>CENTURY 21</b> Potchefstroom · 018 100 0041</div><div class="doc">${d.html}</div><p class="doc-note">Prepared for ${esc(d.to)} by ${esc(me().name)}, ${new Date().toLocaleDateString("en-ZA")}.</p><script>setTimeout(()=>print(),400)<\/script></body>`);
    w.document.close();
  }

  /* ---------- Chat: ask for anything, get a draft or an answer ---------- */
  const chat = { msgs: [], pending: null };
  const say = (text, extra = {}) => chat.msgs.push({ from: "ai", text, ...extra });
  const SUBURBS = () => [...new Set(sale().map((h) => h.suburb))].slice(0, 8);

  // Each intent: test, and run(slots) which may ask a question first
  const intents = [
    { id: "brief", test: /brief|today|morning|what should i|where do i start|plan my day/i, run: () => {
      const o = open(), d = O.diary;
      say(`${greet()}, ${me().first}. Here's your day:`, { list: [
        me().view === "agent" ? `${d.length} appointments, the first at ${d[0].at.toTimeString().slice(0, 5)}: ${d[0].what}.` : me().view === "rentals" ? "1 lease to renew (notice window open), 1 tenant in arrears, 1 urgent geyser, 1 move-out inspection." : "Compliance: 1 practitioner without a Fidelity Fund Certificate. 1 live listing without a signed mandate.",
        `${o.length} drafts are ready. ${o.filter((x) => x.priority === 1).length} should go first.`,
        A.websiteLeads().length ? `${A.websiteLeads().length} new website ${A.websiteLeads().length === 1 ? "request" : "requests"}: answer within 5 minutes.` : "No website requests waiting.",
      ], chips: ["Show me what to send first", "Who should I call today?"] });
    } },
    { id: "first", test: /send first|what to send|ready|approve/i, run: () => {
      const o = open().slice(0, 3);
      say(o.length ? "These three matter most. Check them and send:" : "You're all caught up. Nothing is waiting for approval.", { cards: o.map((x) => x.id) });
    } },
    { id: "calls", test: /call|follow.?up|who should|sphere|likely/i, run: () => {
      say("People worth a call today, and why:", { list: O.contacts.filter((c) => c.signal || c.event).map((c) => `${c.name} (${c.tag}): ${c.signal || c.event.label + (c.event.in ? " tomorrow" : " today")}`), chips: ["Draft a message to Dr Ayesha Patel", "Draft the anniversary message"] });
    } },
    { id: "patel", test: /ayesha|patel/i, run: () => say("Here's a light-touch message. She's renting now, so she may be ready to buy:", { cards: ["signal-patel"] }) },
    { id: "anniv", test: /anniversar|joubert|birthday/i, run: () => say("Ready to send:", { cards: ["anniv-joubert"] }) },
    { id: "cma", test: /cma|valuation|valu|worth|price my|what.*sell for/i, slots: ["suburb", "beds"], ask: {
        suburb: ["Which suburb is the home in?", SUBURBS],
        beds: ["How many bedrooms?", () => ["2 bedrooms", "3 bedrooms", "4 bedrooms", "5 bedrooms"]] },
      run: (s) => {
        const v = { owner: "", suburb: s.suburb, beds: parseInt(s.beds, 10) || 3, size: 0 };
        const doc = cmaDoc(v);
        const id = "chat-cma-" + Date.now();
        state.extra.push({ id, owner: state.persona, group: "Sellers", kind: "doc", to: "Seller (add name)", via: "Email", subject: `Market valuation: ${v.suburb}`, html: doc.html, why: "You asked for it in the chat.", uses: ["Office listings"], priority: 2 });
        save();
        say(`For a ${v.beds} bedroom home in ${v.suburb}: ${doc.text} Want a commission quote at the suggested price too?`, { cards: [id], chips: [`Quote selling at ${fmtR(doc.r.list)}`] });
      } },
    { id: "quote", test: /quote|what.*cost|fee|commission on/i, slots: ["what", "amount"], ask: {
        what: ["Which quote do you need?", () => ["Selling a home", "Rental management", "Finding a tenant only"]],
        amount: [(s) => (/sell/i.test(s.what) ? "At what asking price?" : "What's the monthly rent?"), (s) => (/sell/i.test(s.what) ? ["R850,000", "R1,500,000", "R2,150,000", "R3,200,000"] : ["R5,800", "R7,900", "R9,500", "R12,500"])] },
      prefill: (text, s) => { const m = text.match(/R\s?([\d,\s.]+)/i); if (m) s.amount = m[0]; if (/sell|commission/i.test(text)) s.what = s.what || "Selling a home"; if (/rent|landlord|manag/i.test(text)) s.what = s.what || "Rental management"; },
      run: (s) => {
        const n = Number(String(s.amount).replace(/[^\d.]/g, "")) || 0;
        const isSale = /sell/i.test(s.what);
        const doc = isSale ? commissionQuote({ owner: "", price: n }) : rentalQuote({ landlord: "", rent: n, plan: /only/i.test(s.what) ? "let" : "full" });
        const id = "chat-quote-" + Date.now();
        state.extra.push({ id, owner: state.persona, group: isSale ? "Sellers" : "Rentals", kind: "doc", to: isSale ? "Seller (add name)" : "Landlord (add name)", via: "Email", subject: isSale ? "Quote: selling your home" : "Quote: managing your rental", html: doc.html, why: "You asked for it in the chat.", uses: ["Office rates"], priority: 2 });
        save();
        say(`Here's the quote${isSale ? `: ${fmtR(doc.total)} including VAT, only paid at transfer` : ""}. Add the client's name when you send it.`, { cards: [id] });
      } },
    { id: "post", test: /post|social|instagram|facebook|advert/i, run: () => say("A show-day post for Thursday, so Sunday's sign-in sheet fills up:", { cards: ["post-show"], chips: ["Write a listing description"] }) },
    { id: "describe", test: /descri|listing copy|write.*listing/i, slots: ["listing"], ask: {
        listing: ["Which listing?", () => sale().slice(0, 6).map((h) => `${h.beds} bed ${h.type.toLowerCase()} · ${h.suburb}`)] },
      run: (s) => {
        const h = sale().find((x) => `${x.beds} bed ${x.type.toLowerCase()} · ${x.suburb}` === s.listing) || sale()[0];
        const id = "chat-desc-" + Date.now();
        const body = `${h.beds} bedroom ${h.type.toLowerCase()} in ${h.suburb}, Potchefstroom${h.floor ? `, ${h.floor} m²` : ""}. ${h.baths ? `${h.baths} bathroom${h.baths > 1 ? "s" : ""}, ` : ""}${h.parking ? `parking for ${h.parking}. ` : ""}${h.suburb === "Die Bult" ? "A short walk to NWU, which makes it just as good for students as for an investor. " : ""}Asking ${fmtR(h.price)}. Book a viewing with Century 21 Potchefstroom on 018 100 0041.`;
        state.extra.push({ id, owner: state.persona, group: "Marketing", kind: "email", to: "Property24 + website", via: "Listing description", subject: A.titleOf(h), body, why: "Written from the listing's facts. Check every fact before it goes live.", uses: ["Listing " + h.key], priority: 3 });
        save();
        say("A first draft from the listing's facts. Check them before it goes live:", { cards: [id] });
      } },
    { id: "mandates", test: /mandate|expir|lapse/i, run: () => {
      const soon = O.mandates.filter((m) => O.daysUntil(m.end) <= 21);
      say("Mandates that need attention:", { list: soon.map((m) => `${m.seller}: ${m.type} mandate ${O.daysUntil(m.end) < 0 ? `lapsed ${-O.daysUntil(m.end)} days ago` : `ends in ${O.daysUntil(m.end)} days`}`).concat(O.mandates.filter((m) => !m.signed).map((m) => `${m.seller}: not signed yet, listing is live`)), cards: ["mandate-pieter", "sign-sarel"].filter((id) => !state.status[id]) });
    } },
    { id: "price", test: /price (drop|reduc|advice)|too (high|expensive)|not selling/i, run: () => {
      const m = O.mandates[2];
      say(`${m.property} has been on the market ${m.daysOn} days with ${m.enquiries} enquiries and ${m.viewings} viewing. Similar homes get about 3× more interest. I'd suggest talking to ${first(m.seller)} about a price of about ${fmtR(round(m.price * 0.93, 10000))}, and renewing the mandate, which lapsed ${-O.daysUntil(m.end)} days ago.`, { chips: ["Write a CMA for Heilige Akker"] });
    } },
    { id: "rent", test: /arrear|late|rent|lease|tenant|renew|geyser|maint/i, run: () => {
      say("Rentals that need someone today:", { cards: ["arrears-radebe", "maint-patel", "renew-ndlovu"].filter((id) => !state.status[id]) });
    } },
    { id: "fica", test: /fica|naledi|proof of address/i, run: () => say("Naledi's file is missing a proof of address. Everything else is done. Here's a friendly nudge:", { cards: ["fica-naledi"] }) },
    { id: "deal", test: /deal|transfer|steyn|registr|lodg|conveyanc/i, run: () => {
      say("Where the deals stand:", { list: ["Steyn: lodged at the deeds office 20 Nov, registration expected about 4 Dec.", "Mokoena: bond approval due Wednesday.", "Khumalo: waiting on proof of address (FICA) before the bond application."], cards: ["conv-steyn"] });
    } },
    { id: "money", test: /money|pipeline|commission|earn|income/i, run: () => {
      const c = O.commissions.filter((x) => !x.paid), sum = c.reduce((t, x) => t + x.price * x.pct / 100, 0);
      say(`${fmtR(sum)} in commission (excluding VAT) is on its way across ${c.length} deals. The first expected: Steyn, at registration about 4 Dec.`, { chips: ["Where do the deals stand?"] });
    } },
  ];
  const HELP = ["Plan my day", "Write a CMA", "Quote a landlord", "Which mandates expire?", "Rentals that need me", "Write a show-day post"];

  function ask(text) {
    chat.msgs.push({ from: "me", text });
    // Answering a question the assistant asked
    if (chat.pending) {
      const p = chat.pending;
      p.slots[p.need] = text;
      return continueIntent(p.intent, p.slots, text);
    }
    const it = intents.find((x) => x.test.test(text));
    if (!it) { say("I can draft messages, quotes and valuations, or tell you what needs you today. Try one of these:", { chips: HELP }); return; }
    const slots = {};
    if (it.prefill) it.prefill(text, slots);
    if (it.slots && it.id === "cma") { const sb = SUBURBS().find((x) => text.toLowerCase().includes(x.toLowerCase())); if (sb) slots.suburb = sb; const b = text.match(/(\d)\s*(bed|br)/i); if (b) slots.beds = b[1]; }
    continueIntent(it, slots, text);
  }
  function continueIntent(it, slots) {
    const need = (it.slots || []).find((k) => !slots[k]);
    if (need) {
      const [q, opts] = it.ask[need];
      chat.pending = { intent: it, slots, need };
      say(typeof q === "function" ? q(slots) : q, { chips: opts(slots), question: true });
      return;
    }
    chat.pending = null;
    it.run(slots);
  }

  function chatHTML() {
    const byId = Object.fromEntries(build().map((d) => [d.id, d]));
    if (!chat.msgs.length) say(`${greet()}, ${me().first}. I've prepared ${count()} drafts from what's in the app. Ask me for anything else: a valuation, a quote, a message to a client.`, { chips: HELP.slice(0, 4) });
    return chat.msgs.map((m, i) => `
      <div class="ai-msg ${m.from}">${m.from === "ai" ? `<span class="ai-av" aria-hidden="true">21</span>` : ""}
        <div class="ai-bub">
          ${esc(m.text)}
          ${m.list ? `<ul>${m.list.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
          ${(m.cards || []).map((id) => byId[id] ? (state.status[id] ? `<p class="ai-done">${state.status[id] === "sent" ? "Sent" : "Skipped"}: ${esc(byId[id].to)}</p>` : card(byId[id], { compact: byId[id].kind === "doc" })) : "").join("")}
          ${m.chips && i === chat.msgs.length - 1 ? `<div class="ai-chips">${m.chips.map((c) => `<button type="button" class="chip" data-chip="${esc(c)}">${esc(c)}</button>`).join("")}</div>` : ""}
        </div>
      </div>`).join("");
  }
  function mountChat(root) {
    const draw = () => {
      const log = root.querySelector(".ai-log");
      log.innerHTML = chatHTML();
      log.scrollTop = log.scrollHeight;
      log.querySelectorAll("[data-chip]").forEach((b) => b.addEventListener("click", () => { ask(b.dataset.chip); draw(); }));
      wireCards(log, () => { draw(); refreshCounts(); });
    };
    root.querySelector("form").addEventListener("submit", (e) => {
      e.preventDefault();
      const inp = root.querySelector("input");
      const v = inp.value.trim();
      if (!v) return;
      inp.value = "";
      ask(v); draw();
    });
    draw();
  }
  const chatBox = (id) => `
    <div class="ai-chat" id="${id}">
      <div class="ai-log" aria-live="polite"></div>
      <form class="ai-input"><label class="vh" for="${id}-q">Ask the assistant</label>
        <input id="${id}-q" autocomplete="off" placeholder="Ask for a quote, a valuation, a message…">
        <button class="btn btn-primary" type="submit">Ask</button></form>
      <p class="ai-foot">Drafts only: nothing reaches a client until you approve it. No bond, legal or tax advice. Pitch demo: answers come from the app's data, real AI is switched on later.</p>
    </div>`;

  /* ---------- The Assistant screen ---------- */
  let showAll = false;
  A.screens.assistant = (sub) => {
    const list = open({ all: showAll });
    const groups = [...new Set(list.map((d) => d.group))];
    const focus = sub && build().find((d) => d.id === sub);
    return `
    <header class="page-head"><div><p class="kicker mono">${esc(me().name)} · ${new Date().toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long" })}</p>
      <h1>Ready for you</h1><p>${list.length ? `${list.length} messages, letters and quotes, written from what's in the app. Check, change a word if you like, and send.` : "All caught up. Ask for anything below."}</p></div>
      ${me().view === "principal" ? `<div class="seg" role="group" aria-label="Whose drafts"><button type="button" data-all="0" aria-pressed="${!showAll}">Mine</button><button type="button" data-all="1" aria-pressed="${showAll}">Whole office</button></div>` : ""}
    </header>
    <div class="ai-panes">
      <div class="ai-queue">
        ${focus && !state.status[focus.id] ? `<div class="focus-wrap">${card(focus)}</div>` : ""}
        ${groups.map((g) => `<h2 class="h2">${g} <span class="tiny">${list.filter((d) => d.group === g).length}</span></h2>
          <div class="draft-list">${list.filter((d) => d.group === g && (!focus || d.id !== focus.id)).map((d) => card(d)).join("")}</div>`).join("")}
        ${state.log.length ? `<h2 class="h2">Sent today</h2><div class="card sent-log">${state.log.slice(0, 8).map((l) => `<div><span class="tag ok">Sent</span> ${esc(l.to)}${l.subject ? ` · ${esc(l.subject)}` : ""}<span class="tiny"> · ${new Date(l.at).toTimeString().slice(0, 5)} by ${esc(l.by)}</span></div>`).join("")}</div>` : ""}
      </div>
      <aside class="ai-side card">${chatBox("ai-main")}</aside>
    </div>`;
  };
  A.bind.assistant = () => {
    const main = $("#main");
    wireCards(main.querySelector(".ai-queue"), () => { A.render(); });
    main.querySelectorAll("[data-all]").forEach((b) => b.addEventListener("click", () => { showAll = b.dataset.all === "1"; A.render(); }));
    mountChat($("#ai-main"));
  };

  /* ---------- Ask C21 on every screen ---------- */
  function mountFab() {
    if ($("#ai-fab")) return;
    document.body.insertAdjacentHTML("beforeend", `
      <button class="ai-fab" id="ai-fab" type="button" aria-expanded="false" aria-controls="ai-drawer"><span class="ai-av">21</span><span>Ask C21</span></button>
      <div class="ai-drawer" id="ai-drawer" role="dialog" aria-label="Assistant" hidden>
        <div class="ai-drawer-h"><b>Assistant</b><a href="#assistant" class="tiny">Open Ready for you</a><button type="button" class="ai-x" aria-label="Close">×</button></div>
        ${chatBox("ai-pop")}
      </div>`);
    const fab = $("#ai-fab"), dr = $("#ai-drawer");
    toggle = (show) => { dr.hidden = !show; fab.setAttribute("aria-expanded", String(show)); if (show) { mountChat($("#ai-pop")); $("#ai-pop-q").focus(); } };
    fab.addEventListener("click", () => toggle(dr.hidden));
    dr.querySelector(".ai-x").addEventListener("click", () => { toggle(false); fab.focus(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !dr.hidden) { toggle(false); fab.focus(); } });
    window.addEventListener("c21-render", (e) => { fab.hidden = e.detail.id === "assistant"; if (e.detail.id === "assistant") toggle(false); });
  }
  let toggle = () => {};
  // Open the assistant from any screen, optionally with a question already asked
  function openWith(q) { if (q) ask(q); toggle(true); }
  function refreshCounts() { const n = $(`.side-nav a[href="#assistant"] .count`); if (n) n.textContent = count() || ""; }

  /* ---------- Persona switch in the sidebar ---------- */
  function personaSwitch() {
    return `<label class="persona"><span>Viewing as</span><select id="persona">${Object.values(PERSONAS).map((p) => `<option value="${p.id}"${p.id === state.persona ? " selected" : ""}>${p.name.split(" ")[0]} · ${p.view === "agent" ? "agent" : p.view === "principal" ? "principal" : "rentals"}</option>`).join("")}</select></label>`;
  }
  // Phones have no sidebar: the switch sits at the top of More
  window.addEventListener("c21-render", (e) => {
    if (e.detail.id !== "more") return;
    const h = $("#main .page-head");
    h.insertAdjacentHTML("afterend", `<label class="more-persona stack small" style="font-weight:500">Viewing as<select id="persona-m">${Object.values(PERSONAS).map((p) => `<option value="${p.id}"${p.id === state.persona ? " selected" : ""}>${p.name} · ${p.view}</option>`).join("")}</select></label>`);
    $("#persona-m").addEventListener("change", (ev) => setPersona(ev.target.value));
  });
  window.addEventListener("c21-shell", () => {
    const s = $("#persona");
    if (s) s.addEventListener("change", () => setPersona(s.value));
  });

  function init() {
    Object.assign(A.persona, { name: me().name, org: me().org, initials: me().initials, extra: "" });
    Object.defineProperty(A.persona, "extra", { get: personaSwitch, configurable: true });
    A.routes.splice(1, 0, ["assistant", "Ready for you", A.I('<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>'), count, "My day"]);
    A.tabs.splice(1, 1, ["assistant", "Ready", A.routes[1][2]]);
    mountFab();
  }

  return { init, build, open, count, card, wireCards, me, cma, cmaDoc, commissionQuote, rentalQuote, state: () => state, PERSONAS, ask, openWith };
})();

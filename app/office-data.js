/* Century 21 Potchefstroom office app: the office's working data (sample data for the pitch).
 *
 * Gail Chihanga is the one agent named on the office's website. Every other person, client,
 * lease and amount here is invented to show how the app works. Dates are relative to today so
 * the demo always looks current. In production this comes from the database (Supabase).
 */
window.C21Office = (function () {
  const DAY = 864e5;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const at = (days, h = 0, m = 0) => new Date(today.getTime() + days * DAY + (h * 60 + m) * 6e4);
  const iso = (d) => d.toISOString();

  /* ---------- The team ---------- */
  // role: agent | candidate | principal | admin | rentals
  const agents = [
    { id: "gail", name: "Gail Chihanga", role: "Candidate Property Practitioner", kind: "candidate", initials: "GC", real: true,
      ffc: { status: "valid", until: "31 Dec 2027" }, cpd: { done: 6, need: 12 }, pde: "PDE 4 booked", phone: "018 100 0041",
      stats: { listings: 6, sold: 3, viewings: 14, replyMins: 4, pipeline: 4185000 } },
    { id: "marius", name: "Marius Botha", role: "Principal Property Practitioner", kind: "principal", initials: "MB",
      ffc: { status: "valid", until: "31 Dec 2027" }, cpd: { done: 12, need: 12 }, pde: "PDE 5 done",
      stats: { listings: 9, sold: 7, viewings: 11, replyMins: 22, pipeline: 6920000 } },
    { id: "thandi", name: "Thandi Mokoena", role: "Full status Property Practitioner", kind: "agent", initials: "TM",
      ffc: { status: "valid", until: "31 Dec 2027" }, cpd: { done: 9, need: 12 }, pde: "PDE 4 done",
      stats: { listings: 7, sold: 5, viewings: 19, replyMins: 3, pipeline: 5310000 } },
    { id: "lize", name: "Lize du Plessis", role: "Rental Property Practitioner", kind: "rentals", initials: "LD",
      ffc: { status: "renewal", until: "Renewal submitted, waiting on PPRA" }, cpd: { done: 4, need: 12 }, pde: "PDE 4 done",
      stats: { listings: 0, sold: 0, viewings: 9, replyMins: 11, pipeline: 0, rentals: 61 } },
    { id: "kabelo", name: "Kabelo Sithole", role: "Candidate Property Practitioner", kind: "candidate", initials: "KS",
      ffc: { status: "missing", until: "No certificate on file" }, cpd: { done: 2, need: 12 }, pde: "PDE 4 not booked",
      stats: { listings: 2, sold: 0, viewings: 6, replyMins: 47, pipeline: 980000 } },
  ];

  /* ---------- Sellers' mandates ---------- */
  // type: sole | open. Expiry drives the "renew before it lapses" drafts.
  const mandates = [
    { id: "m1", seller: "Pieter van Rooyen", email: "pieter@example.co.za", property: "3 bed house, Grimbeeck Park", listing: "117778647", agent: "gail", type: "sole", price: 2150000, start: at(-78), end: at(12), commission: 6.5, enquiries: 9, viewings: 3, daysOn: 78, signed: true },
    { id: "m2", seller: "Annatjie Kruger", email: "annatjie@example.co.za", property: "4 bed house, Potchefstroom Central", listing: "117831354", agent: "thandi", type: "sole", price: 2500000, start: at(-34), end: at(56), commission: 6, enquiries: 21, viewings: 8, daysOn: 34, signed: true },
    { id: "m3", seller: "Hennie and Rina Smit", email: "smit@example.co.za", property: "5 bed house, Heilige Akker", listing: "117775417", agent: "marius", type: "open", price: 3207000, start: at(-121), end: at(-3), commission: 5.5, enquiries: 4, viewings: 1, daysOn: 121, signed: true },
    { id: "m4", seller: "Sarel Venter", email: "sarel@example.co.za", property: "2 bed townhouse, Dassie Rand", listing: "117823369", agent: "gail", type: "sole", price: 635000, start: at(-15), end: at(75), commission: 7, enquiries: 13, viewings: 5, daysOn: 15, signed: false },
    { id: "m5", seller: "Estate late J. Coetzee", email: "executor@example.co.za", property: "3 bed townhouse, Die Bult", listing: "117848868", agent: "kabelo", type: "sole", price: 890000, start: at(-9), end: at(81), commission: 7.5, enquiries: 6, viewings: 2, daysOn: 9, signed: true },
  ];

  /* ---------- Valuation requests (CMA) ---------- */
  const valuations = [
    { id: "v1", owner: "Johan Steyn", phone: "082 555 0199", suburb: "Baillie Park", beds: 3, baths: 2, size: 220, notes: "Pool, double garage, solar geyser", source: "Website", when: at(0, 8, 12) },
    { id: "v2", owner: "Elsabe Pienaar", phone: "083 555 0114", suburb: "Die Bult", beds: 2, baths: 1, size: 86, notes: "Ground-floor flat, near NWU, tenant in place", source: "Referral", when: at(-1, 15, 40) },
  ];

  /* ---------- Sphere: past clients and the people who refer business ---------- */
  const contacts = [
    { id: "c1", name: "Willem and Mari Joubert", tag: "Past buyers", phone: "082 555 0123", note: "Bought in Van Der Hoff Park", event: { kind: "home anniversary", label: "2 years in their home", in: 0 }, signal: "" },
    { id: "c2", name: "Dr Ayesha Patel", tag: "Past seller", phone: "083 555 0177", note: "Sold in Die Bult, now renting", event: null, signal: "Searched Baillie Park homes on our website 4 times this week" },
    { id: "c3", name: "Frikkie Nel", tag: "Landlord", phone: "084 555 0190", note: "Owns 3 student flats in Die Bult", event: null, signal: "Two of his leases end in January" },
    { id: "c4", name: "Lerato Mokoena", tag: "Buyer in progress", phone: "082 555 0147", note: "Buying plot 23, Mooirivier Mews", event: { kind: "birthday", label: "Birthday", in: 1 }, signal: "" },
    { id: "c5", name: "Retha Snyman", tag: "Past seller", phone: "072 555 0166", note: "Sold 2019, children now at NWU", event: null, signal: "Owned her Grimbeeck Park home 9 years: typical time to move" },
  ];

  /* ---------- Deals after the offer: the South African transfer path ---------- */
  const transfers = {
    steyn: { conveyancer: "Sample & Partners Attorneys", originator: "Bond originator (sample)", bank: "Bank (sample)", price: 2240000, deposit: 224000, commission: 6.5, agent: "marius",
      conditions: [["Bond approval", "21 Oct", "done"], ["Sale of buyer's home", "Not applicable", "done"]],
      steps: [["Offer to purchase signed", "02 Oct", "done"], ["Deposit in trust", "06 Oct", "done"], ["Bond approved", "21 Oct", "done"], ["Transfer documents signed", "04 Nov", "done"], ["Rates and levy clearances", "12 Nov", "done"], ["Lodged at the deeds office", "20 Nov", "now"], ["Registration", "about 4 Dec", ""], ["Keys and commission paid", "", ""]] },
    mokoena: { conveyancer: "Sample & Partners Attorneys", originator: "Bond originator (sample)", bank: "Bank (sample)", price: 1185000, deposit: 0, commission: 7, agent: "gail",
      conditions: [["Bond approval", "due Wed", "now"]],
      steps: [["Offer to purchase signed", "18 Nov", "done"], ["FICA complete", "20 Nov", "done"], ["Bond application", "21 Nov", "done"], ["Bond approved", "due Wed", "now"], ["Transfer documents", "", ""], ["Lodgement", "", ""], ["Registration", "", ""], ["Keys", "", ""]] },
    khumalo: { conveyancer: "Sample & Partners Attorneys", originator: "Bond originator (sample)", bank: "Bank (sample)", price: 765000, deposit: 40000, commission: 7.5, agent: "gail",
      conditions: [["Bond approval", "within 21 days", "now"]],
      steps: [["Offer to purchase signed", "24 Nov", "done"], ["FICA: proof of address", "missing", "err"], ["Bond application", "waiting on FICA", ""], ["Bond approved", "", ""], ["Transfer documents", "", ""], ["Registration", "", ""]] },
  };

  /* ---------- Rentals ---------- */
  // 99 rentals on the website; these are the ones that need something this month.
  const rentals = [
    { id: "r1", unit: "Flat 4, 12 Esselen St, Die Bult", tenant: "Johannes Ndlovu", tenantEmail: "johannes@example.co.za", landlord: "Frikkie Nel", rent: 5800, deposit: 11600, end: at(70), arrearsDays: 0, status: "renewal", inspection: null, agent: "lize" },
    { id: "r2", unit: "Flat 9, 12 Esselen St, Die Bult", tenant: "Mpho Radebe", tenantEmail: "mpho@example.co.za", landlord: "Frikkie Nel", rent: 5600, deposit: 11200, end: at(64), arrearsDays: 4, owed: 5600, status: "arrears", agent: "lize" },
    { id: "r3", unit: "7 Mooi River Dr, Van Der Hoff Park", tenant: "The Botha family", tenantEmail: "botha@example.co.za", landlord: "Retha Snyman", rent: 12500, deposit: 25000, end: at(9), arrearsDays: 0, status: "moving-out", inspection: at(7), agent: "lize" },
    { id: "r4", unit: "Unit 2, 31 Steve Biko Ave, Bult-Wes", tenant: "Ilse van Wyk", tenantEmail: "ilse@example.co.za", landlord: "Dr Ayesha Patel", rent: 7900, deposit: 15800, end: at(240), arrearsDays: 0, status: "maintenance", job: { what: "Geyser leaking in the ceiling", when: at(0, 6, 50), quote: 6450 }, agent: "lize" },
    { id: "r5", unit: "Flat 12, Die Bult", tenant: "New tenant: Zanele Khoza", tenantEmail: "zanele@example.co.za", landlord: "Frikkie Nel", rent: 5900, deposit: 11800, end: at(365), arrearsDays: 0, status: "vetting", vetting: { credit: "Good", income: "3.2× the rent", references: "1 of 2 back", id: "Verified" }, agent: "lize" },
  ];

  /* ---------- Marketing ---------- */
  const marketing = {
    portals: [
      { name: "Property24", live: 18, issues: 1, note: "1 listing has fewer than 5 photos" },
      { name: "Private Property", live: 18, issues: 0, note: "All in sync" },
      { name: "Century 21 website", live: 18, issues: 0, note: "Updates the moment you save" },
    ],
    shoots: [
      { property: "3 bed house, Grimbeeck Park", what: "arise photo + drone + 45-second reel", when: at(2, 9, 0), status: "booked" },
      { property: "2 bed townhouse, Dassie Rand", what: "arise photo shoot", when: null, status: "needed" },
    ],
    posts: [
      { day: 0, channel: "Instagram + Facebook", what: "Show day this Sunday: 3 bed in Grimbeeck Park", status: "draft" },
      { day: 1, channel: "Facebook", what: "Just listed: 2 bed townhouse in Dassie Rand, R635,000", status: "draft" },
      { day: 3, channel: "Instagram reel", what: "De Leer: student living 650 m from NWU", status: "scheduled" },
      { day: 5, channel: "WhatsApp status", what: "Sold in 34 days: Potchefstroom Central", status: "idea" },
    ],
  };

  /* ---------- Office compliance (sample) ---------- */
  const compliance = [
    { id: "ffc", area: "Fidelity Fund Certificates", detail: "Every practitioner needs a valid certificate to earn commission.", state: "err", value: "1 missing (Kabelo), 1 waiting on PPRA (Lize)", go: "#team" },
    { id: "fica", area: "FICA client files", detail: "Client due diligence on every buyer and seller, kept for five years.", state: "warn", value: "1 file incomplete (Naledi Khumalo)", go: "#fica" },
    { id: "mandates", area: "Signed mandates", detail: "No marketing without a signed mandate on file.", state: "warn", value: "1 listing live without a signed mandate", go: "#mandates" },
    { id: "trust", area: "Trust account", detail: "Deposits held in trust, reconciled monthly, audited every year.", state: "ok", value: "November reconciled · R275,600 held", go: "#money" },
    { id: "cpd", area: "CPD points", detail: "Continuing professional development for every practitioner.", state: "warn", value: "3 of 5 people behind for the year", go: "#team" },
    { id: "rmcp", area: "Risk and compliance programme (FICA)", detail: "The office's written programme, reviewed every year.", state: "ok", value: "Reviewed March 2026", go: "" },
    { id: "popia", area: "POPIA", detail: "Information officer registered, consent recorded for marketing messages.", state: "ok", value: "Consent on 96% of contacts", go: "" },
    { id: "deposits", area: "Rental deposits", detail: "Held in an interest-bearing account; tenants get the interest.", state: "ok", value: "61 deposits · R702,300", go: "#rentals" },
  ];

  /* ---------- Money: commission on registered and coming deals ---------- */
  const commissions = [
    { deal: "22 Wolmarans St, Baillie Park", agent: "marius", price: 2240000, pct: 6.5, split: 70, status: "Registration about 4 Dec" },
    { deal: "Plot 23, Mooirivier Mews", agent: "gail", price: 1185000, pct: 7, split: 50, status: "Waiting on bond" },
    { deal: "Flat 7, Die Bult", agent: "gail", price: 765000, pct: 7.5, split: 50, status: "Waiting on FICA" },
    { deal: "14 Kerk St, Potchefstroom Central", agent: "thandi", price: 1650000, pct: 6, split: 60, status: "Registered 24 Nov · invoice sent", paid: false },
    { deal: "Unit 6, Dassie Rand", agent: "thandi", price: 690000, pct: 7.5, split: 60, status: "Paid 13 Nov", paid: true },
  ];

  /* ---------- Today's diary for the agent ---------- */
  const diary = [
    { at: at(0, 9, 0), what: "Valuation: Johan Steyn, Baillie Park", where: "Baillie Park", kind: "valuation" },
    { at: at(0, 11, 30), what: "Viewing: Ruan Pretorius, Grimbeeck Park", where: "Grimbeeck Park", kind: "viewing" },
    { at: at(0, 14, 0), what: "Sign mandate: Sarel Venter, Dassie Rand", where: "Office", kind: "mandate" },
    { at: at(0, 16, 30), what: "Call conveyancer about Steyn lodgement", where: "Phone", kind: "call" },
  ];

  const agent = (id) => agents.find((a) => a.id === id) || agents[0];
  const fmtR = (n) => "R" + Math.round(n).toLocaleString("en-ZA").replace(/\s| /g, ",");
  const fmtDate = (d) => d ? d.toLocaleDateString("en-ZA", { day: "numeric", month: "short" }) : "";
  const daysUntil = (d) => Math.round((d - today) / DAY);
  // Business days between today and a date (Mon–Fri; public holidays not counted in this demo)
  const businessDays = (d) => { let n = 0; for (let t = new Date(today); t < d; t = new Date(t.getTime() + DAY)) { const w = t.getDay(); if (w && w !== 6) n++; } return n; };
  const VAT = 0.15;

  return { today, at, iso, agents, agent, mandates, valuations, contacts, transfers, rentals, marketing, compliance, commissions, diary, fmtR, fmtDate, daysUntil, businessDays, VAT };
})();

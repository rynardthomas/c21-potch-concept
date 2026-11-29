/* Sample data for the concept. Developments, homes, agents and clients are invented
   for the pitch. In production these come from Century 21's listing feed. */

window.C21 = (function () {
  const rand = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const unitTypes = {
    A: { name: "Type A", beds: 2, baths: 1, size: 78, price: 1295000 },
    B: { name: "Type B", beds: 2, baths: 2, size: 92, price: 1465000 },
    C: { name: "Type C", beds: 3, baths: 2, size: 118, price: 1785000 },
  };

  // 48 plots: outer top row (1–12), inner row A (13–24), inner row B (25–36), outer bottom row (37–48)
  function buildPlots() {
    const r = rand(21);
    const plots = [];
    const availableSet = new Set([3, 4, 9, 11, 15, 16, 17, 23, 26, 27, 31, 38, 39, 42, 44, 45, 47]);
    const reservedSet = new Set([2, 10, 18, 24, 30, 40, 46]);
    for (let n = 1; n <= 48; n++) {
      let type;
      if (n <= 12) type = n % 2 ? "B" : "A";
      else if (n <= 24) type = "C";
      else if (n <= 36) type = "A";
      else type = n % 2 ? "A" : "B";
      const t = unitTypes[type];
      const premium = Math.round(r() * 4) * 15000; // corner and park-facing plots cost a little more
      const status = availableSet.has(n) ? "available" : reservedSet.has(n) ? "reserved" : "sold";
      plots.push({ n, type, ...t, price: t.price + premium, status, ready: n <= 24 ? "Mar 2027" : "Jun 2027" });
    }
    return plots;
  }

  const developments = [
    {
      id: "mooirivier-mews",
      name: "Mooirivier Mews",
      area: "Van der Hoff Park, Potchefstroom",
      kind: "Townhouses",
      phase: "Phase 2",
      total: 48,
      from: 1295000,
      ready: "Mar 2027",
      levy: 1450,
      office: "Century 21 Potchefstroom",
      plots: buildPlots(),
    },
    { id: "bult-studios", name: "Bult Studios", area: "Die Bult, Potchefstroom", kind: "Student apartments", total: 120, left: 31, from: 749000, ready: "Jan 2027" },
    { id: "klipdrift-rise", name: "Klipdrift Rise", area: "Flamwood, Klerksdorp", kind: "Freehold homes", total: 36, left: 22, from: 1640000, ready: "Aug 2027" },
    { id: "vaaloewer-stands", name: "Vaaloewer Stands", area: "Vaal Oewer, Vereeniging", kind: "Riverside stands", total: 64, left: 40, from: 485000, ready: "Ready now" },
    { id: "parys-mill", name: "The Mill Lofts", area: "Parys", kind: "Loft apartments", total: 28, left: 5, from: 1120000, ready: "Nov 2027" },
  ];
  developments[0].left = developments[0].plots.filter((p) => p.status === "available").length;

  const listing = {
    ref: "C21P-4471",
    title: "3 bedroom house in Grimbeeck Park",
    suburb: "Grimbeeck Park, Potchefstroom",
    price: 2150000,
    beds: 3, baths: 2, garages: 2, erf: 892, floor: 214,
    rates: 1380, levies: 0,
    onShow: "On show Sun 29 Nov · 14:00–16:00",
    agent: { name: "Annelie Botha", role: "Property practitioner", office: "Century 21 Potchefstroom", phone: "+27 18 000 0000" },
  };


  /* Resale homes on the Buy page. Sample data: in production these come from the listing feed.
     show: the Sunday show window as [start, end] in 24h hours, or null if not on show. */
  const homes = [
    { ref: "C21P-4388", kind: "Apartment", title: "2 bedroom apartment in Die Bult", suburb: "Die Bult", price: 1050000, beds: 2, baths: 1, size: "86 m²", show: [13, 15], art: 3 },
    { ref: "C21P-4415", kind: "Townhouse", title: "3 bedroom townhouse in Van der Hoff Park", suburb: "Van der Hoff Park", price: 1595000, beds: 3, baths: 2, size: "132 m²", show: [13, 15], art: 2 },
    { ref: "C21P-4471", kind: "House", title: "3 bedroom house in Grimbeeck Park", suburb: "Grimbeeck Park", price: 2150000, beds: 3, baths: 2, size: "892 m² erf", show: [14, 16], art: 1, page: "listing.html" },
    { ref: "C21P-4423", kind: "House", title: "3 bedroom house in Dassierand", suburb: "Dassierand", price: 1780000, beds: 3, baths: 2, size: "745 m² erf", show: [14, 16], art: 4 },
    { ref: "C21P-4502", kind: "House", title: "4 bedroom house in Baillie Park", suburb: "Baillie Park", price: 2895000, beds: 4, baths: 3, size: "1,120 m² erf", show: [15, 17], art: 2 },
    { ref: "C21P-4460", kind: "Cottage", title: "2 bedroom garden cottage in Mieder Park", suburb: "Mieder Park", price: 995000, beds: 2, baths: 1, size: "540 m² erf", show: [15, 17], art: 3 },
    { ref: "C21P-4499", kind: "House", title: "5 bedroom house in Grimbeeck Park", suburb: "Grimbeeck Park", price: 3450000, beds: 5, baths: 3, size: "1,310 m² erf", show: [16, 18], art: 4 },
    { ref: "C21P-4511", kind: "Townhouse", title: "2 bedroom townhouse in Bult-Wes", suburb: "Bult-Wes", price: 1240000, beds: 2, baths: 2, size: "98 m²", show: [16, 18], art: 1 },
    { ref: "C21P-4310", kind: "House", title: "4 bedroom house in Heilige Akker", suburb: "Heilige Akker", price: 2390000, beds: 4, baths: 2, size: "980 m² erf", show: null, art: 2 },
    { ref: "C21P-4356", kind: "Apartment", title: "1 bedroom apartment in Potchefstroom Central", suburb: "Potchefstroom Central", price: 690000, beds: 1, baths: 1, size: "54 m²", show: null, art: 3 },
    { ref: "C21P-4290", kind: "Plot", title: "Vacant stand in Lakeside", suburb: "Lakeside", price: 520000, beds: 0, baths: 0, size: "1,000 m² stand", show: null, art: 4 },
  ];

  /* The show day is the coming Sunday. It stays today until the last show (18:00) is over. */
  function showDay(now = new Date()) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    const add = (7 - d.getDay()) % 7; // 0 when today is Sunday
    d.setDate(d.getDate() + add);
    if (add === 0 && now.getHours() >= 18) d.setDate(d.getDate() + 7);
    return d;
  }
  const at = (day, hour) => { const t = new Date(day); t.setHours(Math.floor(hour), Math.round((hour % 1) * 60), 0, 0); return t; };
  const dayLabel = (d) => `${d.toLocaleDateString("en-ZA", { weekday: "short" })} ${d.getDate()} ${d.toLocaleDateString("en-ZA", { month: "short" })}`;
  const hh = (h) => String(Math.floor(h)).padStart(2, "0") + ":" + String(Math.round((h % 1) * 60)).padStart(2, "0");

  const fmtR = (n) => "R" + n.toLocaleString("en-ZA").replace(/ |\s/g, ",");
  return { unitTypes, developments, listing, homes, showDay, at, dayLabel, hh, fmtR };
})();

/* Century 21 Potchefstroom: the office's listings.
 *
 * WHERE THIS COMES FROM
 * The 18 homes below are real: they are the first page of century21potch.co.za/property-for-sale
 * as it stood on 29 Nov 2026 (price, type, suburb, rooms, sizes and the opening of each description).
 * The full set (424 for sale, 99 to rent) loads from the office's export: put it in
 * assets/listings-export.js as `window.C21_EXPORT = [ ...same fields... ]` and it replaces this list.
 *
 * Show days are not on their public list, so none are set here: the agent sets them in the app,
 * and they appear on the website's On Show page straight away.
 */
(function () {
  const IMG = (id, size = "Ensure1280x720") => `https://images.prop24.com/${id}/${size}`;

  const OFFICE = {
    name: "Century 21 Potchefstroom",
    tel: "018 100 0041",
    telHref: "+27181000041",
    site: "https://www.century21potch.co.za",
    totals: { sale: 424, rent: 99, asOf: "29 Nov 2026" },
  };

  const AGENTS = {
    gail: { name: "Gail Chihanga", role: "Candidate Property Practitioner", photo: IMG("295830121", "Crop204x306") },
  };

  // id: the office's listing number where we have it (it opens the listing on their current site)
  const L = (o) => ({ kind: "sale", status: "active", photos: [], agent: null, badge: "", onShow: null, ...o });
  const homes = [
    L({ id: "117847122", type: "Townhouse", suburb: "Parys", town: "Parys", price: 840000, beds: 2, baths: 1, parking: 1, floor: 119,
        desc: "Looking for a cosy, low-maintenance home in a convenient location? This could be just what you've been waiting for! Situated in a sought-after, well-maintained complex in Parys, this lovely townhouse offers comfortable living, practical features and excellent value. Ideally located within …" }),
    L({ id: "117823369", type: "Townhouse", suburb: "Dassie Rand", price: 635000, beds: 2, baths: 1, parking: 2, floor: 53,
        desc: "Designed for buyers who want simplicity, comfort and certainty. Located in the quiet area of Dassierand, not far from North-West University, the Army Base and the private hospital. The 2 bedroom townhouse has an open-plan lounge and kitchenette." }),
    L({ id: "117821511", type: "Apartment", suburb: "Die Bult", price: 895000, beds: 2, baths: 1.5, parking: 4, floor: 130, badge: "No transfer duty",
        desc: "This is big. 130 sqm of high-rise living in the heart of Potchefstroom, perfectly positioned near North-West University and top tertiary institutions. Ideal for students, investors, young professionals, or small families. You get: 2 oversized bedrooms with built-in cupboards (main with extra …" }),
    L({ id: "117831354", type: "House", suburb: "Potchefstroom Central", price: 2500000, beds: 4, baths: 3, parking: 5, erf: 1006,
        desc: "Opportunities like this are exceptionally rare to find. Whether you are an investor seeking outstanding rental returns or a person looking to secure a premium home/business area, this property represents a rare opportunity in one of Potchefstroom's most desirable student and business precincts …" }),
    L({ id: "117848868", type: "Townhouse", suburb: "Die Bult", price: 890000, beds: 3, baths: 2, parking: 2,
        desc: "A property with potential, space and multiple income opportunities in Die Bult. Situated in an established, neat, secure and quiet complex, this generously proportioned property offers a c…" }),
    L({ id: "117775417", type: "House", suburb: "Heilige Akker", price: 3207000, beds: 5, baths: 3, parking: 5, floor: 305, erf: 388,
        desc: "Exceptional lock-up-and-go house in Rivierpark Complex, Heilige Akker. This exceptional 305 m² full-title home offers the perfect blend of luxury, space and effortless low-maintenance living, surrounded by established plants and beautiful green …" }),
    L({ id: "117778647", type: "House", suburb: "Grimbeeck Park", price: 2100000, beds: 3, baths: 2, parking: 5, erf: 506, badge: "Dual mandate",
        desc: "Beautiful family home in sought-after Grimbeeck Park. Situated in the popular and well-established area of Grimbeeck Park, this lovely family home offers comfortable living, excellent entertainment spaces and a range of practical extras. The home features 3 well-sized bedroom…" }),
    L({ id: "117744646", type: "House", suburb: "Potchefstroom Central", price: 1385000, beds: 4, baths: 2, parking: 4, floor: 300, erf: 890, badge: "Dual mandate",
        desc: "Spacious 3 bedroom home + study and double garage, under R1.4 million. Looking for a well-maintained family home with plenty of space? This property offers generous living areas, a large garden and a separate study, all in a peaceful neighbourhood …" }),
    L({ id: "117711095", type: "Townhouse", suburb: "Potchefstroom Central", price: 1050000, beds: 3, baths: 2, parking: 2, floor: 158, erf: 158,
        desc: "Spacious pet-friendly townhouse with a private garden. Discover the comfort and convenience of townhouse living in this inviting property. This double-storey townhouse features three well-proportioned bedrooms and tw…" }),
    L({ id: "117705363", type: "Apartment", suburb: "Potchefstroom Central", price: 595000, beds: 2, baths: 1, parking: 2, floor: 95, agent: "gail",
        heading: "2 bedroom apartment close to the malls",
        desc: "Ideally positioned in sought-after Central, this well-proportioned 2-bedroom flat offers comfortable apartment living close to the mall. The home features a spacious, light-filled lounge with tiled flooring, providing ample room for both relaxed living and dining. The separate kitchen offers generous cupboard and counter space, while both bedrooms have built-in cupboards. The bathroom has a shower, toilet and bath. Ideal for a small family or first-time buyers.",
        levy: 1200, rates: 500, pets: "No",
        features: ["1 kitchen", "2 reception rooms", "Garden", "Tiled floors", "Built-in braai", "Paveway"],
        photos: ["388134879", "388134880", "388134881", "388134882", "388134883", "388134884", "388134885", "388134886", "388134887", "388134888", "388134889"] }),
    L({ id: "", type: "House", suburb: "Miederpark", price: 1499000, beds: 3, baths: 2, parking: 4, floor: 250, erf: 819, badge: "Dual mandate",
        desc: "3 bedroom family home + separate bachelor garden flat. Space for the family, a private garden and a separate flat for extended family. Located in a family-friendly neighbourhood, this home offers comfortable living with the bonus of extra accommodation …" }),
    L({ id: "", type: "House", suburb: "Die Bult", price: 1100000, beds: 3, baths: 2, parking: 3, floor: 305, erf: 305,
        desc: "3-bedroom house on the Bult. Practical townhouse in a sought-after Bult location with a bright, functional layout: 3 bedrooms, 2 bathrooms, a well-equipped kitchen, spacious living area, separate laundry and a private garden …" }),
    L({ id: "", type: "Apartment", suburb: "Die Bult", price: 765000, beds: 2, baths: 1, parking: 2, floor: 59,
        desc: "Located in the popular Die Bult area, this loft apartment offers a practical living space that appeals to students, young professionals and investors. Downstairs is a well-sized bedroom, a well-appointed bathroom and an open-plan kitchen and living are…" }),
    L({ id: "", type: "House", suburb: "Potchefstroom Central", price: 1475000, beds: 4, baths: 2, parking: 3, floor: 1280, erf: 1280,
        desc: "Some homes have a certain character that you simply don't find in newer properties. This spacious 4-bedroom family home offers generous living spaces, a warm atmosphere and a massive garden that gives the property a wonderful sense of space …" }),
    L({ id: "", type: "Townhouse", suburb: "Van Der Hoff Park", price: 2170000, beds: 3, baths: 2, parking: 4, floor: 340,
        desc: "Spacious, modern and pet friendly. A low-maintenance, lock-up-and-go lifestyle in sought-after Van der Hoff Park. The clever layout offers fantastic privacy, starting with an upstairs main bedroom and en-suite bathroom …" }),
    L({ id: "", type: "House", suburb: "Potchefstroom Rural", price: 2950000, beds: 4, baths: 2.5, parking: 4, floor: 363, erf: 4584,
        desc: "Natural beauty, spacious living and modern comfort: a permanent family home, a weekend retreat or an investment. Situated on the Vaal River, just 25 km from Potchefstroom …" }),
    L({ id: "", type: "Townhouse", suburb: "Potchefstroom Central", price: 865000, beds: 3, baths: 2, parking: 1, floor: 155, badge: "Dual mandate",
        desc: "This duplex townhouse is in central Potchefstroom, within walking distance of shops, schools and other amenities. Spacious, comfortable and practical, ideal for a family or anyone looking for a low-maintenance home …" }),
    L({ id: "", type: "House", suburb: "Baillie Park", price: 2870000, beds: 3, baths: 2.5, parking: 2, floor: 240, erf: 366,
        desc: "Modern full-title home in a Baillie Park complex. This double-storey home is in a small, well-maintained complex with low levies and low maintenance, ideal for families looking for comfort and security …" }),
  ];

  // Every listing gets a stable key for our pages, its title and its photos
  homes.forEach((h, i) => {
    h.key = h.id || `p1-${i + 1}`;
    h.town = h.town || "Potchefstroom";
    const what = h.type === "Apartment" ? "Apartment / Flat" : h.type;
    h.title = `${h.beds} Bedroom ${what} ${h.kind === "rent" ? "To Rent" : "For Sale"} in ${h.suburb}`;
    h.photoUrls = h.photos.map((p) => IMG(p));
    h.thumbUrl = h.photos[0] ? IMG(h.photos[0]) : "";
    h.sourceUrl = h.id ? `${OFFICE.site}/${h.id}` : `${OFFICE.site}/property-for-sale`;
    h.art = (i % 4) + 1;
  });

  /* Where each suburb sits on the map (centres, approximate). From OpenStreetMap place names where
     it has them; the rest from street-level landmarks. Suburbs not listed here show in the map's side list. */
  const SUBURBS = {
    "Die Bult": [-26.6935, 27.0905],
    "Cachet": [-26.6873, 27.0958],
    "Potchefstroom Central": [-26.7140, 27.0950],
    "Dassie Rand": [-26.6936, 27.0750],
    "Baillie Park": [-26.7158, 27.1181],
    "Grimbeeck Park": [-26.7214, 27.1128],
    "Van Der Hoff Park": [-26.6992, 27.1158],
    "Miederpark": [-26.7330, 27.0960],
    "Oewersig": [-26.6883, 27.1008],
    "Ikageng": [-26.7169, 27.0550],
    "Mohadin": [-26.7167, 27.0317],
    "Promosa": [-26.7033, 27.0342],
  };

  const PLACES = {
    deLeer: { name: "De Leer", lat: -26.6838, lon: 27.0999, note: "Approximate: 80 m from Mooirivier Junction" },
    nwu: { name: "North-West University", lat: -26.6884, lon: 27.09217 },
    junction: { name: "Mooirivier Junction", lat: -26.68333, lon: 27.10062 },
    mall: { name: "Mooirivier Mall", lat: -26.7126, lon: 27.1055 },
  };

  const exported = Array.isArray(window.C21_EXPORT) ? window.C21_EXPORT : null;
  window.C21Listings = { OFFICE, AGENTS, SUBURBS, PLACES, homes: exported || homes, fromExport: !!exported, IMG };
})();

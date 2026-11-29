/* Century 21 Potchefstroom: For Sale and To Rent results, with the office's filters,
   sorting, pages of 12, and "email me new listings" for the current search. */
window.Results = (function () {
  const { homes, card, esc, fmtR, L, searchForm, onChange, wireForm, emailOk } = window.Office;
  const $ = (s, r = document) => r.querySelector(s);
  const PER_PAGE = 12;
  const p = new URLSearchParams(location.search);
  const f = {
    kind: p.get("kind") === "rent" ? "rent" : "sale",
    type: p.get("type") || "",
    suburb: p.get("suburb") || "",
    min: Number(p.get("min")) || 0,
    max: Number(p.get("max")) || 0,
    beds: Number(p.get("beds")) || 0,
  };
  let sort = p.get("sort") || "";
  let page = Math.max(1, Number(p.get("page")) || 1);

  function filtered() {
    let list = homes().filter((h) =>
      h.kind === f.kind && h.status !== "sold" &&
      (!f.type || h.type === f.type) && (!f.suburb || h.suburb === f.suburb) &&
      (!f.min || h.price >= f.min) && (!f.max || h.price <= f.max) && (!f.beds || h.beds >= f.beds));
    const size = (h) => h.floor || h.erf || 0;
    if (sort === "price-asc") list.sort((a, b) => a.price - b.price);
    if (sort === "price-desc") list.sort((a, b) => b.price - a.price);
    if (sort === "size") list.sort((a, b) => size(b) - size(a));
    if (sort === "recent") list.sort((a, b) => (b.listedAt || "").localeCompare(a.listedAt || "") || (b.id || "").localeCompare(a.id || ""));
    return list;
  }

  function describe() {
    const bits = [f.type ? f.type.toLowerCase() + "s" : "homes", f.suburb ? `in ${f.suburb}` : "in and around Potchefstroom",
      f.beds ? `with ${f.beds}+ bedrooms` : "", f.max ? `up to ${fmtR(f.max)}` : "", f.min ? `from ${fmtR(f.min)}` : ""];
    return bits.filter(Boolean).join(" ");
  }

  function render() {
    const list = filtered();
    const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    page = Math.min(page, pages);
    const slice = list.slice((page - 1) * PER_PAGE, page * PER_PAGE);
    const total = f.kind === "rent" ? L.OFFICE.totals.rent : L.OFFICE.totals.sale;

    $("#res-title").innerHTML = f.kind === "rent" ? `Homes <span class="gold">to rent.</span>` : `Homes <span class="gold">for sale.</span>`;
    $("#res-kicker").textContent = f.suburb ? `Century 21 Potchefstroom · ${f.suburb}` : "Century 21 Potchefstroom";
    $("#res-note").textContent = L.fromExport ? "" : `The office has ${total} ${f.kind === "rent" ? "homes to rent" : "homes for sale"}. This concept shows the ${f.kind === "rent" ? "rentals added in the agent app" : `first ${L.homes.length} from their website`}; the rest load with the office export.`;
    $("#res-count").textContent = list.length
      ? `Showing ${(page - 1) * PER_PAGE + 1}–${(page - 1) * PER_PAGE + slice.length} of ${list.length} ${describe()}`
      : "";
    $("#results").innerHTML = slice.length ? slice.map(card).join("") : `
      <div class="empty-box" style="grid-column:1/-1">
        <h2>${f.kind === "rent" ? "Rentals load with the office export." : "No homes match that search."}</h2>
        <p>${f.kind === "rent"
          ? `Century 21 Potchefstroom has ${L.OFFICE.totals.rent} homes to rent. Until the export is in, rentals added in the agent app show here.`
          : "Try fewer bedrooms, a wider price range or another suburb. Or get an email when one comes on the market."}</p>
        <a class="btn btn-quiet" href="property.html?kind=${f.kind}">Clear the filters</a>
      </div>`;
    $("#pager").innerHTML = pages > 1 ? Array.from({ length: pages }, (_, i) =>
      `<button type="button" data-p="${i + 1}"${i + 1 === page ? ' aria-current="page"' : ""} aria-label="Page ${i + 1}">${i + 1}</button>`).join("") : "";
    $("#pager").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
      page = Number(b.dataset.p);
      syncUrl();
      render();
      $("#results").scrollIntoView({ behavior: "smooth", block: "start" });
    }));
    $("#alert-desc").textContent = `We'll email you when ${describe()} come on the market.`;
  }

  function syncUrl() {
    const q = new URLSearchParams(location.search);
    sort ? q.set("sort", sort) : q.delete("sort");
    page > 1 ? q.set("page", page) : q.delete("page");
    history.replaceState(null, "", "?" + q.toString());
  }

  function init() {
    $("#finder").innerHTML = searchForm({ kind: f.kind });
    $("#sort").value = sort;
    $("#sort").addEventListener("change", (e) => { sort = e.target.value; page = 1; syncUrl(); render(); });
    render();
    onChange(render);

    // Email alerts for this exact search, straight into the app
    const form = $("#alert-form");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const email = form.email.value.trim();
      if (!emailOk(email)) { $("#alert-err").textContent = "Use an email address like name@example.co.za."; form.email.focus(); return; }
      $("#alert-err").textContent = "";
      if (window.C21Live) C21Live.addAlert({ email, kind: f.kind, type: f.type, suburb: f.suburb, maxPrice: f.max, beds: f.beds, label: describe() });
      form.innerHTML = `<p style="margin:0;font-size:17px"><span class="tag ok">Saved</span> We'll email ${esc(email)} about ${esc(describe())}.</p>`;
    });
  }
  return { init };
})();

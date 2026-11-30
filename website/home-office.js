/* Century 21 Potchefstroom home page: the office's search, the latest homes and this Sunday's
   show days, all live from the agent app. */
window.HomeOffice = (function () {
  const O = window.Office;
  const $ = (s, r = document) => r.querySelector(s);
  function render() {
    const all = O.homes().filter((h) => h.status !== "sold");
    const sale = all.filter((h) => h.kind === "sale");
    const L = O.L;
    $("#find-note").textContent = `${L.OFFICE.totals.sale} homes for sale and ${L.OFFICE.totals.rent} to rent with Century 21 Potchefstroom. Same filters as the office's current site.`;
    const latest = sale.filter((h) => h.fromApp).concat(sale.filter((h) => !h.fromApp)).slice(0, 8);
    $("#latest").innerHTML = latest.map(O.card).join("");
    const day = C21.showDay();
    const iso = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
    const shows = all.filter((h) => h.onShow && h.onShow.date === iso).sort((a, b) => a.onShow.start - b.onShow.start);
    $("#show-strip").innerHTML = shows.length ? shows.slice(0, 3).map(O.card).join("")
      : `<div class="empty-box" style="grid-column:1/-1"><h2>No show days set for Sunday yet.</h2><p>Agents set show days in the agent app, and they appear here the moment they're saved.</p><a class="btn btn-quiet" href="property.html?kind=sale">Browse homes for sale</a></div>`;
  }
  function init() {
    $("#home-finder").innerHTML = O.searchForm({ kind: "sale" });
    render();
    O.onChange(render);
  }
  return { init };
})();

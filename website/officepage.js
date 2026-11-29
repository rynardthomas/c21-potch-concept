/* Century 21 Potchefstroom: About us, the team, and the three forms
   (valuation, email alerts, contact). Every form lands in the agent app. */
window.OfficePage = (function () {
  const O = window.Office;
  const { esc, fmtR, L } = O;
  const $ = (s, r = document) => r.querySelector(s);

  function init() {
    // The team: agents on the listings in this concept (the full team comes with the export)
    $("#team-grid").innerHTML = Object.values(L.AGENTS).map((a) => `
      <div class="person"><img src="${esc(a.photo)}" alt="${esc(a.name)}" loading="lazy" onerror="this.remove()"><div><b>${esc(a.name)}</b><span>${esc(a.role)}</span></div></div>`).join("") +
      `<div class="person" style="display:grid;place-items:center;padding:var(--s5);min-height:200px"><div style="padding:0"><b>The rest of the team</b><span>Loads from the office's "Meet the team" page with the export.</span></div></div>`;

    const subs = `<option value="">Anywhere in Potch</option>` + O.suburbs().map((s) => `<option>${esc(s)}</option>`).join("");
    $("#val-suburb").innerHTML = O.suburbs().map((s) => `<option>${esc(s)}</option>`).join("") + `<option>Other</option>`;
    $("#al-suburb").innerHTML = subs;
    $("#al-max").innerHTML = `<option value="">Any price</option>` + [750000, 1000000, 1500000, 2000000, 2500000, 3000000, 5000000].map((v) => `<option value="${v}">${fmtR(v)}</option>`).join("");

    const okName = ["name", (v) => v.trim(), "Add your name so we know who to ask for."];
    const okPhone = ["phone", O.phoneOk, "Use a South African number, like 082 123 4567."];
    const done = (msg) => (f) => { f.outerHTML = `<div class="done-state pick-body"><h3><span class="tag ok">Sent</span></h3><p style="margin:0">${msg(f)}</p></div>`; };

    O.wireForm($("#val-form"), {
      errEl: $("#val-form .err-msg"),
      fields: [okName, okPhone],
      build: (f) => ({ topic: "valuation", name: f.name.value.trim(), phone: f.phone.value.trim(), development: `Valuation in ${f.suburb.value}`, suburb: f.suburb.value }),
      done: done((f) => `Thanks, ${esc(f.name.value.trim().split(" ")[0])}. An agent will call ${esc(f.phone.value.trim())} with recent sales in ${esc(f.suburb.value)}.`),
    });

    const al = $("#al-form");
    al.addEventListener("submit", (e) => {
      e.preventDefault();
      const err = $("#al-form .err-msg");
      if (!O.emailOk(al.email.value)) { err.textContent = "Use an email address like name@example.co.za."; al.email.focus(); return; }
      const a = { email: al.email.value.trim(), kind: "sale", suburb: al.suburb.value, maxPrice: Number(al.max.value) || 0 };
      a.label = `homes for sale ${a.suburb ? "in " + a.suburb : "in Potch"}${a.maxPrice ? " up to " + fmtR(a.maxPrice) : ""}`;
      if (window.C21Live) C21Live.addAlert(a);
      done(() => `We'll email ${esc(a.email)} about ${esc(a.label)}.`)(al);
    });

    O.wireForm($("#ct-form"), {
      errEl: $("#ct-form .err-msg"),
      fields: [okName, okPhone, ["message", (v) => v.trim().length > 3, "Tell us what you'd like to ask."]],
      build: (f) => ({ topic: "contact", name: f.name.value.trim(), phone: f.phone.value.trim(), message: f.message.value.trim(), development: "Website message" }),
      done: done((f) => `Thanks, ${esc(f.name.value.trim().split(" ")[0])}. The office will reply to ${esc(f.phone.value.trim())} today.`),
    });
  }
  return { init };
})();

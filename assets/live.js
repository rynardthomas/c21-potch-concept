/* C21Live — the link between the website and the agent app.
 *
 * In the concept both run from files on one computer, so they share changes through the
 * browser's local storage, and each open tab hears the other's changes straight away.
 * In production this file is replaced by the shared database (Supabase): the website and
 * the agent app read and write the same tables, and row-level security decides who sees what.
 *
 * What travels between them:
 *   listings — the agent changes a price, marks a home under offer or sold, sets a show day,
 *              or publishes a new listing → the website shows it straight away
 *   leads    — every request from the website (an enquiry on a listing, show-day bookings,
 *              a valuation, the contact form) → the agent's Lead Desk and Today screen
 *   alerts   — "email me new listings" sign-ups → the app, matched against new listings
 *   plots    — development plot reservations (the example development page)
 */
window.C21Live = (function () {
  const KEY = "c21-live-v1";
  const CHANNEL = "c21-live";
  const listeners = new Set();
  let channel = null;

  const empty = () => ({ plots: {}, leads: [], listings: {}, added: [], alerts: [] });

  function read() {
    try {
      const raw = localStorage.getItem(KEY);
      const data = raw ? JSON.parse(raw) : empty();
      return { plots: data.plots || {}, leads: Array.isArray(data.leads) ? data.leads : [], listings: data.listings || {}, added: Array.isArray(data.added) ? data.added : [], alerts: Array.isArray(data.alerts) ? data.alerts : [], last: data.last || null };
    } catch (_) {
      return empty(); // storage blocked (private mode, strict settings): the concept still works, just unlinked
    }
  }

  function write(data, change) {
    change.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    data.last = change;
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch (_) {
      /* storage unavailable: keep working in this tab only */
    }
    if (channel) channel.postMessage(change);
    notify(change); // this tab too
  }

  const seen = new Set(); // the same change can arrive by both routes below
  function notify(change) {
    if (!change) return;
    if (change.id) {
      if (seen.has(change.id)) return;
      seen.add(change.id);
    }
    listeners.forEach((fn) => {
      try { fn(change, read()); } catch (err) { console.error(err); }
    });
  }

  /** Apply saved plot changes on top of a development's sample data. Returns the development. */
  function apply(dev) {
    const { plots } = read();
    dev.plots.forEach((p) => {
      if (plots[p.n]) p.status = plots[p.n].status;
    });
    dev.left = dev.plots.filter((p) => p.status === "available").length;
    return dev;
  }

  function setPlot(n, status, by) {
    const data = read();
    data.plots[n] = { status, by: by || "", at: new Date().toISOString() };
    write(data, { type: "plot", n, status, by: by || "" });
  }

  function addLead(lead) {
    const data = read();
    const entry = {
      id: "web-" + Date.now().toString(36),
      source: "Website",
      at: new Date().toISOString(),
      ...lead,
    };
    data.leads.unshift(entry);
    data.leads = data.leads.slice(0, 20); // the concept keeps the latest 20
    write(data, { type: "lead", lead: entry });
    return entry;
  }

  function leads() {
    return read().leads;
  }

  /* ---------- Listings ---------- */
  /** The office listings with every change from the app applied, plus listings published in the app. */
  function listings(base) {
    const { listings: patches, added } = read();
    const merged = base.map((h) => (patches[h.key] ? { ...h, ...patches[h.key] } : h));
    return added.map((h) => (patches[h.key] ? { ...h, ...patches[h.key] } : h)).concat(merged);
  }
  function patchListing(key, patch, by) {
    const data = read();
    data.listings[key] = { ...(data.listings[key] || {}), ...patch, changedAt: new Date().toISOString(), by: by || "" };
    write(data, { type: "listing", key, patch });
  }
  function addListing(h) {
    const data = read();
    const entry = { ...h, key: h.key || "app-" + Date.now().toString(36), listedAt: new Date().toISOString(), fromApp: true };
    data.added.unshift(entry);
    write(data, { type: "listing", key: entry.key, added: true });
    return entry;
  }

  /* ---------- Email alerts ---------- */
  function addAlert(a) {
    const data = read();
    const entry = { id: "al-" + Date.now().toString(36), at: new Date().toISOString(), ...a };
    data.alerts.unshift(entry);
    data.alerts = data.alerts.slice(0, 50);
    write(data, { type: "alert", alert: entry });
    return entry;
  }
  const alerts = () => read().alerts;
  /** Does a listing match an alert? (same rules the emails would use) */
  function matches(alert, h) {
    return (!alert.kind || alert.kind === h.kind) &&
      (!alert.suburb || alert.suburb === h.suburb) &&
      (!alert.type || alert.type === h.type) &&
      (!alert.maxPrice || h.price <= alert.maxPrice) &&
      (!alert.beds || h.beds >= alert.beds);
  }

  /** Listen for changes from this tab and from other open tabs (website ↔ app). */
  function on(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function reset() {
    write(empty(), { type: "reset" });
  }

  // Changes made in other tabs arrive two ways, because pages opened straight from files
  // don't all support the same one: a broadcast message and the storage event.
  try {
    channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = (e) => notify(e.data);
  } catch (_) { /* not supported: the storage event below still works */ }
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) notify(read().last || { type: "reset" });
  });

  const when = (iso) => {
    const d = new Date(iso);
    return d.toLocaleDateString("en-ZA", { weekday: "short" }) + " " +
      d.toLocaleTimeString("en-ZA", { hour: "2-digit", minute: "2-digit", hour12: false });
  };

  return { apply, setPlot, addLead, leads, listings, patchListing, addListing, addAlert, alerts, matches, on, reset, when };
})();

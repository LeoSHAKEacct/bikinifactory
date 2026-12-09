/* Pranav's areas on a real map.
   A small live map sits in the top bar (on phones: top left, under the logo). Clicking it opens a full-screen map of Dubai
   with a gold pin for each area of the area guide (extras.js: window.PRANAV_AREAS); a pin shows what the area is like,
   with "Ask Pranav about it". Map: Leaflet (vendor/leaflet) with OpenStreetMap tiles, darkened to match the site. */
(() => {
  const AREAS = () => (window.PRANAV_AREAS || []).filter(a => a.lat && a.lon);
  const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const TILES = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
  let lp = null;
  const leaflet = () => lp || (lp = new Promise((ok, no) => {
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "/vendor/leaflet/leaflet.css"; document.head.appendChild(css);
    const s = document.createElement("script"); s.src = "/vendor/leaflet/leaflet.js"; s.onload = () => ok(window.L); s.onerror = no; document.head.appendChild(s);
  }));
  const pin = (L, a, mini) => L.marker([a.lat, a.lon], { keyboard: !mini, icon: L.divIcon({ className: "pm-pin" + (mini ? " mini" : ""),
    html: mini ? "<i></i>" : `<span>${esc(a.name)}</span>`, iconSize: null, iconAnchor: mini ? [5, 5] : [0, 0] }) });

  /* ---- full-screen map ---- */
  let ov = null, map = null;
  function build(L) {
    ov = document.createElement("div"); ov.className = "pmap"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Areas on the map"); ov.tabIndex = -1;
    ov.innerHTML = `<div class="pm-bar"><div><span class="eyebrow">Area guide</span><b>Where Pranav works</b></div><button class="pm-x" type="button" aria-label="Close map">×</button></div><div class="pm-map"></div>
      <p class="pm-note">Tap an area to see what it's like and who it suits.</p>`;
    document.body.appendChild(ov);
    map = L.map(ov.querySelector(".pm-map"), { zoomControl: true }).setView([25.12, 55.22], 11);
    map.attributionControl.setPrefix(false);
    L.tileLayer(TILES, { maxZoom: 18, attribution: ATTR }).addTo(map);
    AREAS().forEach(a => (marks[a.name] = pin(L, a, false)).addTo(map).bindPopup(`<div class="pm-card"><small>Area guide</small><h4>${esc(a.name)}</h4><p>${esc(a.note)}</p>
      <dl><div><dt>Price level</dt><dd><span class="pm-tier">${"●".repeat(a.tier)}<i>${"●".repeat(4 - a.tier)}</i></span></dd></div><div><dt>Rental demand</dt><dd>${esc(a.demand)}</dd></div><div><dt>Homes</dt><dd>${esc(a.homes)}</dd></div><div><dt>Best for</dt><dd>${esc(a.best)}</dd></div></dl>
      <button type="button" class="pm-ask" data-name="${esc(a.name)}">Ask Pranav about ${esc(a.name)} →</button></div>`, { maxWidth: 290, minWidth: 250, className: "pm-pop", autoPanPadding: [20, 80] }));
    ov.querySelector(".pm-x").onclick = close;
    // keep the page's own wheel / arrow-key paging out of the map
    ov.addEventListener("wheel", e => e.stopPropagation());
    ov.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Escape") close(); });
    ov.addEventListener("click", e => { const b = e.target.closest(".pm-ask"); if (!b) return; close();
      if (window.prefillContact) window.prefillContact("Buy a property", `I'm interested in ${b.dataset.name}. Please send me what's available there.`); });
  }
  const marks = {};
  async function open(name) {
    const L = await leaflet(); if (!ov) build(L);
    ov.classList.add("on"); document.documentElement.classList.add("pmap-open");
    requestAnimationFrame(() => { map.invalidateSize(); const pts = AREAS().map(a => [a.lat, a.lon]); if (pts.length) map.fitBounds(L.latLngBounds(pts).pad(.12), { maxZoom: 12 }); ov.focus();
      const m = typeof name === "string" && marks[name]; if (m) setTimeout(() => { map.setView(m.getLatLng(), 13); m.openPopup(); }, 250); });
  }
  function close() { if (!ov) return; ov.classList.remove("on"); document.documentElement.classList.remove("pmap-open"); }

  /* ---- the small map in the top bar ---- */
  const right = document.querySelector("#nav .nav-right"), lang = document.getElementById("lang"); if (!right || !lang) return;
  const dock = document.createElement("button"); dock.type = "button"; dock.className = "pm-dock"; dock.setAttribute("aria-label", "Open the map of Pranav's areas");
  dock.innerHTML = `<div class="pm-dmap"></div>`;
  right.insertBefore(dock, lang);
  dock.onclick = open;
  (async () => {
    const L = await leaflet();
    const dm = L.map(dock.querySelector(".pm-dmap"), { zoomControl: false, attributionControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false, tap: false });
    L.tileLayer(TILES, { maxZoom: 18 }).addTo(dm);
    const draw = () => { const pts = AREAS().map(a => { pin(L, a, true).addTo(dm); return [a.lat, a.lon]; }); dm.invalidateSize(); if (pts.length) dm.fitBounds(L.latLngBounds(pts).pad(.15), { maxZoom: 11 }); else dm.setView([25.12, 55.22], 10); };
    if (AREAS().length) draw(); else setTimeout(draw, 800);
    dock.classList.add("ready");
  })();
  window.PRANAV_MAP = { open, close };
})();

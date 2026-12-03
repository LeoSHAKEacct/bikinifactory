/* Properties on the map.
   A live mini-map card leads the listings (Buy / Rent); clicking it opens a full-screen map with every property.
   A listing's exact position comes from its lat/lng (set in /admin); until then it is placed in its area,
   read from the listing's location name ("Dubai Marina", "Downtown Dubai"...), slightly spread so pins don't overlap.
   Map: Leaflet (vendor/leaflet) with OpenStreetMap tiles, darkened to match the site. */
(() => {
  const AREAS = [
    ["dubai hills", 25.108, 55.248], ["downtown", 25.1972, 55.2744], ["burj khalifa", 25.1972, 55.2744], ["business bay", 25.1855, 55.27],
    ["dubai marina", 25.08, 55.141], ["marina", 25.08, 55.141], ["jbr", 25.0775, 55.132], ["jumeirah beach residence", 25.0775, 55.132],
    ["palm jumeirah", 25.118, 55.136], ["the palm", 25.118, 55.136], ["emaar beachfront", 25.096, 55.14], ["bluewaters", 25.0805, 55.1225],
    ["jvc", 25.06, 55.209], ["jumeirah village", 25.06, 55.209], ["creek harbour", 25.2045, 55.3465], ["dubai creek", 25.2045, 55.3465],
    ["dubai south", 24.93, 55.155], ["expo city", 24.96, 55.15], ["difc", 25.211, 55.281], ["city walk", 25.207, 55.262], ["la mer", 25.226, 55.252],
    ["jumeirah bay", 25.235, 55.249], ["jumeirah", 25.21, 55.255], ["arabian ranches", 25.055, 55.27], ["damac hills", 25.025, 55.25],
    ["mbr city", 25.17, 55.3], ["meydan", 25.155, 55.3], ["sobha hartland", 25.18, 55.31], ["al barsha", 25.11, 55.2], ["jlt", 25.07, 55.146],
    ["jumeirah lakes", 25.07, 55.146], ["al furjan", 25.03, 55.15], ["sports city", 25.04, 55.22], ["motor city", 25.045, 55.235],
    ["town square", 24.99, 55.29], ["tilal al ghaf", 25.03, 55.21], ["mirdif", 25.22, 55.42], ["deira", 25.27, 55.32], ["bur dubai", 25.255, 55.295],
    ["al quoz", 25.14, 55.23], ["dubai", 25.1972, 55.2744],
  ].sort((a, b) => b[0].length - a[0].length);
  const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967295; };
  const where = l => {
    const lat = parseFloat(l.lat), lng = parseFloat(l.lng);
    if (isFinite(lat) && isFinite(lng) && lat > 22 && lat < 27 && lng > 51 && lng < 57) return [lat, lng, true];
    const loc = String(l.loc || "").toLowerCase(), a = AREAS.find(x => loc.includes(x[0])) || AREAS[AREAS.length - 1];
    const k = hash(l.id || l.title), r = .0045 * Math.sqrt(hash(k + "r")), t = k * 6.2832;      // spread within the area
    return [a[1] + r * Math.sin(t), a[2] + r * Math.cos(t), false];
  };
  const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const short = p => { const n = parseFloat(String(p || "").replace(/[^0-9.]/g, "")); if (!n) return p || ""; return n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, "") + "M" : n >= 1e3 ? Math.round(n / 1e3) + "K" : String(n); };
  const all = () => (typeof LISTINGS !== "undefined" ? LISTINGS : []).filter(l => !l.hidden && (l.tab === "buy" || l.tab === "rent"));
  const photo = l => (Array.isArray(l.imgs) && l.imgs[0]) || l.img || "";
  const TILES = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';

  // Leaflet loads only when a map is needed
  let lp = null;
  const leaflet = () => lp || (lp = new Promise((ok, no) => {
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "/vendor/leaflet/leaflet.css"; document.head.appendChild(css);
    const s = document.createElement("script"); s.src = "/vendor/leaflet/leaflet.js"; s.onload = () => ok(window.L); s.onerror = no; document.head.appendChild(s);
  }));
  const pin = (L, l, mini) => L.marker(where(l).slice(0, 2), { keyboard: !mini, icon: L.divIcon({ className: "lm-pin" + (l.tab === "rent" ? " rent" : "") + (mini ? " mini" : ""),
    html: mini ? "<i></i>" : `<span>${esc(short(l.price))}</span>`, iconSize: null, iconAnchor: mini ? [6, 6] : [0, 0] }) });

  /* ---- full-screen map ---- */
  let ov = null, map = null, layer = null, filter = "all";
  function build(L) {
    ov = document.createElement("div"); ov.className = "lmap"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Properties on the map"); ov.tabIndex = -1;
    ov.innerHTML = `<div class="lm-bar"><div><span class="eyebrow">Properties</span><b>On the map</b></div>
      <div class="lm-tabs"><button data-f="all" class="on">All</button><button data-f="buy">Buy</button><button data-f="rent">Rent</button></div>
      <button class="lm-x" type="button" aria-label="Close map">×</button></div><div class="lm-map"></div>
      <p class="lm-note">Approximate locations by area. Ask us for the exact address.</p>`;
    document.body.appendChild(ov);
    map = L.map(ov.querySelector(".lm-map"), { zoomControl: true, attributionControl: true }).setView([25.15, 55.24], 11);
    map.attributionControl.setPrefix(false); L.tileLayer(TILES, { maxZoom: 18, attribution: ATTR }).addTo(map);
    layer = L.layerGroup().addTo(map);
    ov.querySelector(".lm-x").onclick = close;
    ov.querySelectorAll(".lm-tabs button").forEach(b => b.onclick = () => { filter = b.dataset.f; draw(L, true); });
    ov.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Escape") close(); });   // the page's arrow keys stay off while the map is open
  }
  function draw(L, fit) {
    ov.querySelectorAll(".lm-tabs button").forEach(b => b.classList.toggle("on", b.dataset.f === filter));
    layer.clearLayers();
    const list = all().filter(l => filter === "all" || l.tab === filter), pts = [];
    list.forEach(l => {
      const m = pin(L, l, false).addTo(layer); pts.push(m.getLatLng());
      const specs = [l.beds, l.baths, l.size].filter(Boolean).map(esc).join(" · ");
      m.bindPopup(`<div class="lm-card">${photo(l) ? `<div class="lm-ph" style="background-image:url('${esc(photo(l))}')"></div>` : ""}<div class="lm-in">
        <small>${l.tab === "rent" ? "For rent" : "For sale"} · ${esc(l.loc)}</small><h4>${esc(l.title)}</h4><b>${esc(l.price)} <em>${esc(l.per || "")}</em></b>${specs ? `<p>${specs}</p>` : ""}
        <div class="lm-act"><a href="/property?id=${encodeURIComponent(l.id || "")}">View property →</a><a href="#contact" class="lm-enq" data-goal="Buy a property" data-msg="I'm interested in ${esc(l.title)} (${esc(l.loc)}).">Enquire</a></div></div></div>`,
        { maxWidth: 280, minWidth: 240, className: "lm-pop", autoPanPadding: [20, 80] });
    });
    if (fit && pts.length) map.fitBounds(L.latLngBounds(pts).pad(.25), { maxZoom: 13 });
  }
  async function open(f) {
    const L = await leaflet(); if (!ov) build(L);
    filter = f || "all"; ov.classList.add("on"); document.documentElement.classList.add("lmap-open");
    requestAnimationFrame(() => { map.invalidateSize(); draw(L, true); ov.focus(); });
  }
  function close() { if (!ov) return; ov.classList.remove("on"); document.documentElement.classList.remove("lmap-open"); }
  // the Enquire link inside a pin closes the map and goes to the contact form (the page's own links handle the rest)
  document.addEventListener("click", e => { if (e.target.closest && e.target.closest(".lm-enq")) close(); });

  /* ---- mini-map card at the start of the listings ---- */
  const box = document.getElementById("listings"); if (!box) return;
  let mini = null, miniLayer = null;
  async function teaser() {
    if (box.hidden) return;
    const tab = (document.querySelector("#tabs button.on") || {}).dataset?.tab || "buy";
    let c = box.querySelector(".lm-teaser");
    if (!c) {
      c = document.createElement("article"); c.className = "lst lm-teaser"; c.tabIndex = 0; c.setAttribute("role", "button");
      c.innerHTML = `<div class="lm-mini"></div><div class="lm-t"><span class="eyebrow">Interactive map</span><h3>See every property on the map</h3><p><b class="lm-n"></b> · tap to explore →</p></div>`;
      c.onclick = () => open(tab === "rent" ? "rent" : tab === "buy" ? "buy" : "all");
      c.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); c.onclick(); } };
      box.prepend(c);
      const L = await leaflet();
      if (mini) { mini.remove(); mini = null; }
      mini = L.map(c.querySelector(".lm-mini"), { zoomControl: false, attributionControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false, tap: false })
        .setView([25.15, 55.22], 10);
      L.tileLayer(TILES, { maxZoom: 18 }).addTo(mini); miniLayer = L.layerGroup().addTo(mini);
    }
    if (!mini) return;
    const L = window.L, list = all().filter(l => l.tab === tab);
    c.querySelector(".lm-n").textContent = `${list.length} ${tab === "rent" ? "rentals" : "properties for sale"}`;
    c.onclick = () => open(tab);
    miniLayer.clearLayers(); const pts = list.map(l => pin(L, l, true).addTo(miniLayer).getLatLng());
    mini.invalidateSize(); if (pts.length) mini.fitBounds(L.latLngBounds(pts).pad(.35), { maxZoom: 12 });
  }
  // the listings grid is re-rendered when tabs change or the CRM data arrives: put the card back each time
  new MutationObserver(() => { if (!box.querySelector(".lm-teaser")) { mini = null; teaser(); } }).observe(box, { childList: true });
  document.querySelectorAll("#tabs button").forEach(b => b.addEventListener("click", () => setTimeout(teaser, 0)));
  teaser();
  window.LASE_MAP = { open, close };

  /* ---- the map in the top bar: on the opening screen it sits just under the bar; once the visitor scrolls on it
     shrinks into the empty space between the logo and the language picker. A click on it opens the big map. ---- */
  const right = document.querySelector("#nav .nav-right"), lang = document.getElementById("lang");
  if (right && lang) {
    const slot = document.createElement("span"); slot.className = "lm-slot"; slot.setAttribute("aria-hidden", "true"); right.insertBefore(slot, lang);
    const dock = document.createElement("button"); dock.type = "button"; dock.className = "lm-dock big"; dock.setAttribute("aria-label", "Open the map of our properties");
    dock.innerHTML = `<div class="lm-dmap"></div><span class="lm-dcap">Our properties <b>· tap to open</b></span>`;
    document.body.appendChild(dock);
    dock.onclick = () => open("all");
    const BW = innerWidth < 700 ? 200 : 240, BH = innerWidth < 700 ? 128 : 150;
    dock.style.width = BW + "px"; dock.style.height = BH + "px";
    const place = () => {
      const big = document.body.classList.contains("intro"), nav = document.getElementById("nav").getBoundingClientRect(), lr = lang.getBoundingClientRect(), sr = slot.getBoundingClientRect();
      let x, y, s;
      const lg = document.querySelector("#nav .logo");
      if (big) { s = 1; if (innerWidth < 700) { x = nav.left + (lg ? lg.offsetLeft : 16); y = nav.top + 12; }   // phones: top left, where the logo normally sits
        else { x = Math.max(12, lr.right - BW); y = nav.bottom + 6; } }
      else { s = Math.min(sr.width / BW, sr.height / BH); x = sr.left + (sr.width - BW * s) / 2; y = sr.top + (sr.height - BH * s) / 2; }
      dock.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${s.toFixed(4)})`; dock.classList.toggle("big", big);
      // phones: on the opening screen the logo sits large in the middle; the first scroll sends it to its place top left
      const logo = document.querySelector("#nav .logo");
      if (logo) { const nb = document.getElementById("nav").getBoundingClientRect(), cx = nb.left + logo.offsetLeft + logo.offsetWidth / 2, cy = nb.top + logo.offsetTop + logo.offsetHeight / 2;
        logo.style.setProperty("--lx", (innerWidth / 2 - cx).toFixed(1) + "px"); logo.style.setProperty("--ly", (innerHeight * .5 - cy).toFixed(1) + "px"); }
      // the logo starts already centred: its movement is animated only from the second frame on
      if (!document.documentElement.classList.contains("lg-anim")) requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add("lg-anim")));
    };
    place(); addEventListener("resize", place); addEventListener("load", place);
    new MutationObserver(place).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    new MutationObserver(place).observe(document.getElementById("nav"), { attributes: true, attributeFilter: ["class"] });
    // the map itself loads once the page and its opening video are under way
    const start = async () => {
      const L = await leaflet();
      const dm = L.map(dock.querySelector(".lm-dmap"), { zoomControl: false, attributionControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false, tap: false });
      L.tileLayer(TILES, { maxZoom: 18 }).addTo(dm); const lay = L.layerGroup().addTo(dm);
      const draw = () => { lay.clearLayers(); const pts = all().map(l => pin(L, l, true).addTo(lay).getLatLng()); dm.invalidateSize(); if (pts.length) dm.fitBounds(L.latLngBounds(pts).pad(.3), { maxZoom: 12 }); else dm.setView([25.15, 55.22], 10); };
      draw(); setTimeout(draw, 2500);   // again once the CRM listings have arrived
      dock.classList.add("ready"); place();
    };
    if (document.readyState === "complete") setTimeout(start, 300); else addEventListener("load", () => setTimeout(start, 300));
  }
})();

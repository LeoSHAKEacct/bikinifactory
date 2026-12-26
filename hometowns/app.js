import { loadWorld, loadTowns, search, nearest, country } from './geo.js';
import { W, H, MAX_CITIES, THEME, build, layout, fit, drawMap, drawTrails, drawPlaces, years, fontsReady } from './recap.js';
import { LANGS, lang, setLang, tr, place, translatePage } from './lang.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null)); return e; };
const NOW = new Date().getFullYear();
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = matchMedia('(min-width: 900px)');

const EXAMPLE = { title: '', cities: [
  { name: 'Medellín', cc: 'CO', lat: 6.251, lon: -75.564, from: 1992, to: 2010, note: 'Where I learned to dance', pic: 'medellin' },
  { name: 'Buenos Aires', cc: 'AR', lat: -34.613, lon: -58.377, from: 2010, to: 2012, note: 'Film school and cheap wine', pic: 'buenosaires' },
  { name: 'Barcelona', cc: 'ES', lat: 41.389, lon: 2.159, from: 2012, to: 2013, note: 'Nine flatmates, one bathroom', pic: 'barcelona' },
  { name: 'Lisbon', cc: 'PT', lat: 38.717, lon: -9.133, from: 2013, to: 2015, note: 'Six floors up, no elevator', pic: 'lisbon' },
  { name: 'Berlin', cc: 'DE', lat: 52.524, lon: 13.411, from: 2015, to: 2017, note: 'First real job, last techno phase', pic: 'berlin' },
  { name: 'Marrakesh', cc: 'MA', lat: 31.634, lon: -7.999, from: 2017, note: 'Came for a week, stayed for a season', pic: 'marrakesh' },
  { name: 'Montréal', cc: 'CA', lat: 45.509, lon: -73.588, from: 2017, to: 2019, note: 'First real winter', pic: 'montreal' },
  { name: 'New York City', cc: 'US', lat: 40.714, lon: -74.006, from: 2019, to: 2022, note: 'The smallest kitchen of my life', pic: 'newyork' },
  { name: 'Tokyo', cc: 'JP', lat: 35.69, lon: 139.692, from: 2022, to: 2024, note: 'Got lost every single day', pic: 'tokyo' },
  { name: 'Seoul', cc: 'KR', lat: 37.566, lon: 126.978, from: 2024, now: true, note: 'Home, for now', pic: 'seoul' },
] };

let story = { title: '', cities: [] };
const FREE = 5, PACK = 5;
let packs = 0;
const limit = () => Math.min(MAX_CITIES, FREE + PACK * packs);
let visiting = false, finished = false, stage = '', open = null, recap = null, ready = false;

/* ---------- saving (IndexedDB, so photos fit) ---------- */
const db = new Promise((ok, no) => {
  const r = indexedDB.open('hometowns', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
db.catch(() => {});
const idb = async (mode, fn) => {
  const tx = (await db).transaction('kv', mode), r = fn(tx.objectStore('kv'));
  return new Promise((ok, no) => { tx.oncomplete = () => ok(r.result); tx.onerror = tx.onabort = () => no(tx.error); });
};
let saveTimer;
function save() {
  if (visiting) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 250);
}
function flush() {
  clearTimeout(saveTimer); saveTimer = null;
  const data = { ...story, finished, cities: story.cities.map(({ photo, url, id, ...c }) => c) };
  idb('readwrite', s => s.put(data, 'story')).catch(() => { $('q-help').textContent = tr('This browser isn’t saving your story, so keep the page open until you’ve made the video.'); });
}
addEventListener('pagehide', () => saveTimer && flush());

/* ---------- a story inside a link (no photos) ---------- */
const pack = s => {
  const json = JSON.stringify([s.title, '', s.cities.map(c => [c.name, c.cc, c.lat, c.lon, c.from || 0, c.now ? -1 : c.to || 0, c.note || ''])]);
  let bin = ''; new TextEncoder().encode(json).forEach(b => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
function unpack(code) {
  try {
    const bin = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
    const [title, , list] = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
    const yr = v => Number.isInteger(v) && v > 1800 && v < 2200 ? v : undefined;
    const cities = list.slice(0, MAX_CITIES).map(([name, cc, lat, lon, from, to, note]) => ({
      name: String(name).slice(0, 80), cc: /^[A-Z]{2}$/.test(cc) ? cc : 'XX', lat: +lat, lon: +lon,
      from: yr(from), to: yr(to), now: to === -1, note: String(note || '').slice(0, 90),
    })).filter(c => c.name && Math.abs(c.lat) <= 90 && Math.abs(c.lon) <= 180);
    return cities.length ? { title: String(title || '').slice(0, 60), cities } : null;
  } catch { return null; }
}

/* ---------- photos ---------- */
async function shrink(file) {
  const img = await createImageBitmap(file), k = Math.min(1, 1100 / Math.min(img.width, img.height));
  const c = el('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); img.close();
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('photo')), 'image/jpeg', .86));
}
async function hydrate(c) {
  if (!c.blob) return;
  try { c.photo = await createImageBitmap(c.blob); c.url = URL.createObjectURL(c.blob); } catch { delete c.blob; }
}

/* ---------- list ---------- */
let ids = 0;
const uid = c => c.id ||= ++ids;
function sortByYear() {
  if (story.cities.every(c => c.from)) story.cities.sort((a, b) => a.from - b.from);
}
const canSwap = (i, j) => { const a = story.cities[i], b = story.cities[j]; return !!a && !!b && !(story.cities.every(c => c.from) && a.from !== b.from); };

function renderList(focus) {
  $('cities').replaceChildren(...story.cities.map((c, i) => {
    const li = el('li', { className: 'city' }), isOpen = open === uid(c);
    const label = years(c);
    const inner = [
      c.url ? el('img', { src: c.url, alt: '' }) : null,
      el('span', { className: 'who' }, el('b', { textContent: place(c) }), el('small', { textContent: [c.region !== c.name && c.region, country(c.cc)].filter(Boolean).join(', ') })),
      label ? el('span', { className: 'yrs', textContent: label }) : visiting || isOpen ? null : el('span', { className: 'yrs none', textContent: tr('Add years') }),
    ];
    if (visiting) { li.append(el('div', { className: 'row' }, ...inner)); if (c.note) li.append(el('p', { className: 'memory', textContent: c.note })); return li; }
    const row = el('button', { className: 'row', type: 'button', onclick: () => { open = isOpen ? null : c.id; renderList('row' + c.id); } }, ...inner);
    row.id = 'row' + c.id; row.setAttribute('aria-expanded', isOpen);
    const face = el('div', { className: 'face' }, row);
    if (isOpen) face.append(editor(c, i));
    else { if (c.note) face.append(el('p', { className: 'memory', textContent: c.note })); swipe(li, face, c); }
    li.append(face);
    return li;
  }));
  if (gone) $('cities').insertBefore(gone.bar, $('cities').children[gone.i] || null);
  if (focus) $(focus)?.focus({ preventScroll: focus.startsWith('row') });
}

// Swipe a card left to delete it. Up and down still scrolls the page.
function swipe(li, face, c) {
  let x0 = null, y0, t0, dx = 0, moved = false;
  const rest = () => { x0 = null; dx = 0; face.style.transform = ''; li.classList.remove('sure'); };
  face.onpointerdown = e => { if (e.pointerType === 'mouse' || !e.isPrimary) return; x0 = e.clientX; y0 = e.clientY; t0 = e.timeStamp; moved = false; };
  face.onpointermove = e => {
    if (x0 === null || !e.isPrimary) return;
    const x = e.clientX - x0;
    if (!moved) {
      if (Math.abs(x) < 10 || Math.abs(x) < Math.abs(e.clientY - y0)) return;
      moved = true; li.dataset.delete = tr('Delete'); li.classList.add('swiping'); face.setPointerCapture(e.pointerId);
    }
    dx = Math.min(0, x); face.style.transform = `translateX(${dx}px)`;
    li.classList.toggle('sure', -dx > li.clientWidth * .4);
  };
  face.onpointerup = e => {
    if (x0 === null || !moved) return void (x0 = null);
    const flick = -dx > 60 && -dx / (e.timeStamp - t0) > .6;
    if (!flick && !li.classList.contains('sure')) return rest();
    x0 = null; li.classList.add('sure'); face.style.transform = 'translateX(-105%)';
    setTimeout(() => remove(c), calm ? 0 : 180);
  };
  face.onpointercancel = rest;
  face.ontransitionend = () => { if (x0 === null && !face.style.transform) li.classList.remove('swiping'); };
  face.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
}

// The last deleted city keeps its place in the list for a few seconds, with an Undo button
let gone = null;
function forget() {
  if (!gone) return;
  clearTimeout(gone.timer); gone.bar.remove();
  if (gone.c.url) URL.revokeObjectURL(gone.c.url);
  gone = null;
}
function remove(c) {
  const i = story.cities.indexOf(c);
  if (i < 0) return;
  forget();
  const undo = el('button', { className: 'mini', type: 'button', textContent: tr('Undo'), onclick: () => {
    clearTimeout(gone.timer); gone = null;
    story.cities.splice(Math.min(i, story.cities.length), 0, c); sortByYear(); changed(); flush(); renderList('row' + c.id); frame();
  } });
  const bar = el('li', { className: 'gone' }, el('span', { textContent: tr('{0} deleted', place(c)) }), undo);
  bar.setAttribute('role', 'status');
  gone = { c, i, bar, timer: setTimeout(forget, 8000) };
  story.cities.splice(i, 1); if (open === c.id) open = null;
  changed(); flush(); renderList(); frame(); undo.focus({ preventScroll: true });
}

function editor(c, i) {
  const err = el('p', { className: 'err' }); err.setAttribute('role', 'alert'); err.hidden = true;
  const field = (id, value) => el('input', { id: id + c.id, type: 'text', inputMode: 'numeric', maxLength: 4, value: value || '', placeholder: tr('Year'), autocomplete: 'off' });
  const from = field('from', c.from), to = field('to', c.to);
  const now = el('input', { type: 'checkbox', checked: !!c.now });
  const toBox = el('label', {}, el('span', { textContent: tr('Until') }), to); toBox.hidden = !!c.now;
  const read = () => {
    const y = v => v.trim() === '' ? undefined : /^\d{4}$/.test(v.trim()) && +v >= 1900 && +v <= NOW ? +v.trim() : null;
    const a = y(from.value), b = now.checked ? undefined : y(to.value);
    const bad = a === null || b === null ? tr('Use a four-digit year between 1900 and {0}.', NOW) : a && b && b < a ? tr('The last year is before the first one.') : '';
    err.textContent = bad; err.hidden = !bad;
    if (bad) return false;
    c.from = a; c.to = b; c.now = now.checked;
    return true;
  };
  const commit = () => { if (read()) changed(c); };
  from.onchange = to.onchange = commit;
  now.onchange = () => { toBox.hidden = now.checked; commit(); };
  const note = el('textarea', { value: c.note || '', maxLength: 90, rows: 2, placeholder: tr('First job, best friends, the flat above the bakery…') });
  note.oninput = () => { c.note = note.value.replace(/\s+/g, ' ').trim(); changed(c); };

  const file = el('input', { type: 'file', accept: 'image/*' });
  file.onchange = async () => {
    if (!file.files[0]) return;
    try {
      const blob = await shrink(file.files[0]);
      if (c.url) URL.revokeObjectURL(c.url);
      c.blob = blob; await hydrate(c); read(); changed(c); renderList('row' + c.id);
    } catch { err.textContent = tr('That photo couldn’t be opened. Try a JPG or PNG.'); err.hidden = false; }
  };
  const pic = el('div', { className: 'pic' },
    c.url ? el('img', { src: c.url, alt: tr('Your photo for {0}', place(c)) }) : null,
    el('label', {}, file, el('span', { className: 'mini', textContent: c.url ? tr('Change photo') : tr('Add a photo') })),
    c.url ? el('button', { className: 'mini', type: 'button', textContent: tr('Remove photo'), onclick: () => { URL.revokeObjectURL(c.url); delete c.url; delete c.blob; delete c.photo; read(); changed(c); renderList('row' + c.id); } }) : null);

  const swap = j => { read(); [story.cities[i], story.cities[j]] = [story.cities[j], story.cities[i]]; changed(c); renderList('row' + c.id); };
  const mini = (t, fn, off) => el('button', { className: 'mini', type: 'button', textContent: t, onclick: fn, disabled: !!off });
  const done = mini(tr('Done'), () => {
    if (!read()) return;
    open = null; sortByYear(); changed(c); renderList(wide.matches && !$('add').hidden ? 'q' : 'row' + c.id);
    $($('add').hidden ? 'more' : 'add').scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  });
  done.classList.add('solid');
  const several = story.cities.length > 1;
  return el('div', { className: 'edit' },
    el('div', { className: 'pair' }, el('label', {}, el('span', { textContent: tr('From') }), from), toBox, el('label', { className: 'check' }, now, el('span', { textContent: tr('I live here now') }))),
    err,
    el('label', {}, el('span', { textContent: tr('One line about living there') }), note),
    pic,
    el('div', { className: 'tools' }, done,
      several ? mini(tr('Move up'), () => swap(i - 1), !canSwap(i, i - 1)) : null,
      several ? mini(tr('Move down'), () => swap(i + 1), !canSwap(i, i + 1)) : null,
      mini(tr('Delete'), () => remove(c))));
}

let changeTimer;
function changed() {
  dropVideo(); save();
  clearTimeout(changeTimer);
  changeTimer = setTimeout(() => { rebuild(); }, 120);
}

/* ---------- search ---------- */
let hits = [], active = -1, noMatch = '';
function drawHits() {
  $('hits').replaceChildren(...hits.map((c, i) => {
    const li = el('li', { id: 'hit' + i, onpointerdown: e => e.preventDefault(), onclick: () => choose(c) },
      el('b', { textContent: place(c) }), el('span', { textContent: [c.region !== c.name && c.region, country(c.cc)].filter(Boolean).join(', ') }));
    li.setAttribute('role', 'option'); li.setAttribute('aria-selected', i === active);
    return li;
  }));
  $('hits').hidden = !hits.length;
  $('q').setAttribute('aria-expanded', !!hits.length);
  active >= 0 ? $('q').setAttribute('aria-activedescendant', 'hit' + active) : $('q').removeAttribute('aria-activedescendant');
  $('q-help').textContent = noMatch;
}
function lookup() {
  const v = $('q').value.trim();
  hits = v ? search(v) : []; active = hits.length ? 0 : -1;
  noMatch = v.length > 2 && !hits.length ? tr('No place called “{0}” in the list. Try the nearest bigger town.', v) : '';
  drawHits();
}
$('q').oninput = lookup;
$('q').onfocus = () => { if (!wide.matches) setTimeout(() => $('add').scrollIntoView({ block: 'start' }), 60); loadTowns().then(() => $('q').value && document.activeElement === $('q') && lookup()); };
$('q').onkeydown = e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    if (!hits.length) return;
    e.preventDefault(); active = (active + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length; drawHits();
  } else if (e.key === 'Enter' && hits[active]) { e.preventDefault(); choose(hits[active]); }
  else if (e.key === 'Escape') { hits = []; active = -1; noMatch = ''; drawHits(); }
};
function choose(h) {
  if (story.cities.length >= limit()) return;
  const last = story.cities.at(-1);
  const c = { name: h.name, cc: h.cc, region: h.region, lat: h.lat, lon: h.lon };
  if (last?.now) { last.now = false; }
  if (last?.to) c.from = last.to;
  story.cities.push(c); open = uid(c);
  $('q').value = ''; hits = []; active = -1; noMatch = ''; drawHits();
  if (!found.length) $('fill').hidden = true;
  changed(c); renderList((c.from ? 'to' : 'from') + c.id); frame();
}

/* ---------- page state ---------- */
function frame() {
  const n = story.cities.length;
  $('intro').hidden = !!n; $('named').hidden = !n;
  const next = visiting ? 'visit' : !n ? 'landing' : finished ? 'final' : 'edit', moved = next !== stage;
  document.body.dataset.stage = stage = next; $('finish').disabled = !n;
  $('fill-open').hidden = !$('fill').hidden; if (visiting || finished) $('fill').hidden = true;
  $('add').hidden = visiting || n >= limit();
  $('more').hidden = visiting || n < limit() || limit() >= MAX_CITIES;
  $('more-why').textContent = (n > limit() ? tr('You have {0} cities and {1} are unlocked.', n, limit()) : tr('You’ve used all {0} of your cities.', limit())) + ' ' + tr('Another 5 cost $1, paid once. No subscription.');
  $('ask').textContent = n ? tr('Where did you move next?') : tr('Where does your story start?');
  $('visitor').hidden = !visiting;
  $('title-field').hidden = visiting;
  $('shared-title').className = visiting ? 'sr shown' : 'sr';
  $('shared-title').textContent = story.title || tr('Everywhere I’ve lived');
  $('example').hidden = !!n;
  $('demo-credit').hidden = stage !== 'landing';
  $('make').hidden = !n || visiting || busy || !!video;
  $('link').hidden = !n || visiting || busy;
  drawOverview();
  if (moved) { if (stage === 'edit') pause(); else { at = 0; held = false; autoplay(); } }
}
const current = () => story.cities.length ? story : { ...EXAMPLE, cities: EXAMPLE.cities.map(c => ({ ...c, note: tr(c.note) })) };

function drawOverview() {
  if (!ready) return;
  const cv = $('map'), r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  if (!r.width) return;
  cv.width = r.width * dpr; cv.height = r.height * dpr;
  const ctx = cv.getContext('2d'), th = THEME, vw = cv.width, vh = cv.height, pts = layout(story.cities);
  const pad = 70 * dpr;
  const cam = pts.length ? fit(pts, vw, vh, { x: pad, y: pad * 1.2, w: vw - pad * 2, h: vh - pad * 2.2 }, .12) : { x: .48, y: .385, w: Math.max(1, .6 * vw / vh) };
  drawMap(ctx, cam, vw, vh, th.scenes[1], th, dpr * .55);
  const s = vw / cam.w, P = (x, y) => [vw / 2 + (x - cam.x) * s, vh / 2 + (y - cam.y) * s];
  drawTrails(ctx, pts, P, th, dpr * .7);
  drawPlaces(ctx, pts, P, th, dpr * .5, [4, 56 * dpr, vw - 4, vh - 20 * dpr]);
  cv.setAttribute('aria-label', pts.length ? tr('Map of {0}', pts.map(p => p.name).join(', ')) : tr('World map'));
}

/* ---------- player ---------- */
const ctx2 = $('screen').getContext('2d', { alpha: false });
let at = 0, playing = false, last = 0;
let held = false; // the person pressed pause, so nothing starts by itself
function paint() {
  if (!recap) return;
  const cv = $('screen'), w = Math.round(cv.clientWidth * Math.min(2, devicePixelRatio || 1));
  if (!w) return;
  if (cv.width !== w) { cv.width = w; cv.height = Math.round(w * H / W); }
  ctx2.setTransform(w / W, 0, 0, w / W, 0, 0);
  recap.draw(ctx2, at);
  moveRoute();
}

/* ---------- the time bar: a small route that hops from city to city ---------- */
const EDGE = 12, FLOOR = 70; // EDGE is half the slider's hidden thumb, so the dot sits under the pointer
let route = null;
const svg = (tag, at) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in at) e.setAttribute(k, at[k]); return e; };
function drawRoute(wide) {
  const X = t => EDGE + t / recap.duration * (wide - EDGE * 2), { legs } = recap, places = current().cities;
  const hop = legs.map(([a, b]) => Math.min(20, (X(b) - X(a)) * .6));
  let d = `M${EDGE} ${FLOOR}`;
  legs.forEach(([a, b, c], i) => { d += `L${X(a)} ${FLOOR}Q${(X(a) + X(b)) / 2} ${FLOOR - hop[i] * 2} ${X(b)} ${FLOOR}L${X(c)} ${FLOOR}`; });
  d += `L${X(recap.duration)} ${FLOOR}`;
  const clip = svg('clipPath', { id: 'been' }), cover = svg('rect', { x: -10, y: 0, width: 0, height: 100 }); clip.append(cover);
  const size = Math.max(1.4, Math.min(6, (wide - EDGE * 2) / Math.max(1, legs.length) * .2));
  const pins = legs.map(([, b]) => svg('circle', { cx: X(b), cy: FLOOR, r: size, style: `stroke-width:${Math.min(3, size)}` }));
  const dot = svg('circle', { id: 'dot', r: 9 });
  $('route-line').replaceChildren(clip, svg('path', { class: 'ahead', d }), svg('path', { d, 'clip-path': 'url(#been)' }), ...pins, dot);
  route = { recap, wide, X, hop, cover, pins, dot, places, stop: null };
}
function moveRoute() {
  const wide = $('route').clientWidth; if (!wide) return;
  if (route?.recap !== recap || route.wide !== wide) drawRoute(wide);
  const { X, hop, cover, pins, dot, places } = route, { legs } = recap, x = X(at);
  const i = legs.findIndex(l => at < l[2]), leg = legs[i], ended = i < 0, before = i === 0 && at < leg[0];
  const k = leg ? Math.max(0, Math.min(1, (at - leg[0]) / (leg[1] - leg[0]))) : 0, y = FLOOR - (leg ? hop[i] * 4 * k * (1 - k) : 0);
  cover.setAttribute('width', x + 10); dot.setAttribute('cx', x); dot.setAttribute('cy', y);
  const stop = ended ? 'end' : before ? 'start' : i;
  if (stop !== route.stop) {
    route.stop = stop;
    $('here-name').textContent = ended ? tr('All of it') : before ? tr('Start') : place(places[i]);
    $('here-years').textContent = typeof stop === 'number' ? years(places[i]) : '';
    route.sign = $('here').offsetWidth;
    $('scrub').setAttribute('aria-valuetext', `${$('here-name').textContent} ${$('here-years').textContent}`.trim());
  }
  legs.forEach((l, n) => pins[n].classList.toggle('been', at >= l[1]));
  $('here').style.transform = `translateX(${Math.max(0, Math.min(wide - route.sign, x - route.sign / 2))}px)`;
  $('scrub').value = at / recap.duration * 1000;
}
// Arrow keys go city by city
$('scrub').onkeydown = e => {
  const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!step || !recap) return;
  e.preventDefault(); held = true; pause();
  const now = recap.legs.findIndex(l => at < l[2]), here = now < 0 ? recap.legs.length : at < recap.legs[now][1] ? now - .5 : now;
  const to = step > 0 ? Math.floor(here + 1) : Math.ceil(here - 1);
  at = to < 0 ? 0 : to >= recap.legs.length ? recap.duration - .5 : recap.holdAt(to); paint();
};
function rebuild() {
  if (!ready) return;
  recap = build(current()); at = Math.min(at, recap.duration - .05);
  frame(); paint();
}
function tick(t) {
  if (!playing) return;
  at += Math.min(.25, (t - last) / 1000); last = t;
  if (at >= recap.duration) at = 0;
  paint(); requestAnimationFrame(tick);
}
// Plays by itself on arrival and once the story is finished; there is no video while the form is being filled in
function autoplay() {
  if (stage && stage !== 'edit' && !held && !calm && !busy && !document.hidden) play();
}
function play() {
  if (!recap || playing) return;
  playing = true; last = performance.now(); document.body.classList.add('playing'); $('tap').setAttribute('aria-label', tr('Pause'));
  requestAnimationFrame(tick);
}
function pause() { playing = false; document.body.classList.remove('playing'); $('tap').setAttribute('aria-label', tr('Play')); }
document.addEventListener('visibilitychange', () => document.hidden ? pause() : autoplay());
$('tap').onclick = () => { held = playing; playing ? pause() : play(); };
let scrubbing = false;
$('scrub').onchange = () => { if (scrubbing) play(); scrubbing = false; };
$('scrub').oninput = e => { scrubbing ||= playing; pause(); at = Math.min(e.target.value / 1000, .999) * recap.duration; paint(); };

$('finish').onclick = () => {
  open = null; sortByYear(); finished = true; save(); renderList(); rebuild();
  history.pushState(null, ''); scrollTo(0, 0); $('ready').focus({ preventScroll: true });
};
function edit() { dropVideo(); finished = false; save(); renderList(); frame(); scrollTo(0, 0); }
$('back').onclick = edit;

/* ---------- making and sharing the video ---------- */
let busy = false, video = null, stop = null;
const say = t => { $('say').textContent = t; };
function dropVideo() {
  stop?.abort();
  if (video) { URL.revokeObjectURL($('save').href); video = null; }
  $('done').hidden = true; say('');
}
$('make').onclick = async () => {
  if (story.cities.length > limit()) return say(tr('Your video can have {0} cities. Unlock 5 more under your list, or delete some.', limit()));
  pause(); say(''); busy = true; stop = new AbortController(); const mine = stop;
  $('make').hidden = $('link').hidden = true; $('progress').hidden = false; $('meter').value = 0; $('pct').textContent = tr('Making your video');
  let lock; try { lock = await navigator.wakeLock?.request('screen'); } catch {}
  try {
    const { makeVideo } = await import('./export.js');
    const res = await makeVideo(recap, p => { $('meter').value = p; $('pct').textContent = tr('Making your video: {0}%', Math.round(p * 100)); }, mine.signal);
    if (mine.signal.aborted) return;
    video = res.file; $('save').href = URL.createObjectURL(video); $('done').hidden = false;
    // Phones hand the video straight to the apps; computers get each site's own upload page
    const canShare = matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [video] });
    $('share').hidden = !canShare; $('nets').hidden = canShare; $('save').classList.toggle('quiet', canShare);
    say(!res.instagramReady ? tr('Your video is ready, but this browser can’t make the format Instagram needs. Open Hoptowns in Chrome or Safari to get one that works there.')
      : canShare ? tr('Tap Share and pick Instagram, TikTok, WhatsApp or any other app. You can add a song there.') : tr('Your video is ready. Add a song when you post it.'));
    (canShare ? $('share') : $('save')).focus();
  } catch (e) {
    if (e.name !== 'AbortError') {
      console.error(e);
      say(e.message === 'unsupported' ? tr('This browser can’t make videos. Open Hoptowns in an up-to-date Chrome or Safari.') : tr('The video stopped before it was finished. Close other tabs and try again.'));
    }
  } finally { busy = false; lock?.release?.(); $('progress').hidden = true; frame(); }
};
$('cancel').onclick = () => { stop?.abort(); $('pct').textContent = tr('Stopping'); };
$('share').onclick = async () => {
  try { await navigator.share({ files: [video] }); }
  catch (e) { if (e.name !== 'AbortError') say(tr('Sharing didn’t open. Save the video and post it from Instagram.')); }
};
// [name, page that opens, what to do there]
const NETS = [
  ['Instagram', () => 'https://www.instagram.com/', 'press Create, then choose hoptowns.mp4'],
  ['TikTok', () => 'https://www.tiktok.com/upload', 'choose hoptowns.mp4'],
  ['YouTube', () => 'https://www.youtube.com/upload', 'choose hoptowns.mp4'],
  ['Facebook', () => 'https://www.facebook.com/reels/create', 'choose hoptowns.mp4'],
  ['X', () => 'https://x.com/intent/post?text=' + encodeURIComponent(caption()), 'add hoptowns.mp4 to the post'],
  ['WhatsApp', () => 'https://web.whatsapp.com/', 'open a chat and attach hoptowns.mp4'],
];
const caption = () => [story.title || tr('Everywhere I’ve lived'), tr('Make yours: {0}', location.origin)].join('\n');
$('net-list').append(...NETS.map(([name, page, how]) => el('button', { className: 'mini', type: 'button', textContent: name, onclick: () => {
  navigator.clipboard?.writeText(caption()).catch(() => {});
  $('save').click(); window.open(page(), '_blank', 'noopener');
  say(tr('The video is saved and a caption is copied. In {0}, {1}.', name, tr(how)));
} })));
$('link').onclick = async () => {
  const url = location.href.split('#')[0] + '#s=' + pack(story);
  const photos = story.cities.some(c => c.blob) ? ' ' + tr('Photos aren’t included.') : '';
  try { await navigator.clipboard.writeText(url); say(tr('Link copied. Anyone with it can see your cities, years and notes.') + photos); }
  catch { prompt(tr('Copy this link to your story:'), url); }
};

/* ---------- five more cities for $1 ---------- */
$('unlock').onclick = async () => {
  const b = $('unlock'); b.disabled = true; $('more-say').textContent = tr('Opening the payment page');
  try {
    flush();
    const r = await fetch('api/checkout', { method: 'POST' }), j = await r.json().catch(() => ({}));
    if (j.url) return location.assign(j.url);
    $('more-say').textContent = r.status === 502 ? tr('The payment page didn’t open. You haven’t been charged. Try again in a minute.') : tr('Payments aren’t open yet. Your story is saved, so you can add more cities later.');
  } catch { $('more-say').textContent = tr('You seem to be offline. Connect and try again.'); }
  b.disabled = false;
};
addEventListener('pageshow', () => { $('unlock').disabled = false; });

// Paper and foil pouring from the top edge. Each piece tumbles in 3D: its far side is darker, and it glints when it faces you.
function confetti() {
  if (calm) return;
  const cv = el('canvas', { className: 'confetti' }), dpr = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight;
  cv.width = w * dpr; cv.height = h * dpr; document.body.append(cv);
  const c = cv.getContext('2d'), POUR = 3, END = 7.5;
  const inks = [['#2447b8', '#122a72', '#7f9bf0'], ['#5fb3f0', '#2b78b5', '#cfe9ff'], ['#f7c02f', '#b98208', '#fff0b0'], ['#ef5f7c', '#a92f4a', '#ffc0cc'], ['#3fbdb2', '#1c7a72', '#b9f3ec'], ['#9a83ea', '#5f48b3', '#dcd2ff']];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const bits = Array.from({ length: Math.round(Math.min(760, 170 + w * .42)) }, (_, i) => {
    const near = Math.random() ** 1.6, size = 6 + near * 10; // nearer pieces are bigger and fall faster
    return { near, x: rnd(-.04, 1.04) * w, born: Math.random() ** 1.25 * POUR, fall: (.30 + near * .26) * h + rnd(-30, 60), sway: rnd(12, 46), pace: rnd(1.4, 3.2), phase: rnd(0, 7),
      turn: rnd(0, 7), spin: rnd(-1.6, 1.6), flip: rnd(4, 10), w: size, h: size * rnd(1.2, 1.9), kind: i % 9 === 0 ? 'ribbon' : i % 4 === 0 ? 'dot' : 'paper', ink: inks[i % inks.length] };
  }).sort((a, b) => a.near - b.near);
  let t0;
  requestAnimationFrame(function pour(now) {
    t0 ??= now; const t = (now - t0) / 1000;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    let left = 0;
    for (const b of bits) {
      const a = t - b.born; if (a < 0) { left++; continue; }
      const y = -40 + b.fall * (a - .25 * (1 - Math.exp(-a * 4))), x = b.x + b.sway * Math.sin(a * b.pace + b.phase);
      if (y > h + 60) continue; left++;
      const face = Math.cos(a * b.flip + b.phase), [front, back, glint] = b.ink;
      c.save(); c.translate(x, y); c.rotate(b.turn + b.spin * a + .35 * Math.cos(a * b.pace + b.phase));
      c.fillStyle = c.strokeStyle = face < 0 ? back : face > .93 ? glint : front;
      if (b.kind === 'ribbon') {
        c.lineWidth = b.w * .42; c.lineCap = 'round'; c.beginPath();
        for (let k = 0; k <= 14; k++) { const s = k / 14, px = Math.sin(s * 9 + a * 7 + b.phase) * b.w * .8, py = (s - .5) * b.h * 3.4; k ? c.lineTo(px, py) : c.moveTo(px, py); }
        c.stroke();
      } else {
        c.scale(1, Math.max(.06, Math.abs(face))); c.beginPath();
        b.kind === 'dot' ? c.arc(0, 0, b.w * .62, 0, 7) : c.roundRect(-b.w / 2, -b.h / 2, b.w, b.h, 1.5); c.fill();
      }
      c.restore();
    }
    left && t < END ? requestAnimationFrame(pour) : cv.remove();
  });
}

async function checkPacks() {
  const id = new URLSearchParams(location.search).get('paid');
  try { packs = Math.max(0, +await idb('readonly', s => s.get('packs')) || 0); } catch {}
  frame();
  try {
    const r = await fetch('api/unlocks' + (id ? '?session=' + encodeURIComponent(id) : ''));
    if (!r.ok) throw new Error('unlocks ' + r.status);
    const now = (await r.json()).packs;
    if (!Number.isInteger(now)) throw new Error('unlocks');
    packs = now; idb('readwrite', s => s.put(packs, 'packs')).catch(() => {});
    frame(); foundButton();
    if (id) {
      history.replaceState(null, '', location.pathname + location.hash);
      if (packs) { confetti(); $('q-help').textContent = tr('Thank you! You can now add up to {0} cities.', limit()); $('add').scrollIntoView({ block: 'center' }); }
      else { $('more').hidden || ($('more-say').textContent = tr('That payment didn’t go through, so nothing was unlocked.')); }
    }
  } catch (e) {
    // the id stays in the address, so a reload tries again
    if (id) $($('more').hidden ? 'q-help' : 'more-say').textContent = tr('Your payment couldn’t be checked just now. Reload this page in a minute to get your cities.');
  }
}

/* ---------- fill it in for me ---------- */
let found = [];
const fillSay = t => { $('fill-say').textContent = t; };
$('fill-open').onclick = () => { $('fill').hidden = false; $('fill-open').hidden = true; fillSay(''); drawFound(); $('fill').scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); };
const isAdded = f => story.cities.some(c => c.name === f.name && c.cc === f.cc && (!c.from || !f.from || c.from === f.from));
function setFound(list) {
  found = list.filter(f => !isAdded(f)).map(f => ({ ...f, on: f.sure }));
  if (found.length && !found.some(f => f.on)) found.forEach(f => { f.on = true; });
  keepFound(); drawFound();
}
// Kept without the photo files, so the list survives a trip to the payment page
const keepFound = () => idb('readwrite', s => s.put(found.map(({ files, ...f }) => f), 'found')).catch(() => {});
async function restoreFound() {
  if (visiting) return;
  try { found = await idb('readonly', s => s.get('found')) || []; } catch {}
  if (found.length && stage === 'edit') { $('fill').hidden = false; drawFound(); frame(); }
}
function drawFound() {
  $('fill-ways').hidden = !!found.length; $('fill-found').hidden = !found.length;
  $('found').replaceChildren(...found.map(f => el('li', {}, el('label', {},
    el('input', { type: 'checkbox', checked: f.on, onchange: e => { f.on = e.target.checked; keepFound(); foundButton(); } }),
    el('span', { className: 'who' }, el('b', { textContent: place(f) }), el('small', { textContent: country(f.cc) })),
    el('span', { className: 'yrs', textContent: years(f) })))));
  foundButton();
}
function foundButton() {
  const n = found.filter(f => f.on).length, room = Math.max(0, limit() - story.cities.length), add = Math.min(n, room);
  $('found-add').disabled = !add; $('found-add').textContent = !add ? tr('Add cities') : n > room ? (add === 1 ? tr('Add the first one') : tr('Add the first {0}', add)) : add === 1 ? tr('Add 1 city') : tr('Add {0} cities', add);
  if (found.length) fillSay(n > room ? (room ? tr('You have room for {0} now. The rest will wait here while you unlock more.', room) : tr('Your cities are full. Unlock 5 more and these will be waiting here.')) : '');
}
$('found-add').onclick = async () => {
  const picked = found.filter(f => f.on).slice(0, limit() - story.cities.length);
  if (!picked.length) return;
  $('found-add').disabled = true; fillSay(tr('Adding your cities'));
  if (picked.some(f => f.now)) story.cities.forEach(c => { if (c.now) c.now = false; });
  for (const { files, on, sure, ...f } of picked) {
    const c = { ...f }; uid(c);
    // one of the photos becomes the city's picture; some formats can't be opened, so try a few
    const mid = files ? files.slice(files.length >> 1).concat(files) : [];
    for (const file of mid.slice(0, 3)) { try { c.blob = await shrink(file); await hydrate(c); break; } catch {} }
    story.cities.push(c);
  }
  found = found.filter(f => f.on && !picked.includes(f)); keepFound();
  sortByYear(); open = null; fillSay('');
  if (!found.length) $('fill').hidden = true;
  drawFound(); changed(); renderList(); frame(); foundButton();
  $('named').scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
};
$('found-no').onclick = () => { found = []; keepFound(); drawFound(); fillSay(''); };
$('fill-photos').onchange = async e => {
  const files = [...e.target.files]; e.target.value = ''; if (!files.length) return;
  fillSay(tr('Looking through your photos'));
  const { fromPhotos, suggest } = await import('./found.js');
  const points = await fromPhotos(files, (a, b) => fillSay(tr('Looking through your photos: {0} of {1}', a, b)));
  if (!points.length) return fillSay(tr('There’s no place saved in what you picked.') + ' ' + tr('Some phones take it out when you share photos with a website. On iPhone, tap Options while picking and turn Location on. On Android, pick them through the Files app.'));
  fillSay(''); setFound(suggest(points));
  if (!found.length) fillSay(tr('Those places are already in your story, or they looked like trips.'));
};
$('fill-timeline').onchange = async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  fillSay(tr('Reading your Timeline'));
  try {
    const { fromTimeline, suggest } = await import('./found.js');
    const points = fromTimeline(JSON.parse(await file.text()));
    if (!points.length) return fillSay(tr('There are no places in that file. Pick the Timeline file exported from your phone.'));
    fillSay(''); setFound(suggest(points));
    if (!found.length) fillSay(tr('Those places are already in your story, or they looked like trips.'));
  } catch (err) { console.warn(err); fillSay(tr('That file couldn’t be read. Pick the Timeline file exported from your phone.')); }
};
$('fill-here').onclick = () => {
  if (!navigator.geolocation) return fillSay(tr('This browser can’t share where you are. Search for your city instead.'));
  fillSay(tr('Finding your city'));
  navigator.geolocation.getCurrentPosition(p => {
    const c = nearest(p.coords.latitude, p.coords.longitude);
    if (!c) return fillSay(tr('No city was found near you. Search for the nearest one instead.'));
    fillSay(''); setFound([{ name: c.name, cc: c.cc, region: c.region, lat: c.lat, lon: c.lon, now: true, sure: true }]);
    if (!found.length) fillSay(tr('{0} is already in your story.', place(c)));
  }, e => fillSay(e.code === 1 ? tr('Your phone said no to sharing where you are. Search for your city instead.') : tr('Your place couldn’t be found just now. Search for your city instead.')), { timeout: 15000, maximumAge: 6e5 });
};

/* ---------- language ---------- */
$('lang').append(...LANGS.map(([value, textContent]) => el('option', { value, textContent, lang: value })));
$('lang').value = lang; translatePage();
$('lang').onchange = e => {
  setLang(e.target.value); translatePage(); dropVideo();
  $('tap').setAttribute('aria-label', tr(playing ? 'Pause' : 'Play')); $('q-help').textContent = $('more-say').textContent = ''; fillSay('');
  renderList(); drawFound(); if (route) route.stop = null; rebuild(); frame();
};

/* ---------- title, start ---------- */
// The example gets its photos after the page is up
let dressed;
async function dressDemo() {
  dressed ||= Promise.all(EXAMPLE.cities.map(async c => { try { c.photo = await createImageBitmap(await (await fetch(`demo/${c.pic}.jpg`)).blob()); } catch {} }));
  await dressed; if (stage === 'landing') { at = 0; rebuild(); if (calm) { at = recap.duration - .5; paint(); at = 0; } }
}
$('title').oninput = e => { story.title = e.target.value.trim(); changed(); };
$('own').onclick = () => { history.replaceState(null, '', location.pathname); start(); scrollTo(0, 0); };
addEventListener('hashchange', () => start());
// The phone's own Back button goes from the video to the form
addEventListener('popstate', () => { if (finished && stage === 'final') edit(); });
let resizing; addEventListener('resize', () => { cancelAnimationFrame(resizing); resizing = requestAnimationFrame(() => { drawOverview(); paint(); }); });

async function start() {
  pause(); dropVideo(); open = null; at = 0;
  const shared = location.hash.startsWith('#s=') ? unpack(location.hash.slice(3)) : null;
  visiting = !!shared;
  if (shared) story = shared;
  else {
    story = { title: '', cities: [] };
    try { story = await idb('readonly', s => s.get('story')) || story; } catch {}
    finished = !!story.finished && !new URLSearchParams(location.search).has('paid');
    await Promise.all(story.cities.map(hydrate));
  }
  $('title').value = story.title;
  stage = ''; renderList(); frame(); rebuild();
  if (calm && recap) { at = recap.duration - .5; paint(); at = 0; }
  if (stage === 'landing') dressDemo();
  autoplay();
}

try {
  await Promise.all([loadWorld(), fontsReady()]);
  ready = true;
} catch (e) { console.error(e); $('q-help').textContent = tr('The map didn’t load. Check your connection and reload the page.'); }
await start();
restoreFound();
checkPacks();
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});

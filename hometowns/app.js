import { loadWorld, loadTowns, search, nearest, country, km } from './geo.js';
import * as radio from './radio.js';
import * as phone from './native.js';
import { W, H, MAX_CITIES, THEME, build, layout, fit, drawMap, drawTrails, drawPlaces, years, shareCard, slides, stats, SLIDE_H, fontsReady } from './recap.js';
import { LANGS, lang, short, loadLang, setLang, tr, place, translatePage } from './lang.js';
import { MARKS } from './marks.js';
import * as account from './account.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null)); return e; };
await loadLang();
const shell = phone.app ? await import('./shell.js') : null; // the phone app's own screens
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
let packs = 0, bought = 0, sums = []; // bought: in the phone app, from its app store
const needed = () => Math.ceil((Math.min(MAX_CITIES, story.cities.length) - limit()) / PACK); // packs still to buy
const limit = () => Math.min(MAX_CITIES, FREE + PACK * (packs + bought));
let saved = null; // how the account's copy looked when this device last saw it
// hoptowns.com/<name>?post=Instagram: the person scanned the code on their computer to post from this phone
const posting = new URLSearchParams(location.search).get('post');
let visiting = false, finished = false, stage = '', open = null, recap = null, ready = false;

/* ---------- saving (IndexedDB, so photos fit) ---------- */
if (phone.app) {
  document.documentElement.classList.add('app', phone.platform);
  for (const a of document.querySelectorAll('a[href^="/"]')) a.href = 'https://hoptowns.com' + a.getAttribute('href');
}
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
  const data = { ...story, finished, cities: story.cities.map(({ photo, url, id, two, ...c }) => ({ ...c, ...(two?.blob && { two: { blob: two.blob, src: two.src } }) })) };
  syncSoon();
  return idb('readwrite', s => s.put(data, 'story')).catch(() => { $('q-help').textContent = tr('This browser isn’t saving your story, so keep the page open until you’ve made the video.'); });
}
addEventListener('pagehide', () => saveTimer && flush());

/* ---------- a story inside a link (no photos) ---------- */
const rows = s => s.cities.map(c => [c.name, c.cc, c.lat, c.lon, c.from || 0, c.now ? -1 : c.to || 0, c.note || '', c.region || '']);
function unpack(code) {
  try {
    const bin = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
    const [title, , list] = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
    const s = fromRows(title, list);
    return s.cities.length ? s : null;
  } catch { return null; }
}
function fromRows(title, list) {
  const yr = v => Number.isInteger(v) && v > 1800 && v < 2200 ? v : undefined;
  const cities = list.slice(0, MAX_CITIES).map(([name, cc, lat, lon, from, to, note, region]) => ({
    name: String(name).slice(0, 80), cc: /^[A-Z]{2}$/.test(cc) ? cc : 'XX', lat: +lat, lon: +lon,
    from: yr(from), to: yr(to), now: to === -1, note: String(note || '').slice(0, 90), ...(region && { region: String(region).slice(0, 80) }),
  })).filter(c => c.name && Math.abs(c.lat) <= 90 && Math.abs(c.lon) <= 180);
  return { title: String(title || '').slice(0, 60), cities };
}

/* ---------- photos ---------- */
const shrink = async (file, spot) => squeeze(file.photo ? await phone.photo(file.photo) : file, 1100, .86, file.photo && cut ? (w, h) => cut(w, h, spot) : null);
// A city can have two photos: its own, and one more in c.two. Both have blob, photo and url
const pair = c => [c, c.two ||= {}];
const drop = p => { if (p.url) URL.revokeObjectURL(p.url); delete p.url; delete p.blob; delete p.photo; delete p.src; };
// Without a first photo, the second takes its place
function closeUp(c) { const [a, b] = pair(c); if (!a.blob && b.blob) { Object.assign(a, { blob: b.blob, photo: b.photo, url: b.url, src: b.src }); c.two = {}; } }
async function setPhoto(p, blob, src) { drop(p); p.blob = blob; p.src = src; await hydrate(p); }
async function hydrate(c) {
  if (c.two?.blob && !c.two.photo) await hydrate(c.two);
  if (!c.blob) return;
  try { c.photo = await createImageBitmap(c.blob); c.url = URL.createObjectURL(c.blob); } catch { delete c.blob; }
}

/* ---------- list ---------- */
let ids = 0;
const uid = c => c.id ||= ++ids;
// Oldest first. A city without years stays where it is, and the others are put in order around it. True if anything moved
function sortByYear() {
  const old = story.cities, dated = old.filter(c => c.from).sort((a, b) => a.from - b.from);
  const now = old.map(c => c.from ? dated.shift() : c), moved = now.some((c, i) => c !== old[i]);
  if (moved) old.splice(0, old.length, ...now);
  return moved;
}
const canSwap = (i, j) => { const a = story.cities[i], b = story.cities[j]; return !!a && !!b && !(a.from && b.from && a.from !== b.from); };

let shownEdit = null;
function renderList(focus) {
  if (open === null) shownEdit = null;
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
  fitNames();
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
  pair(gone.c).forEach(p => p.url && URL.revokeObjectURL(p.url));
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

  // Two polaroids: tap one to change it, ✕ takes it away, + adds the second
  const pic = el('div', { className: 'pic' }); let marks2 = () => {};
  const drawPics = () => {
    pic.replaceChildren(...pair(c).map((p, k) => {
      if (k && !c.blob) return null;
      const file = el('input', { type: 'file', accept: 'image/*' });
      file.onchange = async () => {
        if (!file.files[0]) return;
        try { await setPhoto(p, await shrink(file.files[0])); read(); changed(c); drawPics(); }
        catch { err.textContent = tr('That photo couldn’t be opened. Try a JPG or PNG.'); err.hidden = false; }
      };
      file.ariaLabel = tr(p.url ? 'Change photo' : 'Add a photo');
      return el('div', { className: 'pola' + (p.url ? '' : ' none') },
        el('label', {}, file, p.url ? el('img', { src: p.url, alt: tr('Your photo for {0}', place(c)) }) : el('b', { textContent: '+' }), el('span', { textContent: tr(p.url ? 'Change photo' : 'Add a photo') })),
        p.url ? Object.assign(el('button', { type: 'button', textContent: '✕', onclick: () => { drop(p); closeUp(c); read(); changed(c); drawPics(); } }), { ariaLabel: tr('Remove photo') }) : null);
    }).filter(Boolean)); marks2();
  };
  drawPics();

  const swap = j => { read(); [story.cities[i], story.cities[j]] = [story.cities[j], story.cities[i]]; changed(c); renderList('row' + c.id); };
  const mini = (t, fn, off) => el('button', { className: 'mini', type: 'button', textContent: t, onclick: fn, disabled: !!off });
  const done = mini(tr('Done'), () => {
    if (!read()) return;
    open = null; sortByYear(); changed(c); renderList(wide.matches && !$('add').hidden ? 'q' : 'row' + c.id);
    $($('add').hidden ? 'more' : 'add').scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  });
  done.classList.add('solid');
  const several = story.cities.length > 1;
  const box = el('div', { className: 'edit' },
    el('div', { className: 'pair' }, el('label', {}, el('span', { textContent: tr('From') }), from), toBox, el('label', { className: 'check' }, now, el('span', { textContent: tr('I live here now') }))),
    err,
    el('label', {}, el('span', { textContent: tr('One line about living there') }), note),
    pic,
    el('div', { className: 'tools' }, done,
      several ? mini(tr('Move up'), () => swap(i - 1), !canSwap(i, i - 1)) : null,
      several ? mini(tr('Move down'), () => swap(i + 1), !canSwap(i, i + 1)) : null,
      mini(tr('Delete'), () => remove(c))));
  if (shell) {
    box.prepend(el('div', { className: 'grab' }, el('i'), Object.assign(el('button', { type: 'button', className: 'shut', textContent: '✕' }), { ariaLabel: tr('Close') })), el('h2', { className: 'edit-name', textContent: place(c) }));
    shell.sheet(box, () => done.click()); if (shownEdit !== c.id) { box.classList.add('in'); setTimeout(() => { box.scrollTop = 0; }); } shownEdit = c.id;
    const picks = el('div', { className: 'picks', hidden: true }); pic.after(picks);
    marks2 = () => picks.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', pair(c).some(p => p.src === b.dataset.id)));
    // A tap puts it in, another tap takes it out. With two already in, it replaces the second
    offer(c, picks, async p => {
      try {
        const its = pair(c), had = its.find(s => s.src === p.photo);
        if (had) { drop(had); closeUp(c); } else await setPhoto(its.find(s => !s.blob) || its[1], await shrink(p, p.spot), p.photo);
        read(); changed(c); drawPics();
      } catch (e) { console.warn(e); }
    }, marks2);
  }
  return box;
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
$('q').onfocus = () => { if (!wide.matches && !shell) setTimeout(() => $('add').scrollIntoView({ block: 'start' }), 60); loadTowns().then(() => $('q').value && document.activeElement === $('q') && lookup()); };
$('q').onkeydown = e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    if (!hits.length) return;
    e.preventDefault(); active = (active + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length; drawHits();
  } else if (e.key === 'Enter' && hits[active]) { e.preventDefault(); choose(hits[active]); }
  else if (e.key === 'Escape') { hits = []; active = -1; noMatch = ''; drawHits(); }
};
function choose(h) {
  // Show download modal instead of editing
  if (!phone.app && !$('get').hidden) {
    const ios = $('get-ios').href;
    const android = $('get-android').href;
    if (ios || android) {
      $('modal-ios').href = ios; $('modal-ios').style.display = ios ? 'block' : 'none';
      $('modal-android').href = android; $('modal-android').style.display = android ? 'block' : 'none';
      $('app-modal').showModal ? showModal() : null;
    }
    return;
  }

  if (story.cities.length >= MAX_CITIES) return;
  const last = story.cities.at(-1);
  const c = { name: h.name, cc: h.cc, region: h.region, lat: h.lat, lon: h.lon };
  if (last?.now) { last.now = false; }
  if (last?.to) c.from = last.to;
  story.cities.push(c); open = uid(c);
  $('q').value = ''; hits = []; active = -1; noMatch = ''; drawHits(); shell?.shutAdd();
  if (!found.length) $('fill').hidden = true;
  changed(c); renderList((c.from ? 'to' : 'from') + c.id); frame();
}

/* ---------- page state ---------- */
function frame() {
  const n = story.cities.length;
  $('intro').hidden = !!n; $('named').hidden = !n;
  const next = visiting ? (posting != null ? 'final' : 'visit') : !n ? 'landing' : finished ? 'final' : 'edit', moved = next !== stage;
  document.body.dataset.stage = stage = next; $('finish').disabled = !n;
  if (visiting || finished) $('fill').hidden = true;
  $('help-me').hidden = visiting || finished; $('fill-open').ariaExpanded = !$('fill').hidden;
  // With a list of cities, the photos button goes above it, not below the last one
  if (next === 'edit' && $('help-me').parentElement === $('add')) $('cities').before($('help-me'), $('fill'));
  if (next === 'landing' && $('help-me').parentElement !== $('add')) { $('add').append($('help-me')); $('add').after($('fill')); }
  // Any number of cities can be added and previewed; past the free ones, publishing them is what's paid for
  const over = !visiting && n > limit();
  $('add').hidden = visiting || n >= MAX_CITIES;
  $('more').hidden = !over;
if (over) drawBill(n); $('restore').hidden = !phone.app;
  if (over) (stage === 'final' ? $('lock') : $('add')).after($('more'));
  $('ask').textContent = n ? tr('Where did you move next?') : tr('Where does your story start?');
  $('visitor').hidden = !visiting; if (visiting) $('report').href = 'mailto:contact@shakeapp.today?subject=' + encodeURIComponent('Report: hoptowns.com' + location.pathname);
  $('title-field').hidden = visiting;
  $('shared-title').className = visiting ? 'sr shown' : 'sr';
  $('shared-title').textContent = story.title || tr('Everywhere I’ve lived');
  $('example').hidden = !!n;
  $('demo-credit').hidden = stage !== 'landing';
  $('where').textContent = tr(account.user() ? 'Your cities, notes and photos are saved in your account. Only you can see them, unless you share your video with a link.' : 'Your cities, notes and photos stay on this device. Nothing is uploaded.');
  $('where').hidden = visiting;
  $('go').hidden = $('nets').hidden = $('kind').hidden = $('say').hidden = stage !== 'final' || over;
  $('back').hidden = $('account-final').hidden = $('link').hidden = visiting || !!saved?.slug && stage === 'final'; // with a link, the card below has Copy
  if ($('go').hidden) $('handoff').hidden = true;
  $('mine').hidden = !saved?.slug || stage !== 'final' || over;
  if (saved?.slug) { $('mine-link').textContent = bare(shortLink()); $('mine-link').href = shortLink(); }
  drawOverview();
  if (moved) { $('gate').hidden = true; if (stage === 'edit') pause(); else { at = 0; held = false; autoplay(); } }
  prepareSoon(); drawStrip(); look();
  fitTitle();
  if (shell) { const s = n && stats(story.cities); shell.show(stage, s && [[s.cities, tr(s.cities === 1 ? 'city' : 'cities')], [s.countries, tr(s.countries === 1 ? 'country' : 'countries')], [s.km.toLocaleString(lang), tr('km moved')]]); if (shell.at() === 'cities') pause(); }
  opened();
}
/* ---------- the lens: on the phone's video page, what's in the middle is big and the rest eases down ---------- */
const narrow = matchMedia('(max-width:899px)'), pieces = [document.querySelector('.phone'), ...document.querySelectorAll('.deck > :not(.tools, #ready, #lock)')];
let looking = 0;
function lens() {
  looking = 0;
  const on = stage === 'final' && narrow.matches && !calm, list = on ? pieces.filter(p => p.offsetHeight) : [];
  for (const p of pieces) if (!list.includes(p)) p.style.transform = '';
  if (list.length < 2) return;
  const y = Math.max(0, scrollY), end = Math.max(1, document.documentElement.scrollHeight - innerHeight), t = Math.min(1, y / end);
  const spots = list.map(p => { let top = 0; for (let e = p; e; e = e.offsetParent) top += e.offsetTop; return [p, top + p.offsetHeight / 2, p.offsetHeight / 2]; });
  // The middle slides from the first piece to the last, so both get their turn
  const eye = y + spots[0][1] * (1 - t) + (spots.at(-1)[1] - end) * t;
  for (const [p, mid, half] of spots) {
    const away = Math.min(1, Math.max(0, Math.abs(mid - eye) - half) / (innerHeight * .34)), typing = p.contains(document.activeElement) && document.activeElement.matches('input:not([type=range])');
    p.style.transformOrigin = mid > eye ? '50% 0' : '50% 100%';
    p.style.transform = typing ? '' : `scale(${(1 - .26 * away * away * (3 - 2 * away)).toFixed(4)})`;
  }
}
const look = () => { looking ||= requestAnimationFrame(lens); };
addEventListener('scroll', look, { passive: true }); addEventListener('resize', look);
{ const o = new ResizeObserver(look); pieces.forEach(p => o.observe(p)); o.observe(document.body); }

// The title is as big as it can be on one line
const ruler = document.createElement('canvas').getContext('2d');
function fitTitle() {
  const t = $('title'); if (!t.clientWidth) return;
  t.style.removeProperty('--fit');
  const s = getComputedStyle(t); ruler.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
  t.style.setProperty('--fit', Math.max(.45, Math.min(1, (t.clientWidth - 4) / ruler.measureText((t.value || t.placeholder).toUpperCase()).width)).toFixed(3));
}
// and other big words shrink until their longest one fits, so no word is cut in two
function fitWords(list) {
  const shown = [...list].filter(b => b.clientWidth); shown.forEach(b => b.style.removeProperty('--fit'));
  const fits = shown.map(b => {
    const s = getComputedStyle(b); ruler.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    return (b.clientWidth - parseFloat(s.paddingRight) - 2) / Math.max(...b.textContent.toUpperCase().split(/[\s-]+/).map(w => ruler.measureText(w).width));
  });
  shown.forEach((b, i) => { if (fits[i] < 1) b.style.setProperty('--fit', Math.max(.4, fits[i]).toFixed(3)); });
}
const fitNames = () => fitWords(document.querySelectorAll('.who b'));
const fitAll = () => { fitTitle(); fitNames(); };
addEventListener('resize', fitAll); document.fonts?.ready.then(fitAll);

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
  if (cv.width !== w || cv.height !== Math.round(w * H / W)) { cv.width = w; cv.height = Math.round(w * H / W); }
  ctx2.setTransform(w / W, 0, 0, w / W, 0, 0);
  const end = wall(); if (at >= end) at = end;
  recap.draw(ctx2, at);
  moveRoute(); drawGate(at >= end);
}
// With more cities than are free or paid for, the video stops in the last unlocked one and asks for the rest
const wall = () => !visiting && recap && payable() && recap.legs[limit()] ? recap.legs[limit() - 1][2] - .05 : Infinity;
function drawGate(shut) {
  if (shut) {
    if (playing) pause();
    const have = limit(), one = cost(1);
    $('gate-why').textContent = tr(have > FREE ? 'You have {0} of your {1} cities.' : '{0} of your {1} cities are free.', have, story.cities.length) + (one ? ' ' + tr('Every 5 more cost {0}.', one) : '');
    $('gate-buy').textContent = $('unlock').textContent;
  }
  $('gate').hidden = !shut;
}
$('gate-buy').onclick = () => $('unlock').click();
$('gate-again').onclick = () => { at = 0; held = false; play(); };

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
  legs.forEach((l, n) => { pins[n].classList.toggle('been', at >= l[1]); pins[n].classList.toggle('shut', !visiting && payable() && n >= limit()); });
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
  at += Math.max(0, Math.min(.25, (t - last) / 1000)); last = t;
  if (at >= recap.duration) { at = 0; soundtrack(); }
  paint(); if (playing) requestAnimationFrame(tick);
}
// Plays by itself on arrival and once the story is finished; there is no video while the form is being filled in
function autoplay() {
  if (shell && (shell.at() !== 'video' || !$('hello').hidden)) return;
  if (stage && stage !== 'edit' && !held && !calm && !document.hidden && $('gate').hidden) play();
}
function play() {
  if (!recap || playing) return;
  playing = true; last = performance.now(); document.body.classList.add('playing'); $('tap').setAttribute('aria-label', tr('Pause'));
  requestAnimationFrame(tick); soundtrack();
}
function pause() { playing = false; soundtrack(); document.body.classList.remove('playing'); $('tap').setAttribute('aria-label', tr('Play')); }
document.addEventListener('visibilitychange', () => { if (document.hidden) return pause(); autoplay(); if (phone.app && account.user() && payable()) checkPacks(); }); // cities may have come from the website meanwhile
$('tap').onclick = () => { held = playing; playing ? pause() : play(); };
let scrubbing = false;
$('scrub').onchange = () => { if (scrubbing && $('gate').hidden) play(); scrubbing = false; };
$('scrub').oninput = e => { scrubbing ||= playing; pause(); at = Math.min(e.target.value / 1000, .999) * recap.duration; paint(); };

$('finish').onclick = () => {
  open = null; sortByYear(); finished = true; save(); renderList(); rebuild();
  history.pushState(null, ''); scrollTo(0, 0); $('ready').focus({ preventScroll: true });
};
function edit() { dropVideo(); finished = false; save(); renderList(); frame(); scrollTo(0, 0); }
$('back').onclick = edit;
shell?.connect({
  open(tab) { if (tab === 'cities' && stage === 'final') edit(); else if (tab === 'video' && story.cities.length && stage !== 'final') $('finish').click(); else if (tab === 'video') { held = false; dressDemo().then(autoplay); } else pause(); drawOverview(); paint(); fitAll(); look(); },
  settled: () => frame(), restore: () => shop(phone.restore),
});

/* ---------- making and sharing the video ---------- */
// The video is made quietly as soon as this page opens, so that one press is enough to post it
let video = null, reel = null, making = null, stop = null, unfit = false, broken = false, inDownloads = false, waiting = null;
const phoneShare = () => phone.app || matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: files() || [new File(['x'], 'hoptowns.mp4', { type: 'video/mp4' })] });
const say = t => { $('say').textContent = t; };
const payable = () => story.cities.length > limit();
function dropVideo() {
  reel = null; dropPics(); $('handoff').hidden = true;
  stop?.abort(); making = null; waiting = null; broken = inDownloads = false;
  if (video) { URL.revokeObjectURL($('file').href); $('file').removeAttribute('href'); video = null; }
  $('progress').hidden = $('post').hidden = true; say('');
}
function prepare() {
  if (video) return Promise.resolve();
  return making ||= (async () => {
    stop = new AbortController(); const mine = stop;
    try {
      const { film, wrapUp } = await import('./export.js');
      const cut = reel || await film(recap, p => { $('meter').value = p; $('pct').textContent = tr('Making your video: {0}%', Math.round(p * 100)); }, mine.signal);
      if (mine.signal.aborted) throw new DOMException('Cancelled', 'AbortError');
      reel = cut;
      let res, song; do { song = story.music; res = await wrapUp(cut, song); } while (song !== story.music && !mine.signal.aborted);
      if (mine.signal.aborted) throw new DOMException('Cancelled', 'AbortError');
      video = res.file; unfit = !res.instagramReady; $('file').href = URL.createObjectURL(video);
    } catch (e) { if (!mine.signal.aborted) { broken = true; making = null; console.warn('video:', e.message); } throw e; }
  })();
}
// In the phone app it's made before it is paid for too, so it can be shared the moment the payment is through
function prepareSoon() {
  if (stage === 'final' && kind === 'video' && (!payable() || phone.app) && !video && !making && !broken && recap) prepare().catch(e => e.name !== 'AbortError' && console.warn(e));
}
// Runs `then` with the finished video: at once if it's ready, or after showing how far it is
async function withVideo(then) {
  $('post').hidden = $('handoff').hidden = true; say('');
  if (kind === 'photos') { try { await makePics(); } catch (e) { console.warn(e); return say(tr('That didn’t work. Try again in a minute.')); } return then(); }
  if (!video) {
    const mine = waiting = {}; let lock;
    $('meter').value = 0; $('pct').textContent = tr('Making your video'); $('progress').hidden = false;
    navigator.wakeLock?.request('screen').then(l => { lock = l; if (waiting !== mine) l.release(); }).catch(() => {});
    try { await prepare(); }
    catch (e) {
      if (e.name !== 'AbortError') say(e.message === 'unsupported' ? tr('This browser can’t make videos. Open Hoptowns in an up-to-date Chrome or Safari.') : tr('The video stopped before it was finished. Close other tabs and try again.'));
      return;
    } finally { lock?.release(); if (waiting === mine) $('progress').hidden = true; }
    if (waiting !== mine) return; // they pressed Cancel or something else
    waiting = null;
  }
  return then();
}
$('cancel').onclick = () => { waiting = null; $('progress').hidden = true; };
function download() {
  if (kind === 'photos') { if (!picsDown) pics.forEach((f, i) => setTimeout(() => { const a = el('a', { href: picUrls[i], download: f.name }); document.body.append(a); a.click(); a.remove(); }, i * 300)); picsDown = true; return; }
  if (!inDownloads) $('file').click(); inDownloads = true;
}

/* ---------- the radio ---------- */
const spot = mhz => (mhz - radio.LOW) / (radio.HIGH - radio.LOW);
const tuned = () => radio.station(story.music);
let mute = false, tuning = false;
$('marks').setAttribute('d', Array.from({ length: 42 }, (_, i) => `M${i * 10} 22V${i % 4 === 1 ? 0 : i % 2 ? 8 : 13}`).join(''));
$('mhz').append(...[88, 92, 96, 100, 104, 108].map(m => { const s = el('span', { textContent: m }); s.style.left = spot(m) * 100 + '%'; return s; }));
function needle() { $('needle').style.left = `calc(20px + ${spot(+$('dial').value)} * (100% - 40px))`; }
function drawRadio() {
  const s = tuned();
  $('radio').hidden = $('kind').hidden || kind !== 'video';
  if (!tuning) {
    if (s) $('dial').value = s[2];
    $('station').textContent = s ? `${s[2].toFixed(1)} ${s[1]}` : tr('No music');
    $('dial').setAttribute('aria-valuetext', $('station').textContent); needle();
  }
  $('radio').classList.toggle('on', !!s); $('radio-on').ariaPressed = !!s; $('radio-on').textContent = tr(s ? 'Turn it off' : 'Add music');
  $('sound').hidden = !s || stage === 'edit' || kind !== 'video'; $('sound').textContent = tr(!mute && radio.audible() ? 'Sound off' : 'Sound on');
}
// The sound follows the preview: same place, same end
function soundtrack() {
  if (tuning) return;
  if (playing && tuned() && !mute && kind === 'video') radio.play(story.music, at, recap.duration); else radio.quiet();
}
function tuneTo(id) {
  tuning = false;
  if (story.music !== id) {
    if (id) story.music = id; else delete story.music;
    if (!visiting) flush();
    // Only the sound changes, so the pictures already made stay
    if (video) { URL.revokeObjectURL($('file').href); $('file').removeAttribute('href'); video = making = null; inDownloads = false; $('post').hidden = $('handoff').hidden = true; say(''); }
  }
  if (id) { mute = false; radio.unlock(); if (!playing && !calm) { held = false; play(); } }
  soundtrack(); drawRadio(); prepareSoon(); setTimeout(drawRadio, 300);
}
const seek = step => { const i = radio.STATIONS.findIndex(s => s[0] === story.music), n = radio.STATIONS.length; tuneTo(radio.STATIONS[i < 0 ? (step > 0 ? 0 : n - 1) : (i + step + n) % n][0]); };
$('seek-on').onclick = () => seek(1); $('seek-back').onclick = () => seek(-1);
$('radio-on').onclick = () => tuneTo(tuned() ? null : radio.STATIONS[0][0]);
$('sound').onclick = () => { mute = !mute && radio.audible(); if (!mute) radio.unlock(); soundtrack(); setTimeout(drawRadio, 150); drawRadio(); };
let heard = null;
$('dial').oninput = () => {
  if (!tuning) { tuning = true; heard = null; radio.unlock(); radio.quiet(); radio.hiss(); }
  const mhz = +$('dial').value, s = radio.tune(mhz); needle();
  $('station').textContent = `${mhz.toFixed(1)}${s ? ' ' + s[1] : ''}`;
  if (s && heard !== s[0]) { heard = s[0]; radio.play(s[0], at).then(() => tuning && radio.tune(+$('dial').value)); }
};
$('dial').onchange = () => { const mhz = +$('dial').value; tuneTo(radio.STATIONS.reduce((a, b) => Math.abs(b[2] - mhz) < Math.abs(a[2] - mhz) ? b : a)[0]); };
$('dial').onkeydown = e => { const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (step) { e.preventDefault(); seek(step); } };

/* ---------- the same story as a carousel of pictures ---------- */
let kind = 'video', pics = null, picUrls = [], drawingPics = null, picsDown = false;
const files = () => kind === 'photos' ? pics : video && [video];
// Instagram takes 20 pictures in a post; Chrome on Android hands over 10 at most
const PICS = /android/i.test(navigator.userAgent) ? 10 : 20;
function dropPics() { picUrls.forEach(u => URL.revokeObjectURL(u)); pics = drawingPics = null; picUrls = []; picsDown = false; $('strip').replaceChildren(); }
function makePics() {
  if (drawingPics) return drawingPics;
  const run = drawingPics = (async () => {
    const cv = el('canvas', { width: W, height: SLIDE_H }), ctx = cv.getContext('2d', { alpha: false }), list = [];
    for (const draw of slides(story, PICS)) {
      draw(ctx);
      const b = await new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(new Error('picture')), 'image/jpeg', .9));
      list.push(new File([b], `hoptowns-${list.length + 1}.jpg`, { type: 'image/jpeg' }));
    }
    if (drawingPics !== run) throw new Error('changed meanwhile');
    pics = list; picUrls = list.map(f => URL.createObjectURL(f));
  })();
  run.catch(() => { if (drawingPics === run) drawingPics = null; });
  return run;
}
async function drawStrip() {
  drawRadio();
  const on = kind === 'photos' && !$('kind').hidden, all = story.cities.length;
  $('strip').hidden = !on; $('strip-say').hidden = !on || all < PICS;
  $('as-video').ariaPressed = kind === 'video'; $('as-photos').ariaPressed = kind === 'photos';
  $('save').textContent = tr(kind === 'photos' ? 'Save the pictures' : 'Save video');
  $('strip-say').textContent = tr('A post takes {0} pictures, so {1} of your {2} cities are in it. Cities with a photo go first.', PICS, PICS - 1, all);
  if (!on || !ready || $('strip').childElementCount) return;
  try { await makePics(); } catch (e) { return console.warn(e); }
  if (!$('strip').childElementCount) $('strip').append(...picUrls.map((src, i) => el('img', { src, alt: tr('Picture {0}', i + 1), width: 144, height: 180 })));
}
for (const [id, k] of [['as-video', 'video'], ['as-photos', 'photos']]) $(id).onclick = () => { if (kind === k) return; kind = k; waiting = null; $('progress').hidden = $('post').hidden = $('handoff').hidden = true; say(''); drawStrip(); soundtrack(); prepareSoon(); };

/* ---------- from this computer to the phone, where the apps take the video itself ---------- */
// Websites can't put a file into another website's post. A phone's share menu can, so the code opens this video there
function handoff(net) {
  const [name, , , pictures] = net, on = linkReady();
  $('handoff').hidden = false; $('qr').hidden = $('handoff-why').hidden = !on; $('handoff-go').hidden = on;
  $('handoff-title').textContent = tr(on ? 'Scan to post it on {0}' : 'Post it on {0} from your phone', name);
  $('handoff-go').onclick = () => { try { sessionStorage.setItem('then', JSON.stringify([name, kind])); } catch {} $('google').onclick(); };
  $('handoff-here').hidden = kind === 'video' && !!pictures;
  $('handoff-here').onclick = () => withVideo(() => sendFile(net));
  if (on) drawCode(`${shortLink()}?post=${name}${kind === 'photos' ? '&as=photos' : ''}&lang=${lang}`).catch(e => { console.warn(e); $('handoff').hidden = true; say(tr('That didn’t work. Try again in a minute.')); });
}
// Back from signing in for the code: show it, without another press
function carryOn() {
  let then; try { then = JSON.parse(sessionStorage.getItem('then')); sessionStorage.removeItem('then'); } catch {}
  const net = then && NETS.find(n => n[0] === then[0]); if (!net || stage !== 'final' || payable()) return;
  if (then[1] !== kind) $(then[1] === 'photos' ? 'as-photos' : 'as-video').click();
  showCode(net);
}
async function drawCode(url) {
  const { default: qrcode } = await import('./vendor/qrcode.js');
  const q = qrcode(0, 'M'); q.addData(url); q.make();
  $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
}
async function press(net) {
  if (phoneShare()) return withVideo(() => sendFile(net));
  if (net[3] && kind === 'video') return sendLink(net);
  showCode(net);
}
async function showCode(net) {
  say(''); $('post').hidden = true;
  if (account.user() && !linkReady() && !await makeLink()) return;
  handoff(net); $('handoff-title').focus({ preventScroll: true }); $('handoff').scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
}

const notForInstagram = () => tr('Your video is ready, but this browser can’t make the format Instagram needs. Open Hoptowns in Chrome or Safari to get one that works there.');

// [name, page that opens, what to do there, whether it takes a finished post with a link]
const NETS = [
  ['Instagram', () => 'https://www.instagram.com/', 'press Create, then choose {0}'],
  ['TikTok', () => 'https://www.tiktok.com/upload', 'choose {0}'],
  ['LinkedIn', () => 'https://www.linkedin.com/feed/?shareActive=true&text=' + encodeURIComponent(caption()), 'add {0} to the post', true],
  ['X', () => 'https://x.com/intent/tweet?text=' + encodeURIComponent(caption()), 'add {0} to the post', true],
];
const caption = () => [story.title || tr('Everywhere I’ve lived'), saved?.slug || visiting ? tr('Watch my video: {0}', shortLink()) : tr('Make yours: {0}', SITE)].join('\n');
// Browsers only open another page right after a press. If that moment has passed, one button is left to press
function later(text, act) { $('post').hidden = false; $('post').textContent = text; $('post').onclick = () => { $('post').hidden = true; act(); }; $('post').focus(); }
function visit(name, url) {
  const tab = window.open(url, '_blank'); if (phone.app) return; if (tab) tab.opener = null; else later(tr('Open {0}', name), () => visit(name, url));
}
// Phones hand the video itself to the app; computers can't, so it goes to the downloads and the network's upload page opens
// Behind the phone's share menu (which the phone draws, and no website can style): the video playing, and its title
let sendingFrame;
function sending() {
  const show = $('sending-show'); show.replaceChildren(); cancelAnimationFrame(sendingFrame);
  $('sending-say').textContent = story.title || tr('Everywhere I’ve lived');
  if (kind === 'photos') show.append(...[...$('strip').querySelectorAll('img')].slice(0, 3).reverse().map(i => el('img', { src: i.src, alt: '' })));
  else if (recap) {
    const cv = el('canvas', { width: 324, height: 576 }), ctx = cv.getContext('2d'), film = recap, began = performance.now(); show.append(cv); ctx.scale(cv.width / W, cv.height / H);
    const draw = now => { film.draw(ctx, calm ? film.duration - .5 : (1.2 + (now - began) / 1000) % film.duration); if (!calm) sendingFrame = requestAnimationFrame(draw); };
    draw(began);
  }
  $('sending').hidden = false; fitWords([$('sending-say')]);
}
function sent() { cancelAnimationFrame(sendingFrame); $('sending').hidden = true; }
$('sending-close').onclick = sent;
// The phone's share menu shows the file's name, so it's the story's title
const named = list => {
  const t = (story.title || tr('Everywhere I’ve lived')).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim().slice(0, 60) || 'Hoptowns';
  return list.map((f, i) => new File([f], t + (list.length > 1 ? ' ' + (i + 1) : '') + f.name.slice(f.name.lastIndexOf('.')), { type: f.type }));
};
async function sendFile([name, page, how]) {
  if (phoneShare()) {
    say(''); if (name) navigator.clipboard?.writeText(caption()).catch(() => {});
    const all = files(), few = name === 'X' && all.length > 4;
    if (few) say(tr('X takes 4 pictures, so it gets the first 4.'));
    sending();
    try { const out = named(few ? all.slice(0, 4) : all); phone.app ? await phone.share(out) : await navigator.share({ files: out }); }
    catch (e) {
      if (e.name === 'NotAllowedError') { say(kind === 'photos' ? '' : tr('Your video is ready.')); later(name ? tr('Post on {0}', name) : $('save').textContent, () => sendFile([name, page, how])); }
      else if (e.name !== 'AbortError') { download(); say(tr('Sharing didn’t open. Save the video and post it from Instagram.')); }
    } finally { sent(); }
    return;
  }
  navigator.clipboard?.writeText(caption()).catch(() => {});
  download();
  say(unfit && kind === 'video' ? notForInstagram() : tr('It’s in your downloads and a caption is copied. In {0}, {1}.', name, tr(how, kind === 'photos' ? tr('the hoptowns pictures') : 'hoptowns.mp4')));
  visit(name, page());
}
async function sendLink(net) {
  const [name, page] = net;
  if (!account.user()) return openAccount(tr('Sign in to share your video with a link.'));
  const done = () => { visit(name, page()); say(tr('Your post is open in {0}, with the link to your video.', name)); handoff(net); };
  if (linkReady()) return done();
  // The tab opens now, while the press still counts, and moves on when the link exists
  const tab = window.open('', '_blank');
  if (tab) { tab.document.title = 'Hoptowns'; tab.document.body.style.font = '600 20px system-ui'; tab.document.body.textContent = tr('Getting your link ready'); }
  if (!await makeLink()) return tab?.close();
  if (!tab || tab.closed) { say(''); return later(tr('Open {0}', name), done); }
  tab.opener = null; tab.location.replace(page()); say(tr('Your post is open in {0}, with the link to your video.', name)); handoff(net);
}
$('net-list').append(...NETS.map(net => {
  const b = el('button', { className: 'btn quiet', type: 'button', onclick: () => press(net) });
  if (posting?.toLowerCase() === net[0].toLowerCase()) b.className = 'btn';
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${MARKS[net[0]]}"/></svg>`; b.append(net[0]);
  return b;
}));
$('save').onclick = () => withVideo(async () => {
  if (phone.app) {
    say(''); try { await phone.keep(named(files())); say(tr('Saved to your photos.')); }
    catch (e) { console.warn(e); say(/denied/.test(e.message) ? tr('Let Hoptowns see your photos in your phone’s settings, then press the button again.') : tr('That didn’t work. Try again in a minute.')); }
    return;
  }
  if (apple && phoneShare()) return sendFile([]); // on iPhone the share menu's Save Video puts it in Photos
  inDownloads = picsDown = false; download(); say(kind === 'photos' ? tr('The pictures are in your downloads.') : unfit ? notForInstagram() : tr('Your video is ready.'));
});

/* ---------- a link that plays the video: hoptowns.com/<name> ---------- */
// The link holds the story, smaller copies of its photos and a preview picture; the page plays the same video from them
const key = c => [c.name, c.cc, c.from || 0].join('|');
// Every photo with the name it is saved under; all the first ones before the second ones
const slots = cities => [...cities.map(c => [c, key(c), c]), ...cities.map(c => [pair(c)[1], key(c) + '|2', c])];
const print = () => JSON.stringify([story.title, story.cities.map(c => [key(c), c.to, c.now, c.blob?.size || 0, ...(c.two?.blob ? [c.two.blob.size] : [])]), ...(story.music ? [story.music] : [])]);
const linkReady = () => visiting || !!saved?.slug && saved.print === print() && saved.body === body(story);
const keepSaved = () => idb('readwrite', o => o.put(saved, 'saved')).catch(() => {});
async function squeeze(blob, side, q, part) {
  const img = await createImageBitmap(blob), [x, y, own] = part ? part(img.width, img.height) : [], w = own || img.width, h = own || img.height, k = Math.min(1, side / Math.min(w, h));
  const c = el('canvas', { width: Math.round(w * k), height: Math.round(h * k) });
  c.getContext('2d').drawImage(img, x || 0, y || 0, w, h, 0, 0, c.width, c.height); img.close();
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('photo')), 'image/jpeg', q));
}
async function publish(more = {}) {
  const now = print(), before = saved.media?.photos || {}, photos = {}, todo = [];
  const each = slots(story.cities);
  for (const [c, k] of each) { // photos added on another device stay; ones this device sent and no longer has go
    if (!c.blob && before[k] != null && !saved.sent?.includes(k)) photos[k] = before[k];
  }
  const free = Array.from({ length: 100 }, (_, i) => i).filter(i => !Object.values(photos).includes(i)), sent = [];
  for (const [c, k] of each) if (c.blob && photos[k] == null && free.length) { const n = photos[k] = free.shift(); sent.push(k); todo.push([`p${n}.jpg`, () => squeeze(c.blob, 1080, .8)]); }
  todo.push(['card.jpg', async () => { const cv = el('canvas', { width: 1200, height: 630 }); shareCard(cv.getContext('2d'), story); return new Promise(ok => cv.toBlob(ok, 'image/jpeg', .88)); }]);
  await Promise.all(Array.from({ length: 4 }, async () => { for (let t; t = todo.shift();) await account.upload(t[0], await t[1]()); }));
  const row = await account.update({ media: { v: Date.now(), photos, ...(story.music && { music: story.music }) }, ...more });
  if (!row) throw new Error('no saved story');
  Object.assign(saved, { slug: row.slug, media: row.media, print: now, sent }); keepSaved();
  const gone = Object.values(before).filter(n => !Object.values(photos).includes(n)).map(n => `p${n}.jpg`);
  if (gone.length) account.removePictures(gone).catch(e => console.warn(e));
}
let linking = false;
// Makes or refreshes the link. True when it's ready
async function makeLink() {
  if (linking) return false;
  linking = true; if (saved) saved.clean = false; say(tr('Getting your link ready'));
  try {
    while (syncing) await new Promise(r => setTimeout(r, 100));
    await sync(); if (choice || !account.user()) { say(''); return false; }
    if (saved?.body !== body(story)) throw new Error('not saved');
    const base = account.user().name.normalize('NFD').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 20) || 'my';
    for (let tries = 0; ; tries++) {
      // A few random characters, because anyone who guesses the name can watch
      const slug = saved.slug || `${base}-${[...crypto.getRandomValues(new Uint8Array(5))].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('')}`;
      try { await publish({ slug }); break; } catch (e) { if (saved.slug || tries > 2 || e.code !== '23505' && e.code !== '23514') throw e; }
    }
    say(''); return true;
  } catch (e) { console.warn(e); say(tr('That didn’t work. Try again in a minute.')); return false; }
  finally { linking = false; frame(); }
}
$('link').onclick = async () => {
  if (!account.user()) return openAccount(tr('Sign in to share your video with a link.'));
  if (!linkReady() && !await makeLink()) return;
  copyShort();
};

/* ---------- five more cities for $1 ---------- */
// What n packs cost. In the phone app the store says it, in the person's own money
const cost = n => phone.app ? sums[n - 1] || '' : new Intl.NumberFormat(document.documentElement.lang || 'en', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
// The bill: which cities are free, what every 5 more cost, and the total
function drawBill(n) {
  const have = limit(), need = needed(), one = cost(1), rows = [[tr('Cities {0}–{1}', 1, have), tr(have > FREE ? 'Already yours' : 'Free')]];
  if (need > 4) rows.push([tr('Cities {0}–{1}', have + 1, have + need * PACK), one && `${need} × ${one}`]);
  else for (let i = 0; i < need; i++) rows.push([tr('Cities {0}–{1}', have + i * PACK + 1, have + (i + 1) * PACK), one]);
  if (one) rows.push([tr('Total'), cost(need)]);
  $('bill').replaceChildren(...rows.map(([a, b]) => el('div', {}, el('dt', { textContent: a }), el('dd', { textContent: b }))));
  $('more-title').textContent = tr('Get your video with all {0} cities', n);
  $('more-why').textContent = [one && tr('Every 5 more cities cost {0}. You pay once, no subscription.', one), phone.app && need > 1 && tr('You’ll confirm {0} purchases, one for every 5 cities.', need)].filter(Boolean).join(' ');
  $('unlock').textContent = one ? tr('Get your video for {0}', cost(need)) : tr('Get your video');
}
$('unlock').onclick = async () => {
  if (phone.app) return shop(buyAll);
  const b = $('unlock'); b.disabled = true; $('more-say').textContent = tr('Opening the payment page');
  try {
    flush();
    const r = await fetch('/api/checkout?packs=' + needed(), { method: 'POST' }), j = await r.json().catch(() => ({}));
    if (j.url) return location.assign(j.url);
    $('more-say').textContent = r.status === 502 ? tr('The payment page didn’t open. You haven’t been charged. Try again in a minute.') : tr('Payments aren’t open yet. Your story is saved, so you can add more cities later.');
  } catch { $('more-say').textContent = tr('You seem to be offline. Connect and try again.'); }
  b.disabled = false; $('more-say').scrollIntoView({ block: 'center' });
};
addEventListener('pageshow', () => { $('unlock').disabled = false; });
// Paid: the whole video plays from the start, with the buttons to share it under it
function opened() {
  if (stage !== 'final' || $('gate').hidden) return;
  if (wall() < Infinity) { paint(); return autoplay(); }
  document.body.classList.add('paid'); at = 0; held = false; paint(); scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); autoplay();
}
// The stores sell one pack at a time: ask for each one that's needed, and stop when the person does
async function buyAll() {
  let now = { packs: bought };
  for (let left = needed(); left > 0; left--) {
    const next = await phone.buy().catch(e => { if (now.packs > bought) return now; throw e; });
    if (next.packs <= now.packs) break;
    now = next;
  }
  return now;
}
// In the phone app the App Store or Google Play takes the payment, and remembers it for the person's other phones
async function shop(what) {
  const had = bought; $('unlock').disabled = $('gate-buy').disabled = $('restore').disabled = true; $('more-say').textContent = '';
  try {
    ({ packs: bought } = await what()); frame(); foundButton();
    if (bought > had) { idb('readwrite', s => s.put(bought, 'bought')).catch(() => {}); confetti(); if ($('more').hidden) (stage === 'final' ? say : t => { $('q-help').textContent = t; })(tr('Thank you! You can now publish up to {0} cities.', limit())); }
    else if (what === phone.restore) $('more-say').textContent = tr('There was nothing to bring back.');
  } catch (e) { console.warn(e); $('more-say').textContent = tr('That didn’t work. Try again in a minute.'); }
  $('unlock').disabled = $('gate-buy').disabled = $('restore').disabled = false;
  shell?.say(bought > had ? tr('Thank you! You can now publish up to {0} cities.', limit()) : $('more-say').textContent);
}
$('restore').onclick = () => shop(phone.restore);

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

/* ---------- "Better on the app": a store's link shows once the app is in that store ---------- */
if (!phone.app) {
  const KEY = 'hoptowns-apps', links = { ios: '', android: '' };
  const show = a => {
    for (const k in links) { if (typeof a?.[k] === 'string' && /^(https:\/\/(apps\.apple|play\.google)\.com\/|$)/.test(a[k])) links[k] = a[k]; $('get-' + k).hidden = !links[k]; if (links[k]) $('get-' + k).href = links[k]; $('download-' + k + '-prompt').hidden = !links[k]; if (links[k]) $('download-' + k + '-prompt').href = links[k]; }
    $('get').hidden = !links.ios && !links.android;
    $('download-prompt').hidden = !links.ios && !links.android;
  };
  try { show(JSON.parse(localStorage.getItem(KEY))); } catch {}
  fetch('/api/apps').then(r => r.ok ? r.json() : null).then(a => { if (a) { show(a); localStorage.setItem(KEY, JSON.stringify(links)); } }).catch(() => {});
}

/* ---------- a free code from the owner: only on the website, and the app shows what the same account has ---------- */
const GIFT = 'hoptowns-code', gift = { get: () => { try { return localStorage.getItem(GIFT); } catch { return null; } }, set: v => { try { v ? localStorage.setItem(GIFT, v) : localStorage.removeItem(GIFT); } catch {} } };
if (!phone.app) {
  const q = new URLSearchParams(location.search), c = q.get('code');
  if (c && /^[\w -]{4,40}$/.test(c)) { gift.set(c); q.delete('code'); history.replaceState(null, '', location.pathname + (q.size ? '?' + q : '') + location.hash); }
  $('have-code').hidden = false;
  $('have-code').onclick = () => { $('have-code').hidden = true; $('code-form').hidden = false; $('code').focus(); };
  $('code-form').onsubmit = e => { e.preventDefault(); const v = $('code').value.trim(); if (v) { gift.set(v); useGift(); } };
}
// Signing in leaves the page, so the code waits in this browser until the person is back
async function useGift() {
  const code = gift.get(); if (!code || phone.app) return;
  if (!account.user()) return openAccount(tr('Your code gives you all your cities for free. Sign in to use it.'));
  let r, j; try { r = await fetch('/api/code', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await account.token() }, body: JSON.stringify({ code }) }); j = await r.json(); } catch {}
  const tell = t => { if ($('more').hidden) openAccount(t); else { $('more-say').textContent = t; $('more-say').scrollIntoView({ block: 'center' }); } };
  if (!j || r.status >= 500) return tell(tr('That didn’t work. Try again in a minute.'));
  gift.set(null);
  if (!j.ok) return tell(tr({ used: 'This code has already been used.', locked: 'Too many wrong codes. Try again tomorrow.' }[j.error] || 'That code isn’t right. Check it and try again.'));
  if ($('account').open) $('account').close();
  await checkPacks(); confetti(); document.body.classList.add('paid');
  openAccount(tr('It’s yours: up to {0} cities, free. In the app, sign in with this same account.', MAX_CITIES));
}
async function checkPacks() {
  const id = new URLSearchParams(location.search).get('paid');
  try { packs = Math.max(0, +await idb('readonly', s => s.get('packs')) || 0); } catch {}
  if (phone.app) {
    try { bought = Math.max(0, +await idb('readonly', s => s.get('bought')) || 0); } catch {}
    phone.store().then(s => { bought = s.packs; sums = s.sums || []; idb('readwrite', o => o.put(bought, 'bought')).catch(() => {}); frame(); foundButton(); }).catch(e => console.warn(e));
  }
  frame();
  try {
    const token = account.user() && await account.token().catch(() => null);
    const r = await fetch((phone.app ? SITE : '') + '/api/unlocks' + (id ? '?session=' + encodeURIComponent(id) : ''), token ? { headers: { Authorization: 'Bearer ' + token } } : {});
    if (!r.ok) throw new Error('unlocks ' + r.status);
    const answer = await r.json(), now = answer.partial ? Math.max(packs, answer.packs) : answer.packs;
    if (!Number.isInteger(now)) throw new Error('unlocks');
    packs = now; idb('readwrite', s => s.put(packs, 'packs')).catch(() => {});
    frame(); foundButton();
    if (id) {
      history.replaceState(null, '', location.pathname + location.hash);
      if (packs) {
        confetti(); const thanks = tr('Thank you! You can now publish up to {0} cities.', limit());
        stage === 'final' ? say(thanks) : ($('q-help').textContent = thanks); document.body.classList.add('paid'); stage === 'final' ? scrollTo(0, 0) : $('add').scrollIntoView({ block: 'center' });
      }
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
$('fill-open').onclick = () => {
  if (!phone.app && !$('get').hidden) {
    const ios = $('get-ios').href; const android = $('get-android').href;
    $('modal-ios').href = ios; $('modal-ios').style.display = ios ? 'block' : 'none';
    $('modal-android').href = android; $('modal-android').style.display = android ? 'block' : 'none';
    if ($('app-modal').showModal) $('app-modal').showModal(); return;
  }
  $('fill').hidden = !$('fill').hidden; frame(); if ($('fill').hidden) return; fillSay(''); drawFound(); if (shell) return found.length ? chooseFaces() : lookThrough(); $('fill').scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
};
const isAdded = f => story.cities.some(c => c.name === f.name && c.cc === f.cc && (!c.from || !f.from || c.from === f.from));
function setFound(list) {
  found = list.filter(f => !isAdded(f)).map(f => ({ ...f, on: f.sure }));
  if (found.length && !found.some(f => f.on)) found.forEach(f => { f.on = !story.cities.some(c => c.name === f.name && c.cc === f.cc); });
  keepFound(); drawFound();
}
// Kept without the photo files, so the list survives a trip to the payment page
const keepFound = () => idb('readwrite', s => s.put(found.map(({ files, best, thumb, ...f }) => f), 'found')).catch(() => {});
async function restoreFound() {
  if (visiting) return;
  try { found = await idb('readonly', s => s.get('found')) || []; } catch {}
  if (found.length && stage === 'edit' && !shell) { $('fill').hidden = false; drawFound(); frame(); }
}
function drawFound() {
  $('fill-ways').hidden = !!found.length; $('fill-found').hidden = !found.length;
  $('found').replaceChildren(...found.map(f => el('li', {}, el('label', {},
    el('input', { type: 'checkbox', checked: f.on, onchange: e => { f.on = e.target.checked; keepFound(); foundButton(); shell && phone.touch(); } }),
    f.thumb ? el('img', { src: f.thumb, alt: '' }) : null,
    el('span', { className: 'who' }, el('b', { textContent: place(f) }), el('small', { textContent: country(f.cc) })),
    el('span', { className: 'yrs', textContent: years(f) })))));
  foundButton(); fitNames();
}
function foundButton() {
  const n = found.filter(f => f.on).length, room = Math.max(0, MAX_CITIES - story.cities.length), add = Math.min(n, room);
  $('found-add').disabled = !add; $('found-add').textContent = !add ? tr('Add cities') : add === 1 ? tr('Add 1 city') : tr('Add {0} cities', add);
}
$('found-add').onclick = async () => {
  const picked = found.filter(f => f.on).slice(0, MAX_CITIES - story.cities.length);
  if (!picked.length) return;
  $('found-add').disabled = true; fillSay(tr('Adding your cities'));
  if (picked.some(f => f.now)) story.cities.forEach(c => { if (c.now) c.now = false; });
  for (const { files, on, sure, best, thumb, ...f } of picked) {
    const c = { ...f }; uid(c);
    if (camera) await dress(c, best);
    // one of the photos becomes the city's picture; some formats can't be opened, so try a few
    const mid = files ? files.slice(files.length >> 1).concat(files) : [];
    if (!c.blob && !camera) for (const file of mid.slice(0, 3)) { try { c.blob = await shrink(file); await hydrate(c); break; } catch {} }
    story.cities.push(c);
  }
  found = found.filter(f => f.on && !picked.includes(f)); keepFound();
  sortByYear(); open = null; fillSay('');
  if (!found.length) $('fill').hidden = true;
  drawFound(); changed(); renderList(); frame(); foundButton();
  if (shell) { phone.touch('done'); scrollTo(0, 0); } else $('named').scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
};
$('found-no').onclick = () => { found = []; keepFound(); drawFound(); fillSay(''); };
// Android's photo picker removes the place from every photo. Without "images only" it offers the Files app too, which doesn't
const android = /Android/i.test(navigator.userAgent), apple = /iPhone|iPad/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
if (android) $('fill-photos').removeAttribute('accept');
function phoneTip() { $('photo-tip').textContent = android ? tr('Pick them through the Files app, so the places stay in them.') : apple ? tr('While picking, tap Options and turn Location on.') : ''; }
phoneTip();
const here = (c, lat, lon) => km(c, { lat, lon }) < 15;
const during = (c, from, to) => !c.from || from <= (c.now || !c.to && c === story.cities.at(-1) ? Infinity : c.to || c.from) && to >= c.from;
// Cities already in the story that have no picture get one from the photos taken there in those years
async function picture(points) {
  let n = 0;
  for (const c of story.cities.filter(c => !c.blob)) {
    if (camera) { if (await dress(c)) n++; continue; } // nobody in the photos: better none than a wall
    const its = points.filter(p => { const y = new Date(p.t).getUTCFullYear(); return here(c, p.lat, p.lon) && during(c, y, y); }).sort((a, b) => a.t - b.t);
    for (const { file } of its.slice(its.length >> 1).concat(its).slice(0, 3)) { try { c.blob = await shrink(file); await hydrate(c); n++; break; } catch {} }
  }
  if (n) { changed(); renderList(); }
  return n;
}
$('fill-photos').onchange = async e => {
  if (!phone.app && !$('get').hidden) {
    const ios = $('get-ios').href; const android = $('get-android').href;
    $('modal-ios').href = ios; $('modal-ios').style.display = ios ? 'block' : 'none';
    $('modal-android').href = android; $('modal-android').style.display = android ? 'block' : 'none';
    $('app-modal').showModal ? showModal() : null; e.target.value = ''; return;
  }
  const files = [...e.target.files]; e.target.value = ''; if (!files.length) return;
  $('fill').hidden = false; frame(); fillSay(tr('Looking through your photos'));
  const { fromPhotos, suggest } = await import('./found.js');
  const points = await fromPhotos(files, (a, b) => fillSay(tr('Looking through your photos: {0} of {1}', a, b)));
  if (!points.length) return fillSay(tr('There’s no place saved in what you picked.') + ' ' + tr('Some phones take it out when you share photos with a website. On iPhone, tap Options while picking and turn Location on. On Android, pick them through the Files app.'));
  const n = await picture(points), lost = files.length - points.length;
  setFound(suggest(points).filter(f => !story.cities.some(c => here(c, f.lat, f.lon) && during(c, f.from, f.to ?? f.from))));
  fillSay([n === 1 ? tr('One of your cities got a photo.') : n ? tr('{0} of your cities got a photo.', n) : '',
    !found.length ? tr('No new cities in those photos.') : '', lost ? tr('{0} of {1} photos have no place or date saved in them.', lost, files.length) : ''].filter(Boolean).join(' '));
};
// The phone app knows every photo, so it can pick the best ones with a face, and offer others
let camera = null, cut = null, faces = null;
const taken = c => camera.filter(p => { const y = new Date(p.t).getUTCFullYear(); return here(c, p.lat, p.lon) && during(c, y, y); });
async function bestIn(c) { faces ||= await import('./faces.js'); cut = faces.square; return faces.best(taken(c)); }
async function dress(c, list) {
  for (const p of (list || await bestIn(c)).slice(0, 5)) {
    const to = pair(c).find(s => !s.blob); if (!to) break;
    try { await setPhoto(to, await shrink(p, p.spot), p.photo); } catch (e) { console.warn(e); }
  }
  return !!c.blob;
}
let picking = null;
async function chooseFaces() { // for the cities just found, one after the other
  drawFound(); if (!camera || picking) return; picking = found; shell.choosing(true);
  try { for (const f of found.slice()) if (!f.best && found.includes(f)) { f.best = await bestIn(f); if (f.best[0]) f.thumb = await thumb(f.best[0]); drawFound(); } }
  catch (e) { console.warn(e); } finally { picking = null; shell.choosing(false); }
}
async function thumb(p) { return URL.createObjectURL(await squeeze(await phone.photo(p.photo, 420), 230, .8, (w, h) => cut(w, h, p.spot))); }
// Under a city's picture: the other good ones taken there
async function offer(c, box, take, ready) {
  try {
    if (!camera) { if (phone.platform !== 'ios' || localStorage.getItem('photos') !== '1') return; camera = (await phone.photos(() => {})).points; }
    const list = await bestIn(c); if (!list.length || !box.isConnected) return;
    const row = el('div'); box.append(el('p', { textContent: tr('Your best photos there. Pick up to two.') }), row); box.hidden = false;
    for (const p of list) { const src = await thumb(p).catch(() => null); if (!box.isConnected) return; if (src) row.append(Object.assign(el('button', { type: 'button', onclick: () => { phone.touch(); take(p); } }, el('img', { src, alt: '' })), { ariaLabel: tr('Use this photo') })); row.lastChild && (row.lastChild.dataset.id ||= p.photo); ready(); }
  } catch (e) { console.warn(e); }
}
// In the phone app one press is enough: it asks to see the photos, and finds the cities in all of them
let scanning = false;
async function lookThrough() {
  if (scanning) return; scanning = true; $('fill-ways').hidden = true; fillSay(tr('Looking through your photos'));
  try {
    const { suggest } = await import('./found.js');
    const { points, total } = await phone.photos((a, b) => fillSay(tr('Looking through your photos: {0} of {1}', a.toLocaleString(lang), b.toLocaleString(lang))));
    camera = points; try { localStorage.setItem('photos', '1'); } catch {}
    if (!points.length) { drawFound(); return fillSay(tr(total ? 'None of your photos have a place saved in them.' : 'There are no photos on this phone.')); }
    const n = await picture(points);
    setFound(suggest(points).filter(f => !story.cities.some(c => here(c, f.lat, f.lon) && during(c, f.from, f.to ?? f.from))));
    fillSay([n === 1 ? tr('One of your cities got a photo.') : n ? tr('{0} of your cities got a photo.', n) : '', !found.length ? tr('No new cities in those photos.') : ''].filter(Boolean).join(' '));
    if (!found.length) $('fill-ways').hidden = true; else chooseFaces();
  } catch (e) {
    console.warn(e); drawFound(); if (/denied/.test(e.message)) shell.denied();
    fillSay(/denied/.test(e.message) ? tr('Let Hoptowns see your photos in your phone’s settings, then press the button again.') : tr('That didn’t work. Try again in a minute.'));
  } finally { scanning = false; }
}
$('fill-timeline').onchange = async e => {
  if (!phone.app && !$('get').hidden) {
    const ios = $('get-ios').href; const android = $('get-android').href;
    $('modal-ios').href = ios; $('modal-ios').style.display = ios ? 'block' : 'none';
    $('modal-android').href = android; $('modal-android').style.display = android ? 'block' : 'none';
    $('app-modal').showModal ? showModal() : null; e.target.value = ''; return;
  }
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
$(‘fill-here’).onclick = () => {
  if (!phone.app && !$(‘get’).hidden) {
    const ios = $(‘get-ios’).href; const android = $(‘get-android’).href;
    $(‘modal-ios’).href = ios; $(‘modal-ios’).style.display = ios ? ‘block’ : ‘none’;
    $(‘modal-android’).href = android; $(‘modal-android’).style.display = android ? ‘block’ : ‘none’;
    $(‘app-modal’).showModal ? showModal() : null; return;
  }
  if (!navigator.geolocation) return fillSay(tr(‘This browser can’t share where you are. Search for your city instead.’));
  fillSay(tr(‘Finding your city’));
  navigator.geolocation.getCurrentPosition(p => {
    const c = nearest(p.coords.latitude, p.coords.longitude);
    if (!c) return fillSay(tr('No city was found near you. Search for the nearest one instead.'));
    fillSay(''); setFound([{ name: c.name, cc: c.cc, region: c.region, lat: c.lat, lon: c.lon, now: true, sure: true }]);
    if (!found.length) fillSay(tr('{0} is already in your story.', place(c)));
  }, e => fillSay(e.code === 1 ? tr('Your phone said no to sharing where you are. Search for your city instead.') : tr('Your place couldn’t be found just now. Search for your city instead.')), { timeout: 15000, maximumAge: 6e5 });
};

/* ---------- account: a saved copy of the story, and a short link to it ---------- */
const SITE = location.hostname === 'localhost' && !phone.app ? location.origin : 'https://hoptowns.com';
let syncing = false, again = false, syncTimer, welcome = false, picked = false, choice = null;
const accountSay = t => { $('account-say').textContent = t; shell?.say(t); };
// What counts as "the same map": everything but the region names
const body = s => JSON.stringify([s.title, rows(s).map(c => c.slice(0, 7))]);
function remember(row, s) {
  const same = saved?.user === account.user().id;
  saved = { user: account.user().id, body: body(s), slug: row.slug, media: row.media, ...(same && { print: saved.print, sent: saved.sent, pics: saved.pics, clean: saved.clean }) };
  idb('readwrite', o => o.put(saved, 'saved')).catch(() => {});
}
function drawAccount() {
  const u = account.user();
  for (const b of [$('account-open'), $('account-final')]) {
    b.textContent = u ? u.name.trim().split(/\s+/)[0] || tr('Account') : tr('Sign in');
    if (u) b.setAttribute('aria-label', tr('Account') + ': ' + b.textContent); else b.removeAttribute('aria-label');
  }
  $('account-open').hidden = $('account-final').hidden = !u && !account.ready;
  $('back').textContent = u ? tr('Edit my cities') : '‹ ' + tr('Back');
  $('signed-out').hidden = !!u; $('signed-in').hidden = !u || !!choice; $('two').hidden = !choice;
  $('who').textContent = u ? tr('Signed in as {0}.', u.email) : '';
  if (choice) {
    const count = s => s.cities.length === 1 ? '1 ' + tr('city') : s.cities.length + ' ' + tr('cities');
    $('use-saved').textContent = tr('From my account ({0})', count(choice.theirs)); $('use-here').textContent = tr('From this device ({0})', count(story));
  }
}
function openAccount(t = '') { drawAccount(); accountSay(t); if (!$('account').open) $('account').showModal(); }
$('account-open').onclick = $('account-final').onclick = () => { openAccount(account.insideApp && !account.user() ? tr('Google doesn’t allow signing in inside this app. Open hoptowns.com in Safari or Chrome first.') : ''); if (account.user()) sync(); };
$('account-close').onclick = () => $('account').close();
$('account').onclick = e => { if (e.target === $('account')) $('account').close(); };
$('google').onclick = async () => {
  if (account.insideApp) return openAccount(tr('Google doesn’t allow signing in inside this app. Open hoptowns.com in Safari or Chrome first.'));
  if (!visiting) await flush();
  try { await account.signIn(); } catch (e) { console.warn(e); accountSay(tr('Signing in didn’t work. Try again.')); }
};
$('apple').onclick = async () => {
  if (!visiting) await flush();
  try { if (await account.appleSignIn()) location.reload(); } catch (e) { console.warn(e); accountSay(tr('Signing in didn’t work. Try again.')); }
};
function forgetAccount(t) {
  saved = null; choice = null; clearTimeout(syncTimer); idb('readwrite', o => o.delete('saved')).catch(() => {});
  $('name-form').hidden = true; drawAccount(); frame(); accountSay(t);
}
// Signing out clears the page. The map and its photos (which are nowhere else) wait on this device, under that person's id
const awayKey = () => 'away:' + account.user().id;
let away = null;
$('sign-out').onclick = async () => {
  const own = !visiting;
  $('account').close(); pause();
  try {
    if (own) { forget(); await flush(); clearTimeout(syncTimer); for (let i = 0; syncing && i < 50; i++) await new Promise(r => setTimeout(r, 100)); }
    const mine = await idb('readonly', s => s.get('story')), copy = await idb('readonly', s => s.get('saved')), key = awayKey();
    await idb('readwrite', s => { if (mine?.cities.length) s.put({ story: mine, saved: copy }, key); s.delete('story'); return s.delete('found'); });
  } catch (e) { console.warn(e); return openAccount(tr('That didn’t work. Try again in a minute.')); }
  account.signOut(); forgetAccount(''); shell?.out(); // signed out here at once; telling the server can take its time
  if (!own) return;
  $('handoff').hidden = $('post').hidden = true; say(''); found = []; drawFound(); $('fill').hidden = true;
  story.cities.forEach(c => pair(c).forEach(p => p.url && URL.revokeObjectURL(p.url)));
  await start(); drawRadio(); scrollTo(0, 0); $('q-help').textContent = tr('You’re signed out. Sign in to get your map back.');
};
async function comeBack() {
  if (visiting || !account.user()) return;
  try { away = await idb('readonly', s => s.get(awayKey())) || null; } catch { return; }
  if (!away || story.cities.length) return; // with a map already here, only its photos may be needed
  const { story: s, saved: c } = away;
  await idb('readwrite', o => { o.put(s, 'story'); if (c) o.put(c, 'saved'); return o.delete(awayKey()); }); away = null;
  await start(); drawRadio();
}
// Signed out in another tab: this one lets go of the map too
addEventListener('storage', e => { if (e.key?.endsWith('account') && e.oldValue && (!e.newValue || e.newValue === 'null') && !visiting) { clearTimeout(saveTimer); saveTimer = null; location.reload(); } });
let erasing = false;
$('erase').onclick = async () => {
  if (erasing || !confirm(tr('Delete your Hoptowns account? Your saved map, photos and link are deleted for good, and you may lose packs bought on hoptowns.com. The map on this device stays.'))) return;
  erasing = true; clearTimeout(syncTimer);
  try {
    for (let i = 0; (syncing || filing || linking) && i < 100; i++) await new Promise(r => setTimeout(r, 100)); // nothing may be saved again behind it
    await account.erase(); await account.signOut(); forgetAccount(tr('Your Hoptowns account is deleted. The map on this device stays.'));
  } catch (e) { console.warn(e); accountSay(tr('That didn’t work. Try again in a minute.')); }
  finally { erasing = false; }
};
$('use-saved').onclick = async () => { const c = choice; choice = null; picked = true; await take(c.row, c.theirs); settled(); };
$('use-here').onclick = async () => { const c = choice; choice = null; picked = true; saved = { user: account.user().id, body: body(c.theirs), slug: c.row.slug, media: c.row.media }; drawAccount(); await sync(); };

function syncSoon() { if (account.user() && !visiting) { clearTimeout(syncTimer); syncTimer = setTimeout(sync, 1500); } }
function settled() { drawAccount(); frame(); accountSay(tr('Your cities and notes are saved in your account.')); welcome = false; if (picked) { picked = false; $('account').close(); } carryOn(); }
// The account's copy replaces the one here; photos on this device stay with their cities
async function take(row, theirs) {
  const old = [...story.cities, ...(away?.story.cities || [])];
  for (const c of theirs.cities) {
    const i = old.findIndex(o => o.name === c.name && o.cc === c.cc && o.from === c.from), o = i < 0 ? null : old.splice(i, 1)[0];
    if (o?.blob) { Object.assign(c, { blob: o.blob, photo: o.photo, url: o.url, src: o.src, two: o.two }); if (!o.photo || o.two?.blob && !o.two.photo) await hydrate(c); }
    if (o?.region) c.region ||= o.region;
  }
  old.forEach(o => pair(o).forEach(drop));
  forget(); open = null; story = { ...theirs, finished, music: radio.station(row.media?.music)?.[0] || story.music }; $('title').value = story.title;
  remember(row, story); dropVideo(); flush(); clearTimeout(syncTimer); renderList(); rebuild(); frame();
}
// Signed-in people's photos are saved with their map, for them alone. Compares this device, the account, and what both had last time
const marks = new WeakMap();
async function mark(blob) {
  if (!marks.has(blob)) marks.set(blob, [...new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join(''));
  return marks.get(blob);
}
const fourAtOnce = (list, fn) => { list = [...list]; return Promise.all([1, 2, 3, 4].map(async () => { while (list.length) await fn(list.shift()); })); };
let filing = false;
async function filePhotos() {
  if (filing || visiting || choice || !account.user() || saved?.user !== account.user().id || saved.body !== body(story)) return;
  filing = true; let redo = false;
  const who = saved.user, mine = () => account.user()?.id === who && saved?.user === who && !visiting;
  try {
    const row = await account.load(); if (!row || !mine()) return;
    const last = saved.pics || {}, there = row.pics || {}, next = {}, up = [], down = [], each = slots(story.cities); let changedHere = false;
    for (const [c, k, city] of each) {
      const here = c.blob ? await mark(c.blob) : undefined;
      if (here !== last[k]) { if (here) { next[k] = here; if (there[k] !== here) up.push([here, c.blob]); } } // changed on this device
      else if (there[k] !== here) { // changed on another one
        if (there[k]) { next[k] = there[k]; down.push([c, k, city]); }
        else { drop(c); changedHere = true; }
      } else if (here) next[k] = here;
    }
    await fourAtOnce(up, ([name, blob]) => account.keepPhoto(name, blob));
    const known = { ...next };
    await fourAtOnce(down, async ([c, k, city]) => {
      try {
        const blob = await account.getPhoto(there[k]), before = c.blob; if (!story.cities.includes(city) || !pair(city).includes(c) || (before ? await mark(before) : undefined) !== last[k]) return;
        await setPhoto(c, blob); changedHere = true;
      } catch (e) { console.warn(e); if (last[k]) known[k] = last[k]; else delete known[k]; } // tried again next time
    });
    const flat = o => JSON.stringify(Object.entries(o).sort());
    if (!mine()) return;
    if (flat(next) !== flat(there)) {
      if (!await account.update({ pics: next }, row.updated_at)) { redo = true; return; }
      const gone = Object.values(there).filter(n => !Object.values(next).includes(n));
      if (gone.length) account.dropPhotos(gone).catch(e => console.warn(e));
    }
    if (!mine()) return;
    saved.pics = known;
    // No link: nothing of theirs stays in the public folder, not even from a try that failed
    if (!row.slug && !linking && !saved.clean) { await account.removePictures(); saved.clean = true; }
    if (!mine()) return;
    keepSaved();
    if (changedHere) { dropVideo(); flush(); if (open === null) renderList(); rebuild(); frame(); }
  } catch (e) { console.warn(e); }
  finally { filing = false; if (redo) syncSoon(); }
}
async function sync() {
  if (!account.user() || visiting || choice || erasing) return;
  if (syncing) { again = true; return; }
  syncing = true; again = false; clearTimeout(syncTimer);
  try {
    const row = await account.load(), known = saved?.user === account.user()?.id ? saved : null, here = body(story);
    if (visiting || !account.user()) return;
    if (!row && known && !welcome) { // deleted on another device: don't bring it back from here
      await account.signOut(); forgetAccount(''); openAccount(tr('Your Hoptowns account is deleted. The map on this device stays.')); return;
    }
    if (!row) {
      if (story.cities.length) { const sent = { title: story.title, cities: rows(story) }, copy = fromRows(sent.title, sent.cities); remember(await account.create(sent), copy); }
      settled();
    } else {
      const theirs = fromRows(row.title, row.cities), there = body(theirs);
      if (there === here) remember(row, story);
      else if (known ? here === known.body : !story.cities.length) { if (body(story) === here) await take(row, theirs); else again = true; }
      else if (known && there === known.body || !theirs.cities.length) {
        const sent = { title: story.title, cities: rows(story) }, copy = fromRows(sent.title, sent.cities), done = await account.update(sent, row.updated_at);
        if (done) remember(done, copy); else again = true; // another device saved at the same moment, so look again
      } else { choice = { row, theirs }; welcome = false; openAccount(); return; }
      settled();
    }
  } catch (e) {
    console.warn(e); picked = false;
    if (!account.user()) { forgetAccount(''); openAccount(tr('You were signed out. Sign in again to keep saving.')); }
    else { drawAccount(); accountSay(tr('Your map couldn’t be saved to your account just now. It’s still on this device, and we’ll try again when you change something.')); if (welcome) { welcome = false; openAccount($('account-say').textContent); } }
  } finally { syncing = false; if (again) syncSoon(); else if (account.user()) filePhotos(); }
  // A link that's on follows the changes, photos included, from the device that shared it
  if (!linking && !again && !choice && saved?.slug && saved.print && saved.print !== print() && saved.body === body(story) && !payable()) {
    linking = true; try { await publish(); } catch (e) { console.warn(e); } finally { linking = false; }
  }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && open === null) sync(); });

const shortLink = () => visiting ? location.origin + location.pathname : `${SITE}/${saved.slug}`, bare = u => u.replace(/^https?:\/\//, '');
let copied;
async function copyShort() {
  try { await navigator.clipboard.writeText(shortLink()); say(''); if (shell) phone.touch('done'); const b = $('copy'); b.textContent = tr('Copied'); clearTimeout(copied); copied = setTimeout(() => { b.textContent = tr('Copy link'); }, 2000); }
  catch { say(tr('Your link is ready.')); } // the press was too long ago; the Copy button is right there
}
$('copy').onclick = () => $('link').onclick();
$('rename').onclick = () => { $('name-form').hidden = !$('name-form').hidden; $('name').value = saved.slug; if (!$('name-form').hidden) $('name').select(); };
$('name-form').onsubmit = async e => {
  e.preventDefault();
  const slug = $('name').value.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(slug)) return say(tr('Use 3 to 30 letters, numbers or hyphens.'));
  say(tr('Saving'));
  try {
    const row = await account.update({ slug });
    if (!row) throw new Error('no saved story');
    saved.slug = row.slug; keepSaved(); $('name-form').hidden = $('handoff').hidden = true; frame(); copyShort();
  } catch (err) { console.warn(err); say(tr(err.code === '23505' || err.code === '23514' ? 'That name is taken. Try another one.' : 'That didn’t work. Try again in a minute.')); }
};
$('unshare').onclick = async () => {
  try {
    while (linking) await new Promise(r => setTimeout(r, 100));
    await account.removePictures(); await account.update({ slug: null, media: null });
    Object.assign(saved, { slug: null, media: null, print: null, sent: null }); keepSaved(); $('name-form').hidden = $('handoff').hidden = true; frame(); say(tr('Your link is off.'));
  } catch (e) { console.warn(e); say(tr('That didn’t work. Try again in a minute.')); }
};

/* ---------- language ---------- */
$('lang').append(...LANGS.map(([value, textContent]) => el('option', { value, textContent, lang: value })));
$('lang').value = lang; $('lang-now').textContent = short(); translatePage(); drawAccount();
$('lang').onchange = async e => {
  try { await setLang(e.target.value); } catch (err) { console.warn(err); }
  $('lang').value = lang; $('lang-now').textContent = short(); translatePage(); fitTitle(); phoneTip(); drawAccount(); dropVideo();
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
$('title').oninput = e => { story.title = e.target.value.trim(); fitTitle(); changed(); };
$('own').onclick = () => { history.replaceState(null, '', '/'); start().then(sync); scrollTo(0, 0); };
addEventListener('hashchange', () => start());
// The phone's own Back button goes from the video to the form
addEventListener('popstate', () => { if (finished && stage === 'final') edit(); });
let resizing; addEventListener('resize', () => { cancelAnimationFrame(resizing); resizing = requestAnimationFrame(() => { drawOverview(); paint(); }); });


// The photos that came with a shared video; one that's missing or slow is left out
async function pictures(s, { media, owner }) {
  if (!media?.photos || !/^[0-9a-f-]{36}$/.test(owner)) return;
  await Promise.all(slots(s.cities).map(async ([c, k]) => {
    const n = media.photos[k]; if (!Number.isInteger(n)) return;
    try { const r = await fetch(account.pictureUrl(owner, `p${n}.jpg`, media.v), { signal: AbortSignal.timeout(8000) }); if (r.ok) { c.blob = await r.blob(); await hydrate(c); } } catch {}
  }));
}
async function start() {
  pause(); dropVideo(); open = null; at = 0;
  let shared = location.hash.startsWith('#s=') ? unpack(location.hash.slice(3)) : null, lost = '';
  const name = location.pathname.match(/^\/([a-z0-9-]{3,30})\/?$/i)?.[1];
  if (name && !shared) {
    try { const s = await account.shared(name); shared = s?.cities.length ? fromRows(s.title, s.cities) : null; if (shared) { shared.music = radio.station(s.media?.music)?.[0]; await pictures(shared, s); } lost = shared ? '' : tr('There’s no map at this link. Make your own here.'); }
    catch (e) { console.warn(e); lost = tr('This map couldn’t be loaded. Check your connection and reload the page.'); }
    if (lost.length && !shared) $('q-help').textContent = lost;
  }
  visiting = !!shared;
  if (shared) story = shared;
  else {
    story = { title: '', cities: [] };
    try { story = await idb('readonly', s => s.get('story')) || story; saved = await idb('readonly', s => s.get('saved')) || null; } catch {}
    finished = !!story.finished; if (sortByYear()) save();
    await Promise.all(story.cities.map(hydrate));
  }
  $('title').value = story.title;
  if (visiting && posting != null && new URLSearchParams(location.search).get('as') === 'photos') kind = 'photos';
  stage = ''; renderList(); frame(); rebuild();
  if (calm && recap) { at = recap.duration - .5; paint(); at = 0; }
  if (stage === 'landing') dressDemo();
  autoplay();
}

try {
  await Promise.all([loadWorld(), fontsReady()]);
  ready = true;
} catch (e) { console.error(e); $('q-help').textContent = tr('The map didn’t load. Check your connection and reload the page.'); }
const hello = shell?.hello(async () => { await dressDemo(); return current(); });
await start();
restoreFound(); hello?.then(autoplay);
try { if (await account.finishSignIn()) welcome = true; }
catch (e) { console.warn(e); drawAccount(); openAccount(tr('Signing in didn’t work. Try again.')); }
await comeBack(); drawAccount(); frame(); checkPacks().then(useGift); const synced = sync();

/* ---------- moving from the old address: photos live in the browser per address, so one tab hands them to the other ---------- */
const local = location.hostname === 'localhost' && !phone.app, OLD = local ? 'http://localhost:8125' : 'https://hometowns.vercel.app', NEW = local ? 'http://localhost:8124' : SITE;
if (location.origin === OLD && !visiting && story.cities.length) {
  $('moved').hidden = false;
  $('move').onclick = () => {
    const tab = window.open(NEW + '/#move'); if (!tab) return location.assign(NEW);
    const answer = async e => {
      if (e.origin !== NEW || e.source !== tab || e.data !== 'hoptowns-ready') return;
      removeEventListener('message', answer);
      const photos = await Promise.all(story.cities.map(async c => c.blob ? { type: c.blob.type, data: await c.blob.arrayBuffer() } : null));
      tab.postMessage({ hoptowns: 1, title: story.title, cities: rows(story), photos, finished }, NEW);
    };
    addEventListener('message', answer);
  };
}
if (location.origin === NEW && location.hash === '#move') {
  history.replaceState(null, '', location.pathname);
  const tell = t => { $('moved').hidden = false; $('move').hidden = true; $('moved').firstElementChild.textContent = t; };
  tell(tr('Bringing your map and photos over'));
  await synced;
  const none = setTimeout(() => tell(tr('Nothing came over. Go back to the old page and press the button again.')), 15000);
  const receive = async e => {
    if (e.origin !== OLD || e.source !== opener || e.data?.hoptowns !== 1 || !Array.isArray(e.data.cities) || !Array.isArray(e.data.photos)) return;
    removeEventListener('message', receive); clearTimeout(none);
    const { cities: list, photos } = e.data;
    if (!story.cities.length) { story = { ...fromRows(e.data.title, list), finished: !!e.data.finished }; finished = story.finished; $('title').value = story.title; }
    let n = 0; const want = c => list.findIndex((r, i) => photos[i] && r[0] === c.name && r[1] === c.cc && (r[4] || undefined) === c.from);
    for (const c of story.cities) {
      const i = c.blob ? -1 : want(c); if (i < 0) continue;
      try { c.blob = await shrink(new Blob([photos[i].data], { type: photos[i].type })); await hydrate(c); if (c.blob) n++; } catch {}
      photos[i] = null;
    }
    changed(); await flush(); renderList(); frame(); rebuild(); tell(tr('Done. {0} photos came over.', n));
  };
  addEventListener('message', receive);
  opener?.postMessage('hoptowns-ready', OLD);
}
if (!phone.app && 'serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});

import { loadWorld, loadTowns, search, country } from './geo.js';
import { W, H, MAX_CITIES, THEMES, build, layout, fit, drawMap, drawTrails, drawPlaces, years, fontsReady } from './recap.js';
import { score } from './sound.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null)); return e; };
const NOW = new Date().getFullYear();
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = matchMedia('(min-width: 900px)');

const EXAMPLE = { title: 'Everywhere I’ve lived', theme: 'facades', cities: [
  { name: 'Medellín', cc: 'CO', region: 'Antioquia', lat: 6.251, lon: -75.564, from: 1994, to: 2012, note: 'Where I learned to dance' },
  { name: 'Lisbon', cc: 'PT', region: 'Lisbon', lat: 38.717, lon: -9.133, from: 2012, to: 2016, note: 'Six floors up, no elevator' },
  { name: 'Montréal', cc: 'CA', region: 'Quebec', lat: 45.509, lon: -73.588, from: 2016, to: 2021, note: 'First real winter' },
  { name: 'Seoul', cc: 'KR', region: 'Seoul', lat: 37.566, lon: 126.978, from: 2021, now: true, note: 'Came for a year' },
] };

let story = { title: '', theme: 'facades', cities: [] };
const FREE = 5, PACK = 5;
let packs = 0;
const limit = () => Math.min(MAX_CITIES, FREE + PACK * packs);
let visiting = false, open = null, recap = null, ready = false;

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
  const data = { ...story, cities: story.cities.map(({ photo, url, id, ...c }) => c) };
  idb('readwrite', s => s.put(data, 'story')).catch(() => { $('q-help').textContent = 'This browser isn’t saving your story, so keep the page open until you’ve made the video.'; });
}
addEventListener('pagehide', () => saveTimer && flush());

/* ---------- a story inside a link (no photos) ---------- */
const pack = s => {
  const json = JSON.stringify([s.title, s.theme, s.cities.map(c => [c.name, c.cc, c.lat, c.lon, c.from || 0, c.now ? -1 : c.to || 0, c.note || ''])]);
  let bin = ''; new TextEncoder().encode(json).forEach(b => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
function unpack(code) {
  try {
    const bin = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
    const [title, theme, list] = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
    const yr = v => Number.isInteger(v) && v > 1800 && v < 2200 ? v : undefined;
    const cities = list.slice(0, MAX_CITIES).map(([name, cc, lat, lon, from, to, note]) => ({
      name: String(name).slice(0, 80), cc: /^[A-Z]{2}$/.test(cc) ? cc : 'XX', lat: +lat, lon: +lon,
      from: yr(from), to: yr(to), now: to === -1, note: String(note || '').slice(0, 90),
    })).filter(c => c.name && Math.abs(c.lat) <= 90 && Math.abs(c.lon) <= 180);
    return cities.length ? { title: String(title || '').slice(0, 60), theme: Object.hasOwn(THEMES, theme) ? theme : 'facades', cities } : null;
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
      el('span', { className: 'who' }, el('b', { textContent: c.name }), el('small', { textContent: [c.region !== c.name && c.region, country(c.cc)].filter(Boolean).join(', ') })),
      label ? el('span', { className: 'yrs', textContent: label }) : visiting || isOpen ? null : el('span', { className: 'yrs none', textContent: 'Add years' }),
    ];
    if (visiting) { li.append(el('div', { className: 'row' }, ...inner)); if (c.note) li.append(el('p', { className: 'memory', textContent: c.note })); return li; }
    const row = el('button', { className: 'row', type: 'button', onclick: () => { open = isOpen ? null : c.id; renderList('row' + c.id); open ? show(i) : autoplay(); } }, ...inner);
    row.id = 'row' + c.id; row.setAttribute('aria-expanded', isOpen);
    li.append(row);
    if (isOpen) li.append(editor(c, i));
    else if (c.note) li.append(el('p', { className: 'memory', textContent: c.note }));
    return li;
  }));
  if (focus) $(focus)?.focus({ preventScroll: focus.startsWith('row') });
}

function editor(c, i) {
  const err = el('p', { className: 'err' }); err.setAttribute('role', 'alert'); err.hidden = true;
  const field = (id, value) => el('input', { id: id + c.id, type: 'text', inputMode: 'numeric', maxLength: 4, value: value || '', placeholder: 'Year', autocomplete: 'off' });
  const from = field('from', c.from), to = field('to', c.to);
  const now = el('input', { type: 'checkbox', checked: !!c.now });
  const toBox = el('label', {}, el('span', { textContent: 'Until' }), to); toBox.hidden = !!c.now;
  const read = () => {
    const y = v => v.trim() === '' ? undefined : /^\d{4}$/.test(v.trim()) && +v >= 1900 && +v <= NOW ? +v.trim() : null;
    const a = y(from.value), b = now.checked ? undefined : y(to.value);
    const bad = a === null || b === null ? `Use a four-digit year between 1900 and ${NOW}.` : a && b && b < a ? 'The last year is before the first one.' : '';
    err.textContent = bad; err.hidden = !bad;
    if (bad) return false;
    c.from = a; c.to = b; c.now = now.checked;
    return true;
  };
  const commit = () => { if (read()) changed(c); };
  from.onchange = to.onchange = commit;
  now.onchange = () => { toBox.hidden = now.checked; commit(); };
  const note = el('textarea', { value: c.note || '', maxLength: 90, rows: 2, placeholder: 'First job, best friends, the flat above the bakery…' });
  note.oninput = () => { c.note = note.value.replace(/\s+/g, ' ').trim(); changed(c); };

  const file = el('input', { type: 'file', accept: 'image/*' });
  file.onchange = async () => {
    if (!file.files[0]) return;
    try {
      const blob = await shrink(file.files[0]);
      if (c.url) URL.revokeObjectURL(c.url);
      c.blob = blob; await hydrate(c); read(); changed(c); renderList('row' + c.id);
    } catch { err.textContent = 'That photo couldn’t be opened. Try a JPG or PNG.'; err.hidden = false; }
  };
  const pic = el('div', { className: 'pic' },
    c.url ? el('img', { src: c.url, alt: `Your photo for ${c.name}` }) : null,
    el('label', {}, file, el('span', { className: 'mini', textContent: c.url ? 'Change photo' : 'Add a photo' })),
    c.url ? el('button', { className: 'mini', type: 'button', textContent: 'Remove photo', onclick: () => { URL.revokeObjectURL(c.url); delete c.url; delete c.blob; delete c.photo; read(); changed(c); renderList('row' + c.id); } }) : null);

  const swap = j => { read(); [story.cities[i], story.cities[j]] = [story.cities[j], story.cities[i]]; changed(c); renderList('row' + c.id); };
  const mini = (t, fn, off) => el('button', { className: 'mini', type: 'button', textContent: t, onclick: fn, disabled: !!off });
  const done = mini('Done', () => {
    if (!read()) return;
    open = null; sortByYear(); changed(c); renderList(wide.matches && !$('add').hidden ? 'q' : 'row' + c.id);
    $($('add').hidden ? 'more' : 'add').scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  });
  done.classList.add('solid');
  const several = story.cities.length > 1;
  return el('div', { className: 'edit' },
    el('div', { className: 'pair' }, el('label', {}, el('span', { textContent: 'From' }), from), toBox, el('label', { className: 'check' }, now, el('span', { textContent: 'I live here now' }))),
    err,
    el('label', {}, el('span', { textContent: 'One line about living there' }), note),
    pic,
    el('div', { className: 'tools' }, done,
      several ? mini('Move up', () => swap(i - 1), !canSwap(i, i - 1)) : null,
      several ? mini('Move down', () => swap(i + 1), !canSwap(i, i + 1)) : null,
      mini('Remove', () => {
        if (c.url) URL.revokeObjectURL(c.url);
        story.cities.splice(story.cities.indexOf(c), 1); open = null; changed(); renderList(); frame(); $('q').focus();
      })));
}

let changeTimer;
function changed(c) {
  dropVideo(); save();
  clearTimeout(changeTimer);
  changeTimer = setTimeout(() => { rebuild(); if (c) show(story.cities.indexOf(c)); autoplay(); }, 120);
}

/* ---------- search ---------- */
let hits = [], active = -1, noMatch = '';
function drawHits() {
  $('hits').replaceChildren(...hits.map((c, i) => {
    const li = el('li', { id: 'hit' + i, onpointerdown: e => e.preventDefault(), onclick: () => choose(c) },
      el('b', { textContent: c.name }), el('span', { textContent: [c.region !== c.name && c.region, country(c.cc)].filter(Boolean).join(', ') }));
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
  noMatch = v.length > 2 && !hits.length ? `No place called “${v}” in the list. Try the nearest bigger town.` : '';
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
  changed(c); renderList((c.from ? 'to' : 'from') + c.id); frame();
}

/* ---------- page state ---------- */
function frame() {
  const n = story.cities.length, th = THEMES[current().theme], root = document.documentElement.style;
  $('intro').hidden = !!n; $('named').hidden = !n;
  $('add').hidden = visiting || n >= limit();
  $('more').hidden = visiting || n < limit() || limit() >= MAX_CITIES;
  $('more-why').textContent = `${n > limit() ? `You have ${n} cities and ${limit()} are unlocked.` : `You’ve used all ${limit()} of your cities.`} Another 5 cost $1, paid once. No subscription.`;
  $('ask').textContent = n ? 'Where did you move next?' : 'Where does your story start?';
  $('visitor').hidden = !visiting;
  $('title-field').hidden = visiting;
  $('shared-title').className = visiting ? 'sr shown' : 'sr';
  $('shared-title').textContent = story.title || 'Everywhere I’ve lived';
  $('watch').textContent = visiting ? 'Watch their story' : n ? 'Watch my recap' : 'Watch an example';
  $('example').hidden = !!n;
  $('make').hidden = !n || visiting || busy || !!video;
  $('link').hidden = !n || visiting || busy;
  root.setProperty('--sea', th.scenes[0][0]); root.setProperty('--ink', current().theme === 'night' ? '#ffffff' : '#17348c');
  const light = current().theme === 'azulejo';
  root.setProperty('--plate', light ? '#17348c' : th.plate); root.setProperty('--on-plate', light ? '#fff' : th.onPlate);
  document.querySelector('meta[name=theme-color]').content = th.scenes[0][0];
  drawOverview();
}
const current = () => story.cities.length ? story : { ...EXAMPLE, theme: story.theme };

function drawOverview() {
  if (!ready) return;
  const cv = $('map'), r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  if (!r.width) return;
  cv.width = r.width * dpr; cv.height = r.height * dpr;
  const ctx = cv.getContext('2d'), th = THEMES[story.theme], vw = cv.width, vh = cv.height, pts = layout(story.cities);
  const pad = 70 * dpr;
  const cam = pts.length ? fit(pts, vw, vh, { x: pad, y: pad * 1.2, w: vw - pad * 2, h: vh - pad * 2.2 }, .12) : { x: .48, y: .385, w: Math.max(1, .6 * vw / vh) };
  drawMap(ctx, cam, vw, vh, th.scenes[0], th, dpr * .55);
  const s = vw / cam.w, P = (x, y) => [vw / 2 + (x - cam.x) * s, vh / 2 + (y - cam.y) * s];
  drawTrails(ctx, pts, P, th, dpr * .7);
  drawPlaces(ctx, pts, P, th, dpr * .5, [4, 56 * dpr, vw - 4, vh - 20 * dpr]);
  cv.setAttribute('aria-label', pts.length ? `Map of ${pts.map(p => p.name).join(', ')}` : 'World map');
}

/* ---------- player ---------- */
const ctx2 = $('screen').getContext('2d', { alpha: false });
let at = 0, playing = false, last = 0, ac = null, node = null, tune = null;
let held = false; // the person pressed pause, so nothing starts by itself
let muted = false; try { muted = localStorage.getItem('muted') === '1'; } catch {}
function paint() {
  if (!recap) return;
  const cv = $('screen'), w = Math.round(cv.clientWidth * Math.min(2, devicePixelRatio || 1));
  if (!w) return;
  if (cv.width !== w) { cv.width = w; cv.height = Math.round(w * H / W); }
  ctx2.setTransform(w / W, 0, 0, w / W, 0, 0);
  recap.draw(ctx2, at);
  $('scrub').value = at / recap.duration * 1000;
  $('scrub').setAttribute('aria-valuetext', `${Math.round(at)} of ${Math.round(recap.duration)} seconds`);
}
function rebuild() {
  if (!ready) return;
  stopSound();
  recap = build(current()); tune = null; at = Math.min(at, recap.duration - .05);
  if (playing) { clearTimeout(soundTimer); soundTimer = setTimeout(startSound, 400); }
  frame(); paint();
}
function show(i) { if (i < 0 || !recap) return; pause(); at = recap.holdAt(i); paint(); }
function tick(t) {
  if (!playing) return;
  at += Math.min(.25, (t - last) / 1000); last = t;
  if (at >= recap.duration) { at = 0; stopSound(); startSound(); }
  paint(); requestAnimationFrame(tick);
}
// Plays by itself wherever the player is on screen, except while a city is being edited
function autoplay() {
  if (!held && !calm && !open && !busy && !document.hidden && (wide.matches || document.body.classList.contains('watching'))) play();
}
function play() {
  if (!recap || playing) return;
  playing = true; last = performance.now(); document.body.classList.add('playing'); $('tap').setAttribute('aria-label', 'Pause');
  requestAnimationFrame(tick);
  startSound();
}
function pause() { playing = false; stopSound(); document.body.classList.remove('playing'); $('tap').setAttribute('aria-label', 'Play'); }
let soundTimer;
const audible = () => playing && !muted && $('music').checked;
async function startSound() {
  if (!audible()) return;
  try {
    if (!ac) { ac = new AudioContext(); ac.onstatechange = () => { speaker(); if (ac.state === 'running') startSound(); }; }
    // Browsers keep a page silent until the first click or key; the music joins in then
    if (ac.state !== 'running') { ac.resume(); speaker(); return; }
    const mine = recap, music = tune || await score(recap);
    if (mine !== recap) return;
    tune = music;
    if (!audible() || node) return;
    node = ac.createBufferSource(); node.buffer = tune; node.connect(ac.destination); node.start(0, at);
  } catch (e) { console.warn('sound', e); }
}
const locked = () => !ac || ac.state !== 'running';
function speaker() {
  const on = !muted && !locked();
  $('sound').hidden = !$('music').checked; $('sound').setAttribute('aria-pressed', on); $('sound').title = on ? 'Mute' : 'Turn sound on';
}
for (const type of ['pointerup', 'keydown']) addEventListener(type, e => { if (!muted && locked() && !e.target.closest?.('#sound')) startSound(); }, true);
$('sound').onclick = () => {
  if (!muted && locked()) { if (!playing) { held = false; play(); } startSound(); return; }
  muted = !muted; try { localStorage.setItem('muted', muted ? '1' : '0'); } catch {}
  muted ? stopSound() : startSound(); speaker();
};
document.addEventListener('visibilitychange', () => document.hidden ? pause() : autoplay());
function stopSound() { clearTimeout(soundTimer); try { node?.stop(); } catch {} node = null; }
$('tap').onclick = () => { held = playing; playing ? pause() : play(); };
let scrubbing = false;
$('scrub').onchange = () => { if (scrubbing) play(); scrubbing = false; };
$('scrub').oninput = e => { scrubbing ||= playing; pause(); at = Math.min(e.target.value / 1000, .999) * recap.duration; paint(); };
$('music').onchange = e => { dropVideo(); frame(); speaker(); e.target.checked ? startSound() : stopSound(); };

function watch() {
  document.body.classList.add('watching'); $('story').inert = true; at = 0; held = false; paint(); play(); $('close').focus();
}
function unwatch() { if (!document.body.classList.contains('watching')) return; pause(); document.body.classList.remove('watching'); $('story').inert = false; $('watch').focus(); }
$('watch').onclick = watch; $('close').onclick = unwatch;
addEventListener('keydown', e => e.key === 'Escape' && unwatch());
wide.onchange = () => { document.body.classList.remove('watching'); $('story').inert = false; drawOverview(); paint(); wide.matches ? autoplay() : pause(); };

/* ---------- making and sharing the video ---------- */
let busy = false, video = null, stop = null;
const say = t => { $('say').textContent = t; };
function dropVideo() {
  stop?.abort();
  if (video) { URL.revokeObjectURL($('save').href); video = null; }
  $('done').hidden = true; say('');
}
$('make').onclick = async () => {
  if (story.cities.length > limit()) return say(`Your video can have ${limit()} cities. Unlock 5 more under your list, or remove some.`);
  pause(); say(''); busy = true; stop = new AbortController(); const mine = stop;
  $('make').hidden = $('link').hidden = true; $('progress').hidden = false; $('meter').value = 0; $('pct').textContent = 'Making your video';
  let lock; try { lock = await navigator.wakeLock?.request('screen'); } catch {}
  try {
    const { makeVideo } = await import('./export.js');
    const audio = $('music').checked ? (tune ||= await score(recap)) : null;
    const res = await makeVideo(recap, audio, p => { $('meter').value = p; $('pct').textContent = `Making your video: ${Math.round(p * 100)}%`; }, mine.signal);
    if (mine.signal.aborted) return;
    video = res.file; $('save').href = URL.createObjectURL(video); $('done').hidden = false;
    const canShare = !!navigator.canShare?.({ files: [video] });
    $('share').hidden = !canShare; $('save').classList.toggle('quiet', canShare);
    say(!res.instagramReady ? 'Your video is ready, but this browser can’t make the format Instagram needs. Open Hometowns in Chrome or Safari to get one that works there.'
      : (res.silent ? 'This browser couldn’t add the music, so the video is silent. ' : '')
        + (canShare ? 'Tap Share and pick Instagram, or save it and post it as a Reel or Story.' : 'Save it, then post it on Instagram as a Reel or Story.'));
    (canShare ? $('share') : $('save')).focus();
  } catch (e) {
    if (e.name !== 'AbortError') {
      console.error(e);
      say(e.message === 'unsupported' ? 'This browser can’t make videos. Open Hometowns in an up-to-date Chrome or Safari.' : 'The video stopped before it was finished. Close other tabs and try again.');
    }
  } finally { busy = false; lock?.release?.(); $('progress').hidden = true; frame(); }
};
$('cancel').onclick = () => { stop?.abort(); $('pct').textContent = 'Stopping'; };
$('share').onclick = async () => {
  try { await navigator.share({ files: [video] }); }
  catch (e) { if (e.name !== 'AbortError') say('Sharing didn’t open. Save the video and post it from Instagram.'); }
};
$('link').onclick = async () => {
  const url = location.href.split('#')[0] + '#s=' + pack(story);
  const photos = story.cities.some(c => c.blob) ? ' Photos aren’t included.' : '';
  try { await navigator.clipboard.writeText(url); say('Link copied. Anyone with it can see your cities, years and notes.' + photos); }
  catch { prompt('Copy this link to your story:', url); }
};

/* ---------- five more cities for $1 ---------- */
$('unlock').onclick = async () => {
  const b = $('unlock'); b.disabled = true; $('more-say').textContent = 'Opening the payment page';
  try {
    flush();
    const r = await fetch('api/checkout', { method: 'POST' }), j = await r.json().catch(() => ({}));
    if (j.url) return location.assign(j.url);
    $('more-say').textContent = r.status === 502 ? 'The payment page didn’t open. You haven’t been charged. Try again in a minute.' : 'Payments aren’t open yet. Your story is saved, so you can add more cities later.';
  } catch { $('more-say').textContent = 'You seem to be offline. Connect and try again.'; }
  b.disabled = false;
};
addEventListener('pageshow', () => { $('unlock').disabled = false; });

function confetti() {
  if (calm) return;
  const cv = el('canvas', { className: 'confetti' }), dpr = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight;
  cv.width = w * dpr; cv.height = h * dpr; document.body.append(cv);
  const c = cv.getContext('2d'), colors = ['#17348c', '#ffffff', '#f5c342', '#86cfc9', '#b9abe6', '#a5cc7f'], power = Math.sqrt(h) * 34;
  // two cannons, one from each lower corner
  const bits = Array.from({ length: w < 600 ? 140 : 240 }, (_, i) => {
    const left = i % 2, a = (left ? -1 : -2.14) + (Math.random() - .5) * .75, v = power * (.45 + Math.random() * .65);
    return { x: left ? -10 : w + 10, y: h * .92, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, spin: (Math.random() - .5) * 12, flip: 4 + Math.random() * 8, s: 8 + Math.random() * 9, wait: Math.random() * .35, color: colors[i % colors.length] };
  });
  let t0, before = 0;
  requestAnimationFrame(function fall(now) {
    t0 ??= now; const t = (now - t0) / 1000, dt = Math.min(.05, t - before); before = t;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h); c.globalAlpha = Math.min(1, Math.max(0, (4.2 - t) / .8));
    for (const b of bits) {
      if (t < b.wait) continue;
      b.vx *= 1 - 1.1 * dt; b.vy = b.vy * (1 - 1.1 * dt) + 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      c.save(); c.translate(b.x, b.y); c.rotate(b.r + b.spin * t); c.scale(1, Math.cos(b.flip * t));
      c.fillStyle = b.color; c.beginPath(); c.roundRect(-b.s, -b.s * .55, b.s * 2, b.s * 1.1, 3); c.fill(); c.restore();
    }
    t < 4.2 ? requestAnimationFrame(fall) : cv.remove();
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
    frame();
    if (id) {
      history.replaceState(null, '', location.pathname + location.hash);
      if (packs) { confetti(); $('q-help').textContent = `Thank you! You can now add up to ${limit()} cities.`; $('add').scrollIntoView({ block: 'center' }); }
      else { $('more').hidden || ($('more-say').textContent = 'That payment didn’t go through, so nothing was unlocked.'); }
    }
  } catch (e) {
    // the id stays in the address, so a reload tries again
    if (id) $($('more').hidden ? 'q-help' : 'more-say').textContent = 'Your payment couldn’t be checked just now. Reload this page in a minute to get your cities.';
  }
}

/* ---------- looks, title, start ---------- */
$('looks').append(...Object.entries(THEMES).map(([id, t]) => {
  const input = el('input', { type: 'radio', name: 'look', value: id, onchange: () => { story.theme = id; dropVideo(); save(); const was = at; rebuild(); at = was; paint(); autoplay(); } });
  input.setAttribute('aria-label', t.label);
  const i = el('i'); const [a, b, c] = [t.scenes[0][0], t.plate === '#ffffff' ? t.scenes[0][1] : t.plate, (t.scenes[1] || t.scenes[0])[0]];
  i.style.background = `linear-gradient(135deg, ${a} 0 38%, ${b} 38% 66%, ${c} 66%)`;
  return el('label', { title: t.label }, input, i);
}));
$('title').oninput = e => { story.title = e.target.value.trim(); at = .7; changed(); };
$('own').onclick = () => { history.replaceState(null, '', location.pathname); start(); scrollTo(0, 0); };
addEventListener('hashchange', () => start());
let resizing; addEventListener('resize', () => { cancelAnimationFrame(resizing); resizing = requestAnimationFrame(() => { drawOverview(); paint(); }); });

async function start() {
  pause(); dropVideo(); open = null; at = 0;
  const shared = location.hash.startsWith('#s=') ? unpack(location.hash.slice(3)) : null;
  visiting = !!shared;
  if (shared) story = shared;
  else {
    story = { title: '', theme: 'facades', cities: [] };
    try { story = await idb('readonly', s => s.get('story')) || story; } catch {}
    if (!THEMES[story.theme]) story.theme = 'facades';
    await Promise.all(story.cities.map(hydrate));
  }
  $('title').value = story.title;
  document.querySelector(`input[name=look][value=${story.theme}]`).checked = true;
  renderList(); rebuild(); frame(); speaker();
  if (calm && wide.matches && recap) { at = recap.duration - .5; paint(); at = 0; }
  autoplay();
}

try {
  await Promise.all([loadWorld(), fontsReady()]);
  ready = true;
} catch (e) { console.error(e); $('q-help').textContent = 'The map didn’t load. Check your connection and reload the page.'; }
await start();
checkPacks();
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});

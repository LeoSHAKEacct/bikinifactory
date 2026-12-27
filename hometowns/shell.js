// What makes the phone app an app and not the website: the opening film, the sign-in screen, the bar with three tabs, and the sheets.
// Only loaded inside the app. The story, the video and the account are the website's own code (app.js)
import * as phone from './native.js';
import { tr } from './lang.js';
import * as account from './account.js';
import { fontsReady } from './recap.js';

const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const dom = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content; };
const kept = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const icon = d => `<svg viewBox="0 0 28 28" aria-hidden="true">${d}</svg>`;
const PIN = icon('<path d="M14 2.500c-5 0-8.700 3.700-8.700 8.500 0 6 8.700 14.500 8.700 14.500s8.700-8.500 8.700-14.500c0-4.800-3.700-8.500-8.700-8.500Z"/><circle class="hole" cx="14" cy="11" r="3.300"/>');
const PLAY = icon('<rect x="5.500" y="2.500" width="17" height="23" rx="4"/><path class="hole" d="m11.300 9 7 5-7 5Z"/>');
const FACE = icon('<circle cx="14" cy="9" r="5.800"/><path d="M3.500 25.500c.6-5.800 4.900-8.700 10.500-8.700s9.900 2.900 10.500 8.700Z"/>');
const faces = ['lisbon', 'montreal', 'seoul'].map(p => `<img src="demo/${p}.jpg" alt="">`).join('');

/* ---------- the screens, before the page is translated ---------- */
document.head.append(dom('<link rel="stylesheet" href="shell.css">'));
$('story').querySelector('.map').after(dom(`<section id="empty">
  <div class="fan" aria-hidden="true">${faces}</div>
  <h1>Where have you lived?</h1>
  <button class="btn" id="find" type="button">Find my cities in my photos</button>
  <button class="plain" id="by-hand" type="button">Add a city myself</button>
  <p>We only read where and when they were taken, and if there’s a face. It happens on this phone.</p></section>`));
$('named').prepend(dom('<button type="button" id="plus" aria-label="Add a city"><svg viewBox="0 0 28 28" aria-hidden="true"><path d="M14 5v18M5 14h18"/></svg></button>'));
document.querySelector('.swipe-tip').after(dom('<button class="plain" id="find-more" type="button">Find more in my photos</button>'));
$('player').append(dom('<div id="make-yours"><button class="btn" type="button">Make mine</button></div>'));
for (const id of ['add', 'fill']) $(id).prepend(dom(`<div class="grab"><i></i><button type="button" class="shut" aria-label="Close">✕</button></div>`));
$('found-no').textContent = 'Not now';
$('add').append(dom('<button class="plain" id="use-timeline" type="button">Use my Google Maps Timeline</button>'));
$('fill').append(dom('<button class="btn" id="to-settings" type="button" hidden>Open settings</button>'));
$('found').before(dom('<p id="choosing" role="status" hidden>Choosing your best photos</p>'));
document.querySelector('.page').append(dom(`<main id="me">
  <h1 id="me-title">You</h1>
  <div id="me-in"><b id="me-letter" aria-hidden="true"></b><div><strong id="me-name"></strong><span id="me-mail"></span></div></div>
  <div id="me-out"><div class="fan" aria-hidden="true">${faces}</div><h1>Keep your story</h1><p>Sign in, and your cities and photos are saved for you.</p>
    <button class="btn apple" type="button" data-in="apple">${$('apple').innerHTML}</button><button class="btn google" type="button" data-in="google">${$('google').innerHTML}</button></div>
  <ul id="me-sum"><li><b></b><span></span></li><li><b></b><span></span></li><li><b></b><span></span></li></ul>
  <ul class="list"><li id="me-lang"><span>Language</span></li>
    <li><button type="button" id="me-restore">Restore purchases</button></li>
    <li><a href="mailto:contact@shakeapp.today">Help</a></li>
    <li><a href="https://hoptowns.com/terms" data-doc="terms" target="_blank">Terms</a></li>
    <li><a href="https://hoptowns.com/privacy" data-doc="privacy" target="_blank">Privacy</a></li></ul>
  <ul class="list" id="me-leave"><li><button type="button" id="me-sign-out">Sign out</button></li><li><button type="button" id="me-erase">Delete my account</button></li></ul>
  <p id="me-say" class="help" role="status"></p></main>`));
$('me-lang').append(document.querySelector('.lang')); $('me').append(document.querySelector('.fine'));
document.body.append(dom(`<nav id="tabs" aria-label="Hoptowns">
  <button type="button" data-go="cities">${PIN}<span>Cities</span></button><button type="button" data-go="video">${PLAY}<span>Video</span></button><button type="button" data-go="me">${FACE}<span>You</span></button></nav>
  <div id="hello" hidden><div class="scene"><canvas aria-hidden="true"></canvas><div class="fan" aria-hidden="true">${faces}</div><div class="bars" aria-hidden="true"><i><b></b></i><i><b></b></i><i><b></b></i></div></div>
    <div class="words" id="hello-film"><h1 aria-live="polite"></h1><button class="btn" type="button" id="hello-go">Get started</button></div>
    <div class="words" id="hello-in"><h1>Keep your story</h1><p>Sign in, and your cities and photos are saved for you.</p>
      <button class="btn apple" type="button" data-in="apple">${$('apple').innerHTML}</button><button class="btn google" type="button" data-in="google">${$('google').innerHTML}</button>
      <button class="plain" type="button" id="hello-later">Not now</button><p id="hello-say" role="status"></p>
      <p class="small">By signing in you agree to the <a href="https://hoptowns.com/terms" data-doc="terms" target="_blank">terms</a>.</p></div></div>`));

/* ---------- tabs ---------- */
let does, was = '', tab = 'cities';
const set = t => { if (tab !== t) document.body.classList.add('turned'); document.body.dataset.tab = tab = t; for (const b of document.querySelectorAll('#tabs button')) b.dataset.go === t ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); };
set('cities');
export const at = () => tab;
export function connect(actions) { does = actions; }
for (const b of document.querySelectorAll('#tabs button')) b.onclick = () => { phone.touch(); const t = b.dataset.go; if (t === tab) return scrollTo({ top: 0, behavior: 'smooth' }); set(t); shutAdd(); does.open(t); scrollTo(0, 0); };
// app.js says which part of the story is on; the tab follows
export function show(stage, sums) {
  if (stage !== was) { if (tab !== 'me') set(stage === 'final' ? 'video' : stage === 'landing' && tab === 'video' && was === 'landing' ? 'video' : 'cities'); was = stage; }
  const u = account.user();
  $('me-title').hidden = $('me-in').hidden = $('me-leave').hidden = !u; $('me-out').hidden = !!u;
  if (u) { $('me-name').textContent = u.name || tr('Account'); $('me-mail').textContent = u.email; $('me-letter').textContent = (u.name || u.email || '?')[0].toUpperCase(); }
  $('me-sum').hidden = !sums; if (sums) [...$('me-sum').children].forEach((li, i) => { li.firstChild.textContent = sums[i][0]; li.lastChild.textContent = sums[i][1]; });
}
$('make-yours').firstElementChild.onclick = () => { set('cities'); does.open('cities'); };

/* ---------- sheets: they slide up, and go away with ✕, a pull down or a tap beside them ---------- */
// The keyboard comes once the sheet stands still: while it moves, an iPhone pushes the whole page up to reach the field
const openAdd = () => { document.body.classList.add('adding'); $('add').scrollTop = 0; setTimeout(() => document.body.classList.contains('adding') && $('q').focus({ preventScroll: true }), calm ? 0 : 320); };
// If the phone moves the page for its keyboard all the same, the sheet moves back into view; --keys is the keyboard's height
const seen = window.visualViewport, follow = () => { const s = $('add').style; s.setProperty('--pan', Math.max(0, seen.offsetTop) + 'px'); s.setProperty('--keys', Math.max(0, innerHeight - seen.height) + 'px'); };
if (seen) seen.onresize = seen.onscroll = follow;
export const shutAdd = () => { document.body.classList.remove('adding'); $('q').blur(); if ($('q').value) { $('q').value = ''; $('q').dispatchEvent(new Event('input', { bubbles: true })); } };
const shutFill = () => { $('fill').hidden = true; $('to-settings').hidden = true; does.settled(); };
$('plus').onclick = $('by-hand').onclick = () => { phone.touch(); openAdd(); };
$('find').onclick = $('find-more').onclick = () => { phone.touch(); $('fill').hidden = true; $('fill-open').click(); };
$('use-timeline').onclick = () => { shutAdd(); $('fill-say').textContent = ''; $('fill-ways').hidden = false; $('fill-found').hidden = true; $('fill').hidden = false; };
$('found-no').addEventListener('click', shutFill);
$('to-settings').onclick = () => phone.settings();
export const denied = () => { $('to-settings').hidden = false; $('fill-ways').hidden = true; };
export const choosing = on => { $('choosing').hidden = !on; };
export function sheet(box, shut) {
  const grab = box.querySelector('.grab'); let y0 = null, dy = 0;
  grab.querySelector('.shut').onclick = shut;
  grab.onpointerdown = e => { if (e.target.closest('.shut')) return; y0 = e.clientY; dy = 0; grab.setPointerCapture(e.pointerId); box.style.transition = 'none'; };
  grab.onpointermove = e => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); box.style.translate = `0 ${dy}px`; };
  grab.onpointerup = grab.onpointercancel = () => { if (y0 === null) return; y0 = null; box.style.transition = box.style.translate = ''; if (dy > 90) shut(); };
}
sheet($('add'), shutAdd); sheet($('fill'), shutFill);
document.addEventListener('click', e => { if (e.target !== document.body && e.target !== document.documentElement) return; shutAdd(); document.querySelector('.edit .shut')?.click(); });

/* ---------- you ---------- */
export const say = t => { $('me-say').textContent = $('hello-say').textContent = t; };
$('me-restore').onclick = () => { phone.touch(); does.restore(); };
$('me-sign-out').onclick = () => $('sign-out').click();
$('me-erase').onclick = () => $('erase').click();
for (const b of document.querySelectorAll('[data-in]')) b.onclick = () => { say(''); $(b.dataset.in).click(); };

/* ---------- the first time: the film, then signing in, then the app ---------- */
const WORDS = ['Your photos know where you’ve lived', 'We find your cities, and your best photo in each', 'You get a video to share'];
let leave = () => {};
const bye = () => { kept.set('hello', '1'); $('hello').classList.add('gone'); setTimeout(() => { $('hello').hidden = true; leave(); }, calm ? 0 : 320); };
$('hello-later').onclick = () => { phone.touch(); bye(); };
// Signed out: the same screen, with a goodbye on it, and an empty app behind it
export function out() {
  const box = $('hello'), words = $('hello-in');
  words.querySelector('h1').textContent = tr('See you soon'); words.querySelector('p').textContent = tr('Your cities are safe. Sign in to get them back.');
  say(''); shutAdd(); $('fill').hidden = true; set('cities'); box.classList.remove('gone'); box.dataset.step = 'in'; box.hidden = false;
}
// Resolves once they are in the app. `dressed` gives the example story with its photos
export async function hello(dressed) {
  if (account.user() || /[#&](id_token|error)=/.test(location.hash)) kept.set('hello', '1'); // signed in, or just back from Google
  if (kept.get('hello')) return;
  const gone = new Promise(r => { leave = r; }), box = $('hello'), cv = box.querySelector('canvas'), ctx = cv.getContext('2d', { alpha: false }), title = box.querySelector('h1'), bars = box.querySelectorAll('.bars b');
  let on = true, t = 0, last = 0, scene = -1;
  const signIn = () => { if (!on) return; on = false; box.dataset.step = 'in'; };
  $('hello-go').onclick = () => { phone.touch(); signIn(); };
  box.dataset.step = 'film'; box.hidden = false;
  // Every headline gets the height of the longest, so the film doesn't change size
  title.style.minHeight = Math.max(...WORDS.map(w => { title.textContent = tr(w); return title.offsetHeight; })) + 'px'; title.textContent = tr(WORDS[0]);
  try {
    const [{ make, SCENES, LONG }, story] = await Promise.all([import('./film.js'), dressed(), fontsReady()]), film = make(story);
    const r = cv.getBoundingClientRect(), k = Math.min(phone.platform === 'ios' ? 2 : 1.5, devicePixelRatio || 1); cv.width = r.width * k; cv.height = r.height * k; const u = cv.width / 1080;
    // A tap on the right goes on, a tap on the left goes back, as in the stories people know
    cv.onclick = e => { const starts = SCENES.map((_, i) => SCENES.slice(0, i).reduce((a, b) => a + b, 0)), i = scene + (e.clientX > innerWidth / 3 ? 1 : -1); i >= SCENES.length ? signIn() : t = starts[Math.max(0, i)]; };
    const frame = now => {
      if (!on) return;
      t += last ? Math.min(.3, (now - last) / 1000) : 0; last = now;
      if (t >= LONG) return signIn();
      let i = 0, before = 0; while (t >= before + SCENES[i]) before += SCENES[i++];
      if (i !== scene) { scene = i; title.textContent = tr(WORDS[i]); }
      bars.forEach((b, j) => { b.style.transform = `scaleX(${j < i ? 1 : j > i ? 0 : (t - before) / SCENES[i]})`; });
      ctx.setTransform(u, 0, 0, u, 0, 0); film.draw(ctx, cv.height / u, calm ? before + SCENES[i] * .9 : t); requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  } catch (e) { console.warn(e); signIn(); } // no film is no reason to stay out
  return gone;
}

// Draws the recap. Every frame is a pure function of time, so the preview and the exported video match.
import { world, px, py, km, country } from './geo.js';
import { locale, tr, place } from './lang.js';

export const W = 1080, H = 1920, FPS = 30, MAX_CITIES = 100;
const COBALT = '#17348c', WHITE = '#ffffff';
const SIGN = '"Sofia Sans Extra Condensed Variable", "Arial Narrow", sans-serif';
const TEXT = '"Sofia Sans Variable", system-ui, sans-serif';

// Blue and dark green, like road signs. Each scene is a [sea, land] pair, one per city in turn.
export const THEME = { scenes: [['#eef3fb', '#2f5cc0'], ['#eef3fb', '#17664c']],
  border: '#8fabe6', dot: '#cfdcf7', plate: '#ffffff', onPlate: COBALT, tag: '#f5c342', onTag: COBALT, trail: '#f5a51d' };

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const out = t => 1 - Math.pow(1 - clamp(t), 3);
const pop = t => { t = clamp(t); return t === 0 ? 0 : 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2); };
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');

// Smooth zoom and pan (van Wijk & Nuij). f: share of the ground distance covered.
function flight(a, b) {
  const rho = 1.25, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
  if (d < 1e-6) { const S = Math.log(b.w / a.w); return s => ({ x: a.x, y: a.y, w: a.w * Math.exp(s * S), f: s }); }
  const r2 = rho * rho, g = (e, w) => { const v = (b.w ** 2 - a.w ** 2 + e * r2 * r2 * d * d) / (2 * w * r2 * d); return Math.log(Math.sqrt(v * v + 1) - v); };
  const r0 = g(1, a.w), r1 = g(-1, b.w), S = (r1 - r0) / rho;
  return s => {
    const k = rho * s * S + r0, f = a.w / (r2 * d) * (Math.cosh(r0) * Math.tanh(k) - Math.sinh(r0));
    return { x: a.x + f * dx, y: a.y + f * dy, w: a.w * Math.cosh(r0) / Math.cosh(k), f };
  };
}

// Places in order, unwrapped so a Tokyo to Los Angeles move crosses the Pacific.
export function layout(cities) {
  let prev = null;
  return cities.map(c => {
    let x = px(c.lon); const y = py(c.lat);
    if (prev) x += Math.round(prev.x - x);
    return prev = { ...c, name: place(c), x, y };
  });
}

export function stats(cities) {
  const id = c => c.name + c.cc + c.lat.toFixed(1);
  return {
    cities: new Set(cities.map(id)).size,
    countries: new Set(cities.map(c => c.cc)).size,
    km: Math.round(cities.slice(1).reduce((s, c, i) => s + km(cities[i], c), 0)),
  };
}
export const years = c => c.from ? (c.now ? tr('{0}–now', c.from) : c.to && c.to !== c.from ? `${c.from}–${c.to}` : `${c.from}`) : c.to ? tr('until {0}', c.to) : c.now ? tr('home now') : '';

// Camera that fits every place inside rect of a vw × vh view
export function fit(pts, vw, vh, rect, minW = .03) {
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const w = Math.max(minW, (x1 - x0) * vw / rect.w, (y1 - y0) * vw / rect.h);
  return { w, x: (x0 + x1) / 2 + (vw / 2 - rect.x - rect.w / 2) / vw * w, y: (y0 + y1) / 2 + (vh / 2 - rect.y - rect.h / 2) / vw * w };
}

export function drawMap(ctx, cam, vw, vh, [sea, land], th, u = 1) {
  const s = vw / cam.w;
  ctx.fillStyle = sea; ctx.fillRect(0, 0, vw, vh);
  const x0 = cam.x - cam.w / 2, x1 = cam.x + cam.w / 2, y0 = cam.y - vh / 2 / s, y1 = cam.y + vh / 2 / s;
  const n = Math.min(world.dots.length / 2, Math.round(1100 / cam.w)), r = u * clamp(1.6 / Math.sqrt(cam.w), 2.6, 6);
  for (let k = Math.floor(x0); k <= Math.floor(x1); k++) {
    ctx.save();
    ctx.translate(vw / 2 + (k - cam.x) * s, vh / 2 - cam.y * s);
    ctx.scale(s / world.q, s / world.q);
    ctx.fillStyle = land; ctx.fill(world.land);
    ctx.strokeStyle = th.border; ctx.lineWidth = 2 * u * world.q / s; ctx.lineJoin = 'round'; ctx.globalAlpha = .75;
    ctx.stroke(world.borders);
    ctx.restore();
    // every dot is a real town
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x = world.dots[i * 2] + k, y = world.dots[i * 2 + 1];
      if (x > x0 && x < x1 && y > y0 && y < y1) ctx.rect(vw / 2 + (x - cam.x) * s - r / 2, vh / 2 + (y - cam.y) * s - r / 2, r, r);
    }
    ctx.globalAlpha = .3; ctx.fillStyle = th.dot; ctx.fill(); ctx.globalAlpha = 1;
  }
}

const curve = (a, b, t) => {
  const dx = b.x - a.x, dy = b.y - a.y, bend = dx >= 0 ? .2 : -.2;
  const cx = (a.x + b.x) / 2 + dy * bend, cy = (a.y + b.y) / 2 - dx * bend, m = 1 - t;
  return [m * m * a.x + 2 * m * t * cx + t * t * b.x, m * m * a.y + 2 * m * t * cy + t * t * b.y];
};
function trail(ctx, P, a, b, upto, th, width, alpha = 1) {
  if (upto <= 0) return;
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) { const [x, y] = P(...curve(a, b, i / 40 * upto)); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  ctx.strokeStyle = th.trail; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalAlpha = alpha;
  ctx.stroke(); ctx.globalAlpha = 1;
}
export function pin(ctx, x, y, r, th) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = th.tag; ctx.fill();
  ctx.lineWidth = r * .55; ctx.strokeStyle = th.trail; ctx.stroke();
}

function wrap(ctx, text, max, lines) {
  const res = []; let cur = '';
  for (const w of text.split(/\s+/)) {
    const t = cur ? cur + ' ' + w : w;
    if (cur && ctx.measureText(t).width > max) { res.push(cur); cur = w; } else cur = t;
  }
  res.push(cur);
  if (res.length > lines) { res.length = lines; res[lines - 1] = res[lines - 1].replace(/\W*$/, '') + '…'; }
  return res;
}

// An enamel street plate: colour field, inset line, two screws. Returns its height.
function plate(ctx, { cx, top, text, over, overSize = .3, size, max, bg, fg, scale = 1, tilt = 0, lines = 2, weight = 800, measure }) {
  const font = s => { ctx.font = `${weight} ${s}px ${SIGN}`; };
  text = text.toLocaleUpperCase();
  const full = size, broad = () => Math.max(...rows.map(r => ctx.measureText(r).width));
  let rows;
  const flow = () => { font(size); rows = wrap(ctx, text, max, 99); return rows.length > lines || broad() > max; };
  while (flow() && size > full * .36) size *= .94;
  if (rows.length > lines) rows = wrap(ctx, text, max, lines);
  if (rows.length > 1) { // even out the lines
    let lo = max / 2, hi = max;
    while (hi - lo > 4) { const mid = (lo + hi) / 2, r = wrap(ctx, text, mid, 9); r.length <= rows.length && r.every(l => ctx.measureText(l).width <= mid) ? hi = mid : lo = mid; }
    if (hi < max) rows = wrap(ctx, text, hi, 9);
  }
  let wide = broad();
  if (wide > max) { size *= max / wide; font(size); wide = max; }
  const os = over ? full * overSize : 0, padX = size * .55, padY = size * .27, lh = size * .9;
  if (over) { ctx.font = `600 ${os}px ${SIGN}`; wide = Math.max(wide, Math.min(max, ctx.measureText(over).width)); }
  const w = wide + padX * 2, h = rows.length * lh + (over ? os * 1.15 : 0) + padY * 2;
  if (measure) return { w, h };
  if (scale <= 0) return h;
  ctx.save();
  ctx.translate(cx, top + h / 2); ctx.rotate(tilt); ctx.scale(scale, scale); ctx.translate(-w / 2, -h / 2);
  const r = Math.min(size * .22, 34), i = Math.max(3, size * .075);
  ctx.fillStyle = 'rgba(12,20,60,.2)'; ctx.beginPath(); ctx.roundRect(0, size * .07, w, h, r); ctx.fill();
  ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(0, 0, w, h, r); ctx.fill();
  ctx.strokeStyle = fg; ctx.lineWidth = Math.max(1.5, size * .032); ctx.beginPath(); ctx.roundRect(i, i, w - 2 * i, h - 2 * i, r * .7); ctx.stroke();
  ctx.fillStyle = fg;
  for (const x of [i * 3, w - i * 3]) { ctx.beginPath(); ctx.arc(x, h / 2, size * .035, 0, 7); ctx.fill(); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  let y = padY;
  if (over) { ctx.font = `600 ${os}px ${SIGN}`; ctx.fillText(over, w / 2, y + os * .85, max); y += os * 1.15; }
  font(size);
  rows.forEach((t, k) => ctx.fillText(t, w / 2, y + lh * (k + .84)));
  ctx.restore();
  return h;
}

// The person's own words on a white card, centred. Returns its height
function noteBox(ctx, text, top, measure) {
  ctx.font = `650 46px ${TEXT}`;
  const rows = wrap(ctx, text, 720, 3), w = Math.max(...rows.map(r => ctx.measureText(r).width)) + 72, h = rows.length * 58 + 44;
  if (measure) return h;
  ctx.fillStyle = WHITE; ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, top, w, h, 24); ctx.fill();
  ctx.fillStyle = COBALT; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  rows.forEach((r, i) => ctx.fillText(r, W / 2, top + 22 + 58 * i + 43));
  return h;
}

// Two photos: two polaroids side by side, leaning on each other. They stand on `foot`
function polaroids(ctx, p, cx, foot, size = 1, a = 9) {
  [[p.photo, -236, -.075, 10], [p.two.photo, 236, .06, -8]].forEach(([m, dx, tilt, dy], i) => {
    const k = pop((a - .15 - i * .28) / .5); if (k <= 0) return;
    const w = 476, h = 570, edge = 26, I = w - 2 * edge, f = I * (1 + .05 * clamp(a / 5)) / Math.min(m.width, m.height);
    ctx.save(); ctx.translate(cx + dx * size, foot - (h / 2 + 14 + dy) * size); ctx.rotate(tilt * k); ctx.scale(k * size, k * size);
    ctx.fillStyle = 'rgba(12,20,60,.2)'; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2 + 12, w, h, 12); ctx.fill();
    ctx.fillStyle = WHITE; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 12); ctx.fill();
    ctx.beginPath(); ctx.rect(-I / 2, -h / 2 + edge, I, I); ctx.clip();
    ctx.drawImage(m, -m.width * f / 2, -h / 2 + edge + I / 2 - m.height * f / 2, m.width * f, m.height * f);
    ctx.restore();
  });
}

// Pins with name plates, skipping a name rather than letting two collide
export function drawPlaces(ctx, pts, P, th, u, bounds, reveal = () => 1, size = 46) {
  const seen = new Set(), taken = pts.map(p => { const [x, y] = P(p.x, p.y); return [x - 12 * u, y - 12 * u, x + 12 * u, y + 12 * u]; });
  const todo = [];
  pts.forEach((p, i) => {
    const id = p.name + p.cc; if (seen.has(id)) return; seen.add(id);
    const a = reveal(i), [x, y] = P(p.x, p.y);
    pin(ctx, x, y, 11 * u * out(a), th);
    todo.push([p, x, y, a]);
  });
  for (const [p, x, y, a] of todo) {
    const o = { text: p.name, size: size * u, max: 380 * u, bg: th.plate, fg: th.onPlate, lines: 1 };
    const { w, h } = plate(ctx, { ...o, measure: true }), g = 22 * u;
    // a name must sit closer to its own pin than to anyone else's
    const gap = (q, cx, t) => Math.hypot(Math.max(0, Math.abs(q[1] - cx) - w / 2), Math.max(0, Math.abs(q[2] - t - h / 2) - h / 2));
    const spot = [[x, y - g - h], [x, y + g], [x + g + w / 2, y - h / 2], [x - g - w / 2, y - h / 2], [x + g + w / 2, y - g - h], [x - g - w / 2, y - g - h], [x + g + w / 2, y + g], [x - g - w / 2, y + g]]
      .find(([cx, t]) => !todo.some(q => q[0] !== p && gap(q, cx, t) < gap([p, x, y], cx, t)) && cx - w / 2 > bounds[0] && cx + w / 2 < bounds[2] && t > bounds[1] && t + h < bounds[3]
        && !taken.some(b => cx - w / 2 < b[2] && cx + w / 2 > b[0] && t < b[3] && t + h > b[1]));
    if (!spot) continue;
    taken.push([spot[0] - w / 2, spot[1], spot[0] + w / 2, spot[1] + h]);
    plate(ctx, { ...o, cx: spot[0], top: spot[1], scale: pop(a) });
  }
}
export function drawTrails(ctx, pts, P, th, u) {
  for (let i = 1; i < pts.length; i++) trail(ctx, P, pts[i - 1], pts[i], 1, th, 5 * u, .85);
}

export function build(story) {
  const th = THEME, pts = layout(story.cities.slice(0, MAX_CITIES)), n = pts.length;
  const title = story.title || tr('Everywhere I’ve lived'), st = stats(pts);
  const INTRO = 2, OUTRO = 4.6;
  // Aim for a minute, so long lives move faster, but never too fast to read (100 cities is just under Instagram's 3)
  let flyT = 1.6, holds = pts.map(p => 1.8 + (p.photo ? .7 : 0) + (p.two?.photo ? .6 : 0) + (p.note ? Math.min(1.8, .4 + p.note.length / 45) : 0));
  const total = holds.reduce((a, b) => a + b, 0) + n * flyT, room = Math.max(59 - INTRO - OUTRO, n * 1.7);
  if (total > room) { const k = room / total; flyT *= k; holds = holds.map(h => h * k); }

  const cams = pts.map((p, i) => {
    const near = [pts[i - 1], pts[i + 1]].filter(Boolean).map(q => Math.hypot(q.x - p.x, q.y - p.y)).filter(d => d > .0005);
    const w = clamp(Math.min(...near, 1) * 1.6, .014, .05), pinY = p.photo ? 950 : 800;
    return { w, x: p.x, y: p.y + (H / 2 - pinY) / W * w, pinY };
  });
  const first = cams[0] || { x: .5, y: .4 };
  const start = { x: first.x - .06, y: .42, w: .8 };
  const end = n ? fit(pts, W, H, { x: 190, y: 640, w: 700, h: 560 }) : start;
  let t = INTRO;
  const scenes = pts.map((p, i) => {
    const s = { p, t0: t, t1: t + flyT, path: flight(i ? cams[i - 1] : start, cams[i]) };
    t = s.t2 = s.t1 + holds[i];
    return s;
  });
  const zoomOut = n ? flight(cams[n - 1], end) : null, outAt = t, duration = t + OUTRO;
  const wall = i => th.scenes[i % th.scenes.length];
  const blend = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k)];

  function draw(ctx, now) {
    now = clamp(now, 0, duration - 1e-3);
    let cam = start, colors = wall(0), cur = -1, go = 0;
    if (now >= outAt && n) {
      const k = ease(clamp((now - outAt) / 1.7));
      cam = zoomOut(k); colors = blend(wall(n), wall(0), k); cur = n; // the last map is always blue
    } else if (now >= INTRO) {
      cur = scenes.findIndex(s => now < s.t2);
      const s = scenes[cur], k = ease(clamp((now - s.t0) / (s.t1 - s.t0)));
      cam = s.path(k); go = cam.f; colors = blend(wall(cur), wall(cur + 1), k);
      cam = { ...cam, w: cam.w * (1 - .05 * clamp((now - s.t1) / 4)) };
      if (now > s.t1) { const c = cams[cur]; cam.y = pts[cur].y + (H / 2 - c.pinY) / W * cam.w; }
    } else cam = { ...start, x: start.x + .012 * now };
    drawMap(ctx, cam, W, H, colors, th);
    const s = W / cam.w, P = (x, y) => [W / 2 + (x - cam.x) * s, H / 2 + (y - cam.y) * s];

    if (cur < 0) {
      const a = (now - .1) / .5, off = clamp((now - INTRO + .3) / .3);
      const o = { cx: W / 2, text: title, size: 190, max: 780, lines: 4, bg: th.plate, fg: th.onPlate };
      const { h } = plate(ctx, { ...o, measure: true });
      ctx.globalAlpha = 1 - off;
      plate(ctx, { ...o, top: 860 - h / 2 - off * 90, scale: pop(a), tilt: -.05 * (1 - out(a)) });
      ctx.globalAlpha = 1;
      return;
    }
    for (let i = 1; i < n && i <= cur; i++) trail(ctx, P, pts[i - 1], pts[i], i < cur ? 1 : go, th, cur === n ? 7 : 10, i < cur && cur < n ? .4 : 1);

    if (cur < n) {
      const { p, t0, t1, t2 } = scenes[cur];
      for (let i = 0; i < cur; i++) pin(ctx, ...P(pts[i].x, pts[i].y), 12, th);
      if (now < t1) {
        if (cur) {
          if (go > 0) { const [x, y] = P(...curve(pts[cur - 1], p, go)); pin(ctx, x, y, 17, th); }
          const fade = 1 - clamp((now - t0) / .25);
          if (fade > 0) card(ctx, pts[cur - 1], 9, fade, P);
        }
        return;
      }
      const [x, y] = P(p.x, p.y), a = now - t1, ring = clamp(a / .9);
      if (ring < 1) { ctx.beginPath(); ctx.arc(x, y, 20 + 130 * out(ring), 0, 7); ctx.strokeStyle = th.trail; ctx.lineWidth = 10 * (1 - ring); ctx.stroke(); }
      pin(ctx, x, y, 17 + 6 * Math.sin(clamp(a / .3) * Math.PI), th);
      card(ctx, p, a, 1, P, t2 - t1);
      return;
    }
    const a = now - outAt - 1.2;
    drawPlaces(ctx, pts, P, th, 1, [50, 560, W - 50, 1270], i => clamp((a - i * Math.min(.12, 1 / n)) / .35), 58);
    const o = { cx: W / 2, text: title, size: 120, max: 800, lines: 2, bg: th.plate, fg: th.onPlate };
    plate(ctx, { ...o, top: 290, scale: pop(a / .45) });
    const figures = [[st.cities, tr(st.cities === 1 ? 'city' : 'cities')], [st.countries, tr(st.countries === 1 ? 'country' : 'countries')]];
    if (st.km > 0) figures.push([st.km.toLocaleString(locale()), tr('km moved')]);
    const tags = figures.map(([v, l]) => ({ text: String(v), over: l, overSize: .42, size: 116, max: 330, bg: th.tag, fg: th.onTag, lines: 1 }));
    const ws = tags.map(g => plate(ctx, { ...g, measure: true }).w), sum = ws.reduce((x, y) => x + y, 0) + 26 * (ws.length - 1);
    let x = W / 2 - sum / 2;
    tags.forEach((g, i) => { plate(ctx, { ...g, cx: x + ws[i] / 2, top: 1310, scale: pop((a - .5 - i * .15) / .45) }); x += ws[i] + 26; });
    ctx.globalAlpha = clamp((a - 1.2) / .4);
    plate(ctx, { cx: W / 2, top: 1548, text: tr('made with Hoptowns'), size: 44, max: 600, bg: th.plate, fg: th.onPlate, weight: 700 });
    ctx.globalAlpha = 1;
  }

  // Photo above the pin; plate, years and note below it
  function card(ctx, p, a, alpha, P) {
    const [px, py] = P(p.x, p.y);
    const pinY = py;
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(px - W / 2, 0);
    if (p.photo && p.two?.photo) polaroids(ctx, p, W / 2, pinY - 70, 1, a);
    else if (p.photo) {
      const k = pop((a - .15) / .5), S = 600, y = pinY - 76 - S / 2;
      if (k > 0) {
        ctx.save(); ctx.translate(W / 2, y); ctx.rotate(-.025 * k); ctx.scale(k, k);
        ctx.fillStyle = 'rgba(12,20,60,.2)'; ctx.beginPath(); ctx.roundRect(-S / 2, -S / 2 + 12, S, S, 30); ctx.fill();
        ctx.fillStyle = WHITE; ctx.beginPath(); ctx.roundRect(-S / 2, -S / 2, S, S, 30); ctx.fill();
        const I = S - 32; ctx.beginPath(); ctx.roundRect(-I / 2, -I / 2, I, I, 18); ctx.clip();
        const m = p.photo, z = 1 + .05 * clamp(a / 5), f = I * z / Math.min(m.width, m.height);
        ctx.drawImage(m, -m.width * f / 2, -m.height * f / 2, m.width * f, m.height * f);
        ctx.restore();
      }
    }
    const o = { cx: W / 2, text: p.name, over: country(p.cc), size: p.photo ? 170 : 200, max: 760, lines: p.photo ? 1 : 2, bg: th.plate, fg: th.onPlate };
    let y = pinY + 52;
    y += plate(ctx, { ...o, top: y, scale: pop(a / .5), tilt: .06 * Math.sin(a * 11) * Math.exp(-a * 4.5) });
    const yr = years(p);
    if (yr) y += plate(ctx, { cx: W / 2, top: y - 16, text: yr, size: 92, max: 500, bg: th.tag, fg: th.onTag, scale: pop((a - .25) / .45) }) - 16;
    if (p.note) {
      const k = out((a - .5) / .45);
      ctx.globalAlpha = alpha * k; ctx.translate(0, 24 * (1 - k));
      noteBox(ctx, p.note, y + 26);
    }
    ctx.restore();
  }
  return { duration, draw, legs: scenes.map(s => [s.t0, s.t1, s.t2]), arrivals: scenes.map(s => s.t1), holdAt: i => scenes[i] ? Math.min(scenes[i].t2 - .05, scenes[i].t1 + 1.3) : 0, outAt };
}

// The picture networks show next to a shared link, 1200 × 630
export function shareCard(ctx, story) {
  const w = 1200, h = 630, th = THEME, pts = layout(story.cities), cam = fit(pts, w, h, { x: 110, y: 230, w: w - 220, h: h - 330 }, .12), s = w / cam.w;
  const P = (x, y) => [w / 2 + (x - cam.x) * s, h / 2 + (y - cam.y) * s];
  drawMap(ctx, cam, w, h, th.scenes[0], th, .7);
  drawTrails(ctx, pts, P, th, 1);
  drawPlaces(ctx, pts, P, th, .8, [16, 190, w - 16, h - 90]);
  plate(ctx, { cx: w / 2, top: 34, text: story.title || tr('Everywhere I’ve lived'), size: 104, max: 960, lines: 1, bg: th.plate, fg: th.onPlate });
  plate(ctx, { cx: w / 2, top: h - 78, text: 'hoptowns.com', size: 42, max: 500, lines: 1, bg: th.tag, fg: th.onTag, weight: 700 });
}

// A carousel: the whole map first, then one picture per city, 4:5 as Instagram shows them.
// Past `max`, cities with a photo go first. Returns functions that draw on a 1080 × 1350 canvas
export const SLIDE_H = 1350;
export function slides(story, max) {
  const th = THEME, h = SLIDE_H, pts = layout(story.cities.slice(0, MAX_CITIES)), st = stats(pts);
  const seen = new Set([...pts].sort((a, b) => !!b.photo - !!a.photo).slice(0, max - 1));
  const at = cam => { const s = W / cam.w; return (x, y) => [W / 2 + (x - cam.x) * s, h / 2 + (y - cam.y) * s]; };
  const cover = ctx => {
    const cam = fit(pts, W, h, { x: 180, y: 430, w: W - 360, h: h - 800 }, .12), P = at(cam);
    drawMap(ctx, cam, W, h, th.scenes[0], th);
    drawTrails(ctx, pts, P, th, 1.1);
    drawPlaces(ctx, pts, P, th, 1, [30, 340, W - 30, h - 270]);
    plate(ctx, { cx: W / 2, top: 70, text: story.title || tr('Everywhere I’ve lived'), size: 120, max: 800, lines: 2, bg: th.plate, fg: th.onPlate });
    plate(ctx, { cx: W / 2, top: h - 250, text: `${st.cities} ${tr(st.cities === 1 ? 'city' : 'cities')}, ${st.countries} ${tr(st.countries === 1 ? 'country' : 'countries')}`, size: 64, max: 800, lines: 1, bg: th.tag, fg: th.onTag });
    plate(ctx, { cx: W / 2, top: h - 120, text: 'hoptowns.com', size: 40, max: 500, lines: 1, bg: th.plate, fg: th.onPlate, weight: 700 });
  };
  const city = (p, i) => ctx => {
    const name = { cx: W / 2, text: p.name, over: country(p.cc), size: 170, max: 800, lines: 2, bg: th.plate, fg: th.onPlate };
    const yr = years(p), when = { cx: W / 2, text: yr, size: 92, max: 500, lines: 1, bg: th.tag, fg: th.onTag };
    const tall = plate(ctx, { ...name, measure: true }).h + (yr ? plate(ctx, { ...when, measure: true }).h - 16 : 0) + (p.note ? 26 + noteBox(ctx, p.note, 0, true) : 0);
    let y;
    if (p.photo && !p.two?.photo) {
      const m = p.photo, f = Math.max(W / m.width, h / m.height);
      ctx.drawImage(m, (W - m.width * f) / 2, (h - m.height * f) / 2, m.width * f, m.height * f);
      y = h - 64 - tall;
    } else {
      const cam = { x: p.x, y: 0, w: .05 }, two = !!p.two?.photo, pinY = Math.min(two ? 740 : 520, h - 120 - tall); cam.y = p.y + (h / 2 - pinY) / W * cam.w;
      drawMap(ctx, cam, W, h, th.scenes[i % th.scenes.length], th);
      drawTrails(ctx, pts, at(cam), th, 1.4); pin(ctx, W / 2, pinY, 17, th);
      if (two) polaroids(ctx, p, W / 2, pinY - 50, Math.min(1, (pinY - 90) / 610));
      y = pinY + 52;
    }
    y += plate(ctx, { ...name, top: y });
    if (yr) y += plate(ctx, { ...when, top: y - 16 }) - 16;
    if (p.note) noteBox(ctx, p.note, y + 26);
  };
  return [cover, ...pts.map((p, i) => seen.has(p) && city(p, i)).filter(Boolean)];
}

export const fontsReady = () => Promise.all([`800 100px ${SIGN}`, `600 40px ${SIGN}`, `650 40px ${TEXT}`].flatMap(f => [document.fonts.load(f), document.fonts.load(f, 'ął')]));

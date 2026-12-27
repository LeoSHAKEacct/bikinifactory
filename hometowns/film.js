// The film the phone app opens with: a camera roll, the photos hopping onto the map, and the video they become.
// Drawn live from the example story, so it speaks the phone's language. Three scenes; the words under it are in shell.js
import { W, H, THEME, build, layout, fit, drawMap, drawTrails, pin } from './recap.js';

export const SCENES = [3.6, 4, 6.2], LONG = SCENES.reduce((a, b) => a + b);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, out = t => 1 - Math.pow(1 - clamp(t), 3);
const SUN = '#f6c23f', BLACK = '#0b0b0c';

function tile(ctx, img, x, y, w, h, r, [zoom, dx, dy] = [1, .5, .5]) {
  const side = Math.min(img.width, img.height * w / h) / zoom, tall = side * h / w;
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.clip();
  ctx.drawImage(img, (img.width - side) * dx, (img.height - tall) * dy, side, tall, x, y, w, h); ctx.restore();
}

export function make(story) {
  const small = p => { const c = Object.assign(document.createElement('canvas'), { width: 360, height: 360 }); c.getContext('2d').drawImage(p, 0, 0, 360, 360); return c; };
  const cities = story.cities.filter(c => c.photo), little = cities.map(c => small(c.photo)), recap = build({ ...story, cities }), pts = layout(cities), n = cities.length;
  const COLS = 4, GAP = 8, SIZE = (W - GAP * (COLS - 1)) / COLS, ROWS = 11;
  // The roll: every photo is there a few times as a different picture (closer, or another corner), and once as itself: the one that gets chosen
  const roll = Array.from({ length: COLS * ROWS }, (_, i) => ({ i, pic: (i * 7 + 3) % n, cut: [1.25 + (i * 37 % 10) / 16, .25 + (i * 53 % 10) / 18, (i * 29 % 10) / 30] }));
  const chosen = Array.from({ length: n }, (_, k) => { const s = roll[[17, 20, 22, 25, 27, 28, 31, 34, 36, 39][k % 10]]; s.pic = k; s.cut = undefined; return s; });
  const cuts = [3, 6, 8].filter(i => i < n);
  const spot = (s, h, t) => { const col = s.i % COLS, row = Math.floor(s.i / COLS), up = ease(clamp(t / 2.1)) * ((ROWS * (SIZE + GAP)) - h - GAP); return [col * (SIZE + GAP), row * (SIZE + GAP) - up]; };

  let world = null;
  function draw(ctx, h, t) {
    if (t < SCENES[0]) {
      ctx.fillStyle = BLACK; ctx.fillRect(0, 0, W, h);
      const pick = clamp((t - 2) / .5);
      for (const s of roll) {
        const [x, y] = spot(s, h, t); if (y > h || y < -SIZE) continue;
        const mine = chosen.includes(s), k = chosen.indexOf(s), on = mine ? out((t - 2.1 - (k % 5) * .1) / .3) : 0;
        ctx.globalAlpha = mine ? 1 : 1 - .78 * pick; tile(ctx, little[s.pic], x, y, SIZE, SIZE, 0, s.cut); ctx.globalAlpha = 1;
        if (on > 0) { ctx.strokeStyle = SUN; ctx.lineWidth = 16 * on; ctx.strokeRect(x + 8, y + 8, SIZE - 16, SIZE - 16); }
      }
      return;
    }
    t -= SCENES[0];
    if (t < SCENES[1]) {
      const wide = fit(pts, W, h, { x: 110, y: h * .2, w: W - 220, h: h * .6 }, .3), s = W / wide.w, P = (x, y) => [W / 2 + (x - wide.x) * s, h / 2 + (y - wide.y) * s];
      // The map stands still here, so it's drawn once and then copied
      const real = ctx.canvas.width; if (world?.h !== h || world.cv.width !== real) {
        const cv = Object.assign(document.createElement('canvas'), { width: real, height: ctx.canvas.height }), c = cv.getContext('2d', { alpha: false }); c.scale(real / W, real / W);
        drawMap(c, wide, W, h, THEME.scenes[1], THEME, .8); world = { h, cv, nests: settle(pts.map(p => P(p.x, p.y)), h) };
      }
      ctx.drawImage(world.cv, 0, 0, W, h);
      ctx.fillStyle = BLACK; ctx.globalAlpha = 1 - clamp(t / .5); ctx.fillRect(0, 0, W, h); ctx.globalAlpha = 1;
      const fly = k => ease(clamp((t - .1 - k * .13) / .9)), there = pts.filter((_, k) => fly(k) === 1).length;
      if (there > 1) drawTrails(ctx, pts.slice(0, there), P, THEME, 1.2);
      // They land close together in Europe, so each keeps a place of its own around the pin
      pts.forEach((p, k) => { if (fly(k) === 1) pin(ctx, ...P(p.x, p.y), 11, THEME); });
      const { nests } = world;
      for (let k = n - 1; k >= 0; k--) {
        const f = fly(k), [x0, y0] = spot(chosen[k], h, SCENES[0]), [nx, ny] = nests[k], size = SIZE + (NEST - SIZE) * f, hop = Math.sin(f * Math.PI) * -160;
        const x = x0 + (nx - NEST / 2 - x0) * f, y = y0 + (ny - NEST / 2 - y0) * f + hop;
        if (f === 1) { ctx.strokeStyle = THEME.trail; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(...P(pts[k].x, pts[k].y)); ctx.lineTo(nx, ny); ctx.stroke(); }
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(x - 7, y - 7, size + 14, size + 14, 30 * f); ctx.fill();
        tile(ctx, little[k], x, y, size, size, 24 * f);
      }
      return;
    }
    // The video itself, on a phone
    t = Math.min(t - SCENES[1], SCENES[2] - .001);
    ctx.fillStyle = '#17348c'; ctx.fillRect(0, 0, W, h);
    const ph = h * .9, pw = ph * W / H, rise = (1 - out(t / .6)) * h, x = (W - pw) / 2, y = h * .1 + rise, each = SCENES[2] / cuts.length, c = Math.min(cuts.length - 1, Math.floor(t / each));
    ctx.fillStyle = BLACK; ctx.beginPath(); ctx.roundRect(x - 20, y - 20, pw + 40, ph + 200, 84); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, pw, ph + 200, 66); ctx.clip(); ctx.translate(x, y); ctx.scale(pw / W, pw / W);
    recap.draw(ctx, recap.arrivals[cuts[c]] + t - c * each - .25); ctx.restore();
  }
  return { draw };
}

const NEST = 150;
// Pushes the pictures apart until none covers another
function settle(at, h) {
  const p = at.map(([x, y]) => [x, y - 110]), gap = NEST + 20;
  for (let n = 0; n < 200; n++) for (let a = 0; a < p.length; a++) {
    for (let b = a + 1; b < p.length; b++) {
      const dx = p[b][0] - p[a][0], dy = p[b][1] - p[a][1], ox = gap - Math.abs(dx), oy = gap - Math.abs(dy);
      if (ox <= 0 || oy <= 0) continue;
      const i = ox < oy ? 0 : 1, push = (i ? oy : ox) / 2 * ((i ? dy : dx) < 0 ? -1 : 1); p[a][i] -= push; p[b][i] += push;
    }
    p[a][0] = clamp(p[a][0], NEST / 2 + 24, W - NEST / 2 - 24); p[a][1] = clamp(p[a][1], 190 + NEST / 2, h - NEST / 2 - 30);
  }
  return p;
}

// The phone app picks the pictures: from the photos taken in a city, the best ones with a face in them.
// The phone only says that there is a face, how big and how good. Whose it is, nobody checks, so the person can always pick another.
import * as phone from './native.js';

const known = new Map(), MANY = phone.platform === 'ios' ? 90 : 30; // id → what the phone said about it, or null without a face
const spread = (list, n) => list.length <= n ? list : Array.from({ length: n }, (_, i) => list[Math.floor((i + .5) * list.length / n)]);

function score(p) {
  const f = known.get(p.file.photo); if (!f) return p.liked ? .3 : 0;
  const [many, size, quality] = f;
  return .5 + quality + Math.min(1, size / .2) - Math.max(0, size - .55) * 2 + (many > 6 ? -.3 : many > 1 ? .1 : .15) + (p.selfie ? .7 : 0) + (p.liked ? .4 : 0);
}

// The best `n` of these photos, best first: { photo, spot }. spot: where the face is, for cropping
export async function best(points, n = 12) {
  const all = [...points].sort((a, b) => a.t - b.t);
  const look = [...new Set([...spread(all.filter(p => p.selfie), MANY / 2), ...spread(all.filter(p => p.liked), MANY / 3), ...spread(all, MANY / 2)])];
  const ask = look.map(p => p.file.photo).filter(id => !known.has(id));
  for (let i = 0; i < ask.length; i += 15) {
    const some = ask.slice(i, i + 15);
    let said = {}; try { said = await phone.faces(some); } catch (e) { console.warn(e); }
    for (const id of some) known.set(id, said[id] || null);
  }
  const ranked = look.map(p => [score(p), p]).sort((a, b) => b[0] - a[0]), out = [];
  // One of each occasion, so the choice isn't twelve times the same dinner
  for (const [, p] of ranked) if (out.length < n && !out.some(o => Math.abs(o.t - p.t) < 6 * 36e5)) out.push(p);
  return out.map(p => { const f = known.get(p.file.photo); return { photo: p.file.photo, spot: f ? { size: f[1], x: f[3], y: f[4] } : null }; });
}

// A square around the face. A small face is brought closer; the rest of the scene stays
export function square(w, h, spot) {
  const most = Math.min(w, h), side = spot ? Math.max(most * .62, Math.min(most, spot.size * h * 4)) : most;
  const at = (middle, long) => Math.max(0, Math.min(long - side, middle * long - side / 2));
  return [at(spot ? spot.x : .5, w), at(spot ? spot.y + spot.size * .35 : .5, h), side];
}

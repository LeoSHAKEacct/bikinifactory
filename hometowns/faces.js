// The phone app picks the pictures: from the photos taken in a city, the best ones with a face in them.
// The phone only says that there is a face, how big and how good. Whose it is, nobody checks, so the person can always pick another.
import * as phone from './native.js';

const known = new Map(), MANY = phone.platform === 'ios' ? 90 : 30; // id → what the phone said about it, or null without a face
const spread = (list, n) => list.length <= n ? list : Array.from({ length: n }, (_, i) => list[Math.floor((i + .5) * list.length / n)]);

// Only photos with a face count: blank ones, things and views never do. Selfies come first, because they show the phone's owner
const ok = f => !!f && f[0] > 0 && f[1] >= .06 && (f[2] >= .12 || !f[5]);
function score(p) {
  const [many, size, quality] = known.get(p.file.photo);
  return quality + Math.min(1, size / .2) - Math.max(0, size - .6) * 2 + (many > 6 ? -.5 : many > 2 ? 0 : many > 1 ? .15 : .4) + (p.selfie ? 1.5 : 0) + (p.liked ? .3 : 0);
}
async function look(points, sure) {
  const ids = points.map(p => p.file.photo).filter(id => sure ? known.get(id) && !known.get(id)[5] : !known.has(id));
  for (let i = 0; i < ids.length; i += 15) {
    const some = ids.slice(i, i + 15);
    let said = {}; try { said = await phone.faces(some, sure); } catch (e) { console.warn(e); }
    for (const id of some) known.set(id, said[id] || null);
  }
}
// One of each occasion, so the choice isn't twelve times the same dinner
function occasions(list, n) {
  const out = [];
  for (const p of list) if (out.length < n && !out.some(o => Math.abs(o.t - p.t) < 6 * 36e5)) out.push(p);
  return out;
}

// The best `n` of these photos, best first: { photo, spot }. spot: where the face is, for cropping. Empty when nobody is in them
export async function best(points, n = 12) {
  const all = [...points].sort((a, b) => a.t - b.t), f = p => known.get(p.file.photo);
  const some = [...new Set([...spread(all.filter(p => p.selfie), MANY / 2), ...spread(all.filter(p => p.liked), MANY / 3), ...spread(all, MANY / 2)])];
  await look(some);
  const ranked = () => some.filter(p => ok(f(p))).sort((a, b) => score(b) - score(a));
  // Where the phone only had a tiny copy (the photo is in iCloud), the promising ones are looked at again, properly
  const vague = [...occasions(ranked(), n + 4), ...occasions(some.filter(p => f(p)?.[0] === 0).sort((a, b) => b.selfie - a.selfie || b.liked - a.liked), 12)];
  await look(vague.slice(0, n + 12), true);
  return occasions(ranked(), n).map(p => { const [, size, , x, y] = f(p); return { photo: p.file.photo, spot: { size, x, y } }; });
}

// A square around the face. A small face is brought closer; the rest of the scene stays
export function square(w, h, spot) {
  const most = Math.min(w, h), side = spot ? Math.max(most * .62, Math.min(most, spot.size * h * 4)) : most;
  const at = (middle, long) => Math.max(0, Math.min(long - side, middle * long - side / 2));
  return [at(spot ? spot.x : .5, w), at(spot ? spot.y + spot.size * .35 : .5, h), side];
}

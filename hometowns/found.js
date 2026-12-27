// Works out where someone has lived from their own photos or Google Maps Timeline.
// Everything here runs in the browser; no file or place is sent anywhere.
import { nearest, km } from './geo.js';

const DAY = 864e5;

/* ---------- photos: the place and date saved inside a JPEG or HEIC ---------- */
function tiff(v, at) {
  const le = v.getUint16(at) === 0x4949, u16 = o => v.getUint16(at + o, le), u32 = o => v.getUint32(at + o, le);
  const dir = o => { const m = new Map(), n = u16(o); for (let i = 0; i < n; i++) { const e = o + 2 + i * 12; m.set(u16(e), { n: u32(e + 4), e: e + 8 }); } return m; };
  const text = f => { const o = f.n > 4 ? u32(f.e) : f.e; let s = ''; for (let i = 0; i < f.n; i++) { const c = v.getUint8(at + o + i); if (!c) break; s += String.fromCharCode(c); } return s; };
  const degrees = f => { const o = u32(f.e); return [0, 1, 2].reduce((sum, i) => { const d = u32(o + i * 8 + 4); return sum + (d ? u32(o + i * 8) / d : 0) / 60 ** i; }, 0); };
  const top = dir(u32(4)), gps = top.has(0x8825) ? dir(u32(top.get(0x8825).e)) : null, more = top.has(0x8769) ? dir(u32(top.get(0x8769).e)) : null;
  const res = {}, date = more?.get(0x9003) || more?.get(0x9004) || top.get(0x0132);
  const m = date && /^(\d{4}):(\d\d):(\d\d)/.exec(text(date));
  if (m && +m[1] > 1900) res.t = Date.UTC(+m[1], m[2] - 1, +m[3]);
  if (gps?.has(2) && gps.has(4)) {
    const lat = degrees(gps.get(2)) * (gps.has(1) && text(gps.get(1)) === 'S' ? -1 : 1), lon = degrees(gps.get(4)) * (gps.has(3) && text(gps.get(3)) === 'W' ? -1 : 1);
    if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && (lat || lon)) { res.lat = lat; res.lon = lon; }
  }
  return res;
}
function exif(buf) {
  const b = new Uint8Array(buf), v = new DataView(buf);
  for (let i = b.indexOf(69); i >= 0 && i < b.length - 20; i = b.indexOf(69, i + 1)) {
    if (b[i + 1] !== 120 || b[i + 2] !== 105 || b[i + 3] !== 102 || b[i + 4] || b[i + 5]) continue; // "Exif\0\0"
    const mark = v.getUint32(i + 6);
    if (mark === 0x49492a00 || mark === 0x4d4d002a) { try { return tiff(v, i + 6); } catch { return {}; } }
  }
  return null;
}
export async function fromPhotos(files, tell = () => {}) {
  const points = []; let done = 0;
  const one = async file => {
    try {
      let r = exif(await file.slice(0, 262144).arrayBuffer());
      if (!r && /hei[cf]/i.test(file.type + file.name)) r = exif(await file.arrayBuffer());
      if (r?.t && r.lat !== undefined) points.push({ t: r.t, end: r.t, lat: r.lat, lon: r.lon, file });
    } catch {}
    if (++done % 25 === 0) tell(done, files.length);
  };
  const queue = [...files];
  await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await one(queue.pop()); }));
  return points;
}

/* ---------- Google Maps Timeline: Android and iPhone exports, and older Takeout files ---------- */
export function fromTimeline(json) {
  const points = [];
  const add = (a, b, lat, lon) => {
    const t = +new Date(a), end = +new Date(b || a);
    if (t > 0 && end >= t && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) points.push({ t, end: Math.min(end, t + 60 * DAY), lat, lon });
  };
  const pair = s => { const m = /(-?\d+(?:\.\d+)?)[^\d-]+(-?\d+(?:\.\d+)?)/.exec(typeof s === 'string' ? s : s?.latLng || ''); return m ? [+m[1], +m[2]] : [NaN, NaN]; };
  for (const s of json?.semanticSegments || (Array.isArray(json) ? json : [])) if (s?.visit) add(s.startTime, s.endTime, ...pair(s.visit.topCandidate?.placeLocation));
  for (const o of json?.timelineObjects || []) {
    const p = o.placeVisit; if (p) add(p.duration?.startTimestamp, p.duration?.endTimestamp, p.location?.latitudeE7 / 1e7, p.location?.longitudeE7 / 1e7);
  }
  for (const l of json?.locations || []) add(l.timestamp || +l.timestampMs, 0, l.latitudeE7 / 1e7, l.longitudeE7 / 1e7);
  return points;
}

/* ---------- from days in places to cities lived in ---------- */
const MONTHS2 = 60, OFTEN = 8; // lived there: photos on at least this many days, at least two months from first to last
export function suggest(points, today = Date.now()) {
  const spots = new Map(), days = new Map(); // city → Map(day → point)
  for (const p of points) {
    const cell = p.lat.toFixed(2) + ',' + p.lon.toFixed(2);
    if (!spots.has(cell)) spots.set(cell, nearest(p.lat, p.lon));
    const c = spots.get(cell); if (!c) continue;
    if (!days.has(c)) days.set(c, new Map());
    for (let d = Math.floor(p.t / DAY); d <= Math.floor(p.end / DAY); d++) if (!days.get(c).get(d)?.file) days.get(c).set(d, p);
  }
  // Suburbs count towards the bigger city next door, unless nearly all the days were in the suburb
  const names = [...days.keys()].sort((a, b) => a.rank - b.rank);
  for (const big of names) for (const small of names) {
    if (small.rank <= big.rank || !days.has(big) || !days.has(small) || km(big, small) > 16) continue;
    const [keep, drop] = days.get(big).size * 4 >= days.get(small).size ? [big, small] : [small, big];
    for (const [d, p] of days.get(drop)) if (!days.get(keep).has(d)) days.get(keep).set(d, p);
    days.delete(drop);
  }
  const total = [...days.values()].reduce((s, m) => s + m.size, 0);
  const few = total <= 60; // a handful of photos, picked by hand: every place counts
  // The city with the most days wins each month
  const months = new Map();
  for (const [city, m] of days) for (const [d, p] of m) {
    const at = new Date(d * DAY), k = at.getUTCFullYear() * 12 + at.getUTCMonth();
    if (!months.has(k)) months.set(k, new Map());
    const e = months.get(k); if (!e.has(city)) e.set(city, { n: 0, files: [] });
    e.get(city).n++; if (p.file) e.get(city).files.push(p.file);
  }
  let runs = [];
  for (const k of [...months.keys()].sort((a, b) => a - b)) {
    const ranked = [...months.get(k)].sort((a, b) => b[1].n - a[1].n);
    for (const [city, e] of few ? ranked : ranked.slice(0, 1)) runs.push({ city, a: k, b: k, days: e.n, files: e.files });
  }
  const join = () => { runs = runs.reduce((r, x) => { const l = r.at(-1); if (l && l.city === x.city) { l.b = Math.max(l.b, x.b); l.days += x.days; l.files = l.files.concat(x.files); } else r.push({ ...x }); return r; }, []); };
  const span = r => r.b - r.a + 1, monthOf = d => { const t = new Date(d * DAY); return t.getUTCFullYear() * 12 + t.getUTCMonth(); };
  // Days from the first photo to the last, counting the months on either side that were split with another city
  const stay = r => { const its = [...days.get(r.city).keys()].filter(d => { const k = monthOf(d); return k >= r.a - 1 && k <= r.b + 1; }); return Math.max(...its) - Math.min(...its); };
  join();
  if (!few) {
    runs = runs.filter((r, i) => !(span(r) <= 2 && runs[i - 1] && runs[i - 1].city === runs[i + 1]?.city)); join(); // trips away and back
    runs = runs.filter(r => r.days >= OFTEN && stay(r) >= MONTHS2); join(); // other trips
  }
  const now = new Date(today).getUTCFullYear() * 12 + new Date(today).getUTCMonth(), year = k => Math.floor(k / 12);
  return runs.map((r, i) => {
    const { name, cc, region, lat, lon } = r.city, current = i === runs.length - 1 && now - r.b <= 3 && !few;
    return { name, cc, region, lat, lon, from: year(r.a), to: current ? undefined : year(r.b), now: current, sure: true, files: r.files };
  });
}

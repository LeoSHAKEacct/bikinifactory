// World shapes, city list and search. Mercator throughout: the world is 1 unit wide.
import { lang, otherNames } from './lang.js';
export const px = lon => (lon + 180) / 360;
export const py = lat => {
  const s = Math.sin(Math.max(-84, Math.min(84, lat)) * Math.PI / 180);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
};
export const km = (a, b) => {
  const r = Math.PI / 180, s = Math.sin((b.lat - a.lat) * r / 2), t = Math.sin((b.lon - a.lon) * r / 2);
  return 12742 * Math.asin(Math.min(1, Math.sqrt(s * s + Math.cos(a.lat * r) * Math.cos(b.lat * r) * t * t)));
};
const names = {};
export const country = (cc, l = lang) => { try { return (names[l] ||= new Intl.DisplayNames([l === 'pt' ? 'pt-PT' : l], { type: 'region' })).of(cc); } catch { return cc; } };
export const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/ß/g, 'ss').replace(/ı/g, 'i').replace(/['’‘.-]/g, ' ').replace(/\s+/g, ' ').trim();

export const world = { land: null, borders: null, q: 1, dots: null };
let cities = [];

const parse = tsv => tsv.split('\n').map(l => {
  const [name, cc, region, lat, lon] = l.split('\t');
  return { name, cc, region, lat: +lat, lon: +lon, key: fold(name) };
});
const get = async (url, as) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  return r[as]();
};

export async function loadWorld() {
  const [w, c] = await Promise.all([get('data/world.json', 'json'), get('data/cities.tsv', 'text')]);
  const path = (lines, close) => {
    const p = new Path2D();
    for (const l of lines) {
      let x = 0, y = 0;
      for (let i = 0; i < l.length; i += 2) {
        x += l[i]; y += l[i + 1];
        i ? p.lineTo(x, y) : p.moveTo(x, y);
      }
      if (close) p.closePath();
    }
    return p;
  };
  world.q = w.q;
  world.land = path(w.land, true);
  world.borders = path(w.borders);
  cities = parse(c);
  world.dots = new Float32Array(cities.length * 2);
  cities.forEach((c, i) => { world.dots[i * 2] = px(c.lon); world.dots[i * 2 + 1] = py(c.lat); });
}

// Small towns are a bigger file, fetched the first time someone searches.
let towns;
export const loadTowns = () => towns ||= get('data/towns.tsv', 'text')
  .then(t => { cities = cities.concat(parse(t)); })
  .catch(() => { towns = null; });

// The city a spot belongs to. The list runs from biggest to smallest, and a bigger city reaches further.
export function nearest(lat, lon) {
  let best = null, score = Infinity;
  const reach = i => 60 * (i + 10) ** -.35, near = [];
  const wide = .45 / Math.max(.05, Math.cos(lat * Math.PI / 180));
  for (let i = 0; i < cities.length; i++) {
    const c = cities[i], dx = Math.abs(c.lon - lon);
    if (Math.abs(c.lat - lat) > .45 || Math.min(dx, 360 - dx) > wide) continue;
    const d = km(c, { lat, lon }), s = d / reach(i);
    c.rank = i; near.push(c);
    if (d < 45 && s < score) { score = s; best = c; }
  }
  // Brooklyn and Kreuzberg are in the list too; people say New York and Berlin
  return best && near.find(c => c.rank * 6 < best.rank && c.cc === best.cc && c.region === best.region && km(c, best) < reach(c.rank) * .9) || best;
}

// Names people type that differ from the list's own spelling.
const ALIAS = {
  'cologne': 'koln', 'nyc': 'new york city', 'new york': 'new york city', 'nueva york': 'new york city', 'nova york': 'new york city', 'nova iorque': 'new york city',
  'la': 'los angeles', 'sf': 'san francisco', 'dc': 'washington', 'cdmx': 'mexico city', 'ciudad de mexico': 'mexico city', 'cidade do mexico': 'mexico city',
  'londres': 'london', 'lisboa': 'lisbon', 'roma': 'rome', 'milano': 'milan', 'firenze': 'florence', 'venezia': 'venice', 'napoli': 'naples', 'torino': 'turin',
  'munchen': 'munich', 'muenchen': 'munich', 'nurnberg': 'nurnberg', 'nuremberg': 'nurnberg', 'wien': 'vienna', 'viena': 'vienna', 'praha': 'prague', 'praga': 'prague', 'warszawa': 'warsaw',
  'kobenhavn': 'copenhagen', 'copenhague': 'copenhagen', 'bruxelles': 'brussels', 'bruselas': 'brussels', 'bruxelas': 'brussels', 'geneve': 'geneva', 'ginebra': 'geneva', 'genebra': 'geneva',
  'sevilla': 'sevilla', 'seville': 'sevilla', 'kiev': 'kyiv', 'moskva': 'moscow', 'moscu': 'moscow', 'athina': 'athens', 'atenas': 'athens', 'bucuresti': 'bucharest', 'beograd': 'belgrade',
  'saigon': 'ho chi minh city', 'bombay': 'mumbai', 'calcutta': 'kolkata', 'madras': 'chennai', 'bangalore': 'bengaluru', 'peking': 'beijing', 'pekin': 'beijing', 'tokio': 'tokyo', 'toquio': 'tokyo',
  'cape town': 'cape town', 'el cairo': 'cairo', 'estambul': 'istanbul', 'jerusalen': 'jerusalem', 'marrakech': 'marrakesh', 'berlim': 'berlin', 'habana': 'havana', 'la habana': 'havana',
};
export function search(text, max = 6) {
  // "Portland, Maine" narrows by region or country
  const [a, ...rest] = text.split(',');
  let q = fold(a); const where = fold(rest.join(' '));
  if (!q) return [];
  const alias = ALIAS[q];
  const top = [], exact = [], start = [], word = [];
  for (const c of cities) {
    if (where && !fold(c.region).startsWith(where) && !fold(country(c.cc)).startsWith(where) && !fold(country(c.cc, 'en')).startsWith(where) && c.cc.toLowerCase() !== where) continue;
    const other = otherNames(c)?.map(fold);
    if (alias && c.key === alias || other?.includes(q)) top.push(c);
    else if (c.key === q) exact.push(c);
    else if (c.key.startsWith(q) || other?.some(o => o.startsWith(q))) start.length < max && start.push(c);
    else if (word.length < max && c.key.includes(' ' + q)) word.push(c);
  }
  // Two exact matches lead, then the biggest names that start with the text
  return [...top.slice(0, 2), ...exact.slice(0, q.length > 3 ? max : 2), ...start, ...word].slice(0, max);
}

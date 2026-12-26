// Rebuilds data/ (world shapes + city list). Not used at runtime or by Vercel.
//   In an empty folder: npm i world-atlas topojson-client all-the-cities
//   curl -O https://raw.githubusercontent.com/lutangar/cities.json/master/admin1.json
//   node <repo>/hometowns/tools/build-data.mjs   (run from that folder)
import { createRequire } from 'module';
import { readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(process.cwd() + '/');
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'data');

// --- world: Mercator, x/y in 0..1 stored as integers /1e5, delta-coded rings
const topo = require('topojson-client');
const Q = 1e5;
const px = lon => (lon + 180) / 360;
const py = lat => { const s = Math.sin(Math.max(-84, Math.min(84, lat)) * Math.PI / 180); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
const enc = (line, minPts) => {
  const o = []; let lx = 0, ly = 0, n = 0;
  for (const [a, b] of line) {
    const x = Math.round(px(a) * Q), y = Math.round(py(b) * Q);
    if (n && x === lx && y === ly) continue;
    o.push(x - lx, y - ly); lx = x; ly = y; n++;
  }
  return n >= minPts ? o : null;
};
const w = require('world-atlas/countries-50m.json');
const land = topo.merge(w, w.objects.countries.geometries.filter(g => g.id !== '010'));
const mesh = topo.mesh(w, w.objects.countries, (a, b) => a !== b);


// Rings that cross the date line are unrolled, then kept once on each edge of the map
const split = ring => {
  let add = 0; const pts = ring.map(([a, b], i) => { if (i) { const d = a - ring[i - 1][0]; if (d > 180) add -= 360; if (d < -180) add += 360; } return [a + add, b]; });
  const xs = pts.map(p => p[0]), at = d => pts.map(([a, b]) => [a + d, b]);
  return [pts, ...(Math.max(...xs) > 180 ? [at(-360)] : []), ...(Math.min(...xs) < -180 ? [at(360)] : [])];
};
writeFileSync(join(out, 'world.json'), JSON.stringify({
  q: Q,
  land: land.coordinates.flat().flatMap(split).map(r => enc(r, 3)).filter(Boolean),
  borders: mesh.coordinates.map(l => enc(l, 2)).filter(Boolean),
}));

// --- cities: tab-separated, biggest first: name, country, region, lat, lon
const admin = Object.fromEntries(JSON.parse(readFileSync('admin1.json')).map(a => [a.code, a.name]));
const seen = new Set();
const all = require('all-the-cities').filter(c => c.population > 0).sort((a, b) => b.population - a.population);
const row = c => [c.name, c.country, admin[c.country + '.' + c.adminCode] || '', +c.loc.coordinates[1].toFixed(3), +c.loc.coordinates[0].toFixed(3)].join('\t');
const uniq = l => l.filter(c => { const k = c.name + c.country + c.adminCode; return !seen.has(k) && seen.add(k); }).map(row).join('\n');
writeFileSync(join(out, 'cities.tsv'), uniq(all.filter(c => c.population >= 15000)));
writeFileSync(join(out, 'towns.tsv'), uniq(all.filter(c => c.population < 15000)));

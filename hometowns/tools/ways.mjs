// Draws the three objects beside "Let my phone remember": icons/way-photos.svg, way-timeline.svg, way-here.svg.
// They belong to the same family as the red radio. The coastlines are the real ones, from data/world.json.
import fs from 'fs';
const root = new URL('../', import.meta.url), W = JSON.parse(fs.readFileSync(new URL('data/world.json', root), 'utf8'));
const rings = W.land.map(r => { let x = 0, y = 0; const p = []; for (let i = 0; i < r.length; i += 2) p.push([(x += r[i]) / W.q, (y += r[i + 1]) / W.q]); return p; });
const px = lon => (lon + 180) / 360, py = lat => .5 - Math.asinh(Math.tan(lat * Math.PI / 180)) / 2 / Math.PI;
const n = v => +v.toFixed(1);
// Points closer than `gap` to the last one kept are dropped, and specks too
const path = (pts, gap, small) => { const o = [pts[0]]; for (const p of pts) if (Math.hypot(p[0] - o.at(-1)[0], p[1] - o.at(-1)[1]) > gap) o.push(p);
  const xs = o.map(p => p[0]), ys = o.map(p => p[1]); return o.length < 4 || Math.max(...xs) - Math.min(...xs) < small && Math.max(...ys) - Math.min(...ys) < small ? '' : 'M' + o.map(p => n(p[0]) + ' ' + n(p[1])).join('L') + 'Z'; };
const save = (name, box, body) => { const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${body}</svg>\n`; fs.writeFileSync(new URL(`icons/way-${name}.svg`, root), s); console.log(name, s.length); };
const RED = '<linearGradient id="r" x2="0" y2="1"><stop stop-color="#f4473c"/><stop offset=".16" stop-color="#e02620"/><stop offset=".8" stop-color="#cb1a18"/><stop offset="1" stop-color="#8f0f12"/></linearGradient>';
const PIN = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 0C-7-24-27-34-27-58a27 27 0 0 1 54 0C27-34 7-24 0 0Z" fill="url(#p)"/><path d="M-19-62a20 20 0 0 1 14-17" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="5" stroke-linecap="round"/><circle cy="-58" r="10.500" fill="#fff"/></g>`;
const PINRED = '<radialGradient id="p" cx=".35" cy=".25" r=".9"><stop stop-color="#ff7a6c"/><stop offset=".4" stop-color="#e02620"/><stop offset="1" stop-color="#8f0f12"/></radialGradient>';

// An instant camera with a photo of Berlin's tower coming out
save('photos', '4 -2 232 232', `<defs>${RED}
<linearGradient id="c" x2="0" y2="1"><stop stop-color="#fffdf6"/><stop offset=".8" stop-color="#efe6d2"/><stop offset="1" stop-color="#c9bc9f"/></linearGradient>
<linearGradient id="s" x2="0" y2="1"><stop stop-color="#17348c"/><stop offset=".5" stop-color="#d8586a"/><stop offset="1" stop-color="#f9c64a"/></linearGradient>
<linearGradient id="m" x2="1" y2="1"><stop stop-color="#fff"/><stop offset=".5" stop-color="#a9afb8"/><stop offset="1" stop-color="#666c76"/></linearGradient>
<radialGradient id="g" cx=".38" cy=".32" r=".8"><stop stop-color="#6d8df0"/><stop offset=".35" stop-color="#1c2f78"/><stop offset="1" stop-color="#05070f"/></radialGradient></defs>
<g transform="rotate(-7 120 110)">
<path d="M62 128h116v82H62Z" fill="#7a5200" fill-opacity=".28" transform="translate(6 7)"/>
<path d="M62 120h116v90H62Z" fill="#fff"/><path d="M72 128h96v64H72Z" fill="url(#s)"/><circle cx="146" cy="170" r="11" fill="#fff3b8"/>
<path d="M72 192v-9h9v-7h10v5h9v-8h8v10h28v-6h11v5h12v-7h9v17Z" fill="#0b0b0c"/><path d="M112.500 192 114.500 150h3l2 42Z" fill="#0b0b0c"/><circle cx="116" cy="154" r="6" fill="#0b0b0c"/><path d="M115.200 150V133h1.600v17Z" fill="#0b0b0c"/>
<path d="M62 120h116v14H62Z" fill="#0b0b0c" fill-opacity=".3"/>
<path d="M62 22q3-12 16-12h84q13 0 16 12l6 24H56Z" fill="url(#c)"/>
<path d="M40 44h160q12 0 13 12l5 58q1 14-13 14H35q-14 0-13-14l5-58q1-12 13-12Z" fill="url(#r)"/><path d="M42 50h156" stroke="#ff9d90" stroke-width="3" stroke-linecap="round"/>
<path d="M22 106h196l.6 8q.4 14-13 14H35q-14 0-13-14Z" fill="#8f0f12"/><path d="M52 114h136v6H52Z" rx="3" fill="#0b0b0c"/>
<path d="M76 18h38v20H72Z" fill="#0b0b0c"/><path d="M80 21h31v14H77Z" fill="#dfe9ff"/><path d="m84 21-3 14h9l3-14Z" fill="#fff"/><path d="M128 18h30l5 20h-35Z" fill="#26324f"/><path d="M133 22h9l2 11h-11Z" fill="#8fb0ff" fill-opacity=".8"/>
<circle cx="120" cy="78" r="36" fill="#0b0b0c" fill-opacity=".25" transform="translate(2 5)"/><circle cx="120" cy="78" r="36" fill="url(#m)"/><circle cx="120" cy="78" r="29" fill="#0b0b0c"/><circle cx="120" cy="78" r="21" fill="url(#g)"/><path d="M107 72a15 15 0 0 1 11-9" fill="none" stroke="#fff" stroke-width="4.500" stroke-linecap="round"/><circle cx="129" cy="87" r="3" fill="#fff" fill-opacity=".7"/>
<circle cx="50" cy="70" r="11" fill="#8f0f12"/><circle cx="50" cy="68" r="10" fill="#f6c23f"/><path d="M44 65a7 7 0 0 1 5-4" stroke="#fff" stroke-width="2.500" stroke-linecap="round" fill="none"/>
<path d="M180 60h20M181 67h20M182 74h20" stroke="#8f0f12" stroke-width="3" stroke-linecap="round"/></g>`);

// A folded paper map: four panels, up and down, with the hops of a life on it
const A = [[-14, 61], [32, 33]], x0 = px(A[0][0]), y0 = py(A[0][1]), KX = 216 / (px(A[1][0]) - x0), H = KX * (py(A[1][1]) - y0);
const at = (lon, lat) => [(px(lon) - x0) * KX, (py(lat) - y0) * KX];
const land = rings.map(r => path(r.map(([x, y]) => [Math.max(-20, Math.min(236, (x - x0) * KX)), Math.max(-20, Math.min(H + 20, (y - y0) * KX))]), 2, 5)).join('');
const stops = [at(-8, 39.500), at(2.300, 48.800), at(13.400, 52.500), at(23.700, 38)];
const hops = stops.slice(1).map((b, i) => { const a = stops[i]; return `M${n(a[0])} ${n(a[1])}Q${n((a[0] + b[0]) / 2)} ${n(Math.min(a[1], b[1]) - 26)} ${n(b[0])} ${n(b[1])}`; }).join('');
const P = 54, S = 15, tint = ['#fff', '#0b0b0c', '#fff', '#0b0b0c'];
const panels = [0, 1, 2, 3].map(i => { const up = i % 2, y = up ? S : 0;
  return `<g transform="matrix(.98 ${((up ? -S : S) / P).toFixed(4)} 0 .86 ${n(12 + i * P * .98)} ${n(26 + y)})"><g clip-path="url(#k)"><path d="M0 0h${P}v${n(H)}H0Z" fill="#dbe6fb"/><g transform="translate(${-i * P})"><use href="#l"/><use href="#h"/></g><path d="M0 0h${P}v${n(H)}H0Z" fill="${tint[i]}" fill-opacity="${up ? .16 : .06}"/></g></g>`; }).join('');
const spot = p => { const i = Math.min(3, Math.floor(p[0] / P)), u = p[0] - i * P, up = i % 2; return [12 + i * P * .98 + u * .98, 26 + (up ? S : 0) + (up ? -1 : 1) * S / P * u + p[1] * .86]; };
const end = spot(stops[3]), first = spot(stops[0]);
const edge = h => [0, 1, 2, 3, 4].map(i => `${n(12 + i * P * .98)} ${n(26 + (i % 2 ? S : 0) + h * .86)}`);
save('timeline', '4 14 232 206', `<defs>${PINRED}<clipPath id="k"><path d="M0 0h${P + .6}v${n(H)}H0Z"/></clipPath><path id="l" d="${land}" fill="#0f6a4e"/>
<g id="h"><path d="${hops}" fill="none" stroke="#0b0b0c" stroke-opacity=".25" stroke-width="7" transform="translate(1 4)"/><path d="${hops}" fill="none" stroke="#f6c23f" stroke-width="6.500" stroke-linecap="round"/>${stops.slice(0, 3).map(s => `<circle cx="${n(s[0])}" cy="${n(s[1])}" r="8" fill="#0b0b0c"/><circle cx="${n(s[0])}" cy="${n(s[1])}" r="4.500" fill="#fff"/>`).join('')}</g></defs>
<path d="M${edge(0).join('L')}L${edge(H).reverse().join('L')}Z" fill="#17348c" fill-opacity=".2" transform="translate(5 9)"/>${panels}
<path d="M${edge(0).join('L')}L${edge(H).reverse().join('L')}Z" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><path d="M${edge(0).join('L')}L${edge(H).reverse().join('L')}Z" fill="none" stroke="#17348c" stroke-width="2.500" stroke-linejoin="round"/>
<ellipse cx="${n(end[0] + 8)}" cy="${n(end[1] + 1)}" rx="15" ry="5" fill="#0b0b0c" fill-opacity=".35"/>${PIN(n(end[0]), n(end[1]), 1.080)}`);

// A globe with a pin in it: you are here
const R = 84, C = [118, 128], L0 = 12 * Math.PI / 180, F0 = 34 * Math.PI / 180;
const ball = ([x, y]) => { const l = (x * 360 - 180) * Math.PI / 180 - L0, f = Math.atan(Math.sinh((.5 - y) * 2 * Math.PI));
  const X = Math.cos(f) * Math.sin(l), Y = Math.cos(F0) * Math.sin(f) - Math.sin(F0) * Math.cos(f) * Math.cos(l), Z = Math.sin(F0) * Math.sin(f) + Math.cos(F0) * Math.cos(f) * Math.cos(l);
  const k = Z < 0 ? 1 / Math.hypot(X, Y) : 1; return [C[0] + X * k * R, C[1] - Y * k * R, Z]; };
const seen = rings.map(r => { const p = r.map(ball); return p.some(q => q[2] > .02) ? path(p, 2, 4) : ''; }).join('');
const here = ball([px(13.4), py(52.5)]);
const web = [-60, -30, 0, 30, 60, 90].map(lon => Array.from({ length: 33 }, (_, i) => ball([px(lon), py(-80 + i * 5)]))).concat([0, 30, 60].map(lat => Array.from({ length: 41 }, (_, i) => ball([px(-88 + i * 5), py(lat)])))).map(l => { const v = l.filter(p => p[2] > 0); return v.length > 1 ? 'M' + v.map(p => n(p[0]) + ' ' + n(p[1])).join('L') : ''; }).join('');
save('here', '-4 -14 244 240', `<defs>${PINRED}<radialGradient id="o" cx=".34" cy=".26" r=".85"><stop stop-color="#7da2ff"/><stop offset=".45" stop-color="#2f5bc4"/><stop offset="1" stop-color="#122a72"/></radialGradient>
<radialGradient id="d" cx=".34" cy=".26" r=".85"><stop offset=".5" stop-color="#0b0b2c" stop-opacity="0"/><stop offset="1" stop-color="#0b0b2c" stop-opacity=".6"/></radialGradient><clipPath id="k"><circle cx="${C[0]}" cy="${C[1]}" r="${R}"/></clipPath></defs>
<circle cx="${C[0]}" cy="${C[1]}" r="${R + 7}" fill="#fff"/><circle cx="${C[0]}" cy="${C[1]}" r="${R}" fill="url(#o)"/><path d="${web}" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="1.500"/>
<g clip-path="url(#k)"><path d="${seen}" fill="#f6c23f" stroke="#0b0b2c" stroke-opacity=".35" stroke-width="1.200"/><circle cx="${C[0]}" cy="${C[1]}" r="${R}" fill="url(#d)"/></g><path d="M52 104a72 72 0 0 1 34-40" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="7" stroke-linecap="round"/>
<g transform="translate(${n(here[0])} ${n(here[1])})" fill="none" stroke="#fff"><ellipse rx="24" ry="11" stroke-width="4"/><ellipse rx="11" ry="5" stroke="none" fill="#0b0b0c" fill-opacity=".55"/></g>${PIN(n(here[0]), n(here[1]), 1.250)}`);

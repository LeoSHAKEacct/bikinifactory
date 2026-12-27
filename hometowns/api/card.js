// What a network's link preview reads at hoptowns.com/<name>: the story's own title and picture. People get the normal page (vercel.json).
const { API, KEY } = require('./_account');
const safe = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
module.exports = async (req, res) => {
  const name = String(new URL(req.url, 'http://x').searchParams.get('name') || '').toLowerCase();
  let s = null, ok = /^[a-z0-9-]{3,30}$/.test(name);
  if (ok) try {
    const r = await fetch(API + '/rest/v1/rpc/hoptowns_shared', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) });
    if (!r.ok) throw new Error('shared ' + r.status);
    s = await r.json();
  } catch (e) { console.error('card', e.message); ok = false; }
  const n = s?.cities?.length || 0, own = s?.media && /^[0-9a-f-]{36}$/.test(s.owner);
  const title = s ? s.title || 'Everywhere I’ve lived' : 'Hoptowns: every city you’ve lived in, on one map';
  const text = s ? `${n} ${n === 1 ? 'city' : 'cities'}, one video. Watch it, then make your own.` : 'Add your cities and get a video to share. The first 5 are free.';
  const image = own ? `${API}/storage/v1/object/public/hoptowns/${s.owner}/card.jpg?v=${+s.media.v || 0}` : 'https://hoptowns.com/icons/share.jpg';
  const meta = { 'og:type': 'website', 'og:site_name': 'Hoptowns', 'og:title': title, 'og:description': text, 'og:url': 'https://hoptowns.com/' + (s ? name : ''), 'og:image': image, 'og:image:width': 1200, 'og:image:height': 630, 'og:image:alt': title };
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', ok ? 'public, max-age=0, s-maxage=60' : 'no-store');
  res.end(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${safe(title)}</title><meta name="description" content="${safe(text)}">${
    Object.entries(meta).map(([k, v]) => `<meta property="${k}" content="${safe(v)}">`).join('')}<meta name="twitter:card" content="summary_large_image"></head><body><h1>${safe(title)}</h1><p>${safe(text)}</p></body></html>`);
};

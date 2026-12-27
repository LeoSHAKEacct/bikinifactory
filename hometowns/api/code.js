// POST { code } as the signed-in person: a free code from the owner, which gives them every city. Only on the website:
// Apple doesn't allow its apps to take codes, but the app shows what the same account has here.
const { API, KEY, bearer } = require('./_account');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  let body = req.body; if (typeof body === 'string') try { body = JSON.parse(body); } catch { body = null; }
  const token = bearer(req), code = body?.code;
  if (!token) return res.status(401).json({ error: 'sign-in' });
  if (typeof code !== 'string' || code.length > 60) return res.status(400).json({ error: 'wrong' });
  try {
    const r = await fetch(API + '/rest/v1/rpc/hoptowns_use_code', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
    const said = await r.json();
    if (!r.ok) throw new Error(said.message || r.status);
    res.status(said === 'ok' ? 200 : said === 'locked' ? 429 : 400).json(said === 'ok' ? { ok: true } : { error: said });
  } catch (e) { console.error('code', e.message); res.status(502).json({ error: 'database' }); }
};

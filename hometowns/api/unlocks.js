// GET: how many five-city packs this browser, or the account signed in on it, has paid for, as { packs }. A free code gives all 19. ?session=cs_… adds one just bought.
// Session ids sit in an HttpOnly cookie, which outlives the storage Safari clears after a week away.
const stripe = require('./_stripe');
const account = require('./_account');
const NAME = 'ht_packs', MAX = 19;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  // The phone app asks from its own address, always as the signed-in person and never with cookies
  const from = req.headers.origin;
  if (from === 'capacitor://localhost' || from === 'https://localhost') {
    res.setHeader('Access-Control-Allow-Origin', from); res.setHeader('Vary', 'Origin'); res.setHeader('Access-Control-Allow-Headers', 'Authorization');
    if (req.method === 'OPTIONS') return res.status(204).end();
  }
  const raw = (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(NAME + '='));
  const added = new URL(req.url, 'http://x').searchParams.get('session');
  const token = account.bearer(req);
  let own = [], gift = false, known = !token;
  if (token) try { const all = await Promise.all([account.packs(token), account.free(token)]); own = all[0]; gift = all[1]; known = true; } catch (e) { console.error('unlocks', e.message); }
  const ids = [...new Set([...(raw ? raw.slice(NAME.length + 1).split('.') : []), added || '', ...own])].filter(stripe.validId).slice(0, MAX);
  if (gift && !added) return res.status(200).json({ packs: MAX, free: true });
  if (!ids.length && !known) return res.status(502).json({ error: 'account' });
  if (!ids.length) return res.status(200).json({ packs: 0 });
  if (!stripe.on()) return res.status(503).json({ error: 'not-open' });
  try {
    const packs = await Promise.all(ids.map(stripe.bought)), paid = ids.filter((_, i) => packs[i]);
    const extra = paid.filter(id => !own.includes(id));
    if (token && known && extra.length) await account.claim(token, extra).catch(e => console.error('unlocks', e.message));
    res.setHeader('Set-Cookie', `${NAME}=${paid.join('.')}; Path=/; Max-Age=${paid.length ? 34560000 : 0}; HttpOnly; Secure; SameSite=Lax`);
    res.status(200).json({ packs: gift ? MAX : packs.reduce((a, b) => a + b, 0), ...(!known && { partial: true }) });
  } catch (e) { console.error('unlocks', e.message); res.status(502).json({ error: 'stripe' }); }
};

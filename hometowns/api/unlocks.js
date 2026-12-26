// GET: how many five-city packs this browser has paid for, as { packs }. ?session=cs_… adds one just bought.
// Session ids sit in an HttpOnly cookie, which outlives the storage Safari clears after a week away.
const stripe = require('./_stripe');
const NAME = 'ht_packs', MAX = 19;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const raw = (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(NAME + '='));
  const added = new URL(req.url, 'http://x').searchParams.get('session');
  const ids = [...new Set([...(raw ? raw.slice(NAME.length + 1).split('.') : []), added || ''])].filter(stripe.validId).slice(0, MAX);
  if (!ids.length) return res.status(200).json({ packs: 0 });
  if (!stripe.on()) return res.status(503).json({ error: 'not-open' });
  try {
    const ok = await Promise.all(ids.map(stripe.isPaid)), paid = ids.filter((_, i) => ok[i]);
    res.setHeader('Set-Cookie', `${NAME}=${paid.join('.')}; Path=/; Max-Age=${paid.length ? 34560000 : 0}; HttpOnly; Secure; SameSite=Lax`);
    res.status(200).json({ packs: paid.length });
  } catch (e) { console.error('unlocks', e.message); res.status(502).json({ error: 'stripe' }); }
};

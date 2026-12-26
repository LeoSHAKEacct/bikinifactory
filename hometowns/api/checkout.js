// POST ?packs=n: starts a Stripe Checkout for n packs of five more cities at $1 each, returns { url }.
const stripe = require('./_stripe');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!stripe.on()) return res.status(503).json({ error: 'not-open' });
  const packs = String(Math.min(19, Math.max(1, parseInt(new URL(req.url, 'http://x').searchParams.get('packs'), 10) || 1)));
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const origin = `${/^localhost(:|$)/.test(host) ? 'http' : 'https'}://${host}`;
  try {
    const s = await stripe.call('POST', 'checkout/sessions', {
      mode: 'payment',
      'payment_method_types[0]': 'card', // includes Apple Pay and Google Pay, and settles at once
      'line_items[0][quantity]': packs,
      'line_items[0][price_data][currency]': 'usd',
      'line_items[0][price_data][unit_amount]': '100',
      'line_items[0][price_data][product_data][name]': 'Hoptowns: 5 more cities',
      'metadata[app]': 'hometowns',
      'metadata[packs]': packs,
      'payment_intent_data[metadata][app]': 'hometowns',
      success_url: `${origin}/?paid={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/`,
    });
    res.status(200).json({ url: s.url });
  } catch (e) { console.error('checkout', e.message); res.status(502).json({ error: 'stripe' }); }
};

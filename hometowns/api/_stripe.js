// Stripe over plain HTTPS. Needs STRIPE_SECRET_KEY on the Vercel project.
// A purchase is a paid Checkout session for one or more packs, and Stripe is asked about it every time.
const KEY = () => (process.env.STRIPE_SECRET_KEY || '').trim();
const on = () => !!KEY();

async function call(method, path, params) {
  const r = await fetch('https://api.stripe.com/v1/' + path, {
    method,
    headers: { Authorization: 'Bearer ' + KEY(), 'Content-Type': 'application/x-www-form-urlencoded', 'Stripe-Version': '2024-06-20' },
    body: params ? new URLSearchParams(params).toString() : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error((j.error && j.error.message) || 'stripe ' + r.status), { status: r.status });
  return j;
}

const validId = id => /^cs_[A-Za-z0-9_]{10,200}$/.test(id);

// How many packs this session bought here, 0 if unpaid or refunded; throws if Stripe can't be asked
async function bought(id) {
  let s;
  try { s = await call('GET', `checkout/sessions/${id}?expand[]=payment_intent.latest_charge`); }
  catch (e) { if (e.status === 404) return 0; throw e; }
  const charge = s.payment_intent && s.payment_intent.latest_charge;
  const m = s.metadata || {};
  if (s.payment_status !== 'paid' || m.app !== 'hometowns' || (charge && charge.refunded)) return 0;
  return Math.max(1, parseInt(m.packs, 10) || 1); // sessions from before December 27, 2026 don't say, and were always 1
}
module.exports = { on, call, validId, bought };

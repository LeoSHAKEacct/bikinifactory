// Stripe over plain HTTPS. Needs STRIPE_SECRET_KEY on the Vercel project.
// There are no accounts and no database: a pack is a paid Checkout session, and Stripe is asked every time.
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

// true if this session bought a pack here and wasn't refunded; throws if Stripe can't be asked
async function isPaid(id) {
  let s;
  try { s = await call('GET', `checkout/sessions/${id}?expand[]=payment_intent.latest_charge`); }
  catch (e) { if (e.status === 404) return false; throw e; }
  const charge = s.payment_intent && s.payment_intent.latest_charge;
  return s.payment_status === 'paid' && (s.metadata || {}).app === 'hometowns' && !(charge && charge.refunded);
}
module.exports = { on, call, validId, isPaid };

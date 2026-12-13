// Stripe billing for /app ("Activar"). Needs STRIPE_SECRET_KEY in Vercel (sk_live_… or sk_test_…); without it
// the plan tab falls back to WhatsApp sales. The billing portal must be saved once in Stripe (Settings → Billing).
// No webhook needed:
//   checkout(user, plan, lang, origin)  -> Checkout URL for a monthly subscription in the firm's currency.
//                                          Days left in the free trial are not charged (trial_end).
//   confirm(user, sessionId)            -> after Stripe sends the owner back: checks the session with Stripe
//                                          and activates the plan until the end of the paid (or trial) period.
//   fresh(user)                         -> when a paid period has run out, asks Stripe whether the subscription
//                                          renewed and extends paidUntil (called before every access check).
//   portal(user, origin)                -> Stripe billing portal (card, invoices, cancel).
const db = require('./_db');

const KEY = () => (process.env.STRIPE_SECRET_KEY || process.env.STRIPE_SECRET || process.env.STRIPE_API_KEY || process.env.STRIPE_KEY || '').trim();
const on = () => !!KEY();

// Monthly price per plan, in each site language's currency (whole units). Keep in sync with the prices
// shown on the home pages and in app/app.js.
const PRICES = {
  es: { cur: 'cop', esencial: 200000, inicial: 300000, redes: 1000000 },
  en: { cur: 'usd', esencial: 50, inicial: 75, redes: 250 },
  pt: { cur: 'eur', esencial: 45, inicial: 65, redes: 220 },
  br: { cur: 'brl', esencial: 270, inicial: 400, redes: 1350 },
};
const NAMES = { esencial: 'Esencial', inicial: 'Inicial', redes: 'Redes Sociales' };
const LOCALE = { es: 'es', en: 'en', pt: 'pt', br: 'pt-BR' };
const GRACE = 2 * 864e5; // a renewal can take a little while to go through

// Stripe takes form-encoded bodies with bracketed keys.
function form(obj, pre, out = []) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null || v === '') continue;
    const key = pre ? `${pre}[${k}]` : k;
    if (typeof v === 'object') form(v, key, out);
    else out.push(`${encodeURIComponent(key)}=${encodeURIComponent(v)}`);
  }
  return out.join('&');
}
async function stripe(path, params, method) {
  const m = method || (params ? 'POST' : 'GET');
  const r = await fetch('https://api.stripe.com/v1/' + path, {
    method: m,
    headers: { Authorization: 'Bearer ' + KEY(), 'Content-Type': 'application/x-www-form-urlencoded', 'Stripe-Version': '2024-06-20' },
    body: m === 'POST' ? form(params || {}) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error((j.error && j.error.message) || 'stripe ' + r.status); e.status = r.status; throw e; }
  return j;
}
const periodEnd = s => 1000 * (s.current_period_end || (s.items && s.items.data[0] && s.items.data[0].current_period_end) || 0);

async function checkout(user, plan, lang, origin) {
  const P = PRICES[lang] || PRICES.es;
  if (!P[plan]) throw Object.assign(new Error('plan'), { status: 400 });
  const back = `${origin}/app?lang=${lang}`;
  const meta = { email: user.email, firm: user.firmId, plan, lang };
  const sub = { metadata: meta };
  // Trial days that are left stay free: the first charge happens when the trial ends.
  if (user.trialEnds - Date.now() > 2 * 864e5 && !(user.paidUntil > Date.now())) sub.trial_end = Math.floor(user.trialEnds / 1000);
  const s = await stripe('checkout/sessions', {
    mode: 'subscription',
    line_items: { 0: { quantity: 1, price_data: { currency: P.cur, unit_amount: P[plan] * 100, recurring: { interval: 'month' },
      product_data: { name: `HollyAI · Plan ${NAMES[plan]}` } } } },
    client_reference_id: user.firmId,
    customer: user.stripeCustomer || undefined,
    customer_email: user.stripeCustomer ? undefined : user.email,
    metadata: meta, subscription_data: sub,
    allow_promotion_codes: 'true', locale: LOCALE[lang] || 'auto',
    success_url: `${back}&paid={CHECKOUT_SESSION_ID}`, cancel_url: back,
  });
  return s.url;
}

async function confirm(user, sessionId) {
  if (!/^cs_[\w]+$/.test(sessionId || '')) return false;
  const s = await stripe(`checkout/sessions/${sessionId}?expand[]=subscription`);
  if (s.client_reference_id !== user.firmId || (s.metadata && s.metadata.email) !== user.email) return false;
  if (s.status !== 'complete' || !s.subscription || typeof s.subscription !== 'object') return false;
  const sub = s.subscription;
  if (!['active', 'trialing'].includes(sub.status)) return false;
  const patch = { paidUntil: periodEnd(sub) + GRACE, plan: (s.metadata && s.metadata.plan) || user.plan, stripeCustomer: s.customer, stripeSub: sub.id };
  await db.updateUser(user.email, patch);
  return Object.assign(user, patch);
}

const tried = new Map();
async function fresh(user) {
  if (!on() || !user || !user.stripeSub || !(user.paidUntil < Date.now())) return user;
  const last = tried.get(user.email) || 0;
  if (Date.now() - last < 10 * 60e3) return user; // don't ask Stripe on every WhatsApp message
  tried.set(user.email, Date.now());
  try {
    const sub = await stripe(`subscriptions/${user.stripeSub}`);
    if (['active', 'trialing'].includes(sub.status) && periodEnd(sub) + GRACE > Date.now()) {
      const patch = { paidUntil: periodEnd(sub) + GRACE };
      await db.updateUser(user.email, patch);
      Object.assign(user, patch);
    }
  } catch (_) {}
  return user;
}

async function portal(user, lang, origin) {
  if (!user.stripeCustomer) return '';
  const s = await stripe('billing_portal/sessions', { customer: user.stripeCustomer, return_url: `${origin}/app?lang=${lang}`, locale: LOCALE[lang] || 'auto' });
  return s.url;
}

module.exports = { on, checkout, confirm, fresh, portal, PRICES };

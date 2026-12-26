// Mercado Pago subscriptions for Colombian firms (COP), charged by Mamacitacacao S.A.S. Needs MP_ACCESS_TOKEN
// (production Access Token, APP_USR-…, from mercadopago.com.co → Tus integraciones → your app → Credenciales de producción).
// Same interface as _stripe.js; _pay.js picks one. No webhook needed:
//   checkout(user, plan, lang, origin) -> creates a subscription plan (preapproval_plan) for this firm and returns its
//                                         payment page. Days left in the free trial are free (free_trial).
//   confirm(user, id)                  -> Mercado Pago sends the owner back with ?preapproval_id=…: checks that the
//                                         subscription belongs to this firm's plan and is authorized, then activates.
//   fresh(user)                        -> when the paid period has run out, asks Mercado Pago whether it renewed.
//   portal()                           -> Mercado Pago's own page where the payer manages or cancels subscriptions.
const db = require('./_db');
const { PRICES } = require('./_stripe');

const KEY = () => (process.env.MP_ACCESS_TOKEN || process.env.MERCADOPAGO_ACCESS_TOKEN || '').trim();
const on = () => !!KEY();
const NAMES = { esencial: 'Esencial', inicial: 'Inicial', redes: 'Redes Sociales' };
const GRACE = 3 * 864e5; // Mercado Pago retries failed renewals over a few days

async function mp(path, body, method) {
  const m = method || (body ? 'POST' : 'GET');
  const r = await fetch('https://api.mercadopago.com/' + path, {
    method: m, headers: { Authorization: 'Bearer ' + KEY(), 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.message || 'mercadopago ' + r.status); e.status = r.status; throw e; }
  return j;
}

async function checkout(user, plan) {
  const P = PRICES.es;
  if (!P[plan]) throw Object.assign(new Error('plan'), { status: 400 });
  const auto = { frequency: 1, frequency_type: 'months', transaction_amount: P[plan], currency_id: 'COP' };
  const days = Math.floor((user.trialEnds - Date.now()) / 864e5);
  if (days >= 2 && !(user.paidUntil > Date.now())) auto.free_trial = { frequency: days, frequency_type: 'days' };
  const p = await mp('preapproval_plan', { reason: `HollyAI Ley · Plan ${NAMES[plan]}`, auto_recurring: auto,
    back_url: 'https://ley.hollyai.app/app?lang=es', external_reference: `${user.firmId}|${plan}` });
  await db.updateUser(user.email, { mpPlan: `${p.id}|${plan}` });
  return p.init_point;
}

const until = s => Date.parse(s.next_payment_date || '') || 0;

async function confirm(user, id) {
  if (!/^[\w-]{8,64}$/.test(id || '') || !user.mpPlan) return false;
  const s = await mp(`preapproval/${encodeURIComponent(id)}`);
  const [planId, plan] = user.mpPlan.split('|');
  if (s.preapproval_plan_id !== planId || s.status !== 'authorized') return false;
  const patch = { paidUntil: Math.max(until(s), Date.now()) + GRACE, plan: plan || user.plan, mpSub: s.id };
  await db.updateUser(user.email, patch);
  return Object.assign(user, patch);
}

const tried = new Map();
async function fresh(user) {
  if (!on() || !user || !user.mpSub || !(user.paidUntil < Date.now())) return user;
  if (Date.now() - (tried.get(user.email) || 0) < 10 * 60e3) return user;
  tried.set(user.email, Date.now());
  try {
    const s = await mp(`preapproval/${encodeURIComponent(user.mpSub)}`);
    if (s.status === 'authorized' && until(s) + GRACE > Date.now()) {
      const patch = { paidUntil: until(s) + GRACE };
      await db.updateUser(user.email, patch);
      Object.assign(user, patch);
    }
  } catch (_) {}
  return user;
}

const portal = async user => (user.mpSub ? 'https://www.mercadopago.com.co/subscriptions' : '');

// ---------- one-time payments (consultations with the lawyer, see _consult.js) ----------
// Checkout Pro: returns the payment page. Mercado Pago sends the client back with ?payment_id=… and also notifies
// notification_url; both are checked against Mercado Pago itself (paid()).
async function oneTime({ id, title, amount, email, back }) {
  const p = await mp('checkout/preferences', {
    items: [{ id, title, quantity: 1, unit_price: amount, currency_id: 'COP' }],
    payer: email ? { email } : undefined, external_reference: id, statement_descriptor: 'HOLLYAI',
    back_urls: { success: back, pending: back, failure: back }, auto_return: 'approved',
    notification_url: 'https://ley.hollyai.app/api/consulta?mp=1',
  });
  return { pref: p.id, url: p.init_point };
}
// The payment, if it is approved: { id, ref, amount }.
async function paid(paymentId) {
  if (!/^\d{6,24}$/.test(String(paymentId || ''))) return null;
  const p = await mp('v1/payments/' + paymentId);
  return p.status === 'approved' ? { id: String(p.id), ref: p.external_reference || '', amount: Number(p.transaction_amount) || 0 } : null;
}

module.exports = { on, checkout, confirm, fresh, portal, oneTime, paid };

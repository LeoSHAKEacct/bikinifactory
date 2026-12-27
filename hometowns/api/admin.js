// The numbers on hoptowns.com/admin: accounts from the database, money from Stripe. POST { code } once, then { device }.
// The code is checked, and wrong tries are counted, inside the database (function hoptowns_admin_numbers). It isn't in this repository.
const stripe = require('./_stripe');
const { API, KEY } = require('./_account');

async function sales() {
  let cents = 0, back = 0, count = 0, after = ''; const people = new Set();
  for (let page = 0; page < 40; page++) {
    const list = await stripe.call('GET', 'checkout/sessions?limit=100&status=complete&expand[]=data.payment_intent.latest_charge' + (after && '&starting_after=' + after));
    for (const s of list.data) {
      after = s.id;
      if (s.payment_status !== 'paid' || (s.metadata || {}).app !== 'hometowns') continue; // the Stripe account may sell other things too
      const refunded = s.payment_intent?.latest_charge?.amount_refunded || 0;
      cents += s.amount_total; back += refunded;
      if (refunded < s.amount_total) { count++; people.add(s.customer_details?.email?.toLowerCase() || s.id); }
    }
    if (!list.has_more) return { cents: cents - back, back, count, people: people.size };
  }
  return { cents: cents - back, back, count, people: people.size, more: true };
}

// Free codes: { device, codes: { make, note, uses } or { stop } or {} } answers with all of them
async function codes(device, { make, note, uses, stop }) {
  const r = await fetch(API + '/rest/v1/rpc/hoptowns_admin_codes', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ device, make: typeof make === 'string' ? make.slice(0, 40) : null, note: String(note || '').slice(0, 60), uses: Math.min(10000, Math.max(1, parseInt(uses, 10) || 1)), stop: typeof stop === 'string' ? stop.slice(0, 20) : null }) });
  const j = await r.json(); if (!r.ok) throw new Error(j.message || r.status);
  return j;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  let body = req.body; if (typeof body === 'string') try { body = JSON.parse(body); } catch { body = null; }
  const text = v => typeof v === 'string' && v.length <= 100 ? v : null, code = text(body?.code), device = text(body?.device);
  if (!code && !device) return res.status(401).json({ error: 'code' });
  if (body.codes && typeof body.codes === 'object') {
    try { const j = await codes(device, body.codes); return res.status(j.error === 'code' ? 401 : j.error ? 400 : 200).json(j); }
    catch (e) { console.error('admin', e.message); return res.status(502).json({ error: 'database' }); }
  }
  let numbers;
  try {
    const r = await fetch(API + '/rest/v1/rpc/hoptowns_admin_numbers', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ code, device }) });
    numbers = await r.json();
    if (!r.ok) throw new Error(numbers.message || r.status);
  } catch (e) { console.error('admin', e.message); return res.status(502).json({ error: 'database' }); }
  if (numbers.error) return res.status(numbers.error === 'locked' ? 429 : 401).json({ error: numbers.error });
  let money = null;
  try { if (stripe.on()) money = await sales(); } catch (e) { console.error('admin', e.message); }
  res.status(200).json({ ...numbers, money });
};

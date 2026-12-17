// Picks how a firm pays: Colombian firms (lang es, COP) through Mercado Pago (Mamacitacacao S.A.S.) when
// MP_ACCESS_TOKEN is set; everyone else, or es while Mercado Pago isn't set up, through Stripe (SHAKEapp Inc.).
const stripe = require('./_stripe');
const mp = require('./_mp');

const via = lang => (lang === 'es' && mp.on() ? mp : stripe);
const on = lang => via(lang).on();
const provider = lang => (via(lang) === mp ? 'mp' : stripe.on() ? 'stripe' : '');
const checkout = (user, plan, lang, origin) => via(lang).checkout(user, plan, lang, origin);
// cs_… comes back from Stripe Checkout; anything else is a Mercado Pago preapproval id.
const confirm = (user, id) => (/^cs_/.test(id) ? stripe.confirm(user, id) : mp.confirm(user, id));
const fresh = async user => (user && user.mpSub ? mp.fresh(user) : stripe.fresh(user));
const portal = (user, lang, origin) => (user.mpSub && (lang === 'es' || !user.stripeCustomer) ? mp.portal(user) : stripe.portal(user, lang, origin));
const hasPortal = user => !!(user.mpSub || user.stripeCustomer);

module.exports = { on, provider, checkout, confirm, fresh, portal, hasPortal };

// Admin API. Password = ADMIN_PASSWORD env var.
//   POST { password }                                  -> { leads: [...] }   "Empezar" signups
//   POST { password, action: 'accounts' }              -> { accounts: [...] } platform accounts with trial/paid status
//   POST { password, action: 'extend', email, days, plan } adds paid days after a payment (days < 0 removes them)
//   POST { password, action: 'resetlink', email, lang }    -> { link } a 2-hour link to set a new password, to send by hand
const { ready, allLeads, okPassword } = require('./_store');
const db = require('./_db');
const { resetUrl } = require('./_auth');
const fails = new Map();

// One-off WhatsApp setup (redeploy after changing WA_TOKEN), run with WA_SETUP_KEY (set in Vercel only while setting up): uses WA_TOKEN on the
// server to find the WhatsApp Business account and its phone numbers, and (subscribe: true) points that
// account's webhook at /api/wa. Returns no secrets.
async function waSetup(b, req) {
  const G = 'https://graph.facebook.com/v21.0', T = (process.env.WA_TOKEN || '').trim();
  const g = async (path, opt = {}) => {
    const r = await fetch(G + path, Object.assign({ headers: { Authorization: `Bearer ${T}`, 'Content-Type': 'application/json' } }, opt));
    return r.json().catch(() => ({}));
  };
  const out = { tokenSet: !!T };
  if (!T) return out;
  const dbg = await g(`/debug_token?input_token=${encodeURIComponent(T)}`);
  const d = dbg.data || {};
  out.token = dbg.error ? { error: dbg.error.message } : { valid: d.is_valid, type: d.type, app: d.application, appId: d.app_id, expires: d.expires_at, scopes: d.scopes };
  if (Array.isArray(b.get)) { // read-only lookups during setup
    out.get = {};
    for (const path of b.get.slice(0, 8)) if (/^\/[\w./?=,&{}-]+$/.test(path)) out.get[path] = await g(path);
  }
  out.granular = d.granular_scopes;
  if (b.appWebhook && d.app_id && process.env.META_APP_SECRET) {
    // App-level webhook (same as Meta → WhatsApp → Configuration): needs an app token = app_id|app_secret.
    const host = `https://${req.headers['x-forwarded-host'] || req.headers.host}`;
    const appToken = `${d.app_id}|${process.env.META_APP_SECRET.trim()}`;
    out.secretLen = process.env.META_APP_SECRET.trim().length; out.secretHex = /^[0-9a-f]+$/.test(process.env.META_APP_SECRET.trim());
    const form = new URLSearchParams({ object: 'whatsapp_business_account', callback_url: `${host}/api/wa`, verify_token: process.env.WA_VERIFY_TOKEN || '', fields: 'messages', access_token: appToken });
    const r = await fetch(`${G}/${d.app_id}/subscriptions`, { method: 'POST', body: form });
    out.appWebhook = await r.json().catch(() => ({}));
    const l = await fetch(`${G}/${d.app_id}/subscriptions?access_token=${encodeURIComponent(appToken)}`);
    out.appSubscriptions = ((await l.json().catch(() => ({}))).data || []).map(x => ({ object: x.object, callback_url: x.callback_url, active: x.active, fields: (x.fields || []).map(f => f.name) }));
  }
  const wabas = new Set(b.waba ? [String(b.waba)] : []);
  for (const gs of d.granular_scopes || []) if (/whatsapp/.test(gs.scope)) (gs.target_ids || []).forEach(id => wabas.add(id));
  out.wabas = [];
  for (const id of wabas) {
    const w = await g(`/${id}?fields=id,name,currency,timezone_id`);
    const ph = await g(`/${id}/phone_numbers?fields=id,display_phone_number,verified_name,status,quality_rating,code_verification_status,platform_type,name_status`);
    const entry = { id, name: w.name, error: w.error && w.error.message, phones: ph.data || [], phonesError: ph.error && ph.error.message };
    if (b.subscribe) {
      const host = `https://${req.headers['x-forwarded-host'] || req.headers.host}`;
      entry.subscribe = await g(`/${id}/subscribed_apps`, { method: 'POST', body: JSON.stringify({ override_callback_uri: `${host}/api/wa`, verify_token: process.env.WA_VERIFY_TOKEN }) });
    }
    entry.subscribedApps = await g(`/${id}/subscribed_apps`);
    out.wabas.push(entry);
  }
  return out;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const f = fails.get(ip) || { n: 0, t: 0 };
  if (f.n >= 10 && Date.now() - f.t < 15 * 60 * 1000) return res.status(429).json({ error: 'Demasiados intentos' });
  let b = req.body;
  try { if (typeof b === 'string') b = JSON.parse(b || '{}'); } catch (_) { b = {}; }
  if (b && b.action === 'wa-setup') {
    const k = process.env.WA_SETUP_KEY;
    if (!k || String(b.key || '') !== k) { fails.set(ip, { n: f.n + 1, t: Date.now() }); return res.status(401).json({ error: 'no' }); }
    try { return res.json(await waSetup(b, req)); } catch (e) { return res.status(500).json({ error: e.message }); }
  }
  if (!okPassword((b || {}).password)) { fails.set(ip, { n: f.n + 1, t: Date.now() }); return res.status(401).json({ error: 'Contraseña incorrecta' }); }
  fails.delete(ip);
  if (b.action === 'resetlink') {
    try {
      const u = await db.getUser(String(b.email || '').toLowerCase());
      if (!u) return res.status(404).json({ error: 'Cuenta no encontrada' });
      return res.json({ link: resetUrl(req, u, ['es', 'en', 'pt', 'br'].includes(b.lang) ? b.lang : 'es') });
    } catch (e) { return res.status(500).json({ error: 'No se pudo crear el enlace' }); }
  }
  if (b.action === 'accounts' || b.action === 'extend') {
    if (!ready() && !db.usingSupabase()) return res.json({ accounts: [], warning: 'Almacenamiento no conectado' });
    try {
      if (b.action === 'extend') {
        const u = await db.getUser(String(b.email || '').toLowerCase());
        if (!u) return res.status(404).json({ error: 'Cuenta no encontrada' });
        const days = Math.max(-400, Math.min(400, parseInt(b.days, 10) || 0));
        const base = Math.max(Date.now(), u.paidUntil || 0);
        const paidUntil = days > 0 ? base + days * 864e5 : 0;
        await db.updateUser(u.email, { paidUntil, plan: ['esencial', 'inicial', 'redes'].includes(b.plan) ? b.plan : u.plan || '' });
      }
      const accounts = (await db.allUsers()).map(u => ({ email: u.email, name: u.name, firm: u.firm || '', phone: u.phone || '', created: u.created,
        trialEnds: u.trialEnds, paidUntil: u.paidUntil || 0, plan: u.plan || '', access: db.access(u) }));
      return res.json({ accounts, store: db.usingSupabase() ? 'Supabase' : 'Blob' });
    } catch (e) { return res.status(500).json({ error: 'No se pudieron leer las cuentas' }); }
  }
  if (!ready()) return res.json({ leads: [], warning: 'Almacenamiento no conectado' });
  try { return res.json({ leads: await allLeads() }); }
  catch (e) { return res.status(500).json({ error: 'No se pudieron leer los registros' }); }
};

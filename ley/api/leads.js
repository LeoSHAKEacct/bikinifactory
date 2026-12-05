// Admin API. Password = ADMIN_PASSWORD env var.
//   POST { password }                                  -> { leads: [...] }   "Empezar" signups
//   POST { password, action: 'accounts' }              -> { accounts: [...] } platform accounts with trial/paid status
//   POST { password, action: 'extend', email, days, plan } adds paid days after a payment (days < 0 removes them)
//   POST { password, action: 'resetlink', email, lang }    -> { link } a 2-hour link to set a new password, to send by hand
const { ready, allLeads, okPassword } = require('./_store');
const db = require('./_db');
const { resetUrl } = require('./_auth');
const fails = new Map();

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const f = fails.get(ip) || { n: 0, t: 0 };
  if (f.n >= 10 && Date.now() - f.t < 15 * 60 * 1000) return res.status(429).json({ error: 'Demasiados intentos' });
  let b = req.body;
  try { if (typeof b === 'string') b = JSON.parse(b || '{}'); } catch (_) { b = {}; }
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

// Signing helpers shared by /api/account (session cookie, password-reset links) and /api/leads (admin reset links).
const crypto = require('crypto');

function secret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const t = process.env.BLOB_READ_WRITE_TOKEN || process.env.SUPABASE_SERVICE_ROLE_KEY;
  return t ? crypto.createHash('sha256').update('ley-session|' + t).digest('hex') : '';
}
const b64 = s => Buffer.from(s).toString('base64url');
const sign = data => crypto.createHmac('sha256', secret()).update(data).digest('base64url');
function check(data, sig) {
  if (!data || !sig || !secret()) return false;
  const a = Buffer.from(sig), b = Buffer.from(sign(data));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Password-reset link: valid for 2 hours and only until the password changes (it carries part of the current hash).
const RESET_MS = 2 * 60 * 60 * 1000;
function makeReset(user) {
  const data = b64(JSON.stringify({ e: user.email, h: user.hash.slice(0, 16), x: Date.now() + RESET_MS }));
  return data + '.' + sign('reset|' + data);
}
function readReset(token) {
  const [data, sig] = String(token || '').split('.');
  if (!data || !check('reset|' + data, sig)) return null;
  try { const t = JSON.parse(Buffer.from(data, 'base64url').toString()); return t.x > Date.now() ? t : null; } catch (_) { return null; }
}
const siteUrl = req => (process.env.SITE_URL || `https://${req.headers['x-forwarded-host'] || req.headers.host}`).replace(/\/$/, '');
const resetUrl = (req, user, lang) => `${siteUrl(req)}/app?lang=${lang || 'es'}#reset=${makeReset(user)}`;

module.exports = { secret, b64, sign, check, makeReset, readReset, resetUrl, RESET_MS };

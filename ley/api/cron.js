// Runs every 10 minutes (Supabase pg_cron + pg_net POSTs https://ley.hollyai.app/api/cron?key=…; the key is only in that
// cron job, its SHA-256 is KEY_HASH). Sends the WhatsApp alerts held during lawyers' quiet hours as a morning summary.
const crypto = require('crypto');
const { morning } = require('./wa');
const KEY_HASH = '7c49db4a5222da0a9e9144889feeb6e295c636bb768ccea1188d270104538369';

module.exports = async (req, res) => {
  const got = String((req.query || {}).key || '');
  const h = crypto.createHash('sha256').update(got).digest('hex');
  if (!got || !crypto.timingSafeEqual(Buffer.from(h), Buffer.from(KEY_HASH))) return res.status(403).send('forbidden');
  try { return res.status(200).json(Object.assign({ ok: true }, await morning())); }
  catch (e) { console.error('cron', e.message); return res.status(500).json({ ok: false }); }
};

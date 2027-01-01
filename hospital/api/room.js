// Relay between the patient's phone (QR page) and the doctor's screen.
// Stores transcript lines for 2 hours in Upstash Redis (Vercel Marketplace
// "Upstash for Redis" sets KV_REST_API_URL / KV_REST_API_TOKEN automatically).
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const SALA = /^[A-Z0-9]{6}$/;

async function redis(cmd) {
  const r = await fetch(URL_, { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
  if (!r.ok) throw new Error('redis ' + r.status);
  return (await r.json()).result;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!URL_ || !TOKEN) return res.status(503).json({ error: 'relay_not_configured' });
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const sala = String((req.method === 'GET' ? req.query.sala : body.sala) || '').toUpperCase();
  if (!SALA.test(sala)) return res.status(400).json({ error: 'bad_room' });
  const key = 'careflow:sala:' + sala;
  try {
    if (req.method === 'POST') {
      const text = String(body.text || '').trim().slice(0, 2000);
      if (!text) return res.status(400).json({ error: 'empty' });
      const n = await redis(['RPUSH', key, JSON.stringify({ t: Date.now(), who: body.who === 'doctor' ? 'doctor' : 'paciente', text })]);
      await redis(['EXPIRE', key, 7200]);
      if (n > 600) await redis(['LTRIM', key, -600, -1]);
      return res.status(200).json({ ok: true, n });
    }
    if (req.method === 'GET') {
      const from = Math.max(0, parseInt(req.query.from, 10) || 0);
      const rows = await redis(['LRANGE', key, from, -1]) || [];
      return res.status(200).json({ lines: rows.map(r => { try { return JSON.parse(r); } catch { return null; } }).filter(Boolean), next: from + rows.length });
    }
    return res.status(405).json({ error: 'method' });
  } catch (e) {
    return res.status(502).json({ error: 'relay_error' });
  }
};

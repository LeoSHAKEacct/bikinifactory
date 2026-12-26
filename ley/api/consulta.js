// Booking a consultation with HollyAI's lawyer (page: /abogada). See _consult.js.
//   GET  /api/consulta?slots=1                 free appointment times (next 14 days)
//   GET  /api/consulta?q=ID[&payment_id=…]     a booking's state; with payment_id, checks the payment with Mercado Pago
//   POST /api/consulta {kind,name,email,phone,slot,mode,accept}   books; returns the payment page or the WhatsApp link
//   POST /api/consulta?mp=1                    Mercado Pago payment notification (verified with Mercado Pago itself)
const db = require('./_db');
const C = require('./_consult');
let waitUntil = p => p; try { ({ waitUntil } = require('@vercel/functions')); } catch (_) {}

const hits = new Map();
const tooMany = (k, n, ms) => { const now = Date.now(), a = (hits.get(k) || []).filter(t => now - t < ms); a.push(now); hits.set(k, a); return a.length > n; };
const clean = (v, n) => String(v || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const okEmail = e => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(e);
const pub = c => c && ({ id: c.id, kind: c.kind, status: c.status, slot: c.slot || 0, mode: c.mode, amount: c.amount, wa: C.waLink(c) });

module.exports = async (req, res) => {
  if (!db.usingSupabase()) return res.status(503).json({ error: 'No disponible.' });
  const q = req.query || {};
  try {
    if (req.method === 'GET') {
      if (q.slots) return res.json({ slots: C.slots(await db.takenSlots(Date.now(), Date.now() + 16 * 864e5)), prices: C.PRICES, lawyer: { name: C.LAWYER.name, title: C.LAWYER.title } });
      if (/^[a-f0-9]{8}$/.test(q.q || '')) {
        let c = q.payment_id ? await C.confirmPayment(String(q.payment_id)) : null;
        if (!c || c.id !== q.q) c = await db.getConsult(q.q);
        return c ? res.json(pub(c)) : res.status(404).json({ error: 'No encontrada.' });
      }
      return res.status(400).json({ error: 'bad request' });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' });

    if (q.mp) {
      // Mercado Pago: { type: 'payment', data: { id } } (or ?topic=payment&id=…). Answer at once, check after.
      const b = req.body || {};
      const id = (b.data && b.data.id) || q['data.id'] || (q.topic === 'payment' && q.id);
      if (id && (b.type || q.type || q.topic || 'payment') === 'payment') waitUntil(C.confirmPayment(String(id)).catch(e => console.error('mp notify', e.message)));
      return res.status(200).json({ ok: true });
    }

    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0];
    if (tooMany('b:' + ip, 6, 3600e3)) return res.status(429).json({ error: 'Demasiados intentos. Prueba más tarde.' });
    const b = req.body || {};
    const kind = b.kind === 'cita' ? 'cita' : b.kind === 'escrita' ? 'escrita' : '';
    const name = clean(b.name, 80), email = clean(b.email, 120).toLowerCase(), phone = clean(b.phone, 30).replace(/[^\d+]/g, '');
    const d = phone.replace(/\D/g, ''), full = d.length === 10 && d.startsWith('3') ? '57' + d : d;
    if (!kind || name.length < 2 || !okEmail(email) || full.length < 11 || full.length > 15) return res.status(400).json({ error: 'Revisa tu nombre, email y WhatsApp.' });
    if (!b.accept) return res.status(400).json({ error: 'Acepta la política de privacidad para continuar.' });
    return res.json(await C.book({ kind, name, email, phone: full, slot: b.slot, mode: b.mode }));
  } catch (e) {
    console.error('consulta', e.status || '', e.message);
    return res.status(e.status && e.status < 500 ? e.status : 500).json({ error: e.status && e.status < 500 ? e.message : 'No pudimos completar la reserva. Inténtalo de nuevo.' });
  }
};

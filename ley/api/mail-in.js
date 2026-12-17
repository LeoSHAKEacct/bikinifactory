// Cases that arrive by email. Each firm has a case address, casos-<code>@<MAIL_IN_DOMAIN> (shown in /app → Inicio),
// and forwards its contact inbox there (Gmail/Outlook auto-forward). Postmark receives the mail and POSTs it here as JSON;
// Holly (Claude) reads it with its attachments, skips anything that isn't a legal inquiry and alerts the right lawyer
// on WhatsApp, exactly like a WhatsApp case (wa.js → emailCase).
// Setup: Postmark → Server → Inbound stream: inbound domain = MAIL_IN_DOMAIN (MX record of that domain → inbound.postmarkapp.com),
//   webhook URL = https://ley.hollyai.app/api/mail-in. MAIL_IN_DOMAIN defaults to in.hollyai.app.
// Authenticity: the webhook URL in Postmark carries ?key=… whose SHA-256 is KEY_HASH below (the key itself is only in
// Postmark's settings), or MAIL_IN_KEY if set in Vercel. Without a key, the message is looked up in Postmark with POSTMARK_TOKEN.
// Vercel caps request bodies at 4.5 MB, so very large attachments don't get through.
const crypto = require('crypto');
const db = require('./_db');
const { emailCase } = require('./wa');
let waitUntil = p => p; try { ({ waitUntil } = require('@vercel/functions')); } catch (_) {}

const KEY_HASH = 'e70439a473445227437198cbf371170bfef183e26bc9b922aa384f56bbe770da';
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const hdr = (m, name) => ((m.Headers || []).find(h => String(h.Name).toLowerCase() === name) || {}).Value || '';
const stripHtml = h => String(h || '').replace(/<(style|script)[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, '\n')
  .replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/[ \t]+/g, ' ').replace(/\n\s*\n\s*\n+/g, '\n\n').trim();

// Which firm: the address it was sent to (casos-abc123@…), or the +hash of a Postmark inbound address.
function codeOf(m) {
  const addrs = [m.OriginalRecipient, hdr(m, 'x-forwarded-to'), hdr(m, 'delivered-to'), m.To, m.Cc, m.Bcc]
    .concat((m.ToFull || []).concat(m.CcFull || [], m.BccFull || []).map(x => x.Email)).filter(Boolean).join(' ').toLowerCase();
  const hit = addrs.match(/casos-([a-z0-9]{6})@/);
  if (hit) return hit[1];
  const hash = String(m.MailboxHash || '').toLowerCase().replace(/^casos-/, '');
  return /^[a-z0-9]{6}$/.test(hash) ? hash : '';
}

// Mail that is never a client: auto-replies, mailing lists, bounces, spam, our own messages.
function automatic(m, from) {
  const auto = hdr(m, 'auto-submitted').toLowerCase();
  if (auto && auto !== 'no') return 'auto-submitted';
  if (/^(bulk|list|junk)$/i.test(hdr(m, 'precedence').trim())) return 'bulk';
  if (hdr(m, 'list-unsubscribe') || hdr(m, 'list-id')) return 'mailing list';
  if (/^yes/i.test(hdr(m, 'x-spam-status'))) return 'spam';
  if (/^(mailer-daemon|postmaster)@/i.test(from)) return 'bounce';
  const own = (String(process.env.MAIL_FROM || '').match(/[^<\s]+@[^>\s]+/) || [])[0];
  if (own && from === own.toLowerCase()) return 'own';
  return '';
}

// Did Postmark really receive this message? (its inbound MessageID, checked with our server token)
async function real(m) {
  if (!/^[\w-]{10,64}$/.test(String(m.MessageID || ''))) return false;
  try {
    const r = await fetch(`https://api.postmarkapp.com/messages/inbound/${m.MessageID}/details`, {
      headers: { Accept: 'application/json', 'X-Postmark-Server-Token': process.env.POSTMARK_TOKEN.trim() } });
    if (!r.ok) { console.error('mail-in verify', r.status); return false; }
    const d = await r.json();
    return String(d.Subject || '') === String(m.Subject || '') && String(d.From || '').toLowerCase() === String(m.From || '').toLowerCase();
  } catch (e) { console.error('mail-in verify', e.message); return false; }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).send('method not allowed');
  if (!db.usingSupabase()) return res.status(503).json({ ok: false, reason: 'not configured' });
  const got = String((req.query || {}).key || ''), key = (process.env.MAIL_IN_KEY || '').trim();
  const keyed = !!got && (same(crypto.createHash('sha256').update(got).digest('hex'), KEY_HASH) || (!!key && same(got, key)));
  if (got && !keyed) return res.status(403).send('forbidden');
  let m = req.body;
  if (typeof m === 'string') { try { m = JSON.parse(m); } catch (_) { m = null; } }
  if (!m || typeof m !== 'object') return res.status(400).send('bad json');
  if (!keyed && !(process.env.POSTMARK_TOKEN && await real(m))) return res.status(403).send('unknown message');

  const from = String((m.FromFull && m.FromFull.Email) || m.From || '').trim().toLowerCase();
  const code = codeOf(m);
  const google = /^forwarding-noreply@google\.com$/.test(from);
  const skip = !code ? 'no firm code' : google ? '' : automatic(m, from);
  if (skip) { console.log('mail-in skip', skip, code); return res.status(200).json({ ok: true, skipped: skip }); }

  const files = (m.Attachments || [])
    .filter(a => a && a.Content && !(a.ContentID && /^image\//.test(a.ContentType))) // inline images are signatures and logos
    .map(a => ({ name: String(a.Name || 'file').slice(0, 120), type: String(a.ContentType || '').toLowerCase().split(';')[0], data: a.Content }));
  const job = {
    messageId: String(m.MessageID || hdr(m, 'message-id') || ''), from, fromName: String((m.FromFull && m.FromFull.Name) || m.FromName || '').slice(0, 80),
    subject: String(m.Subject || '').slice(0, 300), text: (m.TextBody && m.TextBody.trim()) || stripHtml(m.HtmlBody), files,
  };
  // Answer Postmark right away (it retries slow webhooks) and read the email after the response.
  waitUntil((async () => {
    try {
      const firmId = await db.firmByCode(code);
      if (!firmId) return console.log('mail-in unknown firm', code);
      console.log('mail-in', code, JSON.stringify(await emailCase(Object.assign({ firmId }, job))));
    } catch (e) { console.error('mail-in', e.message); }
  })());
  return res.status(200).json({ ok: true });
};

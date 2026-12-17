// WhatsApp Cloud API helpers (Meta). Configure in Vercel → Project ley → Settings → Environment Variables:
//   WA_TOKEN          permanent access token of a System User with whatsapp_business_messaging
//   WA_PHONE_ID       "Phone number ID" of Holly's WhatsApp number (WhatsApp Manager → API setup)
//   WA_VERIFY_TOKEN   any secret string; the same one goes in the Meta webhook settings
//   META_APP_SECRET   App secret (App settings → Basic), used to check webhook signatures
//   WA_NUMBER         Holly's number in international format, digits only (shown in /app as a wa.me link)

const GRAPH = 'https://graph.facebook.com/v21.0';
const waReady = () => !!(process.env.WA_TOKEN && process.env.WA_PHONE_ID);
const digits = p => String(p || '').replace(/\D/g, '');

async function send(to, payload) {
  const r = await fetch(`${GRAPH}/${process.env.WA_PHONE_ID}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${(process.env.WA_TOKEN || '').trim()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(Object.assign({ messaging_product: 'whatsapp', recipient_type: 'individual', to: digits(to) }, payload)),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error((j.error && j.error.message) || 'WhatsApp send failed'); e.code = j.error && j.error.code; throw e; }
  return j;
}
const text = (to, body) => send(to, { type: 'text', text: { body: body.slice(0, 4000), preview_url: false } });
const buttons = (to, body, btns) => send(to, { type: 'interactive', interactive: { type: 'button', body: { text: body.slice(0, 1024) },
  action: { buttons: btns.slice(0, 3).map(([id, title]) => ({ type: 'reply', reply: { id, title: title.slice(0, 20) } })) } } });
const listMsg = (to, body, button, rows) => send(to, { type: 'interactive', interactive: { type: 'list', body: { text: body.slice(0, 1024) },
  action: { button: button.slice(0, 20), sections: [{ title: button.slice(0, 24), rows: rows.slice(0, 10).map(([id, title, description]) => ({ id, title: title.slice(0, 24), description: (description || '').slice(0, 72) })) }] } } });

// Uploads a file (Buffer) to WhatsApp and returns its media id, so it can be forwarded like a client's document.
async function upload(buf, mime, filename) {
  const fd = new FormData();
  fd.append('messaging_product', 'whatsapp'); fd.append('type', mime);
  fd.append('file', new Blob([buf], { type: mime }), filename || 'file');
  const r = await fetch(`${GRAPH}/${process.env.WA_PHONE_ID}/media`, { method: 'POST', headers: { Authorization: `Bearer ${(process.env.WA_TOKEN || '').trim()}` }, body: fd });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.id) throw new Error((j.error && j.error.message) || 'WhatsApp upload failed');
  return j.id;
}

module.exports = { waReady, digits, send, text, buttons, listMsg, upload };

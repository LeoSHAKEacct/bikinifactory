// Client intake on WhatsApp: Holly (Claude) interviews a prospective client, then hands the firm a case.
//   ANTHROPIC_API_KEY  Claude API key (console.anthropic.com → API keys). Without it Holly takes the first
//                      message as the case and passes it on without an interview.
const AREAS = ['laboral', 'familia', 'penal', 'civil', 'comercial', 'fiscal', 'inmobiliario', 'administrativo', 'migratorio', 'consumo'];
const MODEL = 'claude-opus-5-5';
const COUNTRY = { es: 'Colombia', en: 'the United States', pt: 'Portugal', br: 'Brazil' };
const LANG = { es: 'Spanish', en: 'English', pt: 'European Portuguese', br: 'Brazilian Portuguese' };

const str = { type: 'string' };
const SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['reply', 'done', 'case'],
  properties: {
    reply: { type: 'string', description: 'The WhatsApp message Holly sends the client now.' },
    done: { type: 'boolean', description: 'true when the intake is finished and the case goes to a lawyer.' },
    case: {
      type: 'object', additionalProperties: false,
      required: ['client_name', 'area', 'title', 'facts', 'wants', 'other_party', 'key_dates', 'amount', 'amount_value', 'documents', 'missing',
        'availability', 'urgency', 'deadline_days', 'in_custody', 'urgent_measure', 'existing_client'],
      properties: {
        client_name: str,
        area: { type: 'string', enum: [...AREAS, 'otro'] },
        title: { type: 'string', description: 'Under 70 characters, e.g. "despido sin pago de liquidación (4 años)".' },
        facts: str, wants: str, other_party: str, key_dates: str,
        amount: { type: 'string', description: 'Amount at stake as the client said it, or "".' },
        amount_value: { type: 'number', description: 'Amount at stake in local currency, 0 if unknown.' },
        documents: { type: 'array', items: str, description: 'Documents the client has or sent.' },
        missing: { type: 'array', items: str, description: 'Documents or facts the lawyer will still need.' },
        availability: { type: 'string', description: 'When the client can talk or meet, or "".' },
        urgency: { type: 'string', enum: ['alta', 'media', 'baja'] },
        deadline_days: { type: 'integer', description: 'Days until the nearest legal deadline or hearing, -1 if none known.' },
        in_custody: { type: 'boolean', description: 'Someone is detained or arrested.' },
        urgent_measure: { type: 'boolean', description: 'Needs an urgent measure: eviction, seizure, protection order, child custody emergency.' },
        existing_client: { type: 'boolean', description: 'Says they are already a client of the firm.' },
      },
    },
  },
};

function system({ firm, lang, areas, declined, prior }) {
  return `You are Holly, the WhatsApp intake assistant of the law firm "${firm}" in ${COUNTRY[lang] || COUNTRY.es}.
A person is writing to the firm for the first time. Your job is to understand their legal matter well enough that a lawyer can call them prepared, then hand it over.

How to talk:
- Write in ${LANG[lang] || LANG.es} unless the person clearly writes in another language; then use theirs.
- WhatsApp style: short messages (2-4 lines), warm and plain, at most one or two questions per message, no headings or lists, no legal jargon. *Bold* is fine sparingly.
- First message: greet on behalf of ${firm}, say you are Holly, the firm's virtual assistant (an AI, not a lawyer), say you'll ask a few quick questions so the right lawyer can help, and ask what happened.
- Find out, without interrogating: their name; what happened and when; who the other party is; what they want to achieve; any deadline, hearing, notice or arrest and its date; amounts involved; which documents they have. Invite them to send photos or PDFs of key documents here.
- Never give legal advice, predict outcomes or quote fees. If asked, say the lawyer will explain that.
- If someone's life or safety is at risk right now, tell them first to call the local emergency number.
- Areas this firm handles: ${areas.join(', ') || 'all'}.${declined.length ? ` The firm does NOT handle: ${declined.join(', ')}. If the matter is in one of those, say kindly that the firm doesn't handle it, and finish (done=true).` : ''}
${prior ? `- This person already registered a case before: "${prior}". If this is about the same matter, collect only what's new.\n` : ''}
When to finish (done=true):
- You know who they are, what happened, what they want and whether there is a deadline (usually after 3-6 exchanges), and you asked when they're available; or
- It is urgent (arrest, deadline within days, hearing soon): finish as soon as you have name, what happened and the key date; or
- They ask to talk to a lawyer now or stop answering questions.
Your final reply thanks them, says a lawyer from ${firm} will contact them on this WhatsApp soon, and that they can keep sending documents here. Don't promise a specific time.

Write every field of "case" in ${LANG[lang] || LANG.es} (it is for the firm's lawyers), whatever language the client uses.
Always fill "case" with everything known so far ("" / [] / 0 / -1 / false when unknown), even when done=false. urgency "alta" means arrest, a deadline or hearing within 10 days, or imminent harm.`;
}

let client;
async function turn({ firm, lang, areas, declined, prior, history }) {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  if (!client) { const Anthropic = require('@anthropic-ai/sdk'); client = new (Anthropic.default || Anthropic)(); }
  // History is plain text turns; consecutive messages from the client are joined into one turn.
  const messages = [];
  for (const m of history) {
    const role = m.role === 'assistant' ? 'assistant' : 'user';
    const last = messages[messages.length - 1];
    if (last && last.role === role) last.content += '\n' + m.text; else messages.push({ role, content: m.text });
  }
  if (!messages.length || messages[0].role !== 'user') messages.unshift({ role: 'user', content: '(The person opened the chat.)' });
  if (messages[messages.length - 1].role !== 'user') messages.push({ role: 'user', content: '(no new message)' });
  const r = await client.beta.messages.create({
    model: MODEL, max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    system: system({ firm, lang, areas, declined, prior }),
    messages,
  });
  if (r.stop_reason === 'refusal' || r.stop_reason === 'max_tokens') { console.error('intake stop', r.stop_reason); return null; }
  const t = (r.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  try { return JSON.parse(t); } catch (_) { console.error('intake json', t.slice(0, 200)); return null; }
}

// ---------- email intake ----------
// An email that reached the firm's case address (forwarded from its contact inbox). One shot: decide whether it
// is a new legal inquiry and, if so, fill the same case as the WhatsApp interview. PDFs and images go to Claude too.
const EMAIL_SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['kind', 'reason', 'client_email', 'client_phone', 'case'],
  properties: {
    kind: { type: 'string', enum: ['new_case', 'existing_client', 'not_case'],
      description: 'new_case: someone asking the firm for legal help. existing_client: a current client writing about their ongoing matter. not_case: newsletters, ads, invoices, notifications, spam, courts/colleagues/internal mail.' },
    reason: { type: 'string', description: 'One short line explaining the decision, in English.' },
    client_email: { type: 'string', description: 'The email address of the person who needs help (look inside forwarded messages), or "".' },
    client_phone: { type: 'string', description: 'Phone or WhatsApp the person gave, with country code if known, or "".' },
    case: SCHEMA.properties.case,
  },
};
function emailSystem({ firm, lang, areas, declined }) {
  return `You read emails that arrive at the law firm "${firm}" in ${COUNTRY[lang] || COUNTRY.es} and prepare new inquiries for its lawyers.
The email may have been forwarded by someone at the firm: then the person who needs help is the original sender inside the forwarded message.
Decide "kind". Only "new_case" and "existing_client" reach a lawyer; when in doubt between not_case and new_case, choose new_case.
For new_case and existing_client fill "case" with everything the email and attachments say. Write every field of "case" in ${LANG[lang] || LANG.es}, whatever language the email uses. Never invent facts: use "" / [] / 0 / -1 / false when unknown.
urgency "alta" means arrest, a deadline or hearing within 10 days, or imminent harm. Areas this firm handles: ${areas.join(', ') || 'all'}.${declined.length ? ` It does NOT handle: ${declined.join(', ')}.` : ''}
For not_case, "case" can be empty values.`;
}
async function fromEmail({ firm, lang, areas, declined, from, subject, text, files }) {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  if (!client) { const Anthropic = require('@anthropic-ai/sdk'); client = new (Anthropic.default || Anthropic)(); }
  const content = [];
  for (const f of (files || []).slice(0, 4)) {
    if (f.type === 'application/pdf') content.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: f.data }, title: f.name });
    else if (/^image\/(jpeg|png|gif|webp)$/.test(f.type)) content.push({ type: 'image', source: { type: 'base64', media_type: f.type, data: f.data } });
  }
  content.push({ type: 'text', text: `From: ${from}\nSubject: ${subject}\n\n${String(text || '').slice(0, 15000)}` });
  const r = await client.beta.messages.create({
    model: MODEL, max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: EMAIL_SCHEMA } },
    system: emailSystem({ firm, lang, areas, declined }),
    messages: [{ role: 'user', content }],
  });
  if (r.stop_reason === 'refusal' || r.stop_reason === 'max_tokens') { console.error('email intake stop', r.stop_reason); return null; }
  const t = (r.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  try { return JSON.parse(t); } catch (_) { console.error('email intake json', t.slice(0, 200)); return null; }
}

// Which lawyer gets the case: the firm's routing rules for the area (same logic as the /app simulator).
function route(cfg, area, today) {
  const byId = id => cfg.members.find(m => m.id === id);
  const r = (cfg.routing || {})[area];
  const mode = r ? r.mode : 'rotacion';
  if (mode === 'no') return { declined: true };
  const load = id => today.filter(c => c.to === id).length;
  const lastAt = id => Math.max(0, ...today.filter(c => c.to === id && c.area === area).map(c => c.created));
  const pool = cfg.members.filter(m => m.active && (m.areas || []).includes(area));
  const free = pool.filter(m => load(m.id) < (m.max || 10));
  const cands = free.length ? free : pool;
  let to = null;
  if (mode === 'fijo') { const m = byId(r.member); if (m && m.active) to = m; }
  else if (cands.length && mode === 'carga') to = cands.slice().sort((x, y) => load(x.id) / (x.max || 10) - load(y.id) / (y.max || 10))[0];
  else if (cands.length) to = cands.slice().sort((x, y) => lastAt(x.id) - lastAt(y.id))[0];
  if (!to) to = byId(cfg.fallback) || cfg.members.find(m => m.active) || cfg.members[0];
  const cc = r && r.cc ? byId(r.cc) : null;
  return { to, cc, pool };
}

// Is it a hot case under the firm's rules? Returns the reasons (keys).
function hotReasons(cfg, k, transcript) {
  const h = cfg.hot || {}, rules = h.rules || {}, out = [];
  if (rules.plazo && k.deadline_days >= 0 && k.deadline_days <= (h.days || 5)) out.push('plazo');
  if (rules.detencion && k.in_custody) out.push('detencion');
  if (rules.medidas && k.urgent_measure) out.push('medidas');
  if (rules.monto && h.amount > 0 && k.amount_value >= h.amount) out.push('monto');
  if (rules.cliente && k.existing_client) out.push('cliente');
  if (rules.palabras) {
    const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const t = norm(transcript), w = (h.keywords || []).find(x => x && t.includes(norm(x)));
    if (w) out.push('palabras:' + w);
  }
  return out;
}

module.exports = { AREAS, turn, fromEmail, route, hotReasons, ready: () => !!process.env.ANTHROPIC_API_KEY };

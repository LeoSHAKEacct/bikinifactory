// Consultations with HollyAI's own lawyer in Colombia (ley.hollyai.app/abogada). Two products:
//   escrita  written consultation, COP 90.000: the client pays, tells Holly their question on WhatsApp, Holly drafts an
//            answer grounded in current Colombian law (live search of official sources), and the lawyer approves or
//            edits it on WhatsApp before it reaches the client. Nothing reaches a client without her approval.
//   cita     appointment, COP 200.000: in person or video call, at a free slot of her weekly hours.
// Payment: Mercado Pago (MP_ACCESS_TOKEN, Mamacitacacao S.A.S.). Without it the lawyer gets each booking on WhatsApp,
// charges the client herself and taps "Pagado".
// Statuses: pending → paid → intake → drafting → review ⇄ editing → answered   (escrita)
//           pending → confirmed                                             (cita)        · cancelled
const crypto = require('crypto');
const db = require('./_db');
const mp = require('./_mp');
const { digits, send, text, buttons } = require('./_wa');
const { sendMail } = require('./_mail');

const LAWYER = {
  name: 'Juliette Torres', first: 'Juliette', title: 'Abogada · Cofundadora de HollyAI',
  phone: process.env.CONSULT_PHONE || '573018107628',
  email: () => (process.env.CONSULT_EMAIL || 'contact@shakeapp.today').trim(),
};
const PRICES = { escrita: 90000, cita: 200000 };
const NAMES = { escrita: 'Consulta escrita', cita: 'Cita con la abogada' };
const MODES = { presencial: 'Presencial', video: 'Videollamada' };
// Her weekly hours (Bogotá, UTC-5 all year): weekdays, 1-hour appointments.
const HOURS = (process.env.CONSULT_HOURS || '9,10,11,14,15,16').split(',').map(Number).filter(h => h >= 6 && h <= 20);
const DAYS_AHEAD = 14, LEAD_H = 12, TZ_OFF = -5;
const PAGE = 'https://ley.hollyai.app/abogada';
const WA_NUMBER = () => digits(process.env.WA_NUMBER || '15556532209');
const cop = n => '$' + Number(n).toLocaleString('es-CO') + ' COP';
const isLawyer = from => digits(from) === digits(LAWYER.phone);
const when = t => new Date(t).toLocaleString('es-CO', { timeZone: 'America/Bogota', weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
const waLink = c => `https://wa.me/${WA_NUMBER()}?text=${encodeURIComponent(`Hola Holly, vengo por mi consulta (consulta ${c.id})`)}`;

// ---------- times ----------
function slots(taken, now = Date.now()) {
  const out = [], busy = new Set(taken);
  const local = new Date(now + TZ_OFF * 3600e3); // Bogotá wall clock, read with getUTC*
  for (let d = 0; d <= DAYS_AHEAD; d++) {
    const day = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + d));
    const wd = day.getUTCDay();
    if (wd === 0 || wd === 6) continue;
    for (const h of HOURS) {
      const t = day.getTime() + (h - TZ_OFF) * 3600e3;
      if (t - now >= LEAD_H * 3600e3 && !busy.has(t)) out.push(t);
    }
  }
  return out;
}
const validSlot = (t, taken) => slots(taken).includes(t);

// ---------- booking ----------
async function book({ kind, name, email, phone, slot, mode }) {
  const c = { id: crypto.randomBytes(4).toString('hex'), kind, status: 'pending', name, email, phone, amount: PRICES[kind] };
  if (kind === 'cita') {
    const t = Number(slot);
    if (!validSlot(t, await db.takenSlots(Date.now(), Date.now() + (DAYS_AHEAD + 1) * 864e5)))
      throw Object.assign(new Error('Ese horario ya no está disponible. Elige otro.'), { status: 409 });
    c.slot = t; c.mode = MODES[mode] ? mode : 'video';
  }
  let saved = (await db.createConsult(c)) || Object.assign({ created: Date.now() }, c), pay = '';
  if (mp.on()) {
    const p = await mp.oneTime({ id: c.id, title: `${NAMES[kind]} · ${LAWYER.name}`, amount: c.amount, email, back: `${PAGE}?q=${c.id}` });
    saved = await db.updateConsult(c.id, { mpPref: p.pref }) || saved; pay = p.url;
  } else {
    await toLawyer(`🆕 *Nueva solicitud · ${NAMES[kind]}* (${cop(c.amount)})\n${name} · +${digits(phone)}${email ? ' · ' + email : ''}` +
      (c.slot ? `\n📅 ${when(c.slot)} · ${MODES[c.mode]}` : '') + `\n\nEscríbele para cobrarle (Nequi, transferencia…) y toca *Pagado* cuando recibas el pago.`,
      [['qpay:' + c.id, '✅ Pagado'], ['qcan:' + c.id, '✖️ Cancelar']], saved);
  }
  if (!pay && email) await sendMail({ to: email, replyTo: LAWYER.email(), subject: `Recibimos tu solicitud: ${NAMES[kind]}`,
    text: `Hola ${name},\n\nRecibimos tu solicitud de ${NAMES[kind].toLowerCase()} con ${LAWYER.name} (${cop(c.amount)})` + (c.slot ? ` para el ${when(c.slot)}, ${MODES[c.mode].toLowerCase()}` : '') +
      `.\n\n${LAWYER.first} te escribirá por WhatsApp para el pago. En cuanto se confirme, ` + (kind === 'cita' ? 'te enviaremos la cita.' : `podrás contarle tu caso a Holly aquí:\n${waLink(saved)}`) + `\n\nHollyAI` }).catch(e => console.error('booking mail', e.message));
  return { id: c.id, pay, wa: waLink(saved), manual: !pay };
}

// Mercado Pago sent the client back, or notified us: check the payment with Mercado Pago and confirm.
async function confirmPayment(paymentId) {
  const p = await mp.paid(paymentId).catch(() => null);
  if (!p) return null;
  const c = await db.getConsult(p.ref).catch(() => null);
  if (!c || p.amount < c.amount) return c;
  return markPaid(c.id, p.id);
}

async function markPaid(id, paymentId) {
  const c = await db.updateConsult(id, Object.assign({ status: 'paid', paidAt: Date.now() }, paymentId ? { mpPayment: paymentId } : {}), 'pending');
  if (!c) return db.getConsult(id);
  if (c.kind === 'cita') {
    const done = await db.updateConsult(id, { status: 'confirmed' });
    await toLawyer(`📅 *Cita confirmada y pagada*\n${c.name} · +${c.phone}${c.email ? ' · ' + c.email : ''}\n${when(c.slot)} · ${MODES[c.mode]}\n\n${c.mode === 'video' ? 'Envíale el enlace de la videollamada.' : 'Confírmale la dirección.'}`, null, c);
    if (c.email) await sendMail({ to: c.email, replyTo: LAWYER.email(), subject: `Tu cita con ${LAWYER.name}: ${when(c.slot)}`,
      text: `Hola ${c.name},\n\nTu cita con ${LAWYER.name} está confirmada y pagada.\n\n📅 ${when(c.slot)} (hora de Colombia)\n${MODES[c.mode]}\n\n${LAWYER.first} te escribirá por WhatsApp con ${c.mode === 'video' ? 'el enlace de la videollamada' : 'la dirección'}. Si necesitas cambiar la hora, responde a este correo.\n\nHollyAI`,
      attachments: [{ Name: 'cita.ics', Content: Buffer.from(ics(c)).toString('base64'), ContentType: 'text/calendar' }] }).catch(e => console.error('cita mail', e.message));
    await text(c.phone, `✅ Tu cita con ${LAWYER.name} está confirmada: ${when(c.slot)} (${MODES[c.mode]}). ${LAWYER.first} te escribirá para darte los detalles.`).catch(() => {});
    return done;
  }
  // Written consultation: Holly starts the interview if the client's WhatsApp window is open; the email has the link anyway.
  if (c.email) await sendMail({ to: c.email, subject: 'Tu consulta escrita: cuéntale tu caso a Holly',
    text: `Hola ${c.name},\n\nRecibimos tu pago. Ahora cuéntale tu caso a Holly, la asistente de ${LAWYER.name}, en WhatsApp:\n${waLink(c)}\n\nHolly te hará unas preguntas y ${LAWYER.name} revisará y firmará la respuesta. La recibirás en menos de 24 horas hábiles.\n\nHollyAI` }).catch(e => console.error('consult mail', e.message));
  await text(c.phone, `✅ Recibimos tu pago. Soy Holly, la asistente de ${LAWYER.name}. Cuéntame tu caso con calma: qué pasó, cuándo y qué quieres lograr. Puedes enviarme fotos o PDF de tus documentos.`)
    .then(() => db.updateConsult(id, { status: 'intake', startedAt: Date.now() })).catch(() => {});
  return c;
}

function ics(c) {
  const f = t => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//HollyAI//Consultas//ES', 'BEGIN:VEVENT', `UID:${c.id}@hollyai.app`, `DTSTAMP:${f(Date.now())}`,
    `DTSTART:${f(c.slot)}`, `DTEND:${f(c.slot + 3600e3)}`, `SUMMARY:Cita con ${LAWYER.name} (HollyAI)`, `DESCRIPTION:${MODES[c.mode]}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}

// ---------- messages to the lawyer ----------
// Sent on WhatsApp and recorded, so a message WhatsApp can't deliver (24-hour rule) is emailed and sent again when she
// next writes to Holly (see wa.js failed() / handle()).
async function toLawyer(body, btns, c) {
  try {
    const j = btns ? await buttons(LAWYER.phone, body, btns) : await text(LAWYER.phone, body);
    const wamid = j && j.messages && j.messages[0] && j.messages[0].id;
    if (wamid && c) await db.saveAlert(wamid, 'consulta', c.id, 'lawyer', LAWYER.phone).catch(() => {});
    return true;
  } catch (e) {
    console.error('to lawyer', e.message);
    await emailLawyer(body, c);
    return false;
  }
}
async function emailLawyer(body, c) {
  const plain = body.replace(/\*/g, '');
  const review = c && c.status === 'review' ? `\n\nPara aprobarla o editarla, escríbele cualquier cosa a Holly en WhatsApp (+${WA_NUMBER()}) y te la reenvía con los botones.` : '';
  await sendMail({ to: LAWYER.email(), subject: `HollyAI · ${plain.split('\n')[0].slice(0, 80)}`, text: plain + review }).catch(e => console.error('lawyer mail', e.message));
}
// WhatsApp told us a message to the lawyer didn't arrive.
async function undelivered(id) {
  const c = await db.getConsult(id).catch(() => null);
  if (!c) return;
  if (c.status === 'review') return emailLawyer(reviewText(c), c);
  await emailLawyer(`Consulta ${c.id} · ${NAMES[c.kind]} · ${c.name} · +${c.phone} · estado: ${c.status}`, c);
}
// She wrote to Holly: send again what she missed.
async function resend(ids) {
  for (const id of new Set(ids)) {
    const c = await db.getConsult(id).catch(() => null);
    if (!c) continue;
    if (c.status === 'review') await sendReview(c);
    else if (c.status === 'pending' && !mp.on()) await toLawyer(`🆕 *Solicitud pendiente · ${NAMES[c.kind]}* (${cop(c.amount)})\n${c.name} · +${c.phone}${c.slot ? '\n📅 ' + when(c.slot) : ''}`, [['qpay:' + c.id, '✅ Pagado'], ['qcan:' + c.id, '✖️ Cancelar']], c);
  }
}

// ---------- the client's side of a written consultation ----------
const sleep = ms => new Promise(r => setTimeout(r, ms));
let client;
const claude = () => { if (!client) { const A = require('@anthropic-ai/sdk'); client = new (A.default || A)(); } return client; };

const INTAKE_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['reply', 'done', 'question'],
  properties: {
    reply: { type: 'string', description: 'The WhatsApp message Holly sends the client now.' },
    done: { type: 'boolean', description: 'true when the lawyer has everything needed to answer in writing.' },
    question: { type: 'object', additionalProperties: false, required: ['title', 'area', 'facts', 'question', 'dates', 'documents', 'city'],
      properties: { title: { type: 'string', description: 'Under 70 characters.' }, area: { type: 'string' }, facts: { type: 'string' },
        question: { type: 'string', description: 'What exactly the client wants answered.' }, dates: { type: 'string' },
        documents: { type: 'array', items: { type: 'string' } }, city: { type: 'string' } } },
  },
};
const intakeSystem = name => `You are Holly, the assistant of ${LAWYER.name}, a lawyer in Colombia. ${name} paid for a written legal consultation: ${LAWYER.first} will answer in writing.
Your job now: understand the question well enough that she can answer it precisely. Write in Spanish (or the client's language), WhatsApp style: short, warm, plain, one or two questions per message, no lists or headings.
Find out: what happened and when, who the other party is, the city, any deadline, notice or hearing, amounts, which documents they have (invite photos or PDFs here), and exactly what they want answered.
Never answer the legal question yourself, give opinions or predict outcomes: say ${LAWYER.first} will answer in writing.
If life or safety is at risk now, tell them to call 123 first.
Finish (done=true) when you have enough, usually after 2-5 exchanges, or when they ask to finish. Final reply: thank them, say ${LAWYER.name} will review it and they'll get her signed answer here in less than 24 business hours.
Always fill "question" in Spanish with everything known so far.`;

async function clientMessage(from, c, inc) {
  if (c.status === 'pending') {
    if (c.mpPref && mp.on()) return text(from, `Hola ${c.name}. Tu ${NAMES[c.kind].toLowerCase()} está reservada; falta el pago. Puedes pagar aquí: https://www.mercadopago.com.co/checkout/v1/redirect?pref_id=${c.mpPref}`);
    return text(from, `Hola ${c.name}. Recibimos tu solicitud de ${NAMES[c.kind].toLowerCase()} (${cop(c.amount)}). ${LAWYER.first} te escribirá para el pago; en cuanto lo confirme, seguimos aquí.`);
  }
  if (c.kind === 'cita') return text(from, `Tu cita con ${LAWYER.name} es el ${when(c.slot)} (${MODES[c.mode]}). Si necesitas algo antes, escríbele a ${LAWYER.first} directamente.`);
  if (['drafting', 'review', 'editing'].includes(c.status)) {
    if (inc.media) { await db.updateConsult(c.id, { question: Object.assign({}, c.question, { extraDocs: [...((c.question || {}).extraDocs || []), inc.media] }) }); return text(from, '📎 Recibido. Se lo paso a ' + LAWYER.first + ' con tu consulta.'); }
    return text(from, `${LAWYER.first} está revisando tu consulta. Recibirás su respuesta firmada aquí en menos de 24 horas hábiles.`);
  }
  // paid / intake: the interview
  if (c.status === 'paid') c = await db.updateConsult(c.id, { status: 'intake', startedAt: Date.now() }) || c;
  const row = await db.addChatMsg(from, 'user', inc.text, inc.media);
  await sleep(2500);
  const msgs = await db.chatMsgs(from, c.startedAt || c.paidAt || c.created);
  const last = msgs[msgs.length - 1];
  if (!row || !last || last.id !== row.id) return;
  const turns = [];
  for (const m of msgs) { const role = m.role === 'user' ? 'user' : 'assistant'; if (turns.length && turns[turns.length - 1].role === role) turns[turns.length - 1].content += '\n' + m.text; else turns.push({ role, content: m.text }); }
  if (turns[0] && turns[0].role !== 'user') turns.unshift({ role: 'user', content: '(pagó la consulta)' });
  let res;
  try {
    const r = await claude().beta.messages.create({ model: 'claude-opus-5-5', max_tokens: 4000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema: INTAKE_SCHEMA } }, system: intakeSystem(c.name), messages: turns });
    const t = r.content.find(b => b.type === 'text');
    res = t && JSON.parse(t.text);
  } catch (e) { console.error('consult intake', e.status || '', e.message); }
  if (!res) return text(from, 'Perdona, tuve un problema. ¿Me lo repites en un momento?');
  await db.addChatMsg(from, 'assistant', res.reply);
  await text(from, res.reply);
  const docs = msgs.filter(m => m.media && m.media.id).map(m => m.media);
  const question = Object.assign({}, res.question, { docs });
  if (!res.done) return db.updateConsult(c.id, { question });
  const d = await db.updateConsult(c.id, { status: 'drafting', question }, 'intake');
  if (d) await draft(d, msgs.filter(m => m.role === 'user').map(m => m.text).join('\n'));
}

// ---------- the draft ----------
const DOMAINS = ['secretariasenado.gov.co', 'suin-juriscol.gov.co', 'funcionpublica.gov.co', 'corteconstitucional.gov.co', 'consejodeestado.gov.co',
  'cortesuprema.gov.co', 'ramajudicial.gov.co', 'mintrabajo.gov.co', 'dian.gov.co', 'sic.gov.co', 'supersociedades.gov.co', 'minjusticia.gov.co', 'icbf.gov.co', 'gov.co'];
const draftSystem = `You draft written legal consultations for ${LAWYER.name}, a lawyer in Colombia. She reviews, edits and signs every answer before the client sees it.
Today is ${new Date().toISOString().slice(0, 10)}. Colombian law changes: before relying on any article, search the official sources (Secretaría del Senado, SUIN-Juriscol, Función Pública's Gestor Normativo, the high courts) and check it is in force today (derogations, amendments, recent reforms and Constitutional Court rulings). Cite each norm with its number, article and the official link you used. Never invent norms, articles, rulings or links; if something can't be confirmed, say so plainly for ${LAWYER.first} to check.
Write in Spanish, addressed to the client ("tú"), plain and concrete, for WhatsApp: no tables, no markdown headings; *bold* sparingly. Under 2,500 characters. Structure:
1. Lo que entendí (one or two lines).
2. Lo que dice la ley (the applicable rules, with citations).
3. Qué te recomiendo hacer (concrete steps, deadlines, where to go, what to bring).
4. Plazos importantes, if any.
Don't sign it and don't add disclaimers about AI: she signs. If key facts are missing to answer responsibly, answer what can be answered and list what she should ask.`;

async function runDraft(messages) {
  const tools = [{ type: 'web_search_20260318', name: 'web_search', max_uses: 8, allowed_domains: DOMAINS, user_location: { type: 'approximate', country: 'CO' } }];
  let content = [], all = [];
  for (let i = 0; i < 4; i++) {
    const r = await claude().beta.messages.create({ model: 'claude-opus-5-5', max_tokens: 16000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      output_config: { effort: 'high' }, system: draftSystem, tools, messages: i ? [...messages, { role: 'assistant', content }] : messages });
    content = i ? content.concat(r.content) : r.content; all = content;
    if (r.stop_reason !== 'pause_turn') break;
  }
  const textOut = all.filter(b => b.type === 'text').map(b => b.text).join('').trim();
  const urls = new Map();
  for (const b of all) {
    if (b.type === 'text') for (const ci of b.citations || []) if (ci.url) urls.set(ci.url, ci.title || ci.url);
  }
  if (!urls.size) for (const b of all) if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) for (const x of b.content.slice(0, 3)) if (x.url) urls.set(x.url, x.title || x.url);
  return { text: textOut, sources: [...urls].slice(0, 8).map(([url, title]) => ({ url, title })) };
}

const brief = q => [q.title && `Asunto: ${q.title}`, q.area && `Área: ${q.area}`, q.city && `Ciudad: ${q.city}`, q.facts && `Hechos: ${q.facts}`,
  q.dates && `Fechas: ${q.dates}`, q.question && `Pregunta: ${q.question}`, (q.documents || []).length && `Documentos: ${q.documents.join(', ')}`].filter(Boolean).join('\n');

async function draft(c, said) {
  let out;
  try { out = await runDraft([{ role: 'user', content: `Consulta de ${c.name}:\n${brief(c.question || {})}\n\nLo que escribió el cliente:\n${said.slice(0, 6000)}` }]); }
  catch (e) { console.error('draft', e.status || '', e.message); }
  if (!out || !out.text) {
    await db.updateConsult(c.id, { status: 'review', draft: '' });
    return toLawyer(`⚠️ *Consulta escrita sin borrador*\n${c.name} · +${c.phone}\n\n${brief(c.question || {})}\n\nNo pude preparar el borrador. Escribe tu respuesta empezando con «FINAL:» y se la envío.`, [['qed:' + c.id, '✏️ Responder']], c);
  }
  const d = await db.updateConsult(c.id, { status: 'review', draft: out.text, sources: out.sources });
  await sendReview(d);
}

const reviewText = c => `📝 *Consulta escrita · ${c.name}* (+${c.phone})\n${brief(c.question || {})}\n\n——— *Borrador* ———\n${c.draft}` +
  ((c.sources || []).length ? `\n\n——— *Fuentes* ———\n${c.sources.map(s => '• ' + s.url).join('\n')}` : '');
async function sendReview(c) {
  const body = reviewText(c);
  const parts = []; for (let i = 0; i < body.length; i += 3800) parts.push(body.slice(i, i + 3800));
  for (const p of parts) { try { await text(LAWYER.phone, p); } catch (e) { return emailLawyer(body, c); } }
  for (const m of (c.question && c.question.docs || []).concat(c.question && c.question.extraDocs || [])) {
    try { await send(LAWYER.phone, { type: m.type, [m.type]: Object.assign({ id: m.id }, m.type === 'document' ? { filename: m.filename || 'documento' } : {}) }); } catch (_) {}
  }
  return toLawyer('¿La envío así?', [['qok:' + c.id, '✅ Aprobar y enviar'], ['qed:' + c.id, '✏️ Editar']], c);
}

// ---------- the lawyer's side ----------
async function lawyerButton(from, id) {
  const [kind, cid] = String(id).split(':');
  const c = await db.getConsult(cid).catch(() => null);
  if (!c) return text(from, 'No encuentro esa consulta.');
  if (kind === 'qpay') {
    const d = await markPaid(c.id);
    return text(from, d && d.status !== 'pending' ? `✅ Pago registrado. ${c.kind === 'cita' ? 'La cita queda confirmada.' : 'Holly empieza con el cliente en cuanto escriba.'}` : 'Ya estaba registrado.');
  }
  if (kind === 'qcan') { await db.updateConsult(c.id, { status: 'cancelled' }, ['pending']); return text(from, 'Solicitud cancelada.'); }
  if (kind === 'qok') {
    const d = await db.updateConsult(c.id, { status: 'answered', answer: c.draft, answeredAt: Date.now() }, ['review']);
    if (!d) return text(from, c.status === 'answered' ? 'Esa respuesta ya se envió.' : 'Esa consulta no está esperando aprobación.');
    await deliverAnswer(d, c.draft);
    return text(from, `✅ Enviada a ${c.name}.`);
  }
  if (kind === 'qed') {
    await db.updateConsult(c.id, { status: 'editing' }, ['review']);
    return text(from, 'Escríbeme qué cambiar (por ejemplo: «agrega el plazo de 3 años y quita el punto 2») y te mando el borrador nuevo.\nSi prefieres escribir la respuesta completa tú misma, empieza con «FINAL:» y se la envío tal cual.');
  }
}

// A text from her while a consultation is being edited.
async function lawyerText(from, body) {
  const c = (await db.consultsIn('editing').catch(() => []))[0];
  if (!c) return false;
  if (/^\s*final\s*:/i.test(body)) {
    const answer = body.replace(/^\s*final\s*:\s*/i, '').trim();
    const d = await db.updateConsult(c.id, { status: 'answered', answer, answeredAt: Date.now() }, ['editing']);
    if (d) { await deliverAnswer(d, answer); await text(from, `✅ Enviada a ${c.name}.`); }
    return true;
  }
  await text(from, 'Ajustando el borrador…');
  let out;
  try { out = await runDraft([{ role: 'user', content: `Consulta de ${c.name}:\n${brief(c.question || {})}\n\nBorrador anterior:\n${c.draft}\n\nCambios que pide ${LAWYER.first} (aplícalos; si piden algo nuevo, verifícalo en las fuentes oficiales):\n${body}` }]); }
  catch (e) { console.error('redraft', e.message); }
  if (!out || !out.text) { await db.updateConsult(c.id, { status: 'review' }); await text(from, 'No pude ajustarlo. Puedes escribir la respuesta completa empezando con «FINAL:».'); return true; }
  const d = await db.updateConsult(c.id, { status: 'review', draft: out.text, sources: out.sources.length ? out.sources : c.sources });
  await sendReview(d);
  return true;
}

async function deliverAnswer(c, answer) {
  const signed = `${answer}\n\n— *${LAWYER.name}*\n${LAWYER.title}`;
  let wa = true;
  for (let i = 0; i < signed.length; i += 3800) { try { await text(c.phone, signed.slice(i, i + 3800)); } catch (e) { wa = false; break; } }
  const src = (c.sources || []).length ? '\n\nFuentes:\n' + c.sources.map(s => '- ' + s.url).join('\n') : '';
  if (c.email) await sendMail({ to: c.email, replyTo: LAWYER.email(), subject: `Respuesta a tu consulta: ${(c.question && c.question.title) || 'consulta escrita'}`,
    text: signed.replace(/\*/g, '') + src + `\n\nEsta respuesta se basa en lo que nos contaste. Si quieres revisarla en detalle, puedes reservar una cita: ${PAGE}` }).catch(e => console.error('answer mail', e.message));
  if (!wa && !c.email) await emailLawyer(`No pude entregar por WhatsApp la respuesta a ${c.name} (+${c.phone}) y no tiene email. Envíasela tú.\n\n${signed}`, c);
}

module.exports = { LAWYER, PRICES, NAMES, MODES, slots, book, confirmPayment, markPaid, clientMessage, lawyerButton, lawyerText, isLawyer, undelivered, resend, waLink, draft };

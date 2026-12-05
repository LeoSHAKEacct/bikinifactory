// WhatsApp webhook for Holly's number (Meta Cloud API). Lets a lawyer test HollyAI from their own phone:
//   1. The lawyer adds their WhatsApp to their team in /app and saves.
//   2. They write anything (e.g. "prueba") to Holly's number.
//   3. Holly answers with a 🔥 hot-case alert and buttons: take it, pass it to a colleague, see the summary.
//   4. "Pass it on" lists the colleagues from their team; the chosen one gets the alert on their WhatsApp.
// GET answers Meta's webhook verification; POST receives messages (X-Hub-Signature-256 checked with META_APP_SECRET, the 32-char App secret).
const crypto = require('crypto');
const { ready } = require('./_store');
const db = require('./_db');
const { waReady, digits, text, buttons, listMsg } = require('./_wa');

const L = {
  es: {
    expired: 'Tu prueba gratuita de 15 días terminó. Activa tu plan en https://ley.hollyai.app/app para seguir recibiendo casos aquí.',
    unknown: 'Hola 👋 Soy Holly, de HollyAI Ley.\n\nPara probarme como abogado:\n1. Crea tu cuenta en https://ley.hollyai.app/app\n2. En «Equipo», añade tu WhatsApp con código de país y guarda.\n3. Escríbeme «prueba» aquí.',
    alert: (c, who) => `🔥 Caso prioritario · ${c.area}\n${c.client} · despido sin pago de liquidación (4 años).\nPendiente: liquidación, vacaciones, prima.\n⚠️ Revisar plazo de reclamación.\n📅 Cita propuesta: jueves 10:00 · 📎 3 documentos${who ? `\n\n↪️ Te lo pasó ${who}.` : ''}\n\n(Caso de prueba)`,
    take: '✅ Lo tomo', pass: '↪️ Pasar a colega', sum: '📄 Ver resumen',
    taken: c => `Listo ✅ El caso de ${c.client} es tuyo. Le confirmé la cita del jueves a las 10:00 y le pedí los documentos que faltan.`,
    pick: '¿A quién se lo paso? Elige a alguien de tu equipo.', pickBtn: 'Elegir colega',
    noMates: 'Aún no hay más personas en tu equipo. Añádelas en https://ley.hollyai.app/app (con su WhatsApp) y vuelve a probar.',
    passed: (c, n) => `Listo ✅ Asignado a ${n}. Le envié el resumen y los documentos, y avisé a ${c.client} del cambio.`,
    failMate: n => `No pude escribir a ${n}: WhatsApp solo deja escribirle si ha escrito a este número en las últimas 24 h. Pídele que me envíe «hola» y vuelve a pasárselo.`,
    summary: c => `📄 Resumen · ${c.client}\n\nÁrea: ${c.area}\nHechos: trabajó 4 años con contrato indefinido; lo despidieron el viernes sin pagarle la liquidación.\nPendiente: liquidación, vacaciones y prima.\nPruebas: contrato, carta de despido, últimas nóminas.\nUrgencia: alta · revisar plazo de reclamación.\nCita: jueves 10:00.\n\n(Resumen preliminar para revisión del abogado.)`,
    gone: 'Ese caso ya no está disponible. Escribe «prueba» para recibir uno nuevo.', cases: 'casos/día',
  },
  en: {
    expired: 'Your 15-day free trial has ended. Choose a plan at https://law.hollyai.app/app to keep getting cases here.',
    unknown: 'Hi 👋 I’m Holly from HollyAI Law.\n\nTo try me as an attorney:\n1. Create your account at https://law.hollyai.app/app\n2. Under “Team”, add your WhatsApp with country code and save.\n3. Text me “test” here.',
    alert: (c, who) => `🔥 Hot case · ${c.area}\n${c.client} · fired, final wages unpaid (4 years).\nOwed: final wages, accrued PTO, overtime.\n⚠️ Check filing deadline.\n📅 Proposed meeting: Thursday 10:00 am · 📎 3 documents${who ? `\n\n↪️ Passed to you by ${who}.` : ''}\n\n(Test case)`,
    take: '✅ I’ll take it', pass: '↪️ Pass it on', sum: '📄 Summary',
    taken: c => `Done ✅ ${c.client}’s case is yours. I confirmed Thursday at 10:00 am and asked for the missing documents.`,
    pick: 'Who should I pass it to? Pick someone from your team.', pickBtn: 'Choose colleague',
    noMates: 'There’s nobody else on your team yet. Add them at https://law.hollyai.app/app (with their WhatsApp) and try again.',
    passed: (c, n) => `Done ✅ Assigned to ${n}. I sent the summary and documents, and let ${c.client} know about the change.`,
    failMate: n => `I couldn’t message ${n}: WhatsApp only allows it if they wrote to this number in the last 24 hours. Ask them to text me “hi”, then pass it again.`,
    summary: c => `📄 Summary · ${c.client}\n\nArea: ${c.area}\nFacts: worked 4 years; fired last Friday and final wages were never paid.\nOwed: final wages, accrued PTO, overtime.\nEvidence: offer letter, termination letter, last pay stubs.\nUrgency: high · check filing deadline.\nMeeting: Thursday 10:00 am.\n\n(Preliminary summary for attorney review.)`,
    gone: 'That case is no longer available. Text “test” to get a new one.', cases: 'cases/day',
  },
  pt: {
    expired: 'O seu teste gratuito de 15 dias terminou. Ative o plano em https://ley.hollyai.app/app?lang=pt para continuar a receber casos aqui.',
    unknown: 'Olá 👋 Sou a Holly, da HollyAI Lei.\n\nPara me testar como advogado:\n1. Crie a sua conta em https://ley.hollyai.app/app?lang=pt\n2. Em «Equipa», adicione o seu WhatsApp com indicativo e guarde.\n3. Escreva-me «teste» aqui.',
    alert: (c, who) => `🔥 Caso prioritário · ${c.area}\n${c.client} · despedimento sem pagamento dos créditos (4 anos).\nEm dívida: compensação, férias, subsídios.\n⚠️ Verificar prazo de reclamação.\n📅 Reunião proposta: quinta 10:00 · 📎 3 documentos${who ? `\n\n↪️ Passado por ${who}.` : ''}\n\n(Caso de teste)`,
    take: '✅ Fico com ele', pass: '↪️ Passar a colega', sum: '📄 Ver resumo',
    taken: c => `Feito ✅ O caso de ${c.client} é seu. Confirmei a reunião de quinta às 10:00 e pedi os documentos em falta.`,
    pick: 'A quem o passo? Escolha alguém da equipa.', pickBtn: 'Escolher colega',
    noMates: 'Ainda não há mais pessoas na sua equipa. Adicione-as em https://ley.hollyai.app/app?lang=pt (com o WhatsApp) e teste de novo.',
    passed: (c, n) => `Feito ✅ Atribuído a ${n}. Enviei-lhe o resumo e os documentos e avisei ${c.client} da mudança.`,
    failMate: n => `Não consegui escrever a ${n}: o WhatsApp só o permite se essa pessoa escreveu para este número nas últimas 24 h. Peça-lhe que me envie «olá» e passe-o de novo.`,
    summary: c => `📄 Resumo · ${c.client}\n\nÁrea: ${c.area}\nFactos: trabalhou 4 anos sem termo; foi despedido na sexta sem receber os créditos.\nEm dívida: compensação, férias e subsídios.\nProvas: contrato, carta de despedimento, recibos.\nUrgência: alta · verificar prazo de reclamação.\nReunião: quinta 10:00.\n\n(Resumo preliminar para revisão do advogado.)`,
    gone: 'Esse caso já não está disponível. Escreva «teste» para receber outro.', cases: 'casos/dia',
  },
};
L.br = Object.assign({}, L.pt, {
  expired: 'Seu teste grátis de 15 dias terminou. Ative seu plano em https://ley.hollyai.app/app?lang=br para continuar recebendo casos aqui.',
  unknown: 'Oi 👋 Sou a Holly, da HollyAI Lei.\n\nPara me testar como advogado:\n1. Crie sua conta em https://ley.hollyai.app/app?lang=br\n2. Em “Equipe”, adicione seu WhatsApp com DDI e salve.\n3. Me mande “teste” aqui.',
  alert: (c, who) => `🔥 Caso prioritário · ${c.area}\n${c.client} · demissão sem pagamento da rescisão (4 anos).\nPendente: verbas rescisórias, férias, 13º, FGTS + 40%.\n⚠️ Verificar prazo prescricional.\n📅 Reunião proposta: quinta 10:00 · 📎 3 documentos${who ? `\n\n↪️ Passado por ${who}.` : ''}\n\n(Caso de teste)`,
  take: '✅ Assumo', pass: '↪️ Passar p/ colega',
  taken: c => `Pronto ✅ O caso de ${c.client} é seu. Confirmei a reunião de quinta às 10:00 e pedi os documentos que faltam.`,
  pick: 'Para quem eu passo? Escolha alguém da sua equipe.',
  noMates: 'Ainda não tem mais ninguém na sua equipe. Adicione em https://ley.hollyai.app/app?lang=br (com o WhatsApp) e teste de novo.',
  passed: (c, n) => `Pronto ✅ Direcionado para ${n}. Enviei o resumo e os documentos e avisei ${c.client} da mudança.`,
  failMate: n => `Não consegui escrever para ${n}: o WhatsApp só deixa se a pessoa mandou mensagem para este número nas últimas 24 h. Peça para ela me mandar “oi” e passe de novo.`,
  summary: c => `📄 Resumo · ${c.client}\n\nÁrea: ${c.area}\nFatos: trabalhou 4 anos com carteira assinada; foi demitido na sexta sem receber a rescisão.\nPendente: verbas rescisórias, férias, 13º, FGTS + 40%.\nProvas: CTPS, carta de demissão, holerites.\nUrgência: alta · verificar prazo prescricional.\nReunião: quinta 10:00.\n\n(Resumo preliminar para revisão do advogado.)`,
  gone: 'Esse caso não está mais disponível. Mande “teste” para receber outro.',
});
const AREA = {
  es: { laboral: 'Laboral', familia: 'Familia', penal: 'Penal', civil: 'Civil', comercial: 'Comercial', fiscal: 'Tributario', inmobiliario: 'Inmobiliario', administrativo: 'Administrativo', migratorio: 'Migratorio', consumo: 'Consumidor' },
  en: { laboral: 'Employment', familia: 'Family', penal: 'Criminal', civil: 'Civil', comercial: 'Business', fiscal: 'Tax', inmobiliario: 'Real estate', administrativo: 'Administrative', migratorio: 'Immigration', consumo: 'Consumer' },
  pt: { laboral: 'Laboral', familia: 'Família', penal: 'Penal', civil: 'Cível', comercial: 'Comercial', fiscal: 'Fiscal', inmobiliario: 'Imobiliário', administrativo: 'Administrativo', migratorio: 'Imigração', consumo: 'Consumo' },
  br: { laboral: 'Trabalhista', familia: 'Família', penal: 'Criminal', civil: 'Cível', comercial: 'Empresarial', fiscal: 'Tributário', inmobiliario: 'Imobiliário', administrativo: 'Administrativo', migratorio: 'Migratório', consumo: 'Consumidor' },
};
const CLIENT = { es: 'Carlos Rojas', en: 'Carlos Rivera', pt: 'Carlos Rocha', br: 'Carlos Rocha' };
const langOf = waId => { const d = digits(waId); return d.startsWith('55') ? 'br' : d.startsWith('351') ? 'pt' : /^(1|44|61|64|353)/.test(d) ? 'en' : 'es'; };

const seen = new Map(); // Meta may deliver the same message twice
function dup(id) { if (!id) return false; if (seen.has(id)) return true; seen.set(id, 1); if (seen.size > 2000) seen.clear(); return false; }

// Vercel's Node runtime reads the request before the handler runs and only exposes it parsed (req.body).
// Meta signs the exact bytes, so capture the string the runtime hands to JSON.parse.
async function rawBody(req) {
  if (typeof req.rawBody === 'string') return req.rawBody;
  let captured = null;
  const parse = JSON.parse;
  JSON.parse = function (s, r) { captured = String(s); return parse.call(this, s, r); };
  let parsed;
  try { parsed = req.body; } catch (_) { parsed = null; } finally { JSON.parse = parse; }
  if (captured != null) return captured;
  if (Buffer.isBuffer(parsed)) return parsed.toString('utf8');
  if (typeof parsed === 'string') return parsed;
  if (parsed && typeof parsed === 'object') return JSON.stringify(parsed);
  const chunks = [];
  for await (const c of req) chunks.push(Buffer.from(c));
  return Buffer.concat(chunks).toString('utf8');
}
function signed(req, raw) {
  const secret = (process.env.META_APP_SECRET || "").trim();
  if (!secret) return true;
  const got = String(req.headers['x-hub-signature-256'] || '');
  const want = 'sha256=' + crypto.createHmac('sha256', secret).update(raw, 'utf8').digest('hex');
  return got.length === want.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want));
}


async function newAlert(to, firmId, lang, by) {
  const c = { id: crypto.randomBytes(5).toString('hex'), client: CLIENT[lang], area: AREA[lang].laboral, status: 'nuevo', to: to.id, created: Date.now() };
  await db.saveCase(firmId, c);
  const T = L[lang];
  await buttons(to.phone, T.alert(c, by), [['take:' + c.id, T.take], ['pass:' + c.id, T.pass], ['sum:' + c.id, T.sum]]);
}

async function handle(msg) {
  const from = msg.from;
  const who = await db.findByPhone(from);
  if (!who) return text(from, L[langOf(from)].unknown);
  const { firmId, cfg, member, account } = who;
  const lang = L[cfg.firm.lang] ? cfg.firm.lang : 'es', T = L[lang];
  if (account && !db.access(account).active) return text(from, T.expired);
  const me = Object.assign({}, member, { phone: from });

  const id = msg.type === 'interactive' ? (msg.interactive.button_reply || msg.interactive.list_reply || {}).id
    : msg.type === 'button' ? msg.button.payload : '';
  if (!id) return newAlert(me, firmId, lang); // any text starts a test case

  const [kind, caseId, mateId] = String(id).split(':');
  if (!/^[a-f0-9]{10}$/.test(caseId || '')) return newAlert(me, firmId, lang);
  const c = await db.getCase(firmId, caseId);
  if (!c) return text(from, T.gone);

  if (kind === 'take') { c.status = 'asignado'; c.to = member.id; await db.saveCase(firmId, c); return text(from, T.taken(c)); }
  if (kind === 'sum') return text(from, T.summary(c));
  if (kind === 'pass') {
    const mates = cfg.members.filter(m => m.id !== member.id && m.active && m.phone);
    if (!mates.length) return text(from, T.noMates);
    return listMsg(from, T.pick, T.pickBtn, mates.map(m => ['to:' + c.id + ':' + m.id, m.name,
      [(m.areas || []).map(a => AREA[lang][a]).join(', '), `${m.max} ${T.cases}`].filter(Boolean).join(' · ')]));
  }
  if (kind === 'to') {
    const mate = cfg.members.find(m => m.id === mateId);
    if (!mate) return text(from, T.gone);
    c.status = 'reasignado'; c.to = mate.id; await db.saveCase(firmId, c);
    try { await newAlert(mate, firmId, lang, member.name); }
    catch (e) { return text(from, T.failMate(mate.name)); }
    return text(from, T.passed(c, mate.name));
  }
  return newAlert(me, firmId, lang);
}

module.exports = async (req, res) => {
  if (req.method === 'GET') {
    const q = req.query || {};
    if (q['hub.mode'] === 'subscribe' && process.env.WA_VERIFY_TOKEN && q['hub.verify_token'] === process.env.WA_VERIFY_TOKEN)
      return res.status(200).send(String(q['hub.challenge'] || ''));
    return res.status(403).send('forbidden');
  }
  if (req.method !== 'POST') return res.status(405).send('method not allowed');
  const raw = await rawBody(req);
  if (!signed(req, raw)) return res.status(401).send('bad signature');
  let body; try { body = JSON.parse(raw || '{}'); } catch (_) { return res.status(400).send('bad json'); }
  if (!waReady() || (!ready() && !db.usingSupabase())) return res.status(200).json({ ok: false, reason: 'not configured' });
  const msgs = [];
  for (const e of body.entry || []) for (const ch of e.changes || []) for (const m of (ch.value && ch.value.messages) || []) msgs.push(m);
  for (const m of msgs) {
    if (dup(m.id)) continue;
    try { await handle(m); } catch (e) { console.error('wa handle', e.code || '', e.message); }
  }
  return res.status(200).json({ ok: true });
};

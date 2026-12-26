// Self-serve platform at /app: a law firm creates an account, then sets up its team, who receives which
// cases, what counts as a hot case and which routine tasks Holly runs.
//   POST { action: 'register', email, password, name, firm, phone, lang }
//   POST { action: 'login', email, password }
//   POST { action: 'logout' }
//   POST { action: 'me' }                 -> { me, config }
//   POST { action: 'save', config }       -> { config }
//   POST { action: 'forgot', email }      sends a password-reset link by email (Resend) and/or WhatsApp
//   POST { action: 'reset', token, password } sets a new password from that link and logs in
//   POST { action: 'profile', name, phone }        your own name and WhatsApp (any login)
//   POST { action: 'password', current, password } change your password (any login)
//   POST { action: 'invite', email }  owner only: lets a team member (by their email on the team list) log in
//   POST { action: 'revoke', email }  owner only: removes that member's login
//   POST { action: 'checkout', plan }  owner only: Stripe Checkout URL for that plan (see _stripe.js)
//   POST { action: 'paid', session }   owner only: activates the plan after Stripe sends the owner back
//   POST { action: 'portal' }          owner only: Stripe billing portal URL
// Roles: the owner created the account and holds the plan; members see the firm's setup but can't change
// firm settings or see billing.
// Storage (private Blob, see _store.js):
// Storage: see _db.js (Supabase when configured, otherwise the private Blob store).
// Every account gets a 15-day free trial; after that, saving and WhatsApp alerts need an active plan.
// The session is a signed, HttpOnly cookie (no server-side session store).
const crypto = require('crypto');
const { ready, saveLead } = require('./_store');
const db = require('./_db');
const billing = require('./_pay');

const COOKIE = 'hl_session', DAYS = 30;
const AREAS = ['laboral', 'familia', 'penal', 'civil', 'comercial', 'fiscal', 'inmobiliario', 'administrativo', 'migratorio', 'consumo'];
const ROLES = ['socio', 'abogado', 'asistente'];
const MODES = ['rotacion', 'carga', 'fijo', 'no'];
const HOT = ['plazo', 'detencion', 'medidas', 'monto', 'cliente', 'palabras'];
const AUTOS = ['agenda', 'recordatorios', 'documentos', 'plazos', 'estado', 'seguimiento', 'cobros', 'conflictos', 'resenas'];
const LANGS = ['es', 'en', 'pt', 'br'];

const MSG = {
  es: { expired: 'Tu prueba gratuita terminó. Activa un plan para seguir usando a Holly.', many: 'Demasiados intentos. Prueba en unos minutos.', bad: 'Revisa los datos del formulario.', pass: 'La contraseña debe tener al menos 8 caracteres.', exists: 'Ya existe una cuenta con ese email. Entra con tu contraseña.', login: 'Email o contraseña incorrectos.', auth: 'Tu sesión terminó. Vuelve a entrar.', off: 'La plataforma no está disponible ahora mismo.', fail: 'No pudimos guardar. Inténtalo de nuevo.', sent: 'Si hay una cuenta con ese email, te enviamos un enlace para crear una contraseña nueva. Revisa tu correo (y spam).', noSend: 'Escríbenos por WhatsApp y te enviamos el enlace para cambiar la contraseña.', resetBad: 'El enlace caducó o ya se usó. Pide uno nuevo.', mailSubj: 'Cambia tu contraseña de HollyAI', mailBody: 'Hola {n}:\n\nPara crear una contraseña nueva, abre este enlace (vale 2 horas):\n{u}\n\nSi no lo pediste, ignora este mensaje.\n\nHollyAI', waBody: 'Holly aquí. Para crear una contraseña nueva en tu panel, abre este enlace (vale 2 horas):\n{u}', owner: 'Solo el titular de la cuenta puede cambiar esto.', taken: 'Ese email ya tiene una cuenta en HollyAI.', noMember: 'Primero añade a esa persona al equipo, con su email, y guarda.', wrongPass: 'La contraseña actual no es correcta.', invSubj: '{o} te invitó a HollyAI ({f})', invBody: 'Hola {n}:\n\n{o} te añadió al equipo de {f} en HollyAI. Para entrar al panel, crea tu contraseña aquí (el enlace vale 7 días):\n{u}\n\nHollyAI' },
  en: { expired: 'Your free trial has ended. Choose a plan to keep using Holly.', many: 'Too many attempts. Please try again in a few minutes.', bad: 'Please check the form.', pass: 'Your password needs at least 8 characters.', exists: 'An account with that email already exists. Log in with your password.', login: 'Wrong email or password.', auth: 'Your session ended. Please log in again.', off: 'The platform is unavailable right now.', fail: "We couldn't save. Please try again.", sent: 'If an account exists for that email, we sent a link to set a new password. Check your inbox (and spam).', noSend: 'Message us on WhatsApp and we will send you a link to reset your password.', resetBad: 'This link has expired or was already used. Request a new one.', mailSubj: 'Reset your HollyAI password', mailBody: 'Hi {n},\n\nTo set a new password, open this link (valid for 2 hours):\n{u}\n\nIf you did not ask for this, ignore this message.\n\nHollyAI', waBody: 'Holly here. To set a new password for your dashboard, open this link (valid for 2 hours):\n{u}', owner: 'Only the account owner can change this.', taken: 'That email already has a HollyAI account.', noMember: 'First add that person to the team, with their email, and save.', wrongPass: 'Your current password is not correct.', invSubj: '{o} invited you to HollyAI ({f})', invBody: 'Hi {n},\n\n{o} added you to the {f} team on HollyAI. To get into the dashboard, create your password here (the link is valid for 7 days):\n{u}\n\nHollyAI' },
  pt: { expired: 'O seu período de teste terminou. Ative um plano para continuar a usar a Holly.', many: 'Demasiadas tentativas. Tente daqui a uns minutos.', bad: 'Verifique os dados do formulário.', pass: 'A palavra-passe precisa de pelo menos 8 caracteres.', exists: 'Já existe uma conta com esse email. Entre com a sua palavra-passe.', login: 'Email ou palavra-passe incorretos.', auth: 'A sua sessão terminou. Entre novamente.', off: 'A plataforma não está disponível neste momento.', fail: 'Não foi possível guardar. Tente novamente.', sent: 'Se existir uma conta com esse email, enviámos um link para criar uma nova palavra-passe. Veja o seu email (e o spam).', noSend: 'Escreva-nos por WhatsApp e enviamos o link para mudar a palavra-passe.', resetBad: 'O link expirou ou já foi usado. Peça um novo.', mailSubj: 'Mude a sua palavra-passe da HollyAI', mailBody: 'Olá {n},\n\nPara criar uma nova palavra-passe, abra este link (válido 2 horas):\n{u}\n\nSe não pediu isto, ignore esta mensagem.\n\nHollyAI', waBody: 'Aqui é a Holly. Para criar uma nova palavra-passe no seu painel, abra este link (válido 2 horas):\n{u}', owner: 'Só o titular da conta pode alterar isto.', taken: 'Esse email já tem uma conta na HollyAI.', noMember: 'Primeiro adicione essa pessoa à equipa, com o email, e guarde.', wrongPass: 'A palavra-passe atual não está correta.', invSubj: '{o} convidou-o para a HollyAI ({f})', invBody: 'Olá {n},\n\n{o} adicionou-o à equipa de {f} na HollyAI. Para entrar no painel, crie a sua palavra-passe aqui (o link é válido 7 dias):\n{u}\n\nHollyAI' },
  br: { expired: 'Seu teste grátis terminou. Ative um plano para continuar usando a Holly.', many: 'Muitas tentativas. Tente de novo em alguns minutos.', bad: 'Confira os dados do formulário.', pass: 'A senha precisa ter pelo menos 8 caracteres.', exists: 'Já existe uma conta com esse email. Entre com sua senha.', login: 'Email ou senha incorretos.', auth: 'Sua sessão terminou. Entre de novo.', off: 'A plataforma não está disponível no momento.', fail: 'Não foi possível salvar. Tente de novo.', sent: 'Se existir uma conta com esse email, enviamos um link para criar uma senha nova. Confira seu email (e o spam).', noSend: 'Fale com a gente no WhatsApp e enviamos o link para trocar a senha.', resetBad: 'O link expirou ou já foi usado. Peça um novo.', mailSubj: 'Troque sua senha da HollyAI', mailBody: 'Oi {n},\n\nPara criar uma senha nova, abra este link (vale 2 horas):\n{u}\n\nSe você não pediu isso, ignore esta mensagem.\n\nHollyAI', waBody: 'Aqui é a Holly. Para criar uma senha nova no seu painel, abra este link (vale 2 horas):\n{u}', owner: 'Só o titular da conta pode mudar isso.', taken: 'Esse email já tem uma conta na HollyAI.', noMember: 'Primeiro adicione essa pessoa à equipe, com o email, e salve.', wrongPass: 'A senha atual não está correta.', invSubj: '{o} convidou você para a HollyAI ({f})', invBody: 'Oi {n},\n\n{o} adicionou você à equipe de {f} na HollyAI. Para entrar no painel, crie sua senha aqui (o link vale 7 dias):\n{u}\n\nHollyAI' },
};

const hits = new Map();
function tooMany(key, limit, windowMs) {
  const now = Date.now(), l = (hits.get(key) || []).filter(t => now - t < windowMs);
  l.push(now); hits.set(key, l); if (hits.size > 5000) hits.clear();
  return l.length > limit;
}
const clean = (v, n = 120) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
const okEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const okPhone = p => { const d = p.replace(/\D/g, ''); return d.length >= 7 && d.length <= 15; };
const hhmm = (v, d) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : d;
const int = (v, min, max, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d; };

const { secret, b64, sign, check, readReset, resetUrl } = require('./_auth');
const { mailReady, sendMail } = require('./_mail');
const wa = require('./_wa');
function makeToken(user) {
  const data = b64(JSON.stringify({ e: user.email, f: user.firmId, x: Date.now() + DAYS * 864e5 }));
  return data + '.' + sign(data);
}
function readToken(req) {
  const m = String(req.headers.cookie || '').match(new RegExp('(?:^|;\\s*)' + COOKIE + '=([^;]+)'));
  if (!m || !secret()) return null;
  const [data, sig] = m[1].split('.');
  if (!check(data, sig)) return null;
  try { const t = JSON.parse(Buffer.from(data, 'base64url').toString()); return t.x > Date.now() ? t : null; } catch (_) { return null; }
}
const setCookie = (res, value, maxAge) =>
  res.setHeader('Set-Cookie', `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`);

const scrypt = (pw, salt) => new Promise((ok, ko) => crypto.scrypt(pw, salt, 64, (e, k) => e ? ko(e) : ok(k)));

// Payment links per plan (Stripe Payment Links, Mercado Pago, Wompi… any checkout URL), set in Vercel.
// Without them, the paywall offers to talk to sales instead. Access is extended from /admin after payment.
const payLinks = () => ({ esencial: process.env.PAY_LINK_ESENCIAL || '', inicial: process.env.PAY_LINK_INICIAL || '', redes: process.env.PAY_LINK_REDES || '',
  sales: (process.env.WA_SALES || process.env.WA_NUMBER || '').replace(/\D/g, '') });

// Holly's WhatsApp number for the "test on your phone" box in /app (set WA_NUMBER in Vercel).
const waInfo = () => ({ number: (process.env.WA_NUMBER || '').replace(/\D/g, ''), live: !!(process.env.WA_TOKEN && process.env.WA_PHONE_ID) });

function newId() { return crypto.randomBytes(5).toString('hex'); }

function defaults({ firm, name, phone, email, lang }) {
  const owner = { id: newId(), name, phone, email, role: 'socio', areas: [], max: 10, active: true };
  return {
    firm: { name: firm, whatsapp: phone, lang },
    members: [owner],
    routing: {}, fallback: owner.id,
    hot: { rules: { plazo: true, detencion: true, medidas: true, monto: false, cliente: false, palabras: false },
      days: 5, amount: 0, keywords: [], notify: 'asignado', quiet: { on: true, from: '22:00', to: '07:00', urgent: true } },
    autos: { agenda: true, recordatorios: true, documentos: true, plazos: true, estado: false, seguimiento: false, cobros: false, conflictos: false, resenas: false },
    digestTime: '07:30',
    updated: Date.now(),
  };
}

// Accept only known fields, so a tampered request can't store anything else.
const NOTIFY = ['wa', 'both', 'email'];
const TZ_BY_LANG = { es: 'America/Bogota', en: 'America/New_York', pt: 'Europe/Lisbon', br: 'America/Sao_Paulo' };
const okTz = z => { try { return !!z && !!new Intl.DateTimeFormat('en', { timeZone: z }); } catch (_) { return false; } };
// A lawyer's own quiet hours (null = the firm's).
const cleanQuiet = q => (q && typeof q === 'object' ? { on: !!q.on, from: hhmm(q.from, '22:00'), to: hhmm(q.to, '07:00'), urgent: !!q.urgent } : null);
function sanitize(c, prev) {
  c = c && typeof c === 'object' ? c : {};
  const f = c.firm || {};
  const members = (Array.isArray(c.members) ? c.members : []).slice(0, 60).map(m => ({
    id: /^[a-f0-9]{10}$/.test(m && m.id) ? m.id : newId(),
    name: clean(m && m.name, 80), phone: clean(m && m.phone, 30), email: clean(m && m.email, 120).toLowerCase(),
    role: ROLES.includes(m && m.role) ? m.role : 'abogado',
    areas: (Array.isArray(m && m.areas) ? m.areas : []).filter(a => AREAS.includes(a)),
    max: int(m && m.max, 1, 99, 10), active: !(m && m.active === false),
    notify: NOTIFY.includes(m && m.notify) ? m.notify : 'wa', quiet: cleanQuiet(m && m.quiet),
  })).filter(m => m.name);
  const ids = new Set(members.map(m => m.id));
  const routing = {};
  for (const a of AREAS) {
    const r = (c.routing || {})[a];
    if (!r || !MODES.includes(r.mode)) continue;
    routing[a] = { mode: r.mode, member: ids.has(r.member) ? r.member : '', cc: ids.has(r.cc) ? r.cc : '' };
  }
  const h = c.hot || {}, q = h.quiet || {}, rules = {};
  HOT.forEach(k => { rules[k] = !!(h.rules && h.rules[k]); });
  const autos = {};
  AUTOS.forEach(k => { autos[k] = !!(c.autos && c.autos[k]); });
  return {
    firm: { name: clean(f.name, 120) || prev.firm.name, whatsapp: clean(f.whatsapp, 30), lang: LANGS.includes(f.lang) ? f.lang : prev.firm.lang,
      tz: okTz(clean(f.tz, 60)) ? clean(f.tz, 60) : (prev.firm.tz || TZ_BY_LANG[prev.firm.lang] || 'America/Bogota'),
      mailCopy: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean(f.mailCopy, 160)) ? clean(f.mailCopy, 160).toLowerCase() : '' },
    members, routing, fallback: ids.has(c.fallback) ? c.fallback : (members[0] ? members[0].id : ''),
    hot: { rules, days: int(h.days, 1, 60, 5), amount: int(h.amount, 0, 1e12, 0),
      keywords: (Array.isArray(h.keywords) ? h.keywords : []).map(k => clean(k, 40)).filter(Boolean).slice(0, 30),
      notify: ['asignado', 'socios', 'todos'].includes(h.notify) ? h.notify : 'asignado',
      quiet: { on: !!q.on, from: hhmm(q.from, '22:00'), to: hhmm(q.to, '07:00'), urgent: !!q.urgent } },
    autos, digestTime: hhmm(c.digestTime, '07:30'),
    updated: Date.now(),
  };
}

// What the dashboard gets after login / me / save. Members see the firm's access (from the owner) but
// no payment links and no list of logins.
async function payload(user, config) {
  const owner = await billing.fresh(user.role === 'member' ? (await db.firmOwner(user.firmId)) || user : user);
  const out = { ok: true, me: { email: user.email, name: user.name, role: user.role || 'owner', firm: config && config.firm.name, owner: owner.name },
    config, wa: waInfo(), access: db.access(owner) };
  if (out.me.role === 'owner') { out.pay = Object.assign(payLinks(), { stripe: billing.on('en'), mp: billing.provider('es') === 'mp', portal: billing.hasPortal(owner) }); out.logins = await db.firmLogins(user.firmId); }
  // The link the firm puts on its website: opens Holly's WhatsApp with the firm's code, so the chat reaches this firm.
  const n = waInfo().number, fl = (config && config.firm.lang) || 'es';
  if (n && db.usingSupabase()) out.clientLink = `https://wa.me/${n}?text=${encodeURIComponent(`${HELLO[fl] || HELLO.es} ${config.firm.name} (ref ${db.firmCode(user.firmId)})`)}`;
  if (db.usingSupabase()) out.caseEmail = db.caseEmail(user.firmId);
  if (db.usingSupabase()) {
    const names = {}; ((config && config.members) || []).forEach(m => { names[m.id] = m.name; });
    out.cases = (await db.listCases(user.firmId, 30).catch(() => [])).map(c => ({ id: c.id, client: c.client, area: c.area, status: c.status, hot: c.hot,
      created: c.created, toName: names[c.to] || '', title: (c.details && c.details.title) || '', phone: c.phone, email: (c.details && c.details.client_email) || '', mail: !!(c.details && c.details.source === 'email'), urgency: c.details && c.details.urgency }));
  }
  return out;
}
const HELLO = { es: 'Hola, quiero hacer una consulta con', en: 'Hi, I’d like to consult with', pt: 'Olá, gostaria de fazer uma consulta com', br: 'Oi, quero fazer uma consulta com' };
const fill = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k] != null ? o[k] : '');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  let b = req.body;
  try { if (typeof b === 'string') b = JSON.parse(b || '{}'); } catch (_) { b = {}; }
  b = b || {};
  const lang = LANGS.includes(b.lang) ? b.lang : 'es', M = MSG[lang];
  if ((!ready() && !db.usingSupabase()) || !secret()) return res.status(503).json({ error: M.off });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';

  try {
    if (b.action === 'register') {
      if (tooMany('r:' + ip, 6, 60 * 60 * 1000)) return res.status(429).json({ error: M.many });
      if (b.website) return res.status(400).json({ error: M.bad }); // honeypot
      const email = clean(b.email, 160).toLowerCase(), name = clean(b.name, 80), firm = clean(b.firm, 120), phone = clean(b.phone, 30);
      const password = String(b.password || '');
      if (name.length < 2 || firm.length < 2 || !okEmail(email) || !okPhone(phone)) return res.status(400).json({ error: M.bad });
      if (password.length < 8 || password.length > 200) return res.status(400).json({ error: M.pass });
      if (await db.getUser(email)) return res.status(409).json({ error: M.exists });
      const salt = crypto.randomBytes(16).toString('hex');
      const user = { email, name, firmId: crypto.randomBytes(9).toString('hex'), salt, hash: (await scrypt(password, salt)).toString('hex'), created: Date.now() };
      const config = defaults({ firm, name, phone, email, lang });
      await db.saveConfig(user.firmId, config);
      await db.rememberOwner(user.firmId, email);
      if (!(await db.createUser(user))) return res.status(409).json({ error: M.exists });
      // Also show the new account in /admin next to the "Empezar" signups.
      try { await saveLead({ id: crypto.randomBytes(6).toString('hex'), created: Date.now(), name, email, phone, firm, size: '', plan: '', interests: [], lang, msg: 'Creó su cuenta en la plataforma (/app).', page: '/app', ua: clean(req.headers['user-agent'], 200) }); } catch (_) {}
      setCookie(res, makeToken(user), DAYS * 86400);
      return res.json(await payload(user, config));
    }

    if (b.action === 'login') {
      const email = clean(b.email, 160).toLowerCase();
      if (tooMany('l:' + ip, 20, 10 * 60 * 1000) || tooMany('le:' + email, 10, 15 * 60 * 1000)) return res.status(429).json({ error: M.many });
      const user = okEmail(email) ? await db.getUser(email) : null;
      const salt = user ? user.salt : crypto.randomBytes(16).toString('hex');
      const got = await scrypt(String(b.password || '').slice(0, 200), salt); // always hash, so timing doesn't reveal accounts
      if (!user || !user.hash || !crypto.timingSafeEqual(got, Buffer.from(user.hash, 'hex'))) return res.status(401).json({ error: M.login });
      const config = await db.getConfig(user.firmId);
      setCookie(res, makeToken(user), DAYS * 86400);
      return res.json(await payload(user, config));
    }

    if (b.action === 'forgot') {
      const email = clean(b.email, 160).toLowerCase();
      if (!okEmail(email)) return res.status(400).json({ error: M.bad });
      if (tooMany('f:' + ip, 8, 60 * 60 * 1000) || tooMany('fe:' + email, 3, 60 * 60 * 1000)) return res.status(429).json({ error: M.many });
      const canSend = mailReady() || wa.waReady();
      const user = await db.getUser(email);
      if (user && canSend) {
        const u = resetUrl(req, user, lang), fill = s => s.replace('{n}', user.name || '').replace('{u}', u);
        try { await sendMail({ to: user.email, subject: M.mailSubj, text: fill(M.mailBody) }); } catch (_) {}
        if (wa.waReady()) {
          const cfg = await db.getConfig(user.firmId).catch(() => null);
          const m = cfg && (cfg.members.find(x => x.email === user.email) || cfg.members[0]);
          if (m && m.phone) { try { await wa.text(m.phone, fill(M.waBody)); } catch (_) {} }
        }
      }
      // Same answer whether or not the account exists, so the form can't be used to find accounts.
      return res.json({ ok: true, sent: canSend, msg: canSend ? M.sent : M.noSend, pay: payLinks() });
    }

    if (b.action === 'reset') {
      if (tooMany('x:' + ip, 20, 60 * 60 * 1000)) return res.status(429).json({ error: M.many });
      const password = String(b.password || '');
      if (password.length < 8 || password.length > 200) return res.status(400).json({ error: M.pass });
      const t = readReset(b.token), user = t && await db.getUser(t.e);
      if (!user || user.hash.slice(0, 16) !== t.h) return res.status(400).json({ error: M.resetBad, bad: true });
      const salt = crypto.randomBytes(16).toString('hex'), hash = (await scrypt(password, salt)).toString('hex');
      await db.updateUser(user.email, { salt, hash });
      const config = await db.getConfig(user.firmId);
      setCookie(res, makeToken(user), DAYS * 86400);
      return res.json(await payload(Object.assign(user, { hash }), config));
    }

    if (b.action === 'logout') { setCookie(res, '', 0); return res.json({ ok: true }); }

    const t = readToken(req);
    if (!t) return res.status(401).json({ error: M.auth });
    const user = await db.getUser(t.e);
    if (!user || user.firmId !== t.f) return res.status(401).json({ error: M.auth });
    const prev = (await db.getConfig(user.firmId)) || defaults({ firm: '', name: user.name, phone: '', email: user.email, lang });
    const isOwner = (user.role || 'owner') === 'owner';

    if (b.action === 'me') return res.json(await payload(user, prev));

    if (b.action === 'save') {
      if (!isOwner) return res.status(403).json({ error: M.owner });
      if (tooMany('s:' + t.f, 60, 10 * 60 * 1000)) return res.status(429).json({ error: M.many });
      const acc = db.access(await billing.fresh(user));
      if (!acc.active) return res.status(402).json({ error: M.expired, access: acc });
      const config = sanitize(b.config, prev);
      await db.saveConfig(user.firmId, config);
      // A person taken off the team (or whose email changed) loses their login.
      const emails = new Set(config.members.map(m => m.email).filter(Boolean));
      for (const l of await db.firmLogins(user.firmId)) if (l.role === 'member' && !emails.has(l.email)) await db.deleteMember(l.email, user.firmId);
      return res.json(await payload(user, config));
    }

    if (b.action === 'profile') {
      const name = clean(b.name, 80), phone = clean(b.phone, 30);
      if (name.length < 2 || (phone && !okPhone(phone))) return res.status(400).json({ error: M.bad });
      await db.updateUser(user.email, { name });
      const me = prev.members.find(m => m.email === user.email) || (isOwner && prev.members[0]);
      if (me) {
        me.name = name; me.phone = phone;
        if (NOTIFY.includes(b.notify)) me.notify = b.notify;
        if ('qFrom' in b) me.quiet = cleanQuiet({ on: b.qOn === 'on' || b.qOn === true, from: b.qFrom, to: b.qTo, urgent: b.qUrgent === 'on' || b.qUrgent === true });
        await db.saveConfig(user.firmId, prev);
      }
      return res.json(await payload(Object.assign(user, { name }), prev));
    }

    if (b.action === 'password') {
      if (tooMany('p:' + user.email, 10, 15 * 60 * 1000)) return res.status(429).json({ error: M.many });
      const password = String(b.password || '');
      if (password.length < 8 || password.length > 200) return res.status(400).json({ error: M.pass });
      const got = await scrypt(String(b.current || '').slice(0, 200), user.salt);
      if (!crypto.timingSafeEqual(got, Buffer.from(user.hash, 'hex'))) return res.status(400).json({ error: M.wrongPass });
      const salt = crypto.randomBytes(16).toString('hex');
      await db.updateUser(user.email, { salt, hash: (await scrypt(password, salt)).toString('hex') });
      return res.json({ ok: true });
    }

    if (b.action === 'invite' || b.action === 'revoke') {
      if (!isOwner) return res.status(403).json({ error: M.owner });
      const email = clean(b.email, 160).toLowerCase();
      if (b.action === 'revoke') { await db.deleteMember(email, user.firmId); return res.json(await payload(user, prev)); }
      if (tooMany('i:' + t.f, 30, 60 * 60 * 1000)) return res.status(429).json({ error: M.many });
      const m = okEmail(email) && prev.members.find(x => x.email === email);
      if (!m) return res.status(400).json({ error: M.noMember });
      let u = await db.getUser(email);
      if (u && (u.firmId !== user.firmId || u.role !== 'member')) return res.status(409).json({ error: M.taken });
      if (!u) {
        u = { email, name: m.name, firmId: user.firmId, salt: '', hash: '', role: 'member', created: Date.now() };
        if (!(await db.createUser(u))) return res.status(409).json({ error: M.taken });
      }
      const link = resetUrl(req, u, lang, { invite: true });
      const o = { n: m.name.split(' ')[0], o: user.name, f: prev.firm.name, u: link };
      const sent = await sendMail({ to: email, subject: fill(M.invSubj, o), text: fill(M.invBody, o) }).catch(() => false);
      return res.json(Object.assign(await payload(user, prev), { invited: { email, sent, link: sent ? '' : link } }));
    }
    if (['checkout', 'paid', 'portal'].includes(b.action)) {
      if (!isOwner) return res.status(403).json({ error: M.owner });
      const l = LANGS.includes(b.lang) ? b.lang : lang;
      if (b.action !== 'paid' && !billing.on(l)) return res.status(503).json({ error: M.off });
      if (tooMany('b:' + t.f, 30, 10 * 60 * 1000)) return res.status(429).json({ error: M.many });
      const origin = 'https://' + String(req.headers['x-forwarded-host'] || req.headers.host || 'ley.hollyai.app').split(',')[0].trim();
      if (b.action === 'checkout') return res.json({ url: await billing.checkout(user, String(b.plan || ''), l, origin) });
      if (b.action === 'portal') return res.json({ url: await billing.portal(user, l, origin) });
      const done = await billing.confirm(user, String(b.session || ''));
      return res.json(Object.assign(await payload(done || user, prev), { activated: !!done }));
    }
    return res.status(400).json({ error: M.bad });
  } catch (e) {
    console.error('account', b && b.action, e.message);
    return res.status(500).json({ error: M.fail });
  }
};

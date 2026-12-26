// Data layer for the firm platform. Uses Supabase (Postgres) when SUPABASE_URL and
// SUPABASE_SERVICE_ROLE_KEY are set (tables in ley/supabase/schema.sql), otherwise the private Blob store.
//   accounts  one login per firm: email, password hash, 15-day trial, paid_until, plan
//   firms     firm settings (routing, hot-case rules, routine tasks) as JSON
//   members   the team list: one row per person, with WhatsApp, role, areas and capacity
//   cases     cases Holly creates: test cases ("prueba") and real ones from client chats
//   chats     client conversations on WhatsApp (ley_chats + ley_chat_msgs)
const { readJSON, writeJSON } = require('./_store');
const { list } = require('@vercel/blob');

const TRIAL_DAYS = 15;
const SB = () => process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY;
const digits = p => String(p || '').replace(/\D/g, '');

// ---------- Supabase REST (PostgREST) ----------
async function sb(path, { method = 'GET', body, prefer } = {}) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const r = await fetch(`${process.env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/${path}`, {
    method,
    headers: Object.assign({ apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, prefer ? { Prefer: prefer } : {}),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!r.ok) { const t = await r.text().catch(() => ''); const e = new Error(`supabase ${r.status} ${t.slice(0, 200)}`); e.status = r.status; e.pg = t; throw e; }
  return r.status === 204 ? null : r.json().catch(() => null);
}
const one = rows => (Array.isArray(rows) && rows[0]) || null;
const enc = encodeURIComponent;

const fromRow = a => a && ({ email: a.email, name: a.name, firmId: a.firm_id, salt: a.salt, hash: a.hash, created: Date.parse(a.created_at),
  trialEnds: Date.parse(a.trial_ends_at), paidUntil: a.paid_until ? Date.parse(a.paid_until) : 0, plan: a.plan || '', role: a.role || 'owner',
  stripeCustomer: a.stripe_customer || '', stripeSub: a.stripe_sub || '', mpSub: a.mp_sub || '', mpPlan: a.mp_plan || '' });
const memberRow = (firmId, m) => ({ firm_id: firmId, id: m.id, name: m.name, phone: m.phone, phone_digits: digits(m.phone), email: m.email || null,
  role: m.role, areas: m.areas, max_per_day: m.max, active: m.active, notify: m.notify || 'wa', quiet: m.quiet || null });
const fromMember = r => ({ id: r.id, name: r.name, phone: r.phone, email: r.email || '', role: r.role, areas: r.areas || [], max: r.max_per_day, active: r.active,
  notify: ['wa', 'both', 'email'].includes(r.notify) ? r.notify : 'wa', quiet: r.quiet || null });

// ---------- accounts ----------
const userPath = email => `users/${require('crypto').createHash('sha256').update(email).digest('hex')}.json`;

async function getUser(email) {
  if (SB()) return fromRow(one(await sb(`ley_accounts?email=eq.${enc(email)}&select=*`))) || migrateFromBlob(email);
  const u = await readJSON(userPath(email));
  if (u && !u.trialEnds) u.trialEnds = u.created + TRIAL_DAYS * 864e5; // accounts made before the trial existed
  return u;
}
// Returns false if the email is already taken.
async function createUser(u) {
  u.trialEnds = u.created + TRIAL_DAYS * 864e5; u.paidUntil = 0; u.plan = ''; u.role = u.role || 'owner';
  if (SB()) {
    try {
      await sb('ley_accounts', { method: 'POST', prefer: 'return=minimal', body: { email: u.email, name: u.name, firm_id: u.firmId, salt: u.salt, hash: u.hash, role: u.role,
        created_at: new Date(u.created).toISOString(), trial_ends_at: new Date(u.trialEnds).toISOString() } });
      return true;
    } catch (e) { if (e.status === 409) return false; throw e; }
  }
  try { await writeJSON(userPath(u.email), u, false); } catch (_) { return false; }
  if (u.role === 'member') { const l = (await readJSON(`firms/${u.firmId}/logins.json`)) || []; await writeJSON(`firms/${u.firmId}/logins.json`, [...new Set([...l, u.email])]); }
  return true;
}
// Everyone who can log in to a firm: [{ email, name, role, pending }] (pending = invited, no password yet).
async function firmLogins(firmId) {
  let us;
  if (SB()) us = (await sb(`ley_accounts?firm_id=eq.${enc(firmId)}&select=*&order=created_at.asc`)).map(fromRow);
  else {
    const o = await readJSON(`firms/${firmId}/owner.json`), l = (await readJSON(`firms/${firmId}/logins.json`)) || [];
    us = (await Promise.all([o && o.email, ...l].filter(Boolean).map(getUser))).filter(u => u && u.firmId === firmId);
  }
  return us.map(u => ({ email: u.email, name: u.name, role: u.role || 'owner', pending: !u.hash }));
}
async function firmOwner(firmId) {
  if (SB()) return fromRow(one(await sb(`ley_accounts?firm_id=eq.${enc(firmId)}&role=eq.owner&select=*&order=created_at.asc&limit=1`)));
  const o = await readJSON(`firms/${firmId}/owner.json`); return o ? getUser(o.email) : null;
}
// Removes a member's login (never an owner's).
async function deleteMember(email, firmId) {
  if (SB()) return sb(`ley_accounts?email=eq.${enc(email)}&firm_id=eq.${enc(firmId)}&role=eq.member`, { method: 'DELETE', prefer: 'return=minimal' });
  const u = await getUser(email); if (!u || u.firmId !== firmId || u.role !== 'member') return;
  const { del } = require('@vercel/blob'); await del(userPath(email)).catch(() => {});
  const l = (await readJSON(`firms/${firmId}/logins.json`)) || []; await writeJSON(`firms/${firmId}/logins.json`, l.filter(e => e !== email));
}
// Accounts created before Supabase was connected live in the Blob store: copy them over the first time they're used.
async function migrateFromBlob(email) {
  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) return null;
  let u;
  try { u = await readJSON(userPath(email)); } catch (_) { return null; }
  if (!u || !u.firmId) return null;
  if (!u.trialEnds) u.trialEnds = u.created + TRIAL_DAYS * 864e5;
  if (!one(await sb(`ley_firms?id=eq.${enc(u.firmId)}&select=id`))) {
    const cfg = await readJSON(`firms/${u.firmId}/config.json`).catch(() => null);
    if (cfg) await saveConfig(u.firmId, cfg);
  }
  try {
    await sb('ley_accounts', { method: 'POST', prefer: 'return=minimal', body: { email: u.email, name: u.name, firm_id: u.firmId, salt: u.salt, hash: u.hash,
      created_at: new Date(u.created).toISOString(), trial_ends_at: new Date(u.trialEnds).toISOString(),
      paid_until: u.paidUntil ? new Date(u.paidUntil).toISOString() : null, plan: u.plan || '', role: u.role || 'owner' } });
  } catch (e) { if (e.status !== 409) throw e; }
  return fromRow(one(await sb(`ley_accounts?email=eq.${enc(email)}&select=*`)));
}
async function updateUser(email, patch) {
  if (SB()) {
    const body = {};
    if ('paidUntil' in patch) body.paid_until = patch.paidUntil ? new Date(patch.paidUntil).toISOString() : null;
    if ('plan' in patch) body.plan = patch.plan;
    if ('stripeCustomer' in patch) body.stripe_customer = patch.stripeCustomer || null;
    if ('stripeSub' in patch) body.stripe_sub = patch.stripeSub || null;
    if ('mpSub' in patch) body.mp_sub = patch.mpSub || null;
    if ('mpPlan' in patch) body.mp_plan = patch.mpPlan || null;
    if ('salt' in patch) { body.salt = patch.salt; body.hash = patch.hash; }
    if ('name' in patch) body.name = patch.name;
    if ('trialEnds' in patch) body.trial_ends_at = new Date(patch.trialEnds).toISOString();
    await sb(`ley_accounts?email=eq.${enc(email)}`, { method: 'PATCH', body, prefer: 'return=minimal' });
    return;
  }
  const u = await getUser(email); if (!u) return;
  await writeJSON(userPath(email), Object.assign(u, patch));
}
async function allUsers() {
  if (SB()) {
    const rows = await sb('ley_accounts?role=eq.owner&select=*,ley_firms(name,whatsapp)&order=created_at.desc&limit=1000');
    return rows.map(r => Object.assign(fromRow(r), { firm: r.ley_firms && r.ley_firms.name, phone: r.ley_firms && r.ley_firms.whatsapp }));
  }
  const out = []; let cursor;
  do {
    const r = await list({ prefix: 'users/', cursor, limit: 1000 });
    for (const b of r.blobs) { const u = await readJSON(b.pathname); if (!u) continue;
      if (!u.trialEnds) u.trialEnds = u.created + TRIAL_DAYS * 864e5;
      if (u.role === 'member') continue;
      const c = await readJSON(`firms/${u.firmId}/config.json`); out.push(Object.assign(u, { firm: c && c.firm.name, phone: c && c.firm.whatsapp })); }
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  return out.sort((a, b) => b.created - a.created);
}
// Trial or paid time left. active=false means the firm must pay to keep using Holly.
function access(u) {
  const now = Date.now(), until = Math.max(u.trialEnds || 0, u.paidUntil || 0);
  return { active: now < until, trial: !(u.paidUntil > now), until, daysLeft: Math.max(0, Math.ceil((until - now) / 864e5)), plan: u.plan || '' };
}

// ---------- firm settings + team list ----------
async function getConfig(firmId) {
  if (SB()) {
    const f = one(await sb(`ley_firms?id=eq.${enc(firmId)}&select=config`));
    if (!f) return null;
    const members = await sb(`ley_members?firm_id=eq.${enc(firmId)}&select=*&order=position.asc`);
    return Object.assign({}, f.config, { members: members.map(fromMember) });
  }
  return readJSON(`firms/${firmId}/config.json`);
}
async function saveConfig(firmId, cfg) {
  if (SB()) {
    const { members, ...rest } = cfg;
    await sb('ley_firms?on_conflict=id', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
      body: { id: firmId, name: cfg.firm.name, whatsapp: cfg.firm.whatsapp, lang: cfg.firm.lang, config: rest, updated_at: new Date().toISOString() } });
    if (members.length) await sb('ley_members?on_conflict=firm_id,id', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
      body: members.map((m, i) => Object.assign(memberRow(firmId, m), { position: i })) });
    const keep = members.map(m => `"${m.id}"`).join(',');
    await sb(`ley_members?firm_id=eq.${enc(firmId)}${keep ? `&id=not.in.(${enc(keep)})` : ''}`, { method: 'DELETE', prefer: 'return=minimal' });
    return;
  }
  await writeJSON(`firms/${firmId}/config.json`, cfg);
  for (const m of cfg.members) for (const v of phoneVariants(m.phone)) await writeJSON(`phones/${v}.json`, { firmId, memberId: m.id });
}

// The same mobile can reach the webhook in more than one shape (Brazil's extra 9, Mexico's 521 prefix).
function phoneVariants(p) {
  const d = digits(p), out = new Set([d]);
  if (/^55\d{2}9\d{8}$/.test(d)) out.add(d.slice(0, 4) + d.slice(5));
  if (/^55\d{10}$/.test(d)) out.add(d.slice(0, 4) + '9' + d.slice(4));
  if (/^521\d{10}$/.test(d)) out.add('52' + d.slice(3));
  if (/^52\d{10}$/.test(d)) out.add('521' + d.slice(2));
  return [...out].filter(x => x.length >= 8);
}
// Who is writing to Holly? -> { firmId, cfg, member, account } or null
async function findByPhone(waId) {
  const vs = phoneVariants(waId);
  let hit = null;
  if (SB()) {
    const r = one(await sb(`ley_members?phone_digits=in.(${vs.map(enc).join(',')})&select=firm_id,id&limit=1`));
    if (r) hit = { firmId: r.firm_id, memberId: r.id };
  } else {
    for (const v of vs) { const ix = await readJSON(`phones/${v}.json`); if (ix) { hit = ix; break; } }
  }
  if (!hit) return null;
  const cfg = await getConfig(hit.firmId);
  const member = cfg && cfg.members.find(m => m.id === hit.memberId && phoneVariants(m.phone).some(v => vs.includes(v)));
  if (!member) return null;
  const owner = SB() ? await firmOwner(hit.firmId) : await ownerByFirm(hit.firmId, cfg);
  return { firmId: hit.firmId, cfg, member, account: owner };
}
async function ownerByFirm(firmId, cfg) {
  for (const m of cfg.members) if (m.email) { const u = await getUser(m.email); if (u && u.firmId === firmId && u.role !== 'member') return u; }
  const c = await readJSON(`firms/${firmId}/owner.json`);
  return c ? getUser(c.email) : null;
}
async function rememberOwner(firmId, email) { if (!SB()) await writeJSON(`firms/${firmId}/owner.json`, { email }); }

// ---------- cases ----------
// A case from a real client carries details (Holly's summary), the client's WhatsApp and/or email and any documents sent.
// Sample cases ("prueba") have no details.
const fromCase = r => r && { id: r.id, client: r.client, area: r.area, status: r.status, to: r.assigned_to, created: Date.parse(r.created_at),
  phone: r.phone || '', hot: !!r.hot, details: r.details || null };
async function getCase(firmId, id) {
  if (SB()) return fromCase(one(await sb(`ley_cases?firm_id=eq.${enc(firmId)}&id=eq.${enc(id)}&select=*`)));
  return readJSON(`firms/${firmId}/cases/${id}.json`);
}
async function saveCase(firmId, c) {
  if (SB()) return sb('ley_cases?on_conflict=firm_id,id', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
    body: { firm_id: firmId, id: c.id, client: c.client, area: c.area, status: c.status, assigned_to: c.to, created_at: new Date(c.created).toISOString(),
      phone: c.phone || '', hot: !!c.hot, details: c.details || null } });
  return writeJSON(`firms/${firmId}/cases/${c.id}.json`, c);
}
// Real cases from the last 24 h (for load-based routing and daily limits).
async function recentCases(firmId) {
  if (!SB()) return [];
  const since = new Date(Date.now() - 864e5).toISOString();
  return (await sb(`ley_cases?firm_id=eq.${enc(firmId)}&created_at=gte.${enc(since)}&details=not.is.null&select=*`)).map(fromCase);
}
async function listCases(firmId, limit = 50) {
  if (!SB()) return [];
  return (await sb(`ley_cases?firm_id=eq.${enc(firmId)}&details=not.is.null&select=*&order=created_at.desc&limit=${limit}`)).map(fromCase);
}

// ---------- client chats (Supabase only) ----------
// One chat per client WhatsApp number; messages are insert-only rows so quick bursts never overwrite each other.
const firmCode = firmId => String(firmId || '').slice(0, 6).toUpperCase();
// The firm's case email address (it forwards its contact inbox there). MAIL_IN_DOMAIN is the Postmark inbound domain (default in.hollyai.app).
const MAIL_IN = () => (process.env.MAIL_IN_DOMAIN || 'in.hollyai.app').trim().toLowerCase();
const caseEmail = firmId => (process.env.POSTMARK_TOKEN || process.env.MAIL_IN_KEY) ? `casos-${firmCode(firmId).toLowerCase()}@${MAIL_IN()}` : '';
async function firmByCode(code) {
  if (!SB() || !/^[A-Z0-9]{6}$/i.test(code)) return null;
  const f = one(await sb(`ley_firms?id=like.${enc(code.toLowerCase())}*&select=id&limit=1`));
  return f ? f.id : null;
}
async function getChat(phone) {
  if (!SB()) return null;
  const r = one(await sb(`ley_chats?phone=eq.${enc(digits(phone))}&select=*`));
  return r && { phone: r.phone, firmId: r.firm_id, status: r.status, caseId: r.case_id || '', started: Date.parse(r.started_at), updated: Date.parse(r.updated_at), name: r.name || '' };
}
async function saveChat(c) {
  const now = new Date().toISOString();
  await sb('ley_chats?on_conflict=phone', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
    body: { phone: digits(c.phone), firm_id: c.firmId, status: c.status, case_id: c.caseId || null, name: c.name || '',
      started_at: new Date(c.started || Date.now()).toISOString(), updated_at: now } });
}
async function addChatMsg(phone, role, text, media) {
  const r = await sb('ley_chat_msgs', { method: 'POST', prefer: 'return=representation',
    body: { phone: digits(phone), role, text: String(text || '').slice(0, 4000), media: media || null } });
  return one(r);
}
async function chatMsgs(phone, since) {
  return sb(`ley_chat_msgs?phone=eq.${enc(digits(phone))}&created_at=gte.${enc(new Date(since).toISOString())}&select=id,role,text,media,created_at&order=id.asc&limit=80`);
}

// ---------- lawyer alerts sent on WhatsApp (Supabase only) ----------
// WhatsApp accepts an alert and reports later (status webhook) if it could not deliver it (24-hour rule).
// We keep which case each alert was for, to email it instead and to resend it when the lawyer next writes.
async function saveAlert(wamid, firmId, caseId, memberId, phone, tpl) {
  if (!SB() || !wamid) return;
  await sb('ley_wa_alerts?on_conflict=wamid', { method: 'POST', prefer: 'resolution=ignore-duplicates,return=minimal',
    body: Object.assign({ wamid, firm_id: firmId, case_id: caseId, member_id: memberId, phone: digits(phone) }, tpl ? { tpl: true } : {}) });
}
async function failAlert(wamid) {
  if (!SB()) return null;
  const r = one(await sb(`ley_wa_alerts?wamid=eq.${enc(wamid)}&failed=eq.false`, { method: 'PATCH', body: { failed: true }, prefer: 'return=representation' }));
  return r && { firmId: r.firm_id, caseId: r.case_id, memberId: r.member_id, phone: r.phone, tpl: !!r.tpl };
}
async function missedAlerts(phone) {
  if (!SB()) return [];
  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  const rows = await sb(`ley_wa_alerts?phone=eq.${enc(digits(phone))}&failed=eq.true&resent=eq.false&created_at=gte.${enc(since)}`, { method: 'PATCH', body: { resent: true }, prefer: 'return=representation' });
  return (rows || []).map(r => ({ firmId: r.firm_id, caseId: r.case_id, memberId: r.member_id }));
}

// ---------- alerts held during a lawyer's quiet hours (Supabase only); /api/cron sends them when quiet hours end ----------
async function holdAlert(firmId, caseId, memberId, releaseAt) {
  if (!SB()) return false;
  await sb('ley_held?on_conflict=firm_id,case_id,member_id', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
    body: { firm_id: firmId, case_id: caseId, member_id: memberId, release_at: new Date(releaseAt).toISOString(), sent: false } });
  return true;
}
async function dueHeld() {
  if (!SB()) return [];
  const rows = await sb(`ley_held?sent=eq.false&release_at=lte.${enc(new Date().toISOString())}`, { method: 'PATCH', body: { sent: true }, prefer: 'return=representation' });
  return (rows || []).map(r => ({ firmId: r.firm_id, caseId: r.case_id, memberId: r.member_id, created: Date.parse(r.created_at) }));
}

// ---------- consultations with HollyAI's own lawyer (Supabase only; see _consult.js) ----------
const fromConsult = r => r && ({ id: r.id, kind: r.kind, status: r.status, name: r.name, email: r.email || '', phone: r.phone,
  slot: r.slot ? Date.parse(r.slot) : 0, mode: r.mode || '', amount: r.amount, mpPref: r.mp_pref || '', mpPayment: r.mp_payment || '',
  paidAt: r.paid_at ? Date.parse(r.paid_at) : 0, startedAt: r.started_at ? Date.parse(r.started_at) : 0, question: r.question || null,
  draft: r.draft || '', sources: r.sources || [], answer: r.answer || '', created: Date.parse(r.created_at), updated: Date.parse(r.updated_at) });
const CONSULT_COLS = { kind: 'kind', status: 'status', name: 'name', email: 'email', phone: 'phone', mode: 'mode', amount: 'amount', mpPref: 'mp_pref',
  mpPayment: 'mp_payment', question: 'question', draft: 'draft', sources: 'sources', answer: 'answer' };
const ts = v => (v ? new Date(v).toISOString() : null);
function consultRow(c) {
  const r = { updated_at: new Date().toISOString() };
  for (const [k, col] of Object.entries(CONSULT_COLS)) if (k in c) r[col] = c[k];
  for (const [k, col] of [['slot', 'slot'], ['paidAt', 'paid_at'], ['startedAt', 'started_at'], ['answeredAt', 'answered_at']]) if (k in c) r[col] = ts(c[k]);
  if ('phone' in c) r.phone = digits(c.phone);
  return r;
}
async function createConsult(c) {
  return fromConsult(one(await sb('ley_consults', { method: 'POST', prefer: 'return=representation', body: Object.assign({ id: c.id }, consultRow(c)) })));
}
const getConsult = async id => fromConsult(one(await sb(`ley_consults?id=eq.${enc(id)}&select=*`)));
// Changes a consultation; with onlyIf (a status or list of statuses) only when it is in one of them. Returns it, or null.
async function updateConsult(id, patch, onlyIf) {
  const st = onlyIf ? `&status=in.(${[].concat(onlyIf).join(',')})` : '';
  return fromConsult(one(await sb(`ley_consults?id=eq.${enc(id)}${st}`, { method: 'PATCH', body: consultRow(patch), prefer: 'return=representation' })));
}
// The client's newest consultation still in progress (paid and not yet answered).
async function openConsult(phone) {
  return fromConsult(one(await sb(`ley_consults?phone=eq.${enc(digits(phone))}&status=in.(pending,paid,intake,drafting,review,editing,confirmed)&select=*&order=created_at.desc&limit=1`)));
}
const consultsIn = async status => (await sb(`ley_consults?status=in.(${[].concat(status).join(',')})&select=*&order=created_at.asc&limit=50`) || []).map(fromConsult);
// Appointment times already taken (paid, or reserved in the last 2 hours while the client pays).
async function takenSlots(from, to) {
  const rows = await sb(`ley_consults?kind=eq.cita&slot=gte.${enc(new Date(from).toISOString())}&slot=lte.${enc(new Date(to).toISOString())}&status=neq.cancelled&select=slot,status,created_at`) || [];
  return rows.filter(r => r.status !== 'pending' || Date.now() - Date.parse(r.created_at) < 2 * 3600e3).map(r => Date.parse(r.slot));
}

module.exports = { TRIAL_DAYS, createConsult, getConsult, updateConsult, openConsult, consultsIn, takenSlots, saveAlert, failAlert, missedAlerts, holdAlert, dueHeld, usingSupabase: () => !!SB(), getUser, createUser, updateUser, firmLogins, firmOwner, deleteMember, allUsers, access, getConfig, saveConfig, phoneVariants, findByPhone, rememberOwner, getCase, saveCase, recentCases, listCases,
  firmCode, caseEmail, firmByCode, getChat, saveChat, addChatMsg, chatMsgs };

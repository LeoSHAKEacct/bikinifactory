// Packs tied to an account. Every request goes out with the person's own token, so the database only shows them their own rows.
const API = 'https://fjwofvidxiydycftjhvs.supabase.co', KEY = 'sb_publishable_CfSYcvQ4NNyaxE0XAXhxZQ_SJ7fb0Sq'; // the public key
const PACKS = API + '/rest/v1/hoptowns_packs';
const head = token => ({ apikey: KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' });

const bearer = req => ((req.headers.authorization || '').match(/^Bearer ([\w.-]{20,4000})$/) || [])[1];
async function packs(token) {
  const r = await fetch(PACKS + '?select=session_id&order=session_id&limit=100', { headers: head(token) });
  if (!r.ok) throw new Error('packs ' + r.status);
  return (await r.json()).map(p => p.session_id);
}
// A pack belongs to the first account that brings it
async function claim(token, ids) {
  const r = await fetch(PACKS + '?on_conflict=session_id', { method: 'POST', headers: { ...head(token), Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(ids.map(session_id => ({ session_id }))) });
  if (!r.ok) throw new Error('claim ' + r.status);
}
// Someone who entered a free code from the owner has every city, without paying
async function free(token) {
  const r = await fetch(API + '/rest/v1/hoptowns_free?select=created_at&limit=1', { headers: head(token) });
  if (!r.ok) throw new Error('free ' + r.status);
  return (await r.json()).length > 0;
}
module.exports = { API, KEY, bearer, packs, claim, free };

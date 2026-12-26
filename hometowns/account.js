// Sign-in with Google and the saved copy of a story, through Supabase (project "Bikini", tables hoptowns_*).
// The key below is the public one: the database only lets a signed-in person touch their own rows.
const API = 'https://fjwofvidxiydycftjhvs.supabase.co', KEY = 'sb_publishable_CfSYcvQ4NNyaxE0XAXhxZQ_SJ7fb0Sq';
// false until Supabase accepts this address as a place to come back to (see README); the sign-in buttons stay hidden
export const ready = false;
const store = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const session = () => store.get('account');
export const user = () => session()?.user || null;
// Google refuses to open inside other apps' built-in browsers
export const insideApp = /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|BytedanceWebview|Snapchat|LinkedInApp|; wv\)/i.test(navigator.userAgent);

async function call(path, { method = 'GET', body, token, prefer } = {}) {
  const r = await fetch(API + path, { method, body: body && JSON.stringify(body), headers: {
    apikey: KEY, 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }), ...(prefer && { Prefer: prefer }) } });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw Object.assign(new Error(j?.msg || j?.message || j?.error_description || 'account ' + r.status), { status: r.status, code: j?.code });
  return j;
}
function keep(s) {
  const m = s.user.user_metadata || {};
  store.set('account', { access: s.access_token, refresh: s.refresh_token, until: Date.now() + s.expires_in * 1000,
    user: { id: s.user.id, email: s.user.email || '', name: m.given_name || m.full_name || m.name || '' } });
}
const alone = fn => navigator.locks ? navigator.locks.request('hoptowns-account', fn) : fn(); // two tabs never renew at once
export const token = () => alone(async () => {
  const s = session();
  if (!s) throw Object.assign(new Error('signed out'), { status: 401 });
  if (s.until > Date.now() + 60000) return s.access;
  try { keep(await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh } })); }
  catch (e) { if (e.status === 400 || e.status === 401 || e.status === 403) store.set('account', null); throw e; }
  return session().access;
});

const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export async function signIn() {
  const verifier = b64(crypto.getRandomValues(new Uint8Array(48)));
  const challenge = b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  store.set('signing-in', verifier);
  location.assign(API + '/auth/v1/authorize?' + new URLSearchParams({ provider: 'google', redirect_to: location.origin + '/', code_challenge: challenge, code_challenge_method: 's256', prompt: 'select_account' }));
}
// Back from Google. true: signed in, false: nothing to do; throws if it went wrong
export async function finishSignIn() {
  const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.slice(1)), code = q.get('code'), error = q.get('error') || h.get('error');
  if (!code && !error) return false;
  history.replaceState(null, '', location.pathname);
  const verifier = store.get('signing-in'); store.set('signing-in', null);
  if (error === 'access_denied') return false; // they pressed Cancel
  if (error || !verifier) throw new Error(error || 'no verifier');
  keep(await call('/auth/v1/token?grant_type=pkce', { method: 'POST', body: { auth_code: code, code_verifier: verifier } }));
  return true;
}
export async function signOut() {
  const s = session(); store.set('account', null);
  if (s) await call('/auth/v1/logout?scope=local', { method: 'POST', token: s.access }).catch(() => {});
}

const TABLE = '/rest/v1/hoptowns_stories', COLS = 'select=title,cities,slug,updated_at', BACK = 'return=representation';
const mine = () => 'user_id=eq.' + user().id;
export const load = async () => { const t = await token(); return (await call(`${TABLE}?${mine()}&${COLS}`, { token: t }))[0] || null; };
export const create = async row => (await call(`${TABLE}?${COLS}`, { method: 'POST', body: row, prefer: BACK, token: await token() }))[0];
// Only if nobody changed it since `at`; null if they did
export const update = async (row, at) => { const t = await token(); return (await call(`${TABLE}?${mine()}&${COLS}${at ? '&updated_at=eq.' + encodeURIComponent(at) : ''}`, { method: 'PATCH', body: row, prefer: BACK, token: t }))[0] || null; };
export const erase = async () => { const t = await token(); await call(`${TABLE}?${mine()}`, { method: 'DELETE', token: t }); };
// What anyone sees at hoptowns.com/<name>, or null
export const shared = name => call('/rest/v1/rpc/hoptowns_shared', { method: 'POST', body: { name } });

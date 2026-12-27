// Sign-in with Google and the saved copy of a story, through Supabase (project "Bikini", tables hoptowns_*).
// The key below is the public one: the database only lets a signed-in person touch their own rows.
const API = 'https://fjwofvidxiydycftjhvs.supabase.co', KEY = 'sb_publishable_CfSYcvQ4NNyaxE0XAXhxZQ_SJ7fb0Sq';
// Public too. It must also be listed in Supabase, Sign In / Providers, Google, Client IDs, after the first one (which other apps use)
const GOOGLE = '965475181598-nq41la9rbt2pptq3unf8t2ei7qo5s3ql.apps.googleusercontent.com';
export const ready = true;
import * as phone from './native.js';
const SITE = phone.app ? 'https://hoptowns.com' : location.origin;
const store = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const session = () => store.get('account');
export const user = () => session()?.user || null;
// Google refuses to open inside other apps' built-in browsers
export const insideApp = !phone.app && /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|BytedanceWebview|Snapchat|LinkedInApp|; wv\)/i.test(navigator.userAgent);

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
const hex = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
// Straight to Google with Hoptowns' own client, so its screen names Hoptowns and not the app that owns Supabase's default client.
// Google hands back a signed token, which Supabase checks and turns into a session. The nonce ties the token to this browser.
export async function signIn() {
  const nonce = b64(crypto.getRandomValues(new Uint8Array(32))), state = (phone.app ? 'app.' : '') + b64(crypto.getRandomValues(new Uint8Array(16)));
  const nonceHash = await hex(nonce);
  store.set('signing-in', { nonce, state });
  const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: GOOGLE, redirect_uri: SITE + '/',
    response_type: 'id_token', scope: 'openid email profile', nonce: nonceHash, state, prompt: 'select_account' });
  if (!phone.app) return location.assign(url);
  // The app opens Google in the phone's own browser. hoptowns.com hands the answer back (index.html), and it's read as on the web
  let back; try { back = await phone.signIn(url); } catch (e) { if (/cancel/.test(e.message)) return; throw e; }
  history.replaceState(null, '', '#' + back.split('#')[1]); location.reload();
}
// The app on an iPhone. True when signed in, false if they changed their mind
export async function appleSignIn() {
  const nonce = b64(crypto.getRandomValues(new Uint8Array(32)));
  let r; try { r = await phone.appleSignIn(await hex(nonce)); } catch (e) { if (/cancel/.test(e.message)) return false; throw e; }
  const s = await call('/auth/v1/token?grant_type=id_token', { method: 'POST', body: { provider: 'apple', id_token: r.token, nonce } });
  if (r.name) s.user.user_metadata = { ...s.user.user_metadata, given_name: r.name }; // Apple says the name only the first time
  keep(s); store.set('welcome', true);
  return true;
}
// Back from Google. true: signed in, false: nothing to do; throws if it went wrong
export async function finishSignIn() {
  const h = new URLSearchParams(location.hash.slice(1)), idToken = h.get('id_token'), error = h.get('error');
  if (store.get('welcome')) { store.set('welcome', null); return true; }
  if (!idToken && !error) return false;
  history.replaceState(null, '', location.pathname);
  const sent = store.get('signing-in'); store.set('signing-in', null);
  if (error === 'access_denied') return false; // they pressed Cancel
  if (error || !sent?.nonce || h.get('state') !== sent.state) throw new Error(error || 'not the sign-in this browser started');
  keep(await call('/auth/v1/token?grant_type=id_token', { method: 'POST', body: { provider: 'google', id_token: idToken, nonce: sent.nonce } }));
  return true;
}
export async function signOut() {
  const s = session(); store.set('account', null);
  if (s) await call('/auth/v1/logout?scope=local', { method: 'POST', token: s.access }).catch(() => {});
}

const TABLE = '/rest/v1/hoptowns_stories', COLS = 'select=title,cities,slug,media,pics,updated_at', BACK = 'return=representation';
const mine = () => 'user_id=eq.' + user().id;
export const load = async () => { const t = await token(); return (await call(`${TABLE}?${mine()}&${COLS}`, { token: t }))[0] || null; };
export const create = async row => (await call(`${TABLE}?${COLS}`, { method: 'POST', body: row, prefer: BACK, token: await token() }))[0];
// Only if nobody changed it since `at`; null if they did
export const update = async (row, at) => { const t = await token(); return (await call(`${TABLE}?${mine()}&${COLS}${at ? '&updated_at=eq.' + encodeURIComponent(at) : ''}`, { method: 'PATCH', body: row, prefer: BACK, token: t }))[0] || null; };
// Everything Hoptowns keeps for this person. The sign-in itself stays: other SHAKEapp services use the same one
export async function erase() {
  for (const bucket of [BUCKET, PRIVATE]) for (let i = 0; i < 20; i++) {
    const files = await call(`${PICS}list/${bucket}`, { method: 'POST', body: { prefix: user().id, limit: 1000 }, token: await token() });
    if (!files.length) break;
    await call(PICS + bucket, { method: 'DELETE', body: { prefixes: files.map(f => `${user().id}/${f.name}`) }, token: await token() });
  }
  for (const table of ['/rest/v1/hoptowns_packs', '/rest/v1/hoptowns_free', TABLE]) await call(`${table}?${mine()}`, { method: 'DELETE', token: await token() });
}
// What anyone sees at hoptowns.com/<name>, or null
export const shared = name => call('/rest/v1/rpc/hoptowns_shared', { method: 'POST', body: { name } });

// Pictures of a video shared by link: bucket "hoptowns", one public folder per person, only they can change it
const PICS = '/storage/v1/object/', BUCKET = 'hoptowns', PRIVATE = 'hoptowns-private';
export const pictureUrl = (owner, file, v) => `${API}${PICS}public/${BUCKET}/${owner}/${file}?v=${+v || 0}`;
export async function upload(file, blob, bucket = BUCKET) {
  const r = await fetch(`${API}${PICS}${bucket}/${user().id}/${file}`, { method: 'POST', body: blob,
    headers: { apikey: KEY, Authorization: 'Bearer ' + await token(), 'Content-Type': 'image/jpeg', 'x-upsert': 'true', 'cache-control': 'max-age=3600' } });
  if (!r.ok) throw Object.assign(new Error('picture ' + r.status), { status: r.status });
}
// Without names: all of them
export async function removePictures(files = ['card.jpg', ...Array.from({ length: 100 }, (_, i) => `p${i}.jpg`)]) {
  await call(PICS + BUCKET, { method: 'DELETE', body: { prefixes: files.map(f => `${user().id}/${f}`) }, token: await token() });
}
// The photos of a saved story: bucket "hoptowns-private", which only their owner can read. Files are named after their contents
export const keepPhoto = (name, blob) => upload(name + '.jpg', blob, PRIVATE);
export async function getPhoto(name) {
  const r = await fetch(`${API}${PICS}authenticated/${PRIVATE}/${user().id}/${name}.jpg`, { headers: { apikey: KEY, Authorization: 'Bearer ' + await token() }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('photo ' + r.status);
  return r.blob();
}
export const dropPhotos = async names => call(PICS + PRIVATE, { method: 'DELETE', body: { prefixes: names.map(n => `${user().id}/${n}.jpg`) }, token: await token() });

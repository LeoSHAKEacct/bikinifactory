// The iPhone and Android app (native/) is this same site inside a phone app. This file is all the site knows about it:
// photos, the phone's own share menu, signing in, and the app stores' payments. In a browser `app` is false and nothing here runs.
const cap = window.Capacitor;
export const app = !!cap?.isNativePlatform?.(), platform = app ? cap.getPlatform() : 'web';
const call = (method, options = {}) => cap.nativePromise('Hoptowns', method, options);

// Every photo that has a place and a date, read on the phone in steps: { t, end, lat, lon, file, selfie, liked }. Throws 'denied' if the person said no
export async function photos(tell) {
  const points = []; let next = 0, total = 0;
  do {
    const r = await call('photos', { from: next }); total = r.total; next = r.next;
    for (const [id, t, lat, lon, selfie, liked] of r.points) points.push({ t, end: t, lat, lon, file: { photo: id }, selfie: !!selfie, liked: !!liked });
    if (next) tell(Math.min(next, total), total);
  } while (next);
  return { points: points.sort((a, b) => a.t - b.t), total };
}
const fromText = async (data, type) => (await fetch(`data:${type};base64,${data}`)).blob();
export const photo = async (id, size = 1600) => fromText((await call('photo', { id, size })).data, 'image/jpeg');
// { id: [how many faces, height of the biggest, quality, its middle x, y] }, all from 0 to 1. The sixth is 1 if the phone had a good copy to look at.
// Photos without a face are left out; [0] means the copy was too small to tell. `sure` may fetch a better one from iCloud
export const faces = async (ids, sure = false) => (await call('faces', { ids, sure })).faces;
export const touch = kind => { call('touch', { kind }).catch(() => {}); }; // a tiny tap of the phone's motor
export const settings = () => call('settings');

const text = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
// Hands the files over in pieces, because a video is too big for one message
async function hand(files) {
  const PIECE = 3 * 2 ** 18;
  await call('clear');
  for (const f of files) for (let i = 0; i < f.size; i += PIECE) await call('write', { name: f.name, data: await text(f.slice(i, i + PIECE)) });
  return { names: files.map(f => f.name) };
}
export const share = async files => call('share', await hand(files));
export const keep = async files => call('save', await hand(files)); // into the phone's photos

export const signIn = url => call('signIn', { url }).then(r => r.url);
export const appleSignIn = nonce => call('appleSignIn', { nonce });

// Packs of five more cities, each bought once and remembered by the store
export const store = () => call('store');       // { packs, sums }: what 1, 2, 3… packs cost, written out
export const buy = () => call('buy');           // { packs }; packs doesn't grow if they changed their mind
export const restore = () => call('restore');

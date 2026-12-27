// The radio: six stations of our own music (composed by tools/radio.py), tuned on a dial, and the same sound for the video.
// Each file is a run of AAC frames that loops without a seam, so it can go into a video as it is, on phones that can't encode sound too.
export const STATIONS = [['slowlane', 'Slow Lane', 89.1], ['seaside', 'Seaside', 92.6], ['letters', 'Letters', 96], ['rooftop', 'Rooftop', 99.5], ['nightdrive', 'Night Drive', 103.2], ['longhaul', 'Long Haul', 106.7]];
export const LOW = 87.5, HIGH = 108;
export const station = id => STATIONS.find(s => s[0] === id);
const RATE = 44100, FRAME = 1024, NEAR = .9; // NEAR: how far off a station can still be heard, in MHz

const files = new Map();
function frames(id) {
  if (!files.has(id)) {
    const got = fetch(`/radio/${id}.aac`).then(async r => {
      if (!r.ok && r.status) throw new Error('radio ' + r.status); // inside the iPhone app a sound file has no status: 0
      const b = new Uint8Array(await r.arrayBuffer()), list = [];
      for (let i = 0; i + 7 < b.length;) { const n = (b[i + 3] & 3) << 11 | b[i + 4] << 3 | b[i + 5] >> 5; if (n < 8) break; list.push(b.subarray(i, i + n)); i += n; }
      if (!list.length) throw new Error('radio empty');
      return list;
    });
    files.set(id, got); got.catch(() => files.delete(id));
  }
  return files.get(id);
}

// Puts `seconds` of a station into a video, going quiet over the last two
export async function addMusic(id, seconds, add) {
  const list = await frames(id), n = Math.floor(seconds * RATE / FRAME), fade = Math.round(2 * RATE / FRAME);
  for (let i = 0; i < n; i++) {
    const f = list[i % list.length], data = f.slice(f[1] & 1 ? 7 : 9), down = Math.max(0, Math.round((i - (n - fade)) / fade * 32));
    if (down) { const gain = Math.max(0, ((data[0] & 1) << 7 | data[1] >> 1) - down); data[0] = data[0] & 254 | gain >> 7; data[1] = gain << 1 & 254 | data[1] & 1; } // the frame's own volume, 1.5 dB a step
    await add(data, i * FRAME / RATE, FRAME / RATE);
  }
}
export const SOUND = { codec: 'mp4a.40.2', numberOfChannels: 1, sampleRate: RATE, description: new Uint8Array([0x12, 0x08]) };

/* ---------- listening ---------- */
const LOUD = 1.4;
let ctx = null, music, noise, playing = null, wanted = null;
const buffers = new Map();
function wake() {
  // An iPhone mutes a website when its silent switch is on, unless the site says it's playing music, as a music app does
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    music = ctx.createGain(); noise = ctx.createGain(); music.gain.value = noise.gain.value = 0; 
    // Turned up for a phone's small speaker, with a limiter so the loud moments don't crackle
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .12;
    music.connect(lim).connect(ctx.destination); noise.connect(ctx.destination);
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); let slow = 0;
    for (let i = 0; i < d.length; i++) { slow = slow * .97 + Math.random() * .03; d[i] = (Math.random() * 2 - 1) * (.35 + slow); }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 2200; f.Q.value = .5; s.connect(f).connect(noise); s.start();
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
// Call from a press: browsers keep sound off until then
export const unlock = wake;
export const audible = () => ctx?.state === 'running';
async function buffer(id) {
  if (!buffers.has(id)) {
    const got = frames(id).then(async list => {
      // Two frames more than the loop, because a decoder needs the one before to finish each frame
      const all = [...list, list[0], list[1]], out = new Uint8Array(all.reduce((n, f) => n + f.length, 0)); let at = 0;
      for (const f of all) { out.set(f, at); at += f.length; }
      return [await ctx.decodeAudioData(out.buffer), list.length * FRAME / RATE];
    });
    buffers.set(id, got); got.catch(() => buffers.delete(id));
  }
  return buffers.get(id);
}
const to = (g, v, t = .06) => { const now = ctx.currentTime; g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(v, now, t); };
export function quiet() { wanted = null; if (!ctx) return; to(music, 0, .03); to(noise, 0, .03); const p = playing; playing = null; if (p) p.stop(ctx.currentTime + .2); }
// Plays a station from `at` seconds into the video until it ends at `end`
export async function play(id, at, end) {
  if (!ctx) return;
  if (ctx.state !== 'running') ctx.resume().catch(() => {}); // a call or the share menu can stop the sound
  const mine = wanted = {};
  let b, loop; try { [b, loop] = await buffer(id); } catch (e) { return console.warn(e); }
  if (wanted !== mine) return;
  playing?.stop(); const s = playing = ctx.createBufferSource(), skip = FRAME / RATE, now = ctx.currentTime;
  s.buffer = b; s.loop = true; s.loopStart = skip; s.loopEnd = skip + loop; s.connect(music); s.start(now, skip + at % loop);
  to(noise, 0); to(music, LOUD);
  if (end > at) music.gain.setTargetAtTime(0, now + Math.max(0, end - at - 1.6), .5);
}
// Between stations: how much of the nearest one gets through the static
export function tune(mhz) {
  const s = STATIONS.reduce((a, b) => Math.abs(b[2] - mhz) < Math.abs(a[2] - mhz) ? b : a), near = Math.max(0, 1 - Math.abs(s[2] - mhz) / NEAR);
  if (ctx) { to(noise, .1 * (1 - near * near), .02); to(music, LOUD * near, .02); }
  return near > 0 ? s : null;
}
export const hiss = () => { if (ctx) to(noise, .1, .02); };

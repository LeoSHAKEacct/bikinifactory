// Encodes the recap on the person's own device: an H.264 MP4 for Instagram or TikTok, with the station they picked or silent.
import { W, H, FPS } from './recap.js';
import { addMusic, SOUND } from './radio.js';

// The pictures, encoded once. Changing the music afterwards only wraps them again, which takes a moment
export async function film(recap, onProgress, signal) {
  const mb = await import('./vendor/mediabunny.js');
  const bitrate = recap.duration > 70 ? 6e6 : 9e6; // long ones stay small enough for a phone's memory
  const size = { width: W, height: H, bitrate };
  const codec = !window.VideoEncoder ? null
    : await mb.canEncodeVideo('avc', size) ? 'avc'
    : await mb.canEncodeVideo('vp9', size) ? 'vp9' : null;
  if (!codec) throw new Error('unsupported');
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d', { alpha: false }), packets = []; let meta;
  const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: false }), target: new mb.NullTarget() });
  const video = new mb.CanvasSource(canvas, { codec, bitrate, keyFrameInterval: 2, onEncodedPacket: (p, m) => { packets.push(p); if (m?.decoderConfig) meta ||= m; } });
  output.addVideoTrack(video, { frameRate: FPS });
  try {
    await output.start();
    const quit = () => { if (signal.aborted) throw new DOMException('Cancelled', 'AbortError'); };
    const frames = Math.floor(recap.duration * FPS);
    let breath = performance.now();
    // A message, not a timer: timers slow down to one a second in a tab that isn't in front
    const { port1, port2 } = new MessageChannel(), pause = () => new Promise(r => { port1.onmessage = r; port2.postMessage(0); });
    for (let f = 0; f < frames; f++) {
      quit();
      recap.draw(ctx, f / FPS);
      await video.add(f / FPS, 1 / FPS);
      if (performance.now() - breath > 12) { onProgress(f / frames); await pause(); breath = performance.now(); }
    }
    port1.close(); await output.finalize();
  } catch (e) { await output.cancel().catch(() => {}); throw e; }
  return { packets, meta, codec, seconds: Math.floor(recap.duration * FPS) / FPS };
}

export async function wrapUp(reel, music) {
  const mb = await import('./vendor/mediabunny.js');
  const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new mb.BufferTarget() });
  const video = new mb.EncodedVideoPacketSource(reel.codec); output.addVideoTrack(video, { frameRate: FPS });
  const sound = music && new mb.EncodedAudioPacketSource('aac'); if (sound) output.addAudioTrack(sound);
  await output.start();
  // Side by side, so neither track waits for the other to be finished
  let n = 0; const pictures = async until => { for (; n < reel.packets.length && reel.packets[n].timestamp <= until; n++) await video.add(reel.packets[n], reel.meta); };
  if (sound) await addMusic(music, reel.seconds, async (data, at, long) => { await pictures(at); await sound.add(new mb.EncodedPacket(data, 'key', at, long), { decoderConfig: SOUND }); });
  await pictures(Infinity); await output.finalize();
  return { file: new File([output.target.buffer], 'hoptowns.mp4', { type: 'video/mp4' }), instagramReady: reel.codec === 'avc' };
}

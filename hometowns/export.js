// Encodes the recap on the person's own device: H.264 + AAC MP4, the format Instagram takes.
import { W, H, FPS } from './recap.js';

export async function makeVideo(recap, audio, onProgress, signal) {
  const mb = await import('./vendor/mediabunny.js');
  const bitrate = recap.duration > 70 ? 6e6 : 9e6; // long ones stay small enough for a phone's memory
  const size = { width: W, height: H, bitrate };
  const codec = !window.VideoEncoder ? null
    : await mb.canEncodeVideo('avc', size) ? 'avc'
    : await mb.canEncodeVideo('vp9', size) ? 'vp9' : null;
  if (!codec) throw new Error('unsupported');
  let sound = null;
  if (audio) {
    const a = { numberOfChannels: 2, sampleRate: audio.sampleRate, bitrate: 160e3 };
    if (!await mb.canEncodeAudio('aac', a)) {
      try { (await import('./vendor/aac-encoder.js')).registerAacEncoder(); } catch (e) { console.warn(e); }
    }
    if (await mb.canEncodeAudio('aac', a)) sound = new mb.AudioBufferSource({ codec: 'aac', bitrate: 160e3 });
  }
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d', { alpha: false });
  const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new mb.BufferTarget() });
  const video = new mb.CanvasSource(canvas, { codec, bitrate, keyFrameInterval: 2 });
  output.addVideoTrack(video, { frameRate: FPS });
  if (sound) output.addAudioTrack(sound);
  try {
    await output.start();
    const quit = () => { if (signal.aborted) throw new DOMException('Cancelled', 'AbortError'); };
    if (sound) { // one second at a time, so Cancel answers quickly
      for (let i = 0; i < audio.length; i += audio.sampleRate) {
        quit();
        const n = Math.min(audio.sampleRate, audio.length - i), part = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: audio.sampleRate });
        for (const c of [0, 1]) part.copyToChannel(audio.getChannelData(c).subarray(i, i + n), c);
        await sound.add(part);
      }
      sound.close();
    }
    const frames = Math.floor(recap.duration * FPS);
    let breath = performance.now();
    for (let f = 0; f < frames; f++) {
      quit();
      recap.draw(ctx, f / FPS);
      await video.add(f / FPS, 1 / FPS);
      if (performance.now() - breath > 60) { onProgress(f / frames); await new Promise(r => setTimeout(r)); breath = performance.now(); }
    }
    await output.finalize();
  } catch (e) { await output.cancel().catch(() => {}); throw e; }
  return { file: new File([output.target.buffer], 'hometowns.mp4', { type: 'video/mp4' }), instagramReady: codec === 'avc', silent: !!audio && !sound };
}

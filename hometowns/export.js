// Encodes the recap on the person's own device: a silent H.264 MP4, ready for a song on Instagram or TikTok.
import { W, H, FPS } from './recap.js';

export async function makeVideo(recap, onProgress, signal) {
  const mb = await import('./vendor/mediabunny.js');
  const bitrate = recap.duration > 70 ? 6e6 : 9e6; // long ones stay small enough for a phone's memory
  const size = { width: W, height: H, bitrate };
  const codec = !window.VideoEncoder ? null
    : await mb.canEncodeVideo('avc', size) ? 'avc'
    : await mb.canEncodeVideo('vp9', size) ? 'vp9' : null;
  if (!codec) throw new Error('unsupported');
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d', { alpha: false });
  const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new mb.BufferTarget() });
  const video = new mb.CanvasSource(canvas, { codec, bitrate, keyFrameInterval: 2 });
  output.addVideoTrack(video, { frameRate: FPS });
  try {
    await output.start();
    const quit = () => { if (signal.aborted) throw new DOMException('Cancelled', 'AbortError'); };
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
  return { file: new File([output.target.buffer], 'hometowns.mp4', { type: 'video/mp4' }), instagramReady: codec === 'avc' };
}

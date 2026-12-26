// A small original tune, written in code for each recap, so there is no licence to clear.
// Plucks over four chords; every arrival rings a bell.
const RATE = 48000, BEAT = 60 / 104;
const CHORDS = [[53, 57, 60, 64], [55, 59, 62, 67], [52, 55, 59, 64], [57, 60, 64, 69]];
const hz = m => 440 * 2 ** ((m - 69) / 12);

export async function score({ duration, arrivals, outAt }) {
  const ac = new OfflineAudioContext(2, Math.ceil(duration * RATE), RATE);
  const bus = ac.createGain(), comp = ac.createDynamicsCompressor();
  bus.gain.setValueAtTime(1.25, 0);
  bus.gain.setValueAtTime(1.25, duration - 1.6); bus.gain.linearRampToValueAtTime(0, duration - .05);
  bus.connect(comp).connect(ac.destination);
  const echo = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain();
  echo.delayTime.value = BEAT * .75; fb.gain.value = .3; wet.gain.value = .3;
  echo.connect(fb).connect(echo); echo.connect(wet).connect(bus);

  const note = (f, t, len, vol, type = 'triangle', pan = 0, send = true) => {
    if (t >= duration) return;
    const o = ac.createOscillator(), g = ac.createGain(), p = ac.createStereoPanner();
    o.type = type; o.frequency.value = f; p.pan.value = pan;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g).connect(p); p.connect(bus); if (send) p.connect(echo);
    o.start(t); o.stop(t + len);
  };
  const kick = t => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + .12);
    g.gain.setValueAtTime(.5, t); g.gain.exponentialRampToValueAtTime(.0001, t + .28);
    o.connect(g).connect(bus); o.start(t); o.stop(t + .3);
  };
  const PATTERN = [0, 2, 1, 3, 2, 1, 3, 2];
  for (let i = 0, t = 0; t < duration - .3; i++, t = i * BEAT / 2) {
    const ch = CHORDS[Math.floor(i / 8) % 4], step = i % 8;
    if (!(step === 6 && i % 16 > 8)) note(hz(ch[PATTERN[step]] + 12), t, .55, step % 4 ? .11 : .16, 'triangle', step % 2 ? .35 : -.35);
    if (step === 0 || step === 5) note(hz(ch[0] - 12), t, .7, .3, 'sine', 0, false);
    if (t >= 1.9 && t < outAt + 2.6 && step % 4 === 0) kick(t);
  }
  arrivals.concat(outAt + 1.25).forEach((t, i) => {
    const ch = CHORDS[Math.floor(t / (BEAT * 4)) % 4];
    [ch[1 + i % 3] + 24, ch[3] + 24].forEach((m, k) => { note(hz(m), t + k * .07, 1.5, .13, 'sine', k ? .3 : -.3); note(hz(m) * 2.76, t + k * .07, .35, .03, 'sine', 0); });
  });
  return ac.startRendering();
}

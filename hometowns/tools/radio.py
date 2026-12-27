# Composes the radio stations: every note and drum is made here, so nobody else owns any of it.
# python3 tools/radio.py [name…]  (needs numpy and ffmpeg) writes radio/<name>.aac: mono AAC frames that loop without a seam.
import subprocess, sys, os
import numpy as np
SR = 44100; rng = np.random.default_rng(7)
OUT = os.path.join(os.path.dirname(__file__), '..', 'radio')
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
NOTE = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
def n(s):  # 'Eb4' -> midi
    return NOTE[s[0]] + (s.count('#') - s.count('b')) + 12 * (int(s[-1]) + 1)
def notes(s): return [n(x) for x in s.split()]
T = lambda d: np.arange(int(d * SR)) / SR
def ends(x, a=.004, r=.03):  # no clicks
    k, m = max(2, int(a * SR)), max(2, int(r * SR)); x[:k] *= np.linspace(0, 1, k); x[-m:] *= np.linspace(1, 0, m); return x
def band(x, lo=0, hi=SR / 2, soft=.25):  # smooth band-pass on a whole, looping signal
    f = np.fft.rfftfreq(len(x), 1 / SR); g = np.ones(len(f))
    if lo: g *= 1 / (1 + (lo / np.maximum(f, 1)) ** (1 / soft))
    if hi < SR / 2: g *= 1 / (1 + (f / hi) ** (1 / soft))
    return np.fft.irfft(np.fft.rfft(x) * g, len(x))

def rhodes(m, d, v=1):
    t, f = T(d + .5), hz(m); return ends(v * np.exp(-t * 1.7) * np.sin(2 * np.pi * f * t + (1.3 * v * np.exp(-t * 4)) * np.sin(2 * np.pi * f * t) + .22 * np.exp(-t * 14) * np.sin(2 * np.pi * f * 14 * t)), r=.25)
def piano(m, d, v=1):
    t, f = T(d + 1.4), hz(m); x = np.zeros(len(t))
    for k in range(1, 13):
        fk = f * k * np.sqrt(1 + .0004 * k * k)
        if fk > 9000: break
        x += (v ** (k * .12)) / k ** 1.25 * (.72 * np.exp(-t * (.7 + .28 * k) * (f / 220) ** .35) + .28 * np.exp(-t * .5 * k)) * np.sin(2 * np.pi * fk * t + k)
    knock = band(np.pad(rng.normal(size=600), (0, len(t) - 600)), 200, 1800) * np.exp(-t * 90)
    return ends(v * (x + .25 * knock) * np.exp(-np.maximum(0, t - d) * 5), r=.3)
def nylon(m, d, v=1):  # plucked string: a burst of noise going round a shrinking loop
    f = hz(m); p = SR / f; k = int(p); L = int((d + .5) * SR); x = np.zeros(L + k + 2)
    b = rng.uniform(-1, 1, k + 2); b = np.convolve(np.r_[b[-4:], b, b[:4]], np.ones(6) / 6, 'same')[4:-4]; b -= b.mean(); x[:k + 2] = b * 1.6
    a = p - k; i = k + 2
    while i < L + k + 2:  # one period at a time
        j = min(i + k - 1, L + k + 2); s = np.arange(i, j); y = (1 - a) * x[s - k] + a * x[s - k - 1]; y2 = (1 - a) * x[s - k - 1] + a * x[np.maximum(0, s - k - 2)]
        x[i:j] = .9965 * (.72 * y + .28 * y2); i = j
    x = x[:L]; t = T(L / SR)[:L]; return ends(v * x * np.exp(-np.maximum(0, t - d) * 9), r=.1)
def saws(m, d, v=1, bright=6, a=.4, r=.6, spread=.006):
    t, f = T(d + r), hz(m); x = np.zeros(len(t))
    for det in (-spread, 0, spread * .8):
        for k in range(1, 26):
            if f * k > 11000: break
            x += np.sin(2 * np.pi * f * k * (1 + det) * t + rng.uniform(0, 6.28)) / k * np.exp(-((k - 1) / bright))
    return ends(.4 * v * x, a, r)
def bass(m, d, v=1):
    t, f = T(d + .06), hz(m); return ends(v * np.exp(-t * 1.1) * np.tanh(1.3 * np.sin(2 * np.pi * f * t) + .35 * np.sin(4 * np.pi * f * t)), .008, .05)
def lead(m, d, v=1):
    t, f = T(d + .15), hz(m); vib = .004 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t * 2); ph = 2 * np.pi * np.cumsum(f * (1 + vib)) / SR
    return ends(v * .5 * (np.sin(ph) + .35 * np.sin(3 * ph) + .16 * np.sin(5 * ph) + .3 * np.sin(2 * ph)), .015, .14)
def kick(v=1, low=48, d=.32): t = T(d); return ends(v * np.exp(-t * 11) * np.sin(2 * np.pi * (low * t + 95 / 32 * (1 - np.exp(-t * 32)))), .001, .05)
def hiss(d, lo, hi, dec): t = T(d); return band(rng.normal(size=len(t)), lo, hi) * np.exp(-t * dec)
def snare(v=1): t = T(.26); return ends(v * (.55 * hiss(.26, 900, 7500, 19) + .5 * np.sin(2 * np.pi * 190 * t) * np.exp(-t * 28)), .001)
def clap(v=1): x = hiss(.28, 900, 5200, 20); x[:900] *= .5 + .5 * np.sign(np.sin(np.arange(900) / 900 * 6 * np.pi)); return ends(v * .8 * x, .001)
def hat(v=1, d=.05): return ends(v * .5 * hiss(d + .03, 6500, 15000, 1.7 / d * 2), .001, .01)
def shaker(v=1): x = hiss(.1, 4500, 12000, 12); return ends(v * .4 * x, .025, .04)
def rim(v=1): t = T(.07); return ends(v * .7 * (np.sin(2 * np.pi * 1650 * t) + .6 * np.sin(2 * np.pi * 820 * t)) * np.exp(-t * 75), .001)

class Song:
    def __init__(s, bpm, bars, per=4):
        s.beats = bars * per; s.N = round(s.beats * 60 / bpm * SR / 1024) * 1024; s.per = per; s.b = s.N / s.beats / SR; s.track = {}
    def put(s, name, beat, x, g=1):
        y = s.track.setdefault(name, np.zeros(s.N)); i = int((beat % s.beats) * s.b * SR); at = (i + np.arange(len(x))) % s.N; np.add.at(y, at, g * x)
    def mix(s, levels, room=.25, long=1.6, dark=5000, duck=None, top=None):
        dry, wet = np.zeros(s.N), np.zeros(s.N)
        for k, (g, send) in levels.items():
            x = s.track[k] / (np.sqrt(np.mean(s.track[k] ** 2)) + 1e-9) * g
            if duck and k in duck[1]:
                e = np.ones(s.N); d = duck[2]
                for beat in duck[0]: i = int(beat * s.b * SR); w = int(.34 * SR); e[(i + np.arange(w)) % s.N] *= 1 - d * (1 - np.linspace(0, 1, w)) ** 1.5
                x = x * e
            dry += x; wet += x * send
        t = T(min(long * 1.6, s.N / SR - .1)); ir = np.zeros(s.N); ir[:len(t)] = rng.normal(size=len(t)) * np.exp(-t * 6.9 / long); ir = band(ir, 180, dark); ir /= np.sqrt(np.sum(ir ** 2))
        x = dry + room * np.fft.irfft(np.fft.rfft(wet) * np.fft.rfft(ir), s.N)
        x = band(x, 32, top or 15000); x /= np.percentile(np.abs(x), 99.7); return np.tanh(1.05 * x) * .74
swing = lambda b, s=.1: b + (s if round(b * 2) % 2 and abs(b * 2 - round(b * 2)) < .01 else 0)
hum = lambda s=.012: rng.normal() * s

def slowlane():  # lo-fi: warm electric piano, dusty drums
    s = Song(78, 20); ch = ['D3 F3 A3 C4 E4', 'G2 F3 B3 D4 A4', 'C3 E3 G3 B3 D4', 'A2 G3 C4 E4 B4']; root = notes('D2 G1 C2 A1')
    mel = [[(0, 'A4', 1), (1.5, 'C5', .5), (2, 'E5', 1.5)], [(.5, 'D5', .5), (1, 'B4', 1), (2.5, 'A4', 1)], [(0, 'G4', 1.5), (2, 'B4', .5), (2.5, 'D5', 1.2)], [(.5, 'C5', .5), (1, 'E5', .75), (2, 'B4', 1.6)]]
    for bar in range(20):
        o, c, q = bar * 4, notes(ch[bar % 4]), bar // 4
        for i, m in enumerate(c): s.put('keys', o + i * .03 + hum(), rhodes(m, 2.2 * s.b * 1.1, .75)); s.put('keys', o + 2.5 + i * .02 + hum(), rhodes(m, 1.1 * s.b, .5))
        r = root[bar % 4]; s.put('bass', o, bass(r + 12 if r < 33 else r, 1.4 * s.b)); s.put('bass', o + swing(2.5), bass((r + 12 if r < 33 else r) + 7, .5 * s.b, .7)); s.put('bass', o + 3, bass(r + 12 if r < 33 else r, .8 * s.b, .8))
        if q in (1, 3) or bar % 8 == 3 or q == 4:
            for b, m, d in mel[bar % 4]: s.put('mel', o + swing(b) + hum(), rhodes(n(m) + (12 if q == 3 else 0), d * s.b, .6))
        if q:
            for b in (0, 2.5) if bar % 2 else (0, 1.75, 2.5): s.put('kick', o + swing(b), kick(.9))
            for b in (1, 3): s.put('snare', o + b + .02, snare(.8))
            for i in range(8): s.put('hat', o + swing(i / 2) + hum(.008), hat(.5 if i % 2 else .8))
    dust = np.zeros(s.N); at = rng.integers(0, s.N, 420); dust[at] = rng.normal(size=420); s.track['dust'] = band(dust, 900, 6000) + .012 * band(rng.normal(size=s.N), 300, 5000)
    return s.mix({'keys': (.5, .8), 'mel': (.24, 1), 'bass': (.5, 0), 'kick': (.42, .05), 'snare': (.2, .3), 'hat': (.055, .1), 'dust': (.018, 0)}, .3, 1.4, 3500, top=7000)

def seaside():  # bossa: nylon guitar, shaker, a small tune
    s = Song(124, 32); ch = ['F3 A3 C4 E4', 'F3 A3 C4 E4', 'G3 B3 D4 E4', 'G3 B3 D4 E4', 'G3 Bb3 D4 F4', 'Gb3 Bb3 C4 E4', 'F3 A3 C4 E4', 'Gb3 Bb3 C4 E4']; root = notes('F2 F2 G2 G2 G2 C2 F2 C2')
    comp = [0, 1, 2.5, 3.5, 5, 6, 7.5]
    mel = [[(0, 'C5', 1.5), (1.5, 'E5', 1), (3, 'D5', .5)], [(0, 'C5', 1), (1.5, 'A4', 2)], [(0, 'B4', 1.5), (1.5, 'D5', 1), (3, 'C5', .5)], [(0, 'B4', 1), (1.5, 'G4', 2)], [(0, 'Bb4', 1.5), (1.5, 'D5', 1), (3, 'F5', .5)], [(0, 'E5', 1), (1.5, 'C5', 1), (3, 'Bb4', .5)], [(0, 'A4', 3)], [(1.5, 'G4', .5), (2, 'Bb4', .5), (3, 'C5', .5)]]
    for two in range(16):
        for b in comp:
            bar = (two * 2 + int(b // 4)) % 8
            for i, m in enumerate(notes(ch[bar])): s.put('gtr', two * 8 + b + i * .012 + hum(.008), nylon(m, .55 * s.b, .8 if b in (0, 5) else .6))
    for bar in range(32):
        o, r = bar * 4, root[bar % 8]
        for b, k, v in ((0, 0, 1), (1.5, 0, .5), (2, 7, .9), (3.5, 7, .5)): s.put('bass', o + b, bass(r + (k if r + k < 48 else k - 12), (1.3 if b in (0, 2) else .4) * s.b, v))
        if bar // 8 in (1, 3):
            for b, m, d in mel[bar % 8]: s.put('mel', o + b + hum(), nylon(n(m) + (12 if bar // 8 == 3 and bar % 8 > 5 else 0), d * s.b, 1))
        if bar >= 4:
            for i in range(8): s.put('shk', o + i / 2 + hum(.006), shaker(1 if i % 2 == 0 else .55))
            for b in ((0, 1.5, 3) if bar % 2 == 0 else (1, 2.5)): s.put('rim', o + b, rim(.8))
            for b in (0, 2): s.put('kick', o + b, kick(.7, 52))
    return s.mix({'gtr': (.42, .7), 'mel': (.3, 1), 'bass': (.42, .05), 'shk': (.05, .3), 'rim': (.045, .5), 'kick': (.2, 0)}, .28, 1.3, 5000)

def letters():  # piano alone
    s = Song(72, 20); ch = ['C3 G3 E4', 'B2 G3 D4', 'A2 E3 C4', 'F2 C3 A3']; ar = [0, 1, 2, 1, 2, 1, 2, 1]
    mel = [[(0, 'E5', 1.5), (1.5, 'D5', .5), (2, 'C5', 2)], [(0, 'D5', 1.5), (1.5, 'E5', .5), (2, 'G5', 2)], [(0, 'E5', 1), (1, 'C5', 1), (2, 'A4', 2)], [(0, 'C5', 1.5), (1.5, 'B4', .5), (2, 'A4', 1), (3, 'G4', 1)]]
    alt = [[(0, 'G5', 1), (1, 'E5', 1), (2, 'C6', 2)], [(0, 'B5', 1.5), (1.5, 'A5', .5), (2, 'G5', 2)], [(0, 'A5', 1), (1, 'G5', .5), (1.5, 'E5', .5), (2, 'C5', 2)], [(0, 'D5', 1), (1, 'E5', 1), (2, 'C5', 2)]]
    for bar in range(20):
        o, c, q = bar * 4, notes(ch[bar % 4]), bar // 4; c = c + [c[1] + 12]
        for i in range(8): s.put('left', o + i / 2 + hum(.015), piano(c[ar[i]] + (12 if q == 3 and i % 4 == 2 else 0), (1.6 if i == 0 else .9) * s.b, .55 if i else .7))
        if q:
            for b, m, d in (alt if q == 3 else mel)[bar % 4]: s.put('right', o + b + hum(.015), piano(n(m), d * s.b, .8)); q == 2 and b == 0 and s.put('right', o + b + .02, piano(n(m) - 12, d * s.b, .45))
    return s.mix({'left': (.42, 1), 'right': (.42, 1)}, .4, 2.4, 4500)

def rooftop():  # house: organ stabs over four on the floor
    s = Song(120, 32); ch = ['A3 C4 E4 G4', 'A3 C4 D4 F#4', 'F3 A3 C4 E4', 'G3 B3 D4 E4']; root = notes('A1 D2 F1 G1')
    hook = [(0, 'E5', .5), (.75, 'G5', .5), (1.5, 'A5', .75), (3, 'G5', .5)], [(0, 'E5', .5), (.75, 'D5', .5), (1.5, 'C5', 1)], [(0, 'C5', .5), (.75, 'E5', .5), (1.5, 'G5', .75), (3, 'E5', .5)], [(0, 'D5', .5), (.75, 'E5', .5), (1.5, 'B4', 1.5)]
    beats = [b for b in range(128) if not 60 <= b < 64]
    for b in beats: s.put('kick', b, kick(1, 50))
    for bar in range(32):
        o, c = bar * 4, notes(ch[bar // 2 % 4 if bar < 16 else bar % 4]); r = root[bar // 2 % 4 if bar < 16 else bar % 4]; r += 12 if r < 33 else 0
        for b in (.75, 1.5, 2.75, 3.5): [s.put('stab', o + b, saws(m, .16 * s.b, .8, 3.2, .005, .16)) for m in c]
        for m in c: s.put('pad', o, saws(m, 3.9 * s.b, .6, 2, .3, .4))
        for b in (.5, 1.5, 2.25, 2.5, 3.5): s.put('bass', o + b, bass(r + (12 if b == 2.25 else 0), .35 * s.b))
        if bar >= 4:
            for b in range(4): s.put('hat', o + b + .5, hat(1, .11))
            for i in range(16): s.put('tick', o + i / 4, hat(.5 + .3 * (i % 4 == 2), .025))
        if bar >= 8:
            for b in (1, 3): s.put('clap', o + b, clap())
        if bar // 8 in (1, 3):
            for b, m, d in hook[bar % 4]: s.put('hook', o + b, rhodes(n(m), d * s.b, 1))
    return s.mix({'kick': (.55, 0), 'stab': (.24, .6), 'pad': (.13, .7), 'bass': (.4, 0), 'hat': (.07, .1), 'tick': (.03, .1), 'clap': (.12, .4), 'hook': (.2, 1)}, .28, 1.5, 6000, (beats, ('pad', 'stab', 'bass', 'hook'), .7))

def nightdrive():  # synthwave
    s = Song(100, 28); ch = ['A3 C4 E4', 'F3 A3 C4', 'C4 E4 G4', 'G3 B3 D4']; root = notes('A1 F1 C2 G1')
    mel = [[(0, 'E5', 1.5), (1.5, 'D5', .5), (2, 'C5', 1), (3, 'D5', 1)], [(0, 'C5', 2), (2, 'A4', 2)], [(0, 'G4', 1), (1, 'C5', 1), (2, 'E5', 1.5), (3.5, 'G5', .5)], [(0, 'D5', 3), (3, 'B4', 1)]]
    kicks = []
    for bar in range(28):
        o, c, q = bar * 4, notes(ch[bar % 4]), bar // 4; r = root[bar % 4]
        for m in c: s.put('pad', o, saws(m, 3.9 * s.b, .7, 5, .25, .6, .008))
        for i in range(8): s.put('bass', o + i / 2, saws(r + 12, .36 * s.b, .9 if i % 2 == 0 else .7, 5, .006, .06, .003))
        for i in range(16): s.put('arp', o + i / 4, saws((c + [c[0] + 12])[[0, 1, 2, 3, 2, 1][i % 6]] + 12, .12 * s.b, .6, 4, .004, .12, .002))
        if q:
            for b in (0, 2): s.put('kick', o + b, kick(1, 50)); kicks.append(o + b)
            for b in (1, 3): s.put('snare', o + b, snare(1)); s.put('snare', o + b, clap(.5))
            for i in range(8): s.put('hat', o + i / 2, hat(.5 + .3 * (i % 2)))
        if q in (2, 3, 5, 6):
            for b, m, d in mel[bar % 4]: s.put('lead', o + b, lead(n(m) + (12 if q == 6 and b < 1 and bar % 4 == 1 else 0), d * s.b * .95))
    return s.mix({'pad': (.22, .8), 'bass': (.42, 0), 'arp': (.1, .7), 'kick': (.45, 0), 'snare': (.2, 1), 'hat': (.04, .1), 'lead': (.22, .9)}, .35, 1.9, 5500, (kicks, ('pad', 'arp', 'bass'), .45))

def longhaul():  # calm: slow pads and bells
    s = Song(60, 16); ch = ['D3 A3 D4 F#4 A4', 'B2 F#3 D4 E4 A4', 'G2 D3 B3 D4 F#4', 'A2 E3 A3 C#4 E4']; bells = notes('D5 E5 F#5 A5 B5 D6')
    for bar in range(8):
        for m in notes(ch[bar % 4]): s.put('pad', bar * 8, saws(m, 8 * s.b, .7, 1.8, 2.4, 3, .004))
        s.put('low', bar * 8, ends(np.sin(2 * np.pi * hz(notes(ch[bar % 4])[0] - (12 if notes(ch[bar % 4])[0] > 46 else 0)) * T(8.5 * s.b)), 1.5, 2))
    k = 2
    for i in range(44): k = int(np.clip(k + rng.choice([-2, -1, 1, 2]), 0, 5)); s.put('bell', i * 1.5 % s.beats + (.02 * i % .1), rhodes(bells[k], 2.6, .35 + .2 * (i % 3 == 0)))
    air = band(rng.normal(size=s.N), 300, 1500) * (.6 + .4 * np.sin(2 * np.pi * 4 * np.arange(s.N) / s.N)); s.track['air'] = air
    return s.mix({'pad': (.4, 1), 'low': (.24, .2), 'bell': (.17, 1), 'air': (.012, 1)}, .6, 4.5, 3800)

SONGS = dict(slowlane=slowlane, seaside=seaside, letters=letters, rooftop=rooftop, nightdrive=nightdrive, longhaul=longhaul)
for name in sys.argv[1:] or SONGS:
    rng = np.random.default_rng(7); x = SONGS[name](); frames = len(x) // 1024
    # Encoded three times over, and only the middle kept, so the last frame runs into the first
    raw = (np.clip(np.tile(x, 3), -1, 1) * 32767).astype('<i2').tobytes()
    a = subprocess.run(['ffmpeg', '-v', 'error', '-f', 's16le', '-ar', '44100', '-ac', '1', '-i', '-', '-c:a', 'aac', '-b:a', '96k', '-aac_pns', '0', '-flags', '+bitexact', '-f', 'adts', '-'], input=raw, stdout=subprocess.PIPE, check=True).stdout
    f, i = [], 0
    while i + 7 < len(a): k = (a[i + 3] & 3) << 11 | a[i + 4] << 3 | a[i + 5] >> 5; f.append(a[i:i + k]); i += k
    assert all(z[7] >> 5 == 0 for z in f[frames:2 * frames]), 'every frame must start with its one channel, whose volume the app lowers at the end'
    open(os.path.join(OUT, name + '.aac'), 'wb').write(b''.join(f[frames + 1:2 * frames + 1]))
    c = lambda lo, hi: np.sqrt(np.mean(band(x, lo, hi) ** 2))
    print(f'{name:11} {len(x)/SR:5.1f}s rms {20*np.log10(np.sqrt(np.mean(x**2))):6.1f} dB peak {np.abs(x).max():.2f} low/mid/high {c(0,200):.3f} {c(200,2500):.3f} {c(2500,20000):.3f} {sum(map(len,f[frames+1:2*frames+1]))//1024} KB')

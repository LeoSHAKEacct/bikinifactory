// The App Store pictures: the app itself, run in a browser that plays the phone, in every language. Serve hometowns/ on :8123, then
// node shots.cjs [folder] [scale]. 440×956 at 3× is Apple's 6.9-inch size. With ANDROID=1: an Android phone, 1080×1920 for Google Play
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const droid = !!process.env.ANDROID, out = process.argv[2] || path.join(__dirname, droid ? 'shots-android' : 'shots'), scale = +(process.argv[3] || (droid ? 2.5 : 3)), only = process.argv[4]?.split(',');
const LANGS = { 'en-US': 'en', 'es-ES': 'es', 'fr-FR': 'fr', 'de-DE': 'de', it: 'it', 'nl-NL': 'nl', 'pt-BR': 'pt-BR', 'pt-PT': 'pt' };
const HEAD = { en: ['Your life as a map video', 'Pick the music. Share it'], es: ['Tu vida en un vídeo con mapa', 'Elige la música y compártelo'], fr: ['Ta vie en vidéo sur la carte', 'Choisis la musique et partage'], de: ['Dein Leben als Kartenvideo', 'Musik wählen und teilen'],
  it: ['La tua vita in un video con mappa', 'Scegli la musica e condividi'], nl: ['Je leven als kaartvideo', 'Kies de muziek en deel hem'], 'pt-BR': ['Sua vida em um vídeo com mapa', 'Escolha a música e compartilhe'], pt: ['A tua vida num vídeo com mapa', 'Escolhe a música e partilha'] };
const INK = [['#17348c', '#fff'], ['#1a5c45', '#fff'], ['#f6c23f', '#0b0b0c'], ['#2f5bc7', '#fff'], ['#0b0b0c', '#fff']];
const SCREEN = droid ? { width: 412, height: 915 } : { width: 402, height: 874 };
// The picture, the title's box, and the phone: its corners, its bars and its camera
const CARD = droid ? { w: 432, h: 768, top: 28, title: 126, size: 52, left: 62, y: 172, phone: 308, edge: 7, round: 38, bars: [40, 24], eye: 'top:9px;width:12px;height:12px;margin-left:-6px' }
  : { w: 440, h: 956, top: 44, title: 158, size: 62, left: 44, y: 226, phone: 352, edge: 9, round: 56, bars: [62, 34], eye: 'top:10px;width:98px;height:28px;margin-left:-49px' };
(async () => {
  const b = await chromium.launch();
  const one = async loc => {
    const lang = LANGS[loc], ctx = await b.newContext({ viewport: SCREEN, deviceScaleFactor: scale, locale: loc, isMobile: true, hasTouch: true, serviceWorkers: 'block' }), p = await ctx.newPage();
    p.on('pageerror', e => { console.log(loc, 'ERROR', e.message); process.exitCode = 1; });
    await p.addInitScript(([droid, bars]) => {
      localStorage.setItem('hello', '1');
      const at = { lisbon: [38.72, -9.14, 2013, 2], berlin: [52.52, 13.405, 2015, 2], montreal: [45.5, -73.57, 2017, 2], tokyo: [35.68, 139.69, 2019, 3], seoul: [37.57, 126.98, 2022, 2] }, pts = [];
      for (const c in at) { const [la, lo, y, n] = at[c]; for (let i = 0; i < n * 24; i++) pts.push([c + '-' + i, Date.UTC(y, 1, 1) + i * 14 * 864e5, la, lo, 0, 0]); }
      const text = async u => { const l = await (await fetch(u)).blob(); return new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(l); }); };
      // A city's second photo is another picture
      const main = {}, other = { montreal: 'newyork', seoul: 'buenosaires', lisbon: 'medellin', berlin: 'barcelona', tokyo: 'marrakesh' }, pic = id => { const c = id.split('-')[0]; return (main[c] ??= id) === id ? c : other[c]; };
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => droid ? 'android' : 'ios', nativePromise: async (_, m, o) => m === 'photos' ? { points: pts, next: 0, total: pts.length } : m === 'photo' ? { data: await text('/demo/' + pic(o.id) + '.jpg') }
        : m === 'faces' ? { faces: Object.fromEntries(o.ids.map(id => [id, [1, .4, .8, .5, .45]])) } : m === 'store' || m === 'restore' ? { packs: 0, price: '' } : {} };
      document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = `:root{--safe-area-inset-top:${bars[0]}px;--safe-area-inset-bottom:${bars[1]}px}*{caret-color:transparent!important}`; document.head.append(s); });
    }, [droid, CARD.bars]);
    await p.goto('http://127.0.0.1:8123/'); await p.waitForSelector('#find'); await p.waitForTimeout(700);
    const snap = async () => (await p.screenshot()).toString('base64'), pics = [];
    const words = await p.evaluate(async () => { const { tr } = await import('./lang.js'); return [tr('Your photos know where you’ve lived'), tr('We find your cities, and your best photo in each')]; });
    await p.click('#find'); await p.waitForFunction(() => document.querySelectorAll('#found img').length === 5 && document.getElementById('choosing').hidden); await p.waitForTimeout(400); pics[1] = await snap();
    await p.click('#found-add'); await p.waitForFunction(() => document.querySelectorAll('#cities img').length === 5); await p.waitForTimeout(700); pics[2] = await snap();
    await p.click('[data-go=video]'); await p.waitForTimeout(800);
    // Stops the video where a city and its picture are fully there
    const seek = async f => { await p.evaluate(f => { const s = document.getElementById('scrub'); s.value = s.min * 1 + (s.max - s.min) * f; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); }, f); await p.waitForTimeout(500); };
    await seek(+process.env.A || .46); pics[0] = await snap(); await seek(+process.env.B || .75); pics[3] = await snap();
    await p.click('#radio-on').catch(() => {}); await p.waitForTimeout(500); await p.evaluate(() => scrollTo(0, 99999)); await p.waitForTimeout(500); pics[4] = await snap();
    const heads = [HEAD[lang][0], words[0], words[1], await p.evaluate(async () => (await import('./lang.js')).tr('You get a video to share')), HEAD[lang][1]];
    const card = await ctx.newPage(); await card.setViewportSize({ width: CARD.w, height: CARD.h }); await card.goto('http://127.0.0.1:8123/terms.html');
    fs.mkdirSync(path.join(out, loc), { recursive: true });
    for (let i = 0; i < 5; i++) {
      await card.evaluate(h => { document.body.innerHTML = h; }, `<style>html,body{margin:0;padding:0;background:${INK[i][0]}!important;overflow:hidden}body{width:${CARD.w}px;height:${CARD.h}px;position:relative}
        h1{position:absolute;inset:${CARD.top}px 22px auto;height:${CARD.title}px;margin:0;display:grid;place-content:center;text-align:center;text-wrap:balance;color:${INK[i][1]};font:900 ${CARD.size}px/.92 var(--sign);text-transform:uppercase;letter-spacing:-.01em}
        .ph{position:absolute;left:${CARD.left}px;top:${CARD.y}px;width:${CARD.phone}px;border:${CARD.edge}px solid ${i === 4 ? '#3a3a3f' : '#0b0b0c'};box-sizing:border-box;border-radius:${CARD.round}px;overflow:hidden;background:#eef3fb}.ph img{display:block;width:100%}
        .ph i{position:absolute;left:50%;${CARD.eye};border-radius:16px;background:#0b0b0c}</style><h1>${heads[i]}</h1><div class="ph"><img src="data:image/png;base64,${pics[i]}"><i></i></div>`);
      await card.evaluate(async C => { await document.fonts.load('900 62px "Sofia Sans Extra Condensed Variable"'); await document.fonts.ready; await document.querySelector('.ph img').decode(); const h = document.querySelector('h1'); let s = C.size; while (h.scrollHeight > C.title || h.scrollWidth > h.clientWidth) h.style.fontSize = --s + 'px'; }, CARD);
      await card.screenshot({ path: path.join(out, loc, `${i + 1}.png`) });
    }
    await ctx.close(); console.log(loc, 'done');
  };
  await Promise.all(Object.keys(LANGS).filter(l => !only || only.includes(l)).map(one)); await b.close();
})();

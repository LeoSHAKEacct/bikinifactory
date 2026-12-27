// Only in the test build (never in a store): presses through the real app on a simulator, telling the log what happened.
// "SHOT name" asks the script outside to take a picture of the screen.
const say = (...a) => console.log('HOPTEST ' + a.join(' ')), $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (what, f, s = 60) => { for (let i = 0; i < s * 5; i++) { if (await f()) return; await wait(200); } throw new Error('waited for ' + what + ' | ' + $('fill-say').textContent + ' | ' + $('say').textContent + ' | ' + $('more-say').textContent); };
const shot = async name => { await wait(700); say('SHOT', name); await wait(4000); };
addEventListener('error', e => say('ERROR', e.message)); addEventListener('unhandledrejection', e => say('REJECTED', e.reason?.message || e.reason));
(async () => {
  try {
    say('origin', location.origin, 'secure', isSecureContext, 'subtle', !!crypto.subtle, 'encoder', typeof VideoEncoder, navigator.userAgent);
    let looked = 0, seen = 0; const ask = Capacitor.nativePromise.bind(Capacitor);
    Capacitor.nativePromise = async (p, m, o) => { const r = await ask(p, m, o); if (m === 'faces') { looked += o.ids.length; seen += Object.keys(r.faces).length; say('face', JSON.stringify(Object.values(r.faces)[0] || null)); } return r; };
    await until('the film', () => $('hello') && !$('hello').hidden); await wait(4000); await shot('1-film'); const film = performance.now(); await until('the end of the film', () => $('hello').dataset.step === 'in', 120); say('film ended after', Math.round((performance.now() - film) / 1000) + 's more'); await shot('2-sign-in');
    $('hello-later').click(); await until('the app', () => $('hello').hidden && document.body.dataset.stage === 'landing'); await wait(1500); await shot('3-start');
    say('asking'); $('find').click(); await until('cities', () => document.querySelector('#found li'), 90);
    say('found', [...document.querySelectorAll('#found li')].map(l => l.innerText.replace(/\s+/g, ' ')).join(' / '));
    await until('the best photos', () => document.querySelectorAll('#found img').length === 3 && $('choosing').hidden, 120); say('faces in', seen, 'of', looked, 'photos'); if (!seen || seen === looked) throw new Error('faces not told apart'); await shot('4-found');
    $('found-add').click(); await until('photos of the cities', () => document.querySelectorAll('#cities img').length === 3); say('photos in the list', 3);
    scrollTo(0, 0); await shot('5-cities');
    document.querySelector('#cities .row').click(); await until('other photos to pick', () => document.querySelectorAll('.picks img').length > 1); say('to pick from', document.querySelectorAll('.picks img').length); await shot('6-city'); document.querySelector('.edit .shut').click(); await wait(500);
    // + with the keyboard: the field must be in view, also when the list was scrolled
    scrollTo(0, 9999); await wait(400); $('plus').click(); await wait(3000);
    { const v = visualViewport, r = $('q').getBoundingClientRect(), top = r.top - v.offsetTop; say('typing: field at', Math.round(top), 'to', Math.round(r.bottom - v.offsetTop), 'of', Math.round(v.height), '| page', innerHeight, 'moved', Math.round(v.offsetTop), 'keyboard', innerHeight - Math.round(v.height), 'focus', document.activeElement.id); await shot('add');
      if (top < 40 || r.bottom - v.offsetTop > v.height) throw new Error('the search field is out of view'); }
    document.querySelector('#add .shut').click(); await wait(800);
    document.querySelector('[data-go=me]').click(); await shot('7-you');
    document.querySelector('[data-go=video]').click(); await wait(6000); await shot('8-video');
    const t = performance.now(); $('save').click(); await until('saving', () => $('say').textContent && $('progress').hidden, 1000); say('save:', $('say').textContent, Math.round((performance.now() - t) / 1000) + 's');
    // More than 5 cities: the video stops after the fifth and shows the price, it's made already, and paying plays all of it
    document.querySelector('[data-go=cities]').click(); await wait(800);
    for (const q of ['Tokyo', 'Oslo', 'Lima', 'Cairo']) { $('plus').click(); await wait(700); $('q').value = q; $('q').dispatchEvent(new Event('input')); await until(q, () => document.querySelector('#hits li')); document.querySelector('#hits li').click(); await until('the city’s page', () => document.querySelector('.edit')); await wait(400); document.querySelector('.edit .shut').click(); await wait(500); }
    document.querySelector('[data-go=video]').click(); await wait(1500);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) $('tap').click(); // with animations off, as on the Android simulators, it waits for a tap
    await until('the video to stop', () => !$('gate').hidden, 400); say('stopped at', $('here-name').textContent, '|', $('gate').innerText.replace(/\n+/g, ' / '), '|', $('bill').innerText.replace(/\n+/g, ' ')); await shot('stopped');
    if (Capacitor.getPlatform() === 'ios') await until('the video, before it is paid', () => $('file').href, 300); // an Android simulator takes many minutes
    if (!$('go').hidden) throw new Error('share is open before it is paid');
    { const real = Capacitor.nativePromise; Capacitor.nativePromise = (p, m, o) => m === 'buy' ? Promise.resolve({ packs: 1 }) : real(p, m, o); }
    $('gate-buy').click(); await until('the whole video', () => $('gate').hidden && !$('nets').hidden && (document.body.classList.contains('playing') || matchMedia('(prefers-reduced-motion: reduce)').matches)); say('paid: plays, video ready', !!$('file').href); await shot('paid');
    $('radio-on').click(); await wait(1500); say('station', $('station').textContent, '| sound', $('sound').textContent); scrollTo(0, 9999); await shot('9-share');
    [...document.querySelectorAll('#net-list button')][0].click(); await until('the share menu', () => !$('sending').hidden, 700); await wait(2500); await shot('menu');
    say('DONE');
  } catch (e) { say('FAILED', e.message); await shot('failed'); say('DONE'); }
})();

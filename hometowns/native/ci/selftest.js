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
    $('radio-on').click(); await wait(1500); say('station', $('station').textContent, '| sound', $('sound').textContent); scrollTo(0, 9999); await shot('9-share');
    [...document.querySelectorAll('#net-list button')][0].click(); await until('the share menu', () => !$('sending').hidden, 60); await wait(2500); await shot('menu');
    say('DONE');
  } catch (e) { say('FAILED', e.message); await shot('failed'); say('DONE'); }
})();

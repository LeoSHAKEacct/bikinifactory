// Only in the test build (never in a store): presses through the real app on a simulator, telling the log what happened.
// "SHOT name" asks the script outside to take a picture of the screen.
const say = (...a) => console.log('HOPTEST ' + a.join(' ')), $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (what, f, s = 60) => { for (let i = 0; i < s * 5; i++) { if (await f()) return; await wait(200); } throw new Error('waited for ' + what + ' | ' + $('fill-say').textContent + ' | ' + $('say').textContent + ' | ' + $('more-say').textContent); };
const shot = async name => { await wait(700); say('SHOT', name); await wait(4000); };
addEventListener('error', e => say('ERROR', e.message)); addEventListener('unhandledrejection', e => say('REJECTED', e.reason?.message || e.reason));
(async () => {
  try {
    say('origin', location.origin, 'secure', isSecureContext, 'subtle', !!crypto.subtle, 'encoder', typeof VideoEncoder, navigator.userAgent);
    await until('the page', () => document.body.dataset.stage === 'landing'); await wait(2500); await shot('1-start');
    $('fill-open').click(); await until('cities', () => document.querySelector('#found li'), 90);
    say('found', [...document.querySelectorAll('#found li')].map(l => l.innerText.replace(/\s+/g, ' ')).join(' / '));
    $('fill').scrollIntoView(); await shot('2-found');
    $('found-add').click(); await until('photos of the cities', () => document.querySelectorAll('#cities img').length === 3); say('photos in the list', 3);
    scrollTo(0, 0); await shot('3-cities');
    $('finish').click(); await wait(6000); await shot('4-video');
    const t = performance.now(); $('save').click(); await until('saving', () => $('say').textContent && $('progress').hidden, 1000); say('save:', $('say').textContent, Math.round((performance.now() - t) / 1000) + 's');
    $('radio-on').click(); await wait(1500); say('station', $('station').textContent, '| sound', $('sound').textContent); scrollTo(0, 9999); await shot('5-share');
    [...document.querySelectorAll('#net-list button')][0].click(); await until('the share menu', () => !$('sending').hidden, 60); await wait(2500); await shot('6-menu');
    say('DONE');
  } catch (e) { say('FAILED', e.message); await shot('failed'); say('DONE'); }
})();

// HollyAI Ley · home page: glass nav, reveal on scroll, film that autoplays full screen, lead form.
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const LANG = document.documentElement.dataset.l || 'es';
  const T = JSON.parse(($('#t') || {}).textContent || '{}');

  // nav turns solid once past the hero
  const nav = $('.nav'), hero = $('.hero');
  const solid = () => nav.classList.toggle('solid', scrollY > (hero ? hero.offsetHeight - 80 : 40));
  addEventListener('scroll', solid, { passive: true }); solid();

  // reveal
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
  $$('.rv').forEach(el => io.observe(el));

  // film: plays (muted) when it fills the screen, pauses when it leaves
  const film = $('#video'), v = film && film.querySelector('video');
  if (v) {
    let userPaused = false;
    const vo = new IntersectionObserver(([e]) => {
      if (e.intersectionRatio >= .6 && !userPaused) v.play().catch(() => {});
      else if (e.intersectionRatio < .25) v.pause();
    }, { threshold: [0, .25, .6, 1] });
    vo.observe(film);
    const pb = $('#vplay');
    const sync = () => { pb.textContent = v.paused ? T.play : T.pause; };
    v.addEventListener('play', sync); v.addEventListener('pause', sync); sync();
    pb.addEventListener('click', () => { if (v.paused) { userPaused = false; v.play(); } else { userPaused = true; v.pause(); } });
    $('#vfull').addEventListener('click', () => {
      const el = film.requestFullscreen ? film : v;
      if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
      else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();
      v.play().catch(() => {});
    });
    // "Ver video" scrolls to it and starts it
    $$('a[href="#video"]').forEach(a => a.addEventListener('click', () => { userPaused = false; }));
  }

  // lead form
  const form = $('#start-form');
  if (!form) return;
  const err = $('#form-err');
  const bad = (el, msg) => { el.setAttribute('aria-invalid', 'true'); el.focus(); err.textContent = msg; return false; };
  function ok() {
    $$('#start-form [aria-invalid]').forEach(e => e.removeAttribute('aria-invalid'));
    const n = $('#f-name'), e = $('#f-email'), p = $('#f-phone');
    if (n.value.trim().length < 2) return bad(n, T.name);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.value.trim())) return bad(e, T.email);
    const d = p.value.replace(/\D/g, '');
    if (d.length < 7 || d.length > 15) return bad(p, T.phone);
    if (!$('#f-ok').checked) return bad($('#f-ok'), T.consent);
    err.textContent = ''; return true;
  }
  const plan = new URLSearchParams(location.search).get('plan') || '';
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    if (!ok()) return;
    const btn = $('#submit'), label = btn.innerHTML; btn.disabled = true; btn.textContent = T.sending;
    const data = { name: $('#f-name').value, email: $('#f-email').value, phone: $('#f-phone').value, firm: $('#f-firm').value,
      size: $('#f-size').value, plan, interests: [], msg: '', website: form.website.value, page: location.href, lang: LANG };
    try {
      const r = await fetch('/api/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      if (!r.ok) throw new Error(r.status);
      $('#done-name').textContent = data.name.trim().split(/\s+/)[0];
      $('#form-body').hidden = true; $('#form-done').hidden = false;
    } catch (e) { err.textContent = T.fail; btn.disabled = false; btn.innerHTML = label; }
  });
})();

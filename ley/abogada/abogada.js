// /abogada · booking a consultation with HollyAI's lawyer (see api/consulta.js).
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const form = $('#bookForm'), msg = $('#bookMsg'), btn = $('#bookBtn'), done = $('#done');
  let slot = 0, loaded = false;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const day = t => new Date(t).toLocaleDateString('es-CO', { timeZone: 'America/Bogota', weekday: 'long', day: 'numeric', month: 'long' });
  const hour = t => new Date(t).toLocaleTimeString('es-CO', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit' });
  const kind = () => form.kind.value;

  function setKind(k) {
    form.kind.value = k;
    $('.cita-only').hidden = k !== 'cita';
    if (k === 'cita' && !loaded) loadSlots();
  }
  $$('[data-kind]').forEach(b => b.addEventListener('click', () => { reset(); setKind(b.dataset.kind); $('#reservar').scrollIntoView({ behavior: 'smooth' }); }));
  $$('input[name=kind]').forEach(r => r.addEventListener('change', () => setKind(r.value)));

  async function loadSlots() {
    loaded = true;
    const box = $('#slots');
    try {
      const j = await (await fetch('/api/consulta?slots=1')).json();
      const by = new Map();
      for (const t of j.slots || []) { const d = day(t); if (!by.has(d)) by.set(d, []); by.get(d).push(t); }
      box.innerHTML = by.size ? [...by].map(([d, ts]) => `<div class="day"><b>${esc(d)}</b><div class="times">${ts.map(t => `<button type="button" data-t="${t}" aria-pressed="false">${esc(hour(t))}</button>`).join('')}</div></div>`).join('')
        : '<p class="muted">No hay horarios libres en los próximos días. Elige la consulta escrita o escríbenos.</p>';
      box.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
        box.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', 'false'));
        b.setAttribute('aria-pressed', 'true'); slot = Number(b.dataset.t);
      }));
    } catch (_) { loaded = false; box.innerHTML = '<p class="muted">No pudimos cargar los horarios. Recarga la página.</p>'; }
  }

  const bad = t => { msg.className = 'msg bad'; msg.textContent = t; };
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const f = form;
    if (f.name.value.trim().length < 2) return bad('Escribe tu nombre.');
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(f.email.value.trim())) return bad('Revisa tu email.');
    if (f.phone.value.replace(/\D/g, '').length < 10) return bad('Revisa tu número de WhatsApp.');
    if (kind() === 'cita' && !slot) return bad('Elige un horario.');
    if (!f.accept.checked) return bad('Acepta la política de privacidad.');
    btn.disabled = true; msg.className = 'msg'; msg.textContent = 'Reservando…';
    try {
      const r = await fetch('/api/consulta', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: kind(), name: f.name.value, email: f.email.value, phone: f.phone.value, slot, mode: f.mode.value, accept: true }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { btn.disabled = false; if (r.status === 409) { slot = 0; loaded = false; loadSlots(); } return bad(j.error || 'No pudimos reservar. Inténtalo de nuevo.'); }
      if (j.pay) { location.href = j.pay; return; }
      show(`<h2>Solicitud recibida</h2><p>Juliette te escribirá por WhatsApp para el pago. ${kind() === 'escrita' ? 'Mientras tanto, abre WhatsApp y saluda a Holly: así podrá escribirte en cuanto se confirme.' : 'En cuanto se confirme, recibirás la cita por email.'}</p><a class="btn" href="${esc(j.wa)}" target="_blank" rel="noopener">Abrir WhatsApp <span class="ar">→</span></a>`);
    } catch (_) { btn.disabled = false; bad('No pudimos reservar. Revisa tu conexión.'); }
  });

  // Back to the form (after a booking, the option buttons start a new one).
  function reset() { if (form.hidden) { form.hidden = false; done.hidden = true; btn.disabled = false; msg.textContent = ''; slot = 0; loaded = false; if (kind() === 'cita') loadSlots(); history.replaceState(null, '', location.pathname); } }
  function show(html) { form.hidden = true; done.hidden = false; done.innerHTML = html; $('#reservar').scrollIntoView(); }

  // Back from Mercado Pago: ?q=ID&payment_id=…&status=…
  const p = new URLSearchParams(location.search), q = p.get('q');
  if (/^[a-f0-9]{8}$/.test(q || '')) (async () => {
    show('<h2>Confirmando tu pago…</h2>');
    try {
      const u = '/api/consulta?q=' + q + (p.get('payment_id') ? '&payment_id=' + encodeURIComponent(p.get('payment_id')) : '');
      const c = await (await fetch(u)).json();
      if (c.kind === 'cita' && c.status === 'confirmed')
        return show(`<h2>¡Cita confirmada!</h2><p>${esc(day(c.slot))}, ${esc(hour(c.slot))} (hora de Colombia), ${c.mode === 'presencial' ? 'presencial' : 'por videollamada'}. Te enviamos la confirmación por email y Juliette te escribirá con los detalles.</p>`);
      if (c.kind === 'escrita' && c.status && c.status !== 'pending')
        return show(`<h2>¡Pago recibido!</h2><p>Ahora cuéntale tu caso a Holly en WhatsApp. Juliette revisará y firmará tu respuesta en menos de 24 horas hábiles.</p><a class="btn" href="${esc(c.wa)}" target="_blank" rel="noopener">Contarle mi caso a Holly <span class="ar">→</span></a>`);
      show(`<h2>Aún no vemos el pago</h2><p>Si ya pagaste, puede tardar unos minutos: recarga esta página. Si el pago no se completó, puedes intentarlo de nuevo.</p><a class="btn line" href="/abogada#reservar">Volver</a>`);
    } catch (_) { show('<h2>No pudimos confirmar el pago</h2><p>Recarga la página en un momento.</p>'); }
  })();
})();

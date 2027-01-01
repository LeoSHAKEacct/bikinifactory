// Ambient scribe for doctors.
//   #/medico             doctor console: record (own mic or patient's phone via QR),
//                        live transcript, AI draft note, review and approve.
//   #/consulta?sala=CODE patient phone page opened from the QR on the desk.
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('careflow.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('careflow.' + k, JSON.stringify(v)); } catch {} }
  };
  const owl = (fn, ...a) => { try { window.Owl && window.Owl[fn](...a); } catch {} };
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const view = () => document.getElementById('view');
  const toast = msg => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); };
  const newRoom = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');

  const FIELDS = [
    ['motivo', 'Motivo de consulta', 1],
    ['enfermedad_actual', 'Enfermedad actual', 4],
    ['antecedentes', 'Antecedentes', 2],
    ['medicacion', 'Medicación habitual', 2],
    ['alergias', 'Alergias', 1],
    ['exploracion', 'Exploración física', 2],
    ['impresion', 'Impresión diagnóstica (sugerida)', 2],
    ['cie10', 'Códigos CIE-10 sugeridos', 2],
    ['pruebas', 'Pruebas solicitadas', 2],
    ['plan', 'Plan / tratamiento', 3],
    ['seguimiento', 'Seguimiento', 1],
    ['resumen_paciente', 'Resumen para el paciente', 3],
    ['dudas', '⚠️ A revisar por el médico', 2]
  ];

  // Continuous recognition that survives the browser's automatic stops.
  function listener(onFinal, onInterim, onState) {
    let r = null, want = false;
    const start = () => {
      r = new SR(); r.lang = 'es-ES'; r.continuous = true; r.interimResults = true;
      r.onresult = e => {
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const t = e.results[i][0].transcript.trim();
          if (e.results[i].isFinal) { if (t) onFinal(t); } else interim += t + ' ';
        }
        onInterim(interim.trim());
      };
      r.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { want = false; onState('denied'); } };
      r.onend = () => { if (want) { try { start(); } catch { want = false; onState('off'); } } else onState('off'); };
      r.start(); onState('on');
    };
    return {
      start() { if (!want) { want = true; try { start(); } catch { want = false; onState('off'); } } },
      stop() { want = false; try { r && r.stop(); } catch {} },
      get on() { return want; }
    };
  }

  // ---------- basic rule-based extraction (used when the AI is not configured) ----------
  function basicNote(text, p) {
    const sents = text.replace(/\s+/g, ' ').split(/(?<=[.!?¿¡])\s+|\n+/).map(s => s.trim()).filter(Boolean);
    const pick = re => sents.filter(s => re.test(s));
    const used = new Set();
    const take = (re, reuse) => { const a = pick(re).filter(s => reuse || !used.has(s)); a.forEach(s => used.add(s)); return a.join(' '); };
    const pruebas = take(/an[aá]lisis|radiograf|ecograf|electrocardio|placa de t[oó]rax|scanner|esc[aá]ner|resonancia|test r[aá]pido|cultivo/i);
    const seguimiento = take(/vuelv|volver|revisi[oó]n en|si empeora|control en|dentro de \d+ d[ií]as/i);
    const plan = take(/vamos a|te voy a|le voy a|rec[eé]t|te mando|cada \d+ horas|durante \d+ d[ií]as|reposo|beber (mucho|l[ií]quido)/i);
    const exploracion = take(/temperatura|saturaci[oó]n|auscult|explora|a la palpaci|abdomen (blando|depresible)|faringe|am[ií]gdalas|tensi[oó]n (arterial )?(de|es) \d/i);
    const alergias = take(/al[ée]rgic|alergia/i);
    const medicacion = take(/\b(tomo|tomando|me tomo|medicaci[oó]n|pastillas?|comprimidos?|ibuprofeno|paracetamol|omeprazol|metformina|enalapril|\d+\s?mg)\b/i);
    const antecedentes = take(/diab[eé]t|hipertens|tensi[oó]n alta|asma|operad|cirug|antecedente|infarto|colesterol|tiroides|fum(o|ador)/i, true);
    const rest = sents.filter(s => !used.has(s) && !/\?$/.test(s));
    const motivo = (rest.find(s => /duele|dolor|tengo|vengo|molest|fiebre|tos|mareo|me (pica|sale|noto)/i.test(s)) || rest[0] || '').replace(/^(pues|bueno|mire|hola|doctor(a)?)[, ]+/i, '');
    const dur = (text.match(/desde hace [^.,;]+|hace (\d+|un|una|dos|tres|cuatro|cinco) (horas?|d[ií]as?|semanas?|meses?)/i) || [])[0];
    return {
      motivo, enfermedad_actual: rest.slice(0, 6).join(' ') + (dur ? ` (Evolución: ${dur}.)` : ''),
      antecedentes, medicacion: medicacion || p.meds || '', alergias: alergias || p.allergies || '',
      exploracion, impresion: '', cie10: '', pruebas, plan, seguimiento,
      resumen_paciente: [pruebas, plan, seguimiento].filter(Boolean).join(' '),
      dudas: 'Borrador automático básico (IA no activada): revisa cada campo con atención.'
    };
  }

  const DEMO = [
    'Buenos días, ¿qué le trae por aquí?',
    'Pues mire, tengo dolor de garganta y fiebre desde hace tres días.',
    'Me duele mucho al tragar y anoche tuve 38 y medio.',
    'Soy alérgica a la penicilina.',
    'Tomo enalapril 10 mg por la mañana para la tensión alta.',
    'Vale, a la exploración veo las amígdalas inflamadas con placas, temperatura de 38,2.',
    'Vamos a hacer un test rápido de estreptococo.',
    'Te voy a recetar ibuprofeno 600 mg cada 8 horas durante 5 días, y beber mucho líquido.',
    'Si empeora o no puedes tragar, vuelve a urgencias, y si no, revisión en una semana.'
  ];

  // ---------- doctor console ----------
  let S = null; // session state while on #/medico
  function cleanup() { if (!S) return; S.mic && S.mic.stop(); clearInterval(S.poll); S = null; }

  function medico() {
    cleanup();
    const p = store.get('patient', {}), last = store.get('lastTriage', null);
    const tri = last && Date.now() - last.at < 12 * 36e5 && window.Triage.LEVELS[last.level];
    S = { room: newRoom(), lines: [], from: 0, mic: null, poll: null, note: null, source: '' };
    owl('base', 'idle', 'Tú habla con el paciente. Yo tomo nota 📝', 'bob');
    const hist = store.get('notes', []);
    view().innerHTML = `
      <div class="row" style="justify-content:space-between"><h1 style="margin:0">🩺 Consulta — Escriba clínico</h1>
        <span class="badge">Sala ${S.room}</span></div>
      <p class="lead">Habla con tu paciente con normalidad. La conversación se transcribe, se convierte en una nota clínica y tú solo revisas y pulsas <b>Aprobar</b>.</p>
      <div class="scribe">
        <section>
          <div class="card">
            <b>Paciente</b>
            <div class="grid" style="margin-top:4px">
              <div><label for="pn">Nombre</label><input id="pn" value="${esc(p.name || '')}" placeholder="Nombre y apellidos"></div>
              <div><label for="pa">Edad / sexo</label><input id="pa" value="${esc([p.dob ? ageOf(p.dob) + ' años' : '', p.sex || ''].filter(Boolean).join(', '))}" placeholder="p. ej. 34 años, mujer"></div>
              <div><label for="pt">Teléfono (WhatsApp)</label><input id="pt" value="${esc(p.phone || '')}" placeholder="+34…"></div>
              <div><label for="ptr">Triaje</label><input id="ptr" value="${esc(tri ? tri.title + (last.complaint ? ' · ' + last.complaint : '') : '')}" placeholder="—"></div>
            </div>
          </div>
          <div class="card">
            <b>Grabar la conversación</b>
            <p class="small muted" style="margin:4px 0 10px">Pide permiso al paciente antes de grabar. El audio no se guarda: solo el texto.</p>
            <div class="row">
              <button class="btn" id="rec">${SR ? '🎙️ Grabar en este equipo' : '🎙️ Micrófono no disponible en este navegador'}</button>
              <button class="btn ghost" id="qr">📱 QR para el móvil del paciente</button>
              <button class="btn ghost" id="demo">▶︎ Ejemplo</button>
            </div>
            <div id="qrbox" hidden style="margin-top:12px"></div>
            <p class="small" id="recstat" style="margin:8px 0 0"></p>
          </div>
          <div class="card">
            <div class="row" style="justify-content:space-between"><b>Transcripción en directo</b><span class="small muted" id="wc">0 palabras</span></div>
            <textarea id="tx" style="min-height:220px;margin-top:8px" placeholder="Aquí aparece lo que se dice en la consulta. También puedes escribir o pegar texto."></textarea>
            <p class="small muted" id="interim" style="min-height:1.2em;margin:4px 0 0"></p>
            <button class="btn block" id="gen" style="margin-top:8px">✨ Generar nota clínica</button>
          </div>
        </section>
        <section id="notecol">
          <div class="card muted" style="text-align:center;padding:40px 16px">La nota aparecerá aquí, rellenada automáticamente, para que la revises.</div>
        </section>
      </div>
      ${hist.length ? `<div class="card"><b>Notas aprobadas hoy</b>${hist.slice(0, 8).map(n => `<div class="small" style="margin-top:6px">✅ ${new Date(n.at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })} · <b>${esc(n.patient.name || 'Paciente')}</b> — ${esc(n.note.motivo || '').slice(0, 80)}</div>`).join('')}</div>` : ''}`;

    const tx = $('#tx'), stat = $('#recstat');
    const setStat = m => { stat.textContent = m; };
    const words = () => { $('#wc').textContent = (tx.value.trim().split(/\s+/).filter(Boolean).length) + ' palabras'; };
    const add = (t, who) => { tx.value += (tx.value && !tx.value.endsWith('\n') ? '\n' : '') + (who ? who + ': ' : '') + t; tx.scrollTop = tx.scrollHeight; words(); };
    tx.addEventListener('input', words);

    $('#rec').onclick = () => {
      if (!SR) return toast('Usa Chrome, Edge o Safari para grabar, o escribe el texto.');
      if (!S.mic) S.mic = listener(t => add(t), t => { $('#interim').textContent = t; }, st => {
        const b = $('#rec'); if (!b) return;
        b.classList.toggle('danger', st === 'on');
        b.textContent = st === 'on' ? '⏹ Detener grabación' : '🎙️ Grabar en este equipo';
        setStat(st === 'on' ? '🔴 Grabando… habla con normalidad.' : st === 'denied' ? 'Permiso de micrófono denegado.' : '');
        if (st === 'on') owl('base', 'think', 'Escuchando… 👂', 'pulse'); else owl('base', 'idle');
      });
      S.mic.on ? S.mic.stop() : S.mic.start();
    };

    $('#qr').onclick = async () => {
      const box = $('#qrbox'); box.hidden = false;
      const url = location.origin + location.pathname + '#/consulta?sala=' + S.room;
      box.innerHTML = `<div class="row" style="align-items:flex-start;gap:16px"><div id="qrc" style="background:#fff;padding:10px;border-radius:12px"></div>
        <div class="small"><b>El paciente escanea este código</b> con la cámara del móvil, acepta y habla.<br>Lo que dice aparece aquí en directo.<br><br>
        <span class="muted">Enlace:</span> <a href="${url}" target="_blank" rel="noopener" style="word-break:break-all">${esc(url)}</a></div></div>`;
      try { await loadQR(); new window.QRCode($('#qrc'), { text: url, width: 170, height: 170 }); } catch { $('#qrc').textContent = 'QR no disponible: comparte el enlace.'; }
      if (S.poll) return;
      const tick = async () => {
        if (!S) return;
        try {
          const r = await fetch('/api/room?sala=' + S.room + '&from=' + S.from, { cache: 'no-store' });
          if (r.status === 503) { clearInterval(S.poll); S.poll = null; setStat('⚠️ El enlace con el móvil aún no está activado en el servidor (falta conectar Upstash Redis en Vercel). Mientras tanto, graba en este equipo.'); return; }
          if (!r.ok) return;
          const j = await r.json(); S.from = j.next;
          if (j.lines.length) { j.lines.forEach(l => add(l.text, l.who === 'paciente' ? 'Paciente' : '')); setStat('📱 Recibiendo del móvil del paciente…'); owl('flash', 'think', 'lean', 900); }
        } catch {}
      };
      tick(); S.poll = setInterval(tick, 2000);
    };

    $('#demo').onclick = () => {
      let i = 0; $('#demo').disabled = true; owl('base', 'think', 'Escuchando… 👂', 'pulse');
      const step = () => { if (!S || i >= DEMO.length) { owl('base', 'idle'); return; } add(DEMO[i++]); setTimeout(step, 450); };
      step();
    };

    $('#gen').onclick = async () => {
      const text = tx.value.trim();
      if (text.split(/\s+/).length < 6) return toast('Aún no hay suficiente conversación.');
      S.mic && S.mic.stop();
      const b = $('#gen'); b.disabled = true; b.textContent = '✨ Redactando la nota…';
      owl('base', 'think', 'Ordenando la consulta… ✍️', 'pulse');
      const pat = patient();
      let note = null, source = 'ai';
      try {
        const r = await fetch('/api/scribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ transcript: text, patient: pat }) });
        if (r.ok) note = (await r.json()).note;
      } catch {}
      if (!note) { note = basicNote(text, store.get('patient', {})); source = 'basic'; }
      if (!$('#gen')) return;
      b.disabled = false; b.textContent = '✨ Volver a generar';
      S.note = note; S.source = source;
      renderNote(note, source);
      owl('base', 'point', 'Revisa y pulsa Aprobar ✅', 'bob');
    };
  }

  function patient() {
    return { name: $('#pn')?.value.trim(), age: $('#pa')?.value.trim(), phone: $('#pt')?.value.trim(), triage: $('#ptr')?.value.trim(),
      allergies: store.get('patient', {}).allergies || '', meds: store.get('patient', {}).meds || '' };
  }
  function ageOf(dob) { const d = new Date(dob), n = new Date(); let y = n.getFullYear() - d.getFullYear(); if (n < new Date(n.getFullYear(), d.getMonth(), d.getDate())) y--; return y; }

  function renderNote(note, source) {
    const col = $('#notecol');
    col.innerHTML = `<div class="card note">
      <div class="row" style="justify-content:space-between"><b>Nota clínica — borrador</b>
        <span class="badge ${source === 'ai' ? '' : 'warn'}">${source === 'ai' ? '✨ IA' : 'Básico'}</span></div>
      <p class="small muted" style="margin:4px 0 0">Campos rellenados a partir de la conversación. Corrige lo que haga falta.</p>
      ${FIELDS.map(([k, label, rows]) => `<label for="f_${k}">${label}</label>
        <textarea id="f_${k}" rows="${rows}" style="min-height:0" class="${note[k] ? 'filled' : ''}" placeholder="No mencionado">${esc(note[k] || '')}</textarea>`).join('')}
      <button class="btn block ok" id="approve" style="margin-top:14px;font-size:18px;padding:16px">✅ Aprobar y guardar</button>
    </div>`;
    $('#approve').onclick = approve;
    col.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function noteText(n, pat) {
    const lines = [`NOTA CLÍNICA — ${new Date().toLocaleString('es-ES')}`, `Paciente: ${pat.name || '-'} (${pat.age || '-'})${pat.triage ? ' · Triaje: ' + pat.triage : ''}`, ''];
    FIELDS.forEach(([k, label]) => { if (k !== 'resumen_paciente' && k !== 'dudas' && n[k]) lines.push(label.toUpperCase() + ':', n[k], ''); });
    return lines.join('\n').trim();
  }

  function approve() {
    const n = {}; FIELDS.forEach(([k]) => { n[k] = $('#f_' + k).value.trim(); });
    const pat = patient();
    const hist = store.get('notes', []);
    hist.unshift({ at: Date.now(), patient: pat, note: n, source: S.source, transcript: $('#tx').value });
    store.set('notes', hist.slice(0, 50));
    S.mic && S.mic.stop(); clearInterval(S.poll);
    const text = noteText(n, pat);
    const phone = (pat.phone || '').replace(/[^\d]/g, '');
    const wa = n.resumen_paciente ? 'https://wa.me/' + phone + '?text=' + encodeURIComponent(`Hola ${pat.name ? pat.name.split(' ')[0] : ''}, este es el resumen de tu consulta en ${window.HOSPITAL.name}:\n\n${n.resumen_paciente}\n\nSi empeoras, llama al ${window.HOSPITAL.emergencyNumber}.`) : '';
    $('#notecol').innerHTML = `<div class="level l4"><h2>✅ Nota aprobada y guardada</h2><p>En producción se envía directamente a la historia clínica del hospital.</p></div>
      <div class="card"><pre class="small" id="final" style="white-space:pre-wrap;margin:0;font:inherit">${esc(text)}</pre></div>
      <div class="row">
        <button class="btn" id="copy">📋 Copiar nota</button>
        <button class="btn ghost" id="print">🖨️ Imprimir</button>
        ${wa ? `<a class="btn wa-btn" href="${wa}" target="_blank" rel="noopener">Enviar resumen al paciente</a>` : ''}
        <a class="btn ghost" href="#/medico" id="next">➕ Siguiente paciente</a>
      </div>`;
    $('#copy').onclick = () => navigator.clipboard.writeText(text).then(() => toast('Nota copiada'), () => toast('No se pudo copiar'));
    $('#print').onclick = () => window.print();
    $('#next').onclick = e => { e.preventDefault(); medico(); window.scrollTo(0, 0); };
    owl('celebrate', '¡Nota lista! Un paciente más sin teclear 🎉');
  }

  let qrLoading = null;
  function loadQR() {
    if (window.QRCode) return Promise.resolve();
    return qrLoading || (qrLoading = new Promise((ok, fail) => {
      const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';
      s.onload = ok; s.onerror = () => { qrLoading = null; fail(); }; document.head.appendChild(s);
    }));
  }

  // ---------- patient phone page ----------
  function consulta(params) {
    cleanup();
    const room = String(params.get('sala') || '').toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(room)) { view().innerHTML = '<h1>Enlace no válido</h1><p class="lead">Escanea de nuevo el código QR de la consulta.</p>'; return; }
    S = { mic: null, poll: null, sent: 0 };
    owl('base', 'phone', 'Habla tranquilo, tu médico te escucha 🦉', 'bob');
    view().innerHTML = `<h1>Consulta ${room}</h1>
      <p class="lead">Cuéntale al médico qué te pasa. Tu voz se convierte en texto y aparece en su pantalla, así puede mirarte a ti y no al ordenador.</p>
      <label class="row" style="font-weight:400;gap:8px;flex-wrap:nowrap;align-items:flex-start"><input type="checkbox" id="ok" style="width:auto;margin-top:4px">
        <span>Acepto que la conversación se transcriba para mi historia clínica. El audio no se guarda y el médico revisa todo antes de guardarlo.</span></label>
      <div style="text-align:center;margin:24px 0">
        <button class="mic big" id="pm" disabled aria-label="Hablar">🎙️</button>
        <p id="ps" class="small muted" style="margin-top:12px">${SR ? 'Marca la casilla y pulsa el micrófono' : 'Tu navegador no permite dictado: escribe abajo.'}</p>
        <p id="pi" class="small" style="min-height:1.2em"></p>
      </div>
      <div class="composer"><input id="pw" placeholder="O escribe aquí…"><button class="btn" id="psend">Enviar</button></div>
      <div id="plog" class="small muted" style="margin-top:12px"></div>`;
    const send = async t => {
      try {
        const r = await fetch('/api/room', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sala: room, text: t, who: 'paciente' }) });
        if (r.status === 503) { $('#ps').textContent = '⚠️ Esta consulta aún no está conectada. Habla directamente con tu médico.'; return; }
        if (!r.ok) throw 0;
        S && (S.sent++, $('#plog').innerHTML = `✓ ${S.sent} frase(s) enviada(s) al médico<br>“${esc(t)}”`);
      } catch { $('#ps').textContent = 'Sin conexión, inténtalo de nuevo.'; }
    };
    $('#ok').onchange = e => { $('#pm').disabled = !e.target.checked || !SR; };
    $('#psend').onclick = () => { if (!$('#ok').checked) return toast('Marca primero la casilla de consentimiento'); const v = $('#pw').value.trim(); if (v) { send(v); $('#pw').value = ''; } };
    $('#pw').onkeydown = e => { if (e.key === 'Enter') $('#psend').click(); };
    $('#pm').onclick = () => {
      if (!S.mic) S.mic = listener(send, t => { $('#pi').textContent = t; }, st => {
        const b = $('#pm'); if (!b) return;
        b.classList.toggle('on', st === 'on');
        $('#ps').textContent = st === 'on' ? 'Te escucho… pulsa otra vez para parar' : st === 'denied' ? 'Permite el micrófono en tu navegador' : 'Pulsa para hablar';
      });
      S.mic.on ? S.mic.stop() : S.mic.start();
    };
  }

  window.EXTRA_ROUTES = { medico, consulta };
  window.DoctorCleanup = cleanup;
  window.DoctorBasicNote = basicNote; // exposed for tests
})();

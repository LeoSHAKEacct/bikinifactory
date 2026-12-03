(function () {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LANG = (l => l === 'pt-br' ? 'br' : l.startsWith('pt') ? 'pt' : l.startsWith('en') ? 'en' : 'es')(document.documentElement.lang.toLowerCase());
  const pick = o => o[LANG] || o.es;
  const T_PT = {
    play: '▶ Reproduzir demo', pause: '❚❚ Pausar', wantIt: 'Quer isto no seu escritório? Comece abaixo!',
    name: 'Escreva o seu nome.', email: 'Verifique o seu email.', phone: 'Verifique o seu telefone (com indicativo, por exemplo +351).',
    consent: 'Precisamos da sua autorização para o contactar.', sending: 'A enviar…', fail: 'Não conseguimos enviar os seus dados. Tente novamente.',
    welcome: 'Bem-vindo à HollyAI! 🎉', submit: 'Começar',
  };
  const T_BR = {
    play: '▶ Ver demo', pause: '❚❚ Pausar', wantIt: 'Quer isso no seu escritório? Comece abaixo!',
    name: 'Escreva seu nome.', email: 'Confira seu email.', phone: 'Confira seu telefone (com DDI e DDD, por exemplo +55 11).',
    consent: 'Precisamos da sua autorização para entrar em contato.', sending: 'Enviando…', fail: 'Não conseguimos enviar seus dados. Tente de novo.',
    welcome: 'Bem-vindo à HollyAI! 🎉', submit: 'Começar',
  };
  const T_EN = {
    play: '▶ Play demo', pause: '❚❚ Pause', wantIt: 'Want this in your firm? Get started below!',
    name: 'Please enter your name.', email: 'Please check your email.', phone: 'Please check your phone (with country code, e.g. +1).',
    consent: 'We need your permission to contact you.', sending: 'Sending…', fail: "We couldn't send your details. Please try again.",
    welcome: 'Welcome to HollyAI! 🎉', submit: 'Get started',
  };
  const T_ES = {
    play: '▶ Reproducir demo', pause: '❚❚ Pausar', wantIt: '¿Lo quieres en tu despacho? ¡Empieza abajo!',
    name: 'Escribe tu nombre.', email: 'Revisa tu email.', phone: 'Revisa tu teléfono (con indicativo, por ejemplo +57).',
    consent: 'Necesitamos tu permiso para contactarte.', sending: 'Enviando…', fail: 'No pudimos enviar tus datos. Inténtalo de nuevo.',
    welcome: '¡Bienvenido a HollyAI! 🎉', submit: 'Empezar',
  };
  const T = pick({ es: T_ES, pt: T_PT, br: T_BR, en: T_EN });
  const TIME = LANG === 'en' ? '11:14 PM' : '23:14';

  // ---------- Holly follows the sections ----------
  const SECTION_ES = {
    top: ['wave', '¡Hola! Soy Holly, la asistente de tu despacho 🦉'],
    soluciones: ['idle', 'Pasa el ratón por cada tarjeta 👆'],
    demo: ['phone', 'Mira cómo atiendo un caso real ▶'],
    precios: ['point', 'Dos planes claros, en pesos colombianos'],
    seguridad: ['think', 'El abogado siempre aprueba antes de enviar ⚖️'],
    empezar: ['wave', 'Solo tu nombre, email y teléfono 👇'],
  };
  const SECTION_PT = {
    top: ['wave', 'Olá! Sou a Holly, a assistente do seu escritório 🦉'],
    soluciones: ['idle', 'Passe o rato por cada cartão 👆'],
    demo: ['phone', 'Veja como atendo um caso real ▶'],
    precios: ['point', 'Dois planos claros, sem surpresas'],
    seguridad: ['think', 'O advogado aprova sempre antes de enviar ⚖️'],
    empezar: ['wave', 'Só o seu nome, email e telefone 👇'],
  };
  const SECTION_BR = {
    top: ['wave', 'Oi! Sou a Holly, a assistente do seu escritório 🦉'],
    soluciones: ['idle', 'Passe o mouse em cada cartão 👆'],
    demo: ['phone', 'Veja como eu atendo um caso real ▶'],
    precios: ['point', 'Dois planos claros, em reais'],
    seguridad: ['think', 'O advogado sempre aprova antes de enviar ⚖️'],
    empezar: ['wave', 'Só seu nome, email e telefone 👇'],
  };
  const SECTION_EN = {
    top: ['wave', "Hi! I'm Holly, your firm's assistant 🦉"],
    soluciones: ['idle', 'Hover over each card 👆'],
    demo: ['phone', 'Watch me handle a real case ▶'],
    precios: ['point', 'Two simple plans, in US dollars'],
    seguridad: ['think', 'A lawyer always approves before anything is sent ⚖️'],
    empezar: ['wave', 'Just your name, email and phone 👇'],
  };
  SECTION_PT.precios = ['point', 'Dois planos claros, em euros'];
  const SECTION = pick({ es: SECTION_ES, pt: SECTION_PT, br: SECTION_BR, en: SECTION_EN });
  let lastSec = '';
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      const id = en.target.id, s = SECTION[id];
      if (!s || id === lastSec) return;
      lastSec = id; window.Owl && Owl.base(s[0], s[1]);
    });
  }, { rootMargin: '-45% 0px -45% 0px' });
  ['top', 'soluciones', 'demo', 'precios', 'seguridad', 'empezar'].forEach(id => { const el = document.getElementById(id); el && io.observe(el); });
  setTimeout(() => window.Owl && Owl.say(SECTION.top[1], 5000), 700);

  // ---------- Demo: the 7-step flow ----------
  const screen = $('#screen'), steps = $$('#steps li');
  const SCENES_ES = [
    { t: 'WhatsApp · Despacho', s: 'Nuevo mensaje', pose: 'phone', items: [
      ['in', 'Hola, buenas noches. Me despidieron de la empresa y no me han pagado la liquidación. ¿Ustedes llevan esos casos?'] ] },
    { t: 'WhatsApp · Despacho', s: 'Holly respondiendo · 23:14', pose: 'wave', items: [
      ['in', 'Hola, buenas noches. Me despidieron de la empresa y no me han pagado la liquidación. ¿Ustedes llevan esos casos?'],
      ['out', 'Hola, soy Holly, la asistente del despacho 🦉. Siento lo que pasó. Para orientarte: ¿cuál es tu nombre y en qué fecha terminó el contrato?'],
      ['in', 'Carlos Rojas. Terminó el 3 de noviembre, llevaba 4 años.'] ] },
    { t: 'Panel del despacho', s: 'Calificación automática', pose: 'think', items: [
      ['panel', `<h4>Consulta nueva · <span class="pill">Laboral</span></h4><dl>
        <dt>Cliente</dt><dd>Carlos Rojas</dd><dt>Asunto</dt><dd>Despido sin pago de liquidación</dd>
        <dt>Antigüedad</dt><dd>4 años</dd><dt>¿Lo atendemos?</dt><dd><span class="pill ok">Sí · área laboral</span></dd>
        <dt>Urgencia</dt><dd><span class="pill warn">Revisar plazo de reclamación</span></dd></dl>`] ] },
    { t: 'WhatsApp · Despacho', s: 'Holly en línea', pose: 'point', items: [
      ['out', 'Es un caso que atendemos, Carlos. La abogada Laura Gómez puede verte:\n📅 Jueves 10:00\n📅 Viernes 16:00\n¿Cuál prefieres?'],
      ['in', 'El jueves a las 10.'],
      ['out', '¡Hecho! Cita confirmada el jueves a las 10:00. Te enviaré un recordatorio el día anterior ✅'] ] },
    { t: 'WhatsApp · Despacho', s: 'Holly en línea', pose: 'phone', items: [
      ['out', 'Para que la abogada llegue preparada, sube aquí tu contrato, la carta de despido y tus últimas nóminas 🔒\nholly.link/doc/7Kx2'],
      ['in', '📎 contrato.pdf  📎 carta_despido.jpg  📎 nominas.pdf'],
      ['out', 'Recibidos, gracias. Nos vemos el jueves.'] ] },
    { t: 'Resumen para la abogada', s: 'Preparado por Holly · borrador', pose: 'think', items: [
      ['panel', `<h4>Resumen preliminar · Carlos Rojas</h4><dl>
        <dt>Contrato</dt><dd>Indefinido desde 01/10/2022</dd><dt>Salario</dt><dd>COP 2.600.000 / mes</dd>
        <dt>Terminación</dt><dd>03/11 · sin justa causa alegada</dd><dt>Pendiente</dt><dd>Liquidación, vacaciones, prima</dd>
        <dt>Docs</dt><dd>3 archivos · cláusula 7 (preaviso) marcada</dd></dl>
        <p class="muted small" style="margin:8px 0 0">Borrador para revisión. No se envía al cliente sin aprobación.</p>`] ] },
    { t: 'Aviso a la abogada', s: 'Antes de la reunión', pose: 'cheer', items: [
      ['panel', `<h4>🔔 Jueves 10:00 · Carlos Rojas (laboral)</h4>
        <p style="margin:0 0 6px">Consulta, 3 documentos y resumen listos en el expediente.</p>
        <p style="margin:0"><span class="pill ok">Preparada</span> <span class="pill warn">Plazo: revisar caducidad</span></p>`],
      ['out', 'De un mensaje a las 23:14 a una consulta preparada, sin que nadie del despacho moviera un dedo. 🦉'] ] },
  ];
  const SCENES_PT = [
    { t: 'WhatsApp · Escritório', s: 'Nova mensagem', pose: 'phone', items: [
      ['in', 'Boa noite. Fui despedido da empresa e não me pagaram o que me devem. Vocês tratam destes casos?'] ] },
    { t: 'WhatsApp · Escritório', s: 'Holly a responder · 23:14', pose: 'wave', items: [
      ['in', 'Boa noite. Fui despedido da empresa e não me pagaram o que me devem. Vocês tratam destes casos?'],
      ['out', 'Boa noite, sou a Holly, a assistente do escritório 🦉. Lamento o que aconteceu. Para o orientar: qual é o seu nome e em que data terminou o contrato?'],
      ['in', 'Carlos Rocha. Terminou a 3 de novembro, trabalhei lá 4 anos.'] ] },
    { t: 'Painel do escritório', s: 'Qualificação automática', pose: 'think', items: [
      ['panel', `<h4>Nova consulta · <span class="pill">Laboral</span></h4><dl>
        <dt>Cliente</dt><dd>Carlos Rocha</dd><dt>Assunto</dt><dd>Despedimento sem pagamento dos créditos</dd>
        <dt>Antiguidade</dt><dd>4 anos</dd><dt>Atendemos?</dt><dd><span class="pill ok">Sim · área laboral</span></dd>
        <dt>Urgência</dt><dd><span class="pill warn">Verificar prazo de reclamação</span></dd></dl>`] ] },
    { t: 'WhatsApp · Escritório', s: 'Holly online', pose: 'point', items: [
      ['out', 'É um caso que tratamos, Carlos. A advogada Laura Gomes pode recebê-lo:\n📅 Quinta 10:00\n📅 Sexta 16:00\nQual prefere?'],
      ['in', 'Quinta às 10.'],
      ['out', 'Feito! Reunião confirmada na quinta às 10:00. Envio-lhe um lembrete no dia anterior ✅'] ] },
    { t: 'WhatsApp · Escritório', s: 'Holly online', pose: 'phone', items: [
      ['out', 'Para a advogada chegar preparada, carregue aqui o contrato, a carta de despedimento e os últimos recibos de vencimento 🔒\nholly.link/doc/7Kx2'],
      ['in', '📎 contrato.pdf  📎 carta_despedimento.jpg  📎 recibos.pdf'],
      ['out', 'Recebido, obrigada. Até quinta.'] ] },
    { t: 'Resumo para a advogada', s: 'Preparado pela Holly · rascunho', pose: 'think', items: [
      ['panel', `<h4>Resumo preliminar · Carlos Rocha</h4><dl>
        <dt>Contrato</dt><dd>Sem termo desde 01/10/2022</dd><dt>Função</dt><dd>Técnico comercial</dd>
        <dt>Cessação</dt><dd>03/11 · sem justa causa invocada</dd><dt>Em dívida</dt><dd>Compensação, férias, subsídios</dd>
        <dt>Docs</dt><dd>3 ficheiros · cláusula 7 (aviso prévio) assinalada</dd></dl>
        <p class="muted small" style="margin:8px 0 0">Rascunho para revisão. Nada é enviado ao cliente sem aprovação.</p>`] ] },
    { t: 'Aviso à advogada', s: 'Antes da reunião', pose: 'cheer', items: [
      ['panel', `<h4>🔔 Quinta 10:00 · Carlos Rocha (laboral)</h4>
        <p style="margin:0 0 6px">Consulta, 3 documentos e resumo prontos no processo.</p>
        <p style="margin:0"><span class="pill ok">Preparada</span> <span class="pill warn">Prazo: verificar caducidade</span></p>`],
      ['out', 'De uma mensagem às 23:14 a uma consulta preparada, sem ninguém do escritório mexer um dedo. 🦉'] ] },
  ];
  const SCENES_BR = [
    { t: 'WhatsApp · Escritório', s: 'Nova mensagem', pose: 'phone', items: [
      ['in', 'Boa noite. Fui demitido da empresa e não pagaram minha rescisão. Vocês atendem esse tipo de caso?'] ] },
    { t: 'WhatsApp · Escritório', s: 'Holly digitando · 23:14', pose: 'wave', items: [
      ['in', 'Boa noite. Fui demitido da empresa e não pagaram minha rescisão. Vocês atendem esse tipo de caso?'],
      ['out', 'Boa noite, sou a Holly, assistente do escritório 🦉. Sinto muito pelo que aconteceu. Para te orientar: qual é o seu nome e em que data terminou o contrato?'],
      ['in', 'Carlos Rocha. Terminou dia 3 de novembro, trabalhei lá 4 anos.'] ] },
    { t: 'Painel do escritório', s: 'Qualificação automática', pose: 'think', items: [
      ['panel', `<h4>Nova consulta · <span class="pill">Trabalhista</span></h4><dl>
        <dt>Cliente</dt><dd>Carlos Rocha</dd><dt>Assunto</dt><dd>Demissão sem pagamento da rescisão</dd>
        <dt>Tempo de casa</dt><dd>4 anos</dd><dt>Atendemos?</dt><dd><span class="pill ok">Sim · área trabalhista</span></dd>
        <dt>Urgência</dt><dd><span class="pill warn">Verificar prazo prescricional</span></dd></dl>`] ] },
    { t: 'WhatsApp · Escritório', s: 'Holly online', pose: 'point', items: [
      ['out', 'É um caso que atendemos, Carlos. A Dra. Laura Gomes pode te receber:\n📅 Quinta 10:00\n📅 Sexta 16:00\nQual você prefere?'],
      ['in', 'Quinta às 10.'],
      ['out', 'Pronto! Reunião confirmada na quinta às 10:00. Te mando um lembrete no dia anterior ✅'] ] },
    { t: 'WhatsApp · Escritório', s: 'Holly online', pose: 'phone', items: [
      ['out', 'Para a advogada chegar preparada, envie aqui sua carteira de trabalho, a carta de demissão e os últimos holerites 🔒\nholly.link/doc/7Kx2'],
      ['in', '📎 ctps.pdf  📎 carta_demissao.jpg  📎 holerites.pdf'],
      ['out', 'Recebido, obrigada. Até quinta!'] ] },
    { t: 'Resumo para a advogada', s: 'Preparado pela Holly · rascunho', pose: 'think', items: [
      ['panel', `<h4>Resumo preliminar · Carlos Rocha</h4><dl>
        <dt>Contrato</dt><dd>CLT desde 01/10/2022</dd><dt>Salário</dt><dd>R$ 3.200 / mês</dd>
        <dt>Desligamento</dt><dd>03/11 · sem justa causa</dd><dt>Pendente</dt><dd>Verbas rescisórias, férias, 13º, FGTS + 40%</dd>
        <dt>Docs</dt><dd>3 arquivos · cláusula 7 (aviso prévio) destacada</dd></dl>
        <p class="muted small" style="margin:8px 0 0">Rascunho para revisão. Nada é enviado ao cliente sem aprovação.</p>`] ] },
    { t: 'Aviso à advogada', s: 'Antes da reunião', pose: 'cheer', items: [
      ['panel', `<h4>🔔 Quinta 10:00 · Carlos Rocha (trabalhista)</h4>
        <p style="margin:0 0 6px">Consulta, 3 documentos e resumo prontos no processo.</p>
        <p style="margin:0"><span class="pill ok">Preparada</span> <span class="pill warn">Prazo: verificar prescrição</span></p>`],
      ['out', 'De uma mensagem às 23:14 a uma consulta preparada, sem ninguém do escritório mexer um dedo. 🦉'] ] },
  ];
  const SCENES_EN = [
    { t: 'WhatsApp · Law firm', s: 'New message', pose: 'phone', items: [
      ['in', "Hi, good evening. I was fired and my employer hasn't paid my final wages. Do you handle cases like this?"] ] },
    { t: 'WhatsApp · Law firm', s: 'Holly typing · 11:14 pm', pose: 'wave', items: [
      ['in', "Hi, good evening. I was fired and my employer hasn't paid my final wages. Do you handle cases like this?"],
      ['out', "Good evening, I'm Holly, the firm's assistant 🦉. I'm sorry this happened. To point you in the right direction: what's your name, and when did your job end?"],
      ['in', 'Carlos Rivera. It ended on November 3rd, I worked there 4 years.'] ] },
    { t: 'Firm dashboard', s: 'Automatic intake', pose: 'think', items: [
      ['panel', `<h4>New inquiry · <span class="pill">Employment</span></h4><dl>
        <dt>Client</dt><dd>Carlos Rivera</dd><dt>Matter</dt><dd>Termination, unpaid final wages</dd>
        <dt>Tenure</dt><dd>4 years</dd><dt>Do we take it?</dt><dd><span class="pill ok">Yes · employment law</span></dd>
        <dt>Urgency</dt><dd><span class="pill warn">Check filing deadline</span></dd></dl>`] ] },
    { t: 'WhatsApp · Law firm', s: 'Holly online', pose: 'point', items: [
      ['out', "We handle this kind of case, Carlos. Attorney Laura Gomez can see you:\n📅 Thursday 10:00 am\n📅 Friday 4:00 pm\nWhich works best?"],
      ['in', 'Thursday at 10.'],
      ['out', "Done! You're booked for Thursday at 10:00 am. I'll send you a reminder the day before ✅"] ] },
    { t: 'WhatsApp · Law firm', s: 'Holly online', pose: 'phone', items: [
      ['out', 'So your attorney arrives prepared, please upload your employment contract, termination letter and latest pay stubs here 🔒\nholly.link/doc/7Kx2'],
      ['in', '📎 contract.pdf  📎 termination_letter.jpg  📎 paystubs.pdf'],
      ['out', 'Got them, thank you. See you Thursday!'] ] },
    { t: 'Summary for the attorney', s: 'Prepared by Holly · draft', pose: 'think', items: [
      ['panel', `<h4>Preliminary summary · Carlos Rivera</h4><dl>
        <dt>Employment</dt><dd>Full-time since 10/01/2022</dd><dt>Pay</dt><dd>$4,200 / month</dd>
        <dt>Termination</dt><dd>11/03 · no cause given</dd><dt>Owed</dt><dd>Final wages, accrued PTO, overtime</dd>
        <dt>Docs</dt><dd>3 files · section 7 (notice) flagged</dd></dl>
        <p class="muted small" style="margin:8px 0 0">Draft for review. Nothing goes to the client without approval.</p>`] ] },
    { t: 'Attorney alert', s: 'Before the meeting', pose: 'cheer', items: [
      ['panel', `<h4>🔔 Thursday 10:00 am · Carlos Rivera (employment)</h4>
        <p style="margin:0 0 6px">Inquiry, 3 documents and summary ready in the matter file.</p>
        <p style="margin:0"><span class="pill ok">Prepared</span> <span class="pill warn">Deadline: check limitations</span></p>`],
      ['out', 'From a message at 11:14 pm to a prepared consultation, without anyone at the firm lifting a finger. 🦉'] ] },
  ];
  const SCENES = pick({ es: SCENES_ES, pt: SCENES_PT, br: SCENES_BR, en: SCENES_EN });
  let playing = false, playTimer, typingTimer;

  function render(i, animate) {
    const sc = SCENES[i];
    steps.forEach((li, k) => { li.classList.toggle('on', k === i); li.classList.toggle('done', k < i); });
    $('#screen-title').textContent = sc.t; $('#screen-sub').textContent = sc.s;
    $('.demo-screen').classList.toggle('wa', sc.t.startsWith('WhatsApp'));
    window.Owl && Owl.flash(sc.pose, 'lean', 1600);
    clearTimeout(typingTimer);
    screen.innerHTML = '';
    const items = sc.items.slice();
    const add = it => {
      const el = document.createElement(it[0] === 'panel' ? 'div' : 'p');
      el.className = it[0] === 'panel' ? 'panel' : 'm ' + it[0];
      if (it[0] === 'panel') el.innerHTML = it[1];
      else {
        el.textContent = it[1];
        const meta = document.createElement('span'); meta.className = 'meta';
        meta.textContent = TIME; if (it[0] === 'out') meta.insertAdjacentHTML('beforeend', ' <i class="ticks2">✓✓</i>');
        el.appendChild(meta);
      }
      screen.appendChild(el);
    };
    if (!animate || reduce) { items.forEach(add); return; }
    (function next() {
      const it = items.shift(); if (!it) return;
      if (it[0] === 'out') {
        const t = document.createElement('div'); t.className = 'typing'; t.innerHTML = '<i></i><i></i><i></i>'; screen.appendChild(t);
        typingTimer = setTimeout(() => { t.remove(); add(it); typingTimer = setTimeout(next, 500); }, 800);
      } else { add(it); typingTimer = setTimeout(next, 700); }
    })();
  }
  function stop() { playing = false; clearTimeout(playTimer); $('#play').textContent = T.play; }
  steps.forEach((li, i) => li.addEventListener('click', () => { stop(); render(i, true); }));
  $('#play').addEventListener('click', () => {
    if (playing) return stop();
    playing = true; $('#play').textContent = T.pause;
    let i = 0;
    (function go() {
      if (!playing) return;
      render(i, true);
      i++;
      if (i < SCENES.length) playTimer = setTimeout(go, 3800);
      else playTimer = setTimeout(() => { stop(); window.Owl && Owl.celebrate(T.wantIt); }, 3000);
    })();
  });
  render(0, false);
  // auto-play once when the demo first scrolls into view
  const demoIo = new IntersectionObserver(es => { if (es[0].isIntersecting) { demoIo.disconnect(); if (!reduce) $('#play').click(); } }, { threshold: 0.4 });
  demoIo.observe($('#demo'));

  // ---------- Start form ----------
  const form = $('#start-form');
  let plan = '';
  const interests = new Set();
  function setPlan(p) {
    plan = p;
    $$('#plan-chips .chip').forEach(c => c.setAttribute('aria-pressed', String(c.dataset.plan === p)));
  }
  $$('#plan-chips .chip').forEach(c => c.addEventListener('click', () => setPlan(plan === c.dataset.plan ? '' : c.dataset.plan)));
  $$('#int-chips .chip').forEach(c => c.addEventListener('click', () => {
    const k = c.dataset.int; interests.has(k) ? interests.delete(k) : interests.add(k);
    c.setAttribute('aria-pressed', String(interests.has(k)));
  }));
  $$('[data-pick]').forEach(a => a.addEventListener('click', () => setPlan(a.dataset.pick)));
  // also accept ?plan=redes in the link
  const qp = new URLSearchParams(location.search).get('plan'); if (['inicial', 'redes'].includes(qp)) setPlan(qp);

  const err = $('#form-err');
  function bad(el, msg) { el.setAttribute('aria-invalid', 'true'); el.focus(); err.textContent = msg; window.Owl && Owl.flash('shock', 'shake', 1000); return false; }
  function validate() {
    $$('#start-form [aria-invalid]').forEach(e => e.removeAttribute('aria-invalid'));
    const n = $('#f-name'), e = $('#f-email'), p = $('#f-phone');
    if (n.value.trim().length < 2) return bad(n, T.name);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.value.trim())) return bad(e, T.email);
    const d = p.value.replace(/\D/g, '');
    if (d.length < 7 || d.length > 15) return bad(p, T.phone);
    if (!$('#f-ok').checked) return bad($('#f-ok'), T.consent);
    err.textContent = ''; return true;
  }
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    if (!validate()) return;
    const btn = $('#submit'); btn.disabled = true; btn.textContent = T.sending;
    window.Owl && Owl.base('think');
    const data = {
      name: $('#f-name').value, email: $('#f-email').value, phone: $('#f-phone').value,
      firm: $('#f-firm').value, size: $('#f-size').value, plan, interests: [...interests],
      msg: $('#f-msg').value, website: form.website.value, page: location.href, lang: LANG,
    };
    try {
      const r = await fetch('/api/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.error || T.fail);
      $('#form-body').hidden = true; $('#form-done').hidden = false;
      $('#done-name').textContent = data.name.trim().split(/\s+/)[0];
      window.Owl && (Owl.base('cheer'), Owl.celebrate(T.welcome));
      try { localStorage.setItem('ley-started', '1'); } catch (_) {}
    } catch (e) {
      err.textContent = e.message; window.Owl && Owl.flash('shock', 'shake', 1000);
      btn.disabled = false; btn.textContent = T.submit;
    }
  });
})();

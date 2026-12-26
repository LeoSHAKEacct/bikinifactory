// HollyAI firm platform (/app): sign up / log in, then set up the team, who receives which cases,
// what counts as a hot case, routine tasks, and a simulator to test the rules. Talks to /api/account.
(function () {
  // ---------- language: ?lang=, then last choice, then the browser ----------
  const LANGS = ['es', 'en', 'pt', 'br'];
  const store = { get: k => { try { return localStorage.getItem(k); } catch (_) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} } };
  const qs = new URLSearchParams(location.search).get('lang');
  const nav = (navigator.language || 'es').toLowerCase();
  let LANG = LANGS.includes(qs) ? qs : LANGS.includes(store.get('hl_lang')) ? store.get('hl_lang')
    : nav === 'pt-br' ? 'br' : nav.startsWith('pt') ? 'pt' : nav.startsWith('en') ? 'en' : 'es';
  store.set('hl_lang', LANG);

  const ES = {
    statusOn: 'WhatsApp de Holly conectado',
    planTab: 'Plan y pago', trialBadge: 'Prueba gratis · quedan {n} días', expiredBadge: 'Tu prueba terminó', paidBadge: 'Plan activo hasta {d}',
    planH: 'Tu <i>plan</i>', planTrial: 'Tienes {n} días de prueba gratis. No se cobra nada hasta que elijas un plan y pagues.',
    planExpired: 'Tu prueba gratuita de 15 días terminó. Elige un plan para que Holly siga atendiendo a tus clientes y avisando a tu equipo.',
    planPaid: 'Tu plan está activo hasta el {d}. Para renovarlo o cambiarlo, elige un plan.', planKeep: 'Tu configuración está guardada y vuelve a funcionar en cuanto pagues.',
    plans: { esencial: ['Esencial', 'COP 200.000', 'Recepción por WhatsApp, clasificación, citas y recordatorios.'], inicial: ['Inicial', 'COP 300.000', 'Todo lo Esencial + casos prioritarios y reparto a tu equipo.'], redes: ['Redes Sociales', 'COP 1.000.000', 'Todo lo Inicial + gestión de redes y captación de clientes.'] },
    per: '/ mes', payBtn: 'Pagar', salesBtn: 'Activar', salesMsg: 'Hola, quiero activar el plan {p} para {f}.', locale: 'es-CO',
    manage: 'Gestionar suscripción', opening: 'Abriendo el pago…', activated: '¡Pago recibido! Tu plan está activo.', payPending: 'Aún no vemos el pago. Si ya pagaste, recarga en un minuto.', payFree: 'Pago seguro con Stripe. Los días de prueba que te quedan no se cobran; puedes cancelar cuando quieras.', payFreeMp: 'Pago seguro con Mercado Pago (tarjeta débito o crédito). Los días de prueba que te quedan no se cobran; puedes cancelar cuando quieras desde tu cuenta de Mercado Pago.',
    phoneHint: 'con código de país', waH: 'Pruébalo en tu WhatsApp', waSteps: ['Añade tu WhatsApp (con código de país) en «Equipo» y guarda.', 'Escribe «prueba» al número de Holly.', 'Recibirás un caso prioritario con botones: tómalo o pásalo a un colega de tu equipo.'], waBtn: 'Abrir WhatsApp', waTry: 'prueba', waOff: 'El número de Holly se está conectando. Te avisaremos cuando puedas probarlo.', waMate: 'Para pasar casos a un colega, esa persona debe haber escrito antes a Holly (regla de WhatsApp de 24 h).',
    htmlLang: 'es', brand: 'Ley', site: '/', title: 'HollyAI · Panel de tu firma',
    authH: 'Configura a Holly <i>para tu firma.</i>',
    authP: 'Crea tu cuenta y decide, sin llamar a nadie, qué casos llegan a quién y qué hace Holly por tu equipo.',
    authSteps: ['Añade a tu equipo y sus áreas', 'Define quién recibe cada tipo de caso', 'Elige qué es un caso prioritario', 'Activa las tareas rutinarias que quieras delegar'],
    tabReg: 'Crear cuenta', tabLogin: 'Entrar', name: 'Tu nombre', firm: 'Firma o empresa', email: 'Email', phone: 'WhatsApp', pass: 'Contraseña',
    passHint: 'mínimo 8 caracteres', reg: 'Crear cuenta', login: 'Entrar', forgot: '¿Olvidaste tu contraseña?', forgotH: 'Crea una contraseña nueva', forgotP: 'Escribe el email de tu cuenta y te enviaremos un enlace para crear una contraseña nueva.', forgotBtn: 'Enviar enlace', forgotWa: 'Escribir por WhatsApp', forgotWaMsg: 'Hola, olvidé la contraseña de mi cuenta HollyAI ({e}).', back: 'Volver a entrar', resetH: 'Elige tu contraseña nueva', resetBtn: 'Guardar y entrar', newPass: 'Contraseña nueva',
    terms: 'Al crear la cuenta aceptas los {t} y la {p}.', termsL: ['Términos del servicio', 'https://ley.hollyai.app/terminos'], privL: ['Política de privacidad', 'https://ley.hollyai.app/privacidad'],
    logout: 'Salir', save: 'Guardar cambios', saved: 'Todo guardado', saving: 'Guardando…', dirty: 'Tienes cambios sin guardar', leave: 'Tienes cambios sin guardar.',
    profile: 'Mi perfil', profileH: 'Mi <i>perfil</i>', meH: 'Tus datos', firmH: 'Tu firma', passH: 'Cambiar contraseña', curPass: 'Contraseña actual', saveProfile: 'Guardar', profileOk: 'Guardado', passOk: 'Contraseña cambiada',
    roleOwner: 'Titular de la cuenta', roleMember: 'Miembro del equipo', ownerL: 'Titular', loginsH: 'Personas con acceso al panel', loginsP: 'Invita a tu equipo desde «Equipo»: cada persona necesita su email en su ficha. No ven pagos ni pueden cambiar la configuración.',
    accessL: 'Acceso al panel', invite: 'Invitar al panel', invited: 'Invitación enviada', resend: 'Reenviar', revoke: 'Quitar acceso', hasAccess: 'Puede entrar al panel', needEmail: 'Añade su email para invitarle al panel.', saveFirst: 'Guarda los cambios antes de invitar.',
    inviteSent: 'Le enviamos la invitación a {e}.', inviteLink: 'No pudimos enviar el email. Copia este enlace y envíaselo:', confirmRevoke: '¿Quitar el acceso de {e} al panel?',
    readOnly: 'Solo {o}, titular de la cuenta, puede cambiar esta configuración.', memberExpired: 'La prueba gratuita de tu firma terminó. Pide a {o} que active un plan.',
    inviteH: 'Crea tu contraseña', inviteBtn: 'Crear contraseña y entrar',
    mHomeP: 'Formas parte del equipo de {f}. Holly te envía a tu WhatsApp los casos nuevos de tus áreas.', myAreas: 'Tus áreas', myMax: 'Casos nuevos al día', myWa: 'Tu WhatsApp', noAreas: 'Aún sin áreas', mGo: { routing: 'Ver reparto de casos', test: 'Probar reglas', profile: 'Completar mi perfil' },
    homeH: 'Hola, {n}. <i>Te damos la bienvenida.</i>', homeP: 'Holly atiende el WhatsApp de tu firma, entiende cada caso y se lo pasa al abogado indicado. Déjala lista en unos minutos:',
    steps: { team: ['Añade a tu equipo', 'Quién trabaja contigo, su WhatsApp y qué áreas atiende cada persona.', 'Ir a Equipo'], routing: ['Decide quién recibe cada caso', 'Por área: en rotación, a quien tenga menos carga o siempre a la misma persona.', 'Configurar reparto'], hot: ['Define tus casos prioritarios', 'Plazos que vencen, personas detenidas, cuantías altas… Holly te avisa al momento.', 'Revisar'], test: ['Pruébalo', 'Escribe un caso de ejemplo y mira a quién se lo enviaría Holly.', 'Probar ahora'], plan: ['Activa tu plan', 'Tienes {n} días gratis. Actívalo cuando quieras seguir con Holly.', 'Ver planes'] },
    stepDone: 'Listo', progress: '{d} de {t} pasos', allDone: 'Todo listo. Holly ya sabe cómo trabaja tu firma.', sumTeam: 'Personas en el equipo', sumAreas: 'Áreas con abogado', sumTrial: 'Días de prueba', sumPlan: 'Plan',
    tabs: { home: 'Inicio', team: 'Equipo', routing: 'Reparto de casos', hot: 'Casos prioritarios', autos: 'Tareas automáticas', test: 'Probar reglas', plan: 'Plan y pago' },
    statusH: 'WhatsApp por conectar', statusP: 'Tu configuración queda guardada. El equipo de HollyAI conecta el número de tu firma y activa estas reglas.',
    areas: { laboral: 'Laboral', familia: 'Familia', penal: 'Penal', civil: 'Civil', comercial: 'Comercial', fiscal: 'Tributario', inmobiliario: 'Inmobiliario', administrativo: 'Administrativo', migratorio: 'Migratorio', consumo: 'Consumidor' },
    roles: { socio: 'Socio/a', abogado: 'Abogado/a', asistente: 'Asistente' },
    teamH: 'Tu <i>equipo</i>', teamP: 'Cada persona recibe en su WhatsApp los casos que le tocan. Indica sus áreas y cuántos casos nuevos puede atender al día.',
    firmName: 'Nombre de la firma', firmWa: 'WhatsApp general de la firma', mName: 'Nombre', mPhone: 'WhatsApp', mEmail: 'Email', optional: 'opcional',
    mRole: 'Rol', mAreas: 'Áreas que atiende', mMax: 'Casos nuevos al día', mActive: 'Disponible para recibir casos', remove: 'Quitar', add: '+ Añadir persona',
    confirmRemove: '¿Quitar a {n} del equipo?', newMember: 'Nueva persona',
    routeH: '¿Quién recibe <i>cada caso?</i>', routeP: 'Cuando un caso llega al WhatsApp general, Holly lo clasifica por área y lo envía según estas reglas.',
    colArea: 'Área', colMode: 'Cómo se reparte', colWho: 'Persona', colCc: 'Con copia a',
    modes: { rotacion: 'Rotación entre el área', carga: 'A quien tenga menos carga', fijo: 'Siempre a una persona', no: 'No atendemos esta área' },
    nobody: 'Nadie del equipo tiene esta área', inArea: 'del área', pick: 'Elige…', none: '—', fallbackL: 'Si no hay regla o nadie está disponible, el caso va a',
    noArea: 'Holly lo explica con amabilidad al cliente y no lo agenda.',
    hotH: '¿Qué es un caso <i>prioritario</i> para ti?', hotP: 'Si un caso cumple alguna condición, Holly envía el resumen al WhatsApp del abogado al momento, con botones para tomarlo o pasarlo a un colega.',
    hot: { plazo: ['Vence un plazo pronto', 'Prescripción, caducidad o término procesal en los próximos {n} días.'], detencion: ['Persona detenida o audiencia penal próxima', 'Capturas, audiencias de control o citaciones urgentes.'], medidas: ['Medida urgente', 'Desalojo, embargo, tutela, orden de alejamiento o similar.'], monto: ['Cuantía alta', 'El caso es de {n} o más.'], cliente: ['Es cliente actual', 'Quien escribe ya es cliente de la firma.'], palabras: ['Palabras clave', 'El mensaje contiene alguna de estas palabras (separadas por comas):'] },
    days: 'días', currency: 'COP', kwPh: 'urgente, mañana, audiencia',
    notifyH: '¿A quién avisamos?', notify: { asignado: 'Solo al abogado asignado', socios: 'Al asignado y a los socios', todos: 'Al asignado y a todo el equipo del área' },
    quietH: 'Horario de descanso', quietP: 'Fuera de horario, Holly guarda los avisos y los envía a primera hora.', quietOn: 'Usar horario de descanso', from: 'Desde', to: 'Hasta', quietUrgent: 'Los casos prioritarios sí se avisan de inmediato',
    autosH: 'Tareas rutinarias <i>que Holly hace por ti</i>', autosP: 'Activa lo que quieras delegar. Cada tarea se hace por WhatsApp, con el tono de tu firma.',
    autos: {
      agenda: ['Agenda del día', 'Cada mañana, cada abogado recibe sus citas, casos nuevos y plazos del día.'],
      recordatorios: ['Recordatorios de cita', 'Holly recuerda la cita al cliente 24 h y 2 h antes, y la reagenda si no puede venir.'],
      documentos: ['Recolección de documentos', 'Pide al cliente los documentos de cada tipo de caso y le recuerda lo que falta.'],
      plazos: ['Vigilancia de plazos y audiencias', 'Avisa al abogado responsable 7, 3 y 1 día antes de cada vencimiento.'],
      estado: ['“¿Cómo va mi caso?”', 'Responde al cliente con la última actualización que dejó el abogado, sin interrumpirlo.'],
      seguimiento: ['Seguimiento de consultas', 'Escribe a los 3 días a quien consultó y no contrató, para retomar la conversación.'],
      cobros: ['Recordatorios de honorarios', 'Recuerda con tacto las cuotas pendientes y envía los datos de pago.'],
      conflictos: ['Conflicto de intereses', 'Antes de agendar, compara la contraparte con tus clientes y avisa si hay coincidencia.'],
      resenas: ['Reseñas al cerrar el caso', 'Pide una reseña en Google al cliente satisfecho cuando el caso termina.'],
    },
    digest: 'Hora del resumen diario', autosNote: 'Al activar una tarea guardas tu preferencia. El equipo de HollyAI la configura con los datos de tu firma (plantillas, calendario, cuentas de pago).',
    testH: 'Prueba <i>tus reglas</i>', testP: 'Simula un caso nuevo y mira a quién le llegaría y si sería prioritario. Usa los cambios aún sin guardar.',
    tClient: 'Cliente', tClientV: 'Carlos Rojas', tArea: 'Área del caso', tMsg: 'Mensaje del cliente', tMsgV: 'Hola, me despidieron sin pagarme la liquidación. Trabajé 4 años.',
    tTime: 'Hora de llegada', tFacts: 'Lo que Holly detectó', tFlags: { plazo: 'Plazo cercano', detencion: 'Persona detenida', medidas: 'Medida urgente', monto: 'Cuantía alta', cliente: 'Ya es cliente' },
    tRun: 'Simular caso', tEmpty: 'Completa el caso y pulsa “Simular caso”.',
    rWho: 'Lo recibe', rWhy: 'Por qué', rHot: 'Prioritario', rAlert: 'Avisos por WhatsApp', rWhen: 'Cuándo', yes: 'Sí', no: 'No',
    why: { fijo: 'Persona fija para {a}', rotacion: 'Rotación entre {a}', carga: 'Menor carga en {a}', fallback: 'Nadie disponible en {a}: va al responsable general', noRule: 'Sin regla para {a}: va al responsable general', no: 'La firma no atiende {a}' },
    now: 'Ahora mismo', later: 'Horario de descanso: se avisará a las {t}', nowQuiet: 'Ahora, aunque sea horario de descanso (prioritario)',
    waNew: '📥 Caso nuevo · {a}', waHot: '🔥 Caso prioritario · {a}', waBtns: ['✅ Lo tomo', '↪️ Pasar a un colega', '📄 Ver resumen'], waTo: 'WhatsApp de {n}',
    reasons: { plazo: 'plazo cercano', detencion: 'persona detenida', medidas: 'medida urgente', monto: 'cuantía alta', cliente: 'cliente actual', palabras: 'palabra clave «{k}»' },
    errNet: 'No hay conexión. Inténtalo de nuevo.', errName: 'Falta el nombre de alguna persona del equipo.',
  };
  const EN = Object.assign({}, ES, {
    statusOn: 'Holly’s WhatsApp is connected',
    planTab: 'Plan & billing', trialBadge: 'Free trial · {n} days left', expiredBadge: 'Your trial has ended', paidBadge: 'Plan active until {d}',
    planH: 'Your <i>plan</i>', planTrial: 'You have {n} days of free trial left. Nothing is charged until you choose a plan and pay.',
    planExpired: 'Your 15-day free trial has ended. Choose a plan so Holly keeps answering your clients and alerting your team.',
    planPaid: 'Your plan is active until {d}. To renew or change it, choose a plan.', planKeep: 'Your setup is saved and starts working again as soon as you pay.',
    plans: { esencial: ['Essential', '$50', 'WhatsApp intake, case classification, booking and reminders.'], inicial: ['Starter', '$75', 'Everything in Essential + hot-case alerts and routing to your team.'], redes: ['Social Media', '$250', 'Everything in Starter + social media management and client acquisition.'] },
    per: '/ month', payBtn: 'Pay', salesBtn: 'Activate', salesMsg: 'Hi, I want to activate the {p} plan for {f}.', locale: 'en-US',
    manage: 'Manage subscription', opening: 'Opening checkout…', activated: 'Payment received! Your plan is active.', payPending: "We don't see the payment yet. If you paid, reload in a minute.", payFree: 'Secure payment with Stripe. Your remaining trial days are free; cancel anytime.',
    phoneHint: 'with country code', waH: 'Try it on your WhatsApp', waSteps: ['Add your WhatsApp (with country code) under “Team” and save.', 'Text “test” to Holly’s number.', 'You’ll get a hot case with buttons: take it or pass it to someone on your team.'], waBtn: 'Open WhatsApp', waTry: 'test', waOff: 'Holly’s number is being connected. We’ll let you know when you can try it.', waMate: 'To pass cases to a colleague, they must have texted Holly first (WhatsApp’s 24-hour rule).',
    htmlLang: 'en', brand: 'Law', site: 'https://law.hollyai.app/', title: 'HollyAI · Firm dashboard',
    authH: 'Set up Holly <i>for your firm.</i>',
    authP: 'Create your account and decide, without calling anyone, which cases go to whom and what Holly does for your team.',
    authSteps: ['Add your team and their practice areas', 'Choose who receives each type of case', 'Define what a hot case is', 'Turn on the routine tasks you want to hand off'],
    tabReg: 'Create account', tabLogin: 'Log in', name: 'Your name', firm: 'Firm or company', email: 'Email', phone: 'WhatsApp', pass: 'Password',
    passHint: 'at least 8 characters', reg: 'Create account', login: 'Log in', forgot: 'Forgot your password?', forgotH: 'Set a new password', forgotP: 'Enter your account email and we will send you a link to set a new password.', forgotBtn: 'Send link', forgotWa: 'Message us on WhatsApp', forgotWaMsg: 'Hi, I forgot the password for my HollyAI account ({e}).', back: 'Back to log in', resetH: 'Choose your new password', resetBtn: 'Save and log in', newPass: 'New password',
    terms: 'By creating an account you agree to the {t} and the {p}.', termsL: ['Terms of service', 'https://law.hollyai.app/terms'], privL: ['Privacy policy', 'https://law.hollyai.app/privacy'],
    logout: 'Log out', save: 'Save changes', saved: 'All saved', saving: 'Saving…', dirty: 'You have unsaved changes', leave: 'You have unsaved changes.',
    profile: 'My profile', profileH: 'My <i>profile</i>', meH: 'Your details', firmH: 'Your firm', passH: 'Change password', curPass: 'Current password', saveProfile: 'Save', profileOk: 'Saved', passOk: 'Password changed',
    roleOwner: 'Account owner', roleMember: 'Team member', ownerL: 'Owner', loginsH: 'People with dashboard access', loginsP: 'Invite your team from “Team”: each person needs their email on their card. They don’t see billing and can’t change the settings.',
    accessL: 'Dashboard access', invite: 'Invite to dashboard', invited: 'Invitation sent', resend: 'Resend', revoke: 'Remove access', hasAccess: 'Can log in', needEmail: 'Add their email to invite them.', saveFirst: 'Save your changes before inviting.',
    inviteSent: 'We sent the invitation to {e}.', inviteLink: 'We couldn’t send the email. Copy this link and send it to them:', confirmRevoke: 'Remove {e}’s access to the dashboard?',
    readOnly: 'Only {o}, the account owner, can change these settings.', memberExpired: 'Your firm’s free trial has ended. Ask {o} to activate a plan.',
    inviteH: 'Create your password', inviteBtn: 'Create password and log in',
    mHomeP: 'You’re on the {f} team. Holly sends new cases in your practice areas to your WhatsApp.', myAreas: 'Your areas', myMax: 'New cases per day', myWa: 'Your WhatsApp', noAreas: 'No areas yet', mGo: { routing: 'See case routing', test: 'Test rules', profile: 'Complete my profile' },
    homeH: 'Hi, {n}. <i>Welcome to Holly.</i>', homeP: 'Holly answers your firm’s WhatsApp, understands each case and passes it to the right lawyer. Get her ready in a few minutes:',
    steps: { team: ['Add your team', 'Who works with you, their WhatsApp and the practice areas each person handles.', 'Go to Team'], routing: ['Decide who gets each case', 'By practice area: in rotation, to whoever has the lightest load, or always to the same person.', 'Set up routing'], hot: ['Define your hot cases', 'Deadlines, detained clients, high-value matters… Holly alerts you right away.', 'Review'], test: ['Try it', 'Type a sample case and see who Holly would send it to.', 'Try now'], plan: ['Activate your plan', 'You have {n} free days left. Activate whenever you want to keep Holly.', 'See plans'] },
    stepDone: 'Done', progress: '{d} of {t} steps', allDone: 'All set. Holly knows how your firm works.', sumTeam: 'People on the team', sumAreas: 'Areas with a lawyer', sumTrial: 'Trial days left', sumPlan: 'Plan',
    tabs: { home: 'Home', team: 'Team', routing: 'Case routing', hot: 'Hot cases', autos: 'Routine tasks', test: 'Test rules', plan: 'Plan & billing' },
    statusH: 'WhatsApp not connected yet', statusP: 'Your setup is saved. The HollyAI team connects your firm’s number and switches these rules on.',
    areas: { laboral: 'Employment', familia: 'Family', penal: 'Criminal', civil: 'Civil', comercial: 'Business', fiscal: 'Tax', inmobiliario: 'Real estate', administrativo: 'Administrative', migratorio: 'Immigration', consumo: 'Consumer' },
    roles: { socio: 'Partner', abogado: 'Attorney', asistente: 'Assistant' },
    teamH: 'Your <i>team</i>', teamP: 'Each person gets the cases meant for them on their WhatsApp. Set their practice areas and how many new cases they can take per day.',
    firmName: 'Firm name', firmWa: 'Firm’s main WhatsApp', mName: 'Name', mPhone: 'WhatsApp', mEmail: 'Email', optional: 'optional',
    mRole: 'Role', mAreas: 'Practice areas', mMax: 'New cases per day', mActive: 'Available to receive cases', remove: 'Remove', add: '+ Add person',
    confirmRemove: 'Remove {n} from the team?', newMember: 'New person',
    routeH: 'Who receives <i>each case?</i>', routeP: 'When a case reaches the firm’s main WhatsApp, Holly classifies it by practice area and routes it with these rules.',
    colArea: 'Area', colMode: 'How it’s assigned', colWho: 'Person', colCc: 'Copy to',
    modes: { rotacion: 'Rotate within the area', carga: 'Whoever has the fewest cases', fijo: 'Always one person', no: 'We don’t handle this area' },
    nobody: 'Nobody on the team covers this area', inArea: 'in this area', pick: 'Choose…', fallbackL: 'If there’s no rule or nobody is available, the case goes to',
    noArea: 'Holly kindly tells the client and doesn’t book it.',
    hotH: 'What is a <i>hot case</i> for you?', hotP: 'When a case meets any condition, Holly sends the summary to the attorney’s WhatsApp right away, with buttons to take it or pass it to a colleague.',
    hot: { plazo: ['A deadline is close', 'Statute of limitations or court deadline within the next {n} days.'], detencion: ['Someone is in custody or a criminal hearing is close', 'Arrests, arraignments or urgent summons.'], medidas: ['Urgent measure', 'Eviction, asset seizure, restraining order, injunction or similar.'], monto: ['High value', 'The case is worth {n} or more.'], cliente: ['Existing client', 'The person writing is already a client of the firm.'], palabras: ['Keywords', 'The message contains any of these words (comma separated):'] },
    days: 'days', currency: 'USD', kwPh: 'urgent, tomorrow, hearing',
    notifyH: 'Who do we alert?', notify: { asignado: 'Only the assigned attorney', socios: 'The assigned attorney and the partners', todos: 'The assigned attorney and everyone in the area' },
    quietH: 'Quiet hours', quietP: 'Outside working hours, Holly holds alerts and sends them first thing.', quietOn: 'Use quiet hours', from: 'From', to: 'To', quietUrgent: 'Hot cases are still alerted right away',
    autosH: 'Routine tasks <i>Holly does for you</i>', autosP: 'Turn on what you want to hand off. Every task runs over WhatsApp, in your firm’s tone.',
    autos: {
      agenda: ['Daily agenda', 'Every morning, each attorney gets their appointments, new cases and deadlines for the day.'],
      recordatorios: ['Appointment reminders', 'Holly reminds the client 24 h and 2 h before, and reschedules if they can’t make it.'],
      documentos: ['Document collection', 'Asks the client for the documents each case type needs and follows up on what’s missing.'],
      plazos: ['Deadline and hearing watch', 'Alerts the responsible attorney 7, 3 and 1 day before each deadline.'],
      estado: ['“How is my case going?”', 'Answers clients with the attorney’s latest update, without interrupting them.'],
      seguimiento: ['Consultation follow-up', 'Writes after 3 days to people who asked but didn’t hire, to pick the conversation back up.'],
      cobros: ['Fee reminders', 'Tactfully reminds clients of pending installments and sends payment details.'],
      conflictos: ['Conflict check', 'Before booking, compares the opposing party with your clients and flags any match.'],
      resenas: ['Reviews at case close', 'Asks happy clients for a Google review when the case ends.'],
    },
    digest: 'Daily summary time', autosNote: 'Turning a task on saves your preference. The HollyAI team sets it up with your firm’s details (templates, calendar, payment accounts).',
    testH: 'Test <i>your rules</i>', testP: 'Simulate a new case and see who would get it and whether it’s hot. Uses your unsaved changes too.',
    tClient: 'Client', tClientV: 'Carlos Rivera', tArea: 'Practice area', tMsg: 'Client’s message', tMsgV: 'Hi, I was fired and they never paid my final wages. I worked there 4 years.',
    tTime: 'Arrival time', tFacts: 'What Holly detected', tFlags: { plazo: 'Close deadline', detencion: 'Person in custody', medidas: 'Urgent measure', monto: 'High value', cliente: 'Existing client' },
    tRun: 'Simulate case', tEmpty: 'Fill in the case and press “Simulate case”.',
    rWho: 'Goes to', rWhy: 'Why', rHot: 'Hot case', rAlert: 'WhatsApp alerts', rWhen: 'When', yes: 'Yes', no: 'No',
    why: { fijo: 'Fixed person for {a}', rotacion: 'Rotation within {a}', carga: 'Fewest cases in {a}', fallback: 'Nobody available in {a}: goes to the default contact', noRule: 'No rule for {a}: goes to the default contact', no: 'The firm doesn’t handle {a}' },
    now: 'Right now', later: 'Quiet hours: alert sent at {t}', nowQuiet: 'Right now, even in quiet hours (hot case)',
    waNew: '📥 New case · {a}', waHot: '🔥 Hot case · {a}', waBtns: ['✅ I’ll take it', '↪️ Pass to a colleague', '📄 View summary'], waTo: '{n}’s WhatsApp',
    reasons: { plazo: 'close deadline', detencion: 'person in custody', medidas: 'urgent measure', monto: 'high value', cliente: 'existing client', palabras: 'keyword “{k}”' },
    errNet: 'No connection. Please try again.', errName: 'Someone on the team is missing a name.',
  });
  const PT = Object.assign({}, ES, {
    statusOn: 'WhatsApp da Holly ligado',
    planTab: 'Plano e pagamento', trialBadge: 'Teste grátis · faltam {n} dias', expiredBadge: 'O seu teste terminou', paidBadge: 'Plano ativo até {d}',
    planH: 'O seu <i>plano</i>', planTrial: 'Tem {n} dias de teste grátis. Não é cobrado nada até escolher um plano e pagar.',
    planExpired: 'O seu teste gratuito de 15 dias terminou. Escolha um plano para a Holly continuar a atender os seus clientes e a avisar a equipa.',
    planPaid: 'O seu plano está ativo até {d}. Para renovar ou mudar, escolha um plano.', planKeep: 'A sua configuração está guardada e volta a funcionar assim que pagar.',
    plans: { esencial: ['Essencial', '45 €', 'Receção por WhatsApp, classificação, marcações e lembretes.'], inicial: ['Inicial', '65 €', 'Tudo do Essencial + casos prioritários e distribuição pela equipa.'], redes: ['Redes Sociais', '220 €', 'Tudo do Inicial + gestão de redes e angariação de clientes.'] },
    per: '/ mês', payBtn: 'Pagar', salesBtn: 'Ativar', salesMsg: 'Olá, quero ativar o plano {p} para {f}.', locale: 'pt-PT',
    manage: 'Gerir subscrição', opening: 'A abrir o pagamento…', activated: 'Pagamento recebido! O seu plano está ativo.', payPending: 'Ainda não vemos o pagamento. Se já pagou, recarregue daqui a um minuto.', payFree: 'Pagamento seguro com Stripe. Os dias de teste que faltam não são cobrados; pode cancelar quando quiser.',
    phoneHint: 'com indicativo', waH: 'Teste no seu WhatsApp', waSteps: ['Adicione o seu WhatsApp (com indicativo) em «Equipa» e guarde.', 'Escreva «teste» para o número da Holly.', 'Vai receber um caso prioritário com botões: fique com ele ou passe-o a um colega.'], waBtn: 'Abrir WhatsApp', waTry: 'teste', waOff: 'O número da Holly está a ser ligado. Avisamos quando puder testar.', waMate: 'Para passar casos a um colega, essa pessoa tem de ter escrito antes à Holly (regra de 24 h do WhatsApp).',
    htmlLang: 'pt-PT', brand: 'Lei', site: 'https://lei.hollyai.app/pt', title: 'HollyAI · Painel do escritório',
    authH: 'Configure a Holly <i>para o seu escritório.</i>',
    authP: 'Crie a sua conta e decida, sem ligar a ninguém, que casos chegam a quem e o que a Holly faz pela sua equipa.',
    authSteps: ['Adicione a equipa e as suas áreas', 'Defina quem recebe cada tipo de caso', 'Escolha o que é um caso prioritário', 'Ative as tarefas de rotina que quer delegar'],
    tabReg: 'Criar conta', tabLogin: 'Entrar', name: 'O seu nome', firm: 'Escritório ou empresa', email: 'Email', phone: 'WhatsApp', pass: 'Palavra-passe',
    passHint: 'mínimo 8 caracteres', reg: 'Criar conta', login: 'Entrar', forgot: 'Esqueceu a palavra-passe?', forgotH: 'Crie uma nova palavra-passe', forgotP: 'Escreva o email da sua conta e enviamos um link para criar uma nova palavra-passe.', forgotBtn: 'Enviar link', forgotWa: 'Escrever por WhatsApp', forgotWaMsg: 'Olá, esqueci a palavra-passe da minha conta HollyAI ({e}).', back: 'Voltar a entrar', resetH: 'Escolha a nova palavra-passe', resetBtn: 'Guardar e entrar', newPass: 'Nova palavra-passe',
    terms: 'Ao criar a conta aceita os {t} e a {p}.', termsL: ['Termos do serviço', 'https://lei.hollyai.app/pt/termos'], privL: ['Política de privacidade', 'https://lei.hollyai.app/pt/privacidade'],
    logout: 'Sair', save: 'Guardar alterações', saved: 'Tudo guardado', saving: 'A guardar…', dirty: 'Tem alterações por guardar', leave: 'Tem alterações por guardar.',
    profile: 'O meu perfil', profileH: 'O meu <i>perfil</i>', meH: 'Os seus dados', firmH: 'O seu escritório', passH: 'Mudar palavra-passe', curPass: 'Palavra-passe atual', saveProfile: 'Guardar', profileOk: 'Guardado', passOk: 'Palavra-passe alterada',
    roleOwner: 'Titular da conta', roleMember: 'Membro da equipa', ownerL: 'Titular', loginsH: 'Pessoas com acesso ao painel', loginsP: 'Convide a equipa em «Equipa»: cada pessoa precisa do email na sua ficha. Não veem pagamentos nem podem alterar a configuração.',
    accessL: 'Acesso ao painel', invite: 'Convidar para o painel', invited: 'Convite enviado', resend: 'Reenviar', revoke: 'Retirar acesso', hasAccess: 'Pode entrar no painel', needEmail: 'Adicione o email para a convidar.', saveFirst: 'Guarde as alterações antes de convidar.',
    inviteSent: 'Enviámos o convite para {e}.', inviteLink: 'Não conseguimos enviar o email. Copie este link e envie-o:', confirmRevoke: 'Retirar o acesso de {e} ao painel?',
    readOnly: 'Só {o}, titular da conta, pode alterar esta configuração.', memberExpired: 'O teste grátis do seu escritório terminou. Peça a {o} que ative um plano.',
    inviteH: 'Crie a sua palavra-passe', inviteBtn: 'Criar e entrar',
    mHomeP: 'Faz parte da equipa de {f}. A Holly envia para o seu WhatsApp os casos novos das suas áreas.', myAreas: 'As suas áreas', myMax: 'Casos novos por dia', myWa: 'O seu WhatsApp', noAreas: 'Ainda sem áreas', mGo: { routing: 'Ver distribuição', test: 'Testar regras', profile: 'Completar o meu perfil' },
    homeH: 'Olá, {n}. <i>Bem-vindo à Holly.</i>', homeP: 'A Holly atende o WhatsApp do seu escritório, percebe cada caso e passa-o ao advogado certo. Deixe-a pronta em poucos minutos:',
    steps: { team: ['Adicione a sua equipa', 'Quem trabalha consigo, o WhatsApp e as áreas de cada pessoa.', 'Ir para Equipa'], routing: ['Decida quem recebe cada caso', 'Por área: em rotação, a quem tiver menos carga ou sempre à mesma pessoa.', 'Configurar distribuição'], hot: ['Defina os casos prioritários', 'Prazos a vencer, pessoas detidas, valores altos… A Holly avisa de imediato.', 'Rever'], test: ['Experimente', 'Escreva um caso de exemplo e veja a quem a Holly o enviaria.', 'Experimentar'], plan: ['Ative o seu plano', 'Tem {n} dias grátis. Ative quando quiser continuar com a Holly.', 'Ver planos'] },
    stepDone: 'Feito', progress: '{d} de {t} passos', allDone: 'Tudo pronto. A Holly já sabe como trabalha o seu escritório.', sumTeam: 'Pessoas na equipa', sumAreas: 'Áreas com advogado', sumTrial: 'Dias de teste', sumPlan: 'Plano',
    tabs: { home: 'Início', team: 'Equipa', routing: 'Distribuição de casos', hot: 'Casos prioritários', autos: 'Tarefas automáticas', test: 'Testar regras', plan: 'Plano e pagamento' },
    statusH: 'WhatsApp por ligar', statusP: 'A sua configuração fica guardada. A equipa HollyAI liga o número do escritório e ativa estas regras.',
    areas: { laboral: 'Laboral', familia: 'Família', penal: 'Penal', civil: 'Cível', comercial: 'Comercial', fiscal: 'Fiscal', inmobiliario: 'Imobiliário', administrativo: 'Administrativo', migratorio: 'Imigração', consumo: 'Consumo' },
    roles: { socio: 'Sócio/a', abogado: 'Advogado/a', asistente: 'Assistente' },
    teamH: 'A sua <i>equipa</i>', teamP: 'Cada pessoa recebe no WhatsApp os casos que lhe cabem. Indique as suas áreas e quantos casos novos pode atender por dia.',
    firmName: 'Nome do escritório', firmWa: 'WhatsApp geral do escritório', mName: 'Nome', mPhone: 'WhatsApp', mEmail: 'Email', optional: 'opcional',
    mRole: 'Função', mAreas: 'Áreas que atende', mMax: 'Casos novos por dia', mActive: 'Disponível para receber casos', remove: 'Remover', add: '+ Adicionar pessoa',
    confirmRemove: 'Remover {n} da equipa?', newMember: 'Nova pessoa',
    routeH: 'Quem recebe <i>cada caso?</i>', routeP: 'Quando um caso chega ao WhatsApp geral, a Holly classifica-o por área e envia-o segundo estas regras.',
    colArea: 'Área', colMode: 'Como se distribui', colWho: 'Pessoa', colCc: 'Com cópia para',
    modes: { rotacion: 'Rotação dentro da área', carga: 'Para quem tiver menos casos', fijo: 'Sempre para uma pessoa', no: 'Não atendemos esta área' },
    nobody: 'Ninguém da equipa tem esta área', inArea: 'da área', pick: 'Escolha…', fallbackL: 'Se não houver regra ou ninguém estiver disponível, o caso vai para',
    noArea: 'A Holly explica-o com simpatia ao cliente e não o agenda.',
    hotH: 'O que é um caso <i>prioritário</i> para si?', hotP: 'Se um caso cumprir alguma condição, a Holly envia o resumo para o WhatsApp do advogado de imediato, com botões para ficar com ele ou passá-lo a um colega.',
    hot: { plazo: ['Um prazo vence em breve', 'Prescrição, caducidade ou prazo processual nos próximos {n} dias.'], detencion: ['Pessoa detida ou diligência penal próxima', 'Detenções, primeiro interrogatório ou notificações urgentes.'], medidas: ['Medida urgente', 'Despejo, penhora, providência cautelar, afastamento ou semelhante.'], monto: ['Valor elevado', 'O caso vale {n} ou mais.'], cliente: ['Já é cliente', 'Quem escreve já é cliente do escritório.'], palabras: ['Palavras-chave', 'A mensagem contém alguma destas palavras (separadas por vírgulas):'] },
    days: 'dias', currency: '€', kwPh: 'urgente, amanhã, julgamento',
    notifyH: 'Quem avisamos?', notify: { asignado: 'Só o advogado atribuído', socios: 'O atribuído e os sócios', todos: 'O atribuído e toda a equipa da área' },
    quietH: 'Horário de descanso', quietP: 'Fora de horas, a Holly guarda os avisos e envia-os logo de manhã.', quietOn: 'Usar horário de descanso', from: 'Das', to: 'Às', quietUrgent: 'Os casos prioritários são avisados de imediato',
    autosH: 'Tarefas de rotina <i>que a Holly faz por si</i>', autosP: 'Ative o que quiser delegar. Cada tarefa é feita por WhatsApp, com o tom do seu escritório.',
    autos: {
      agenda: ['Agenda do dia', 'Todas as manhãs, cada advogado recebe as reuniões, casos novos e prazos do dia.'],
      recordatorios: ['Lembretes de reunião', 'A Holly lembra o cliente 24 h e 2 h antes, e reagenda se não puder vir.'],
      documentos: ['Recolha de documentos', 'Pede ao cliente os documentos de cada tipo de caso e lembra o que falta.'],
      plazos: ['Vigilância de prazos e diligências', 'Avisa o advogado responsável 7, 3 e 1 dia antes de cada prazo.'],
      estado: ['“Como está o meu caso?”', 'Responde ao cliente com a última atualização do advogado, sem o interromper.'],
      seguimiento: ['Seguimento de consultas', 'Escreve ao fim de 3 dias a quem consultou e não contratou, para retomar a conversa.'],
      cobros: ['Lembretes de honorários', 'Lembra com tato as prestações pendentes e envia os dados de pagamento.'],
      conflictos: ['Conflito de interesses', 'Antes de agendar, compara a contraparte com os seus clientes e avisa se houver coincidência.'],
      resenas: ['Avaliações no fecho do caso', 'Pede uma avaliação no Google ao cliente satisfeito quando o caso termina.'],
    },
    digest: 'Hora do resumo diário', autosNote: 'Ao ativar uma tarefa guarda a sua preferência. A equipa HollyAI configura-a com os dados do escritório (modelos, calendário, dados de pagamento).',
    testH: 'Teste <i>as suas regras</i>', testP: 'Simule um caso novo e veja a quem chegaria e se seria prioritário. Usa também as alterações por guardar.',
    tClient: 'Cliente', tClientV: 'Carlos Rocha', tArea: 'Área do caso', tMsg: 'Mensagem do cliente', tMsgV: 'Olá, fui despedido e não me pagaram os créditos. Trabalhei lá 4 anos.',
    tTime: 'Hora de chegada', tFacts: 'O que a Holly detetou', tFlags: { plazo: 'Prazo próximo', detencion: 'Pessoa detida', medidas: 'Medida urgente', monto: 'Valor elevado', cliente: 'Já é cliente' },
    tRun: 'Simular caso', tEmpty: 'Preencha o caso e carregue em “Simular caso”.',
    rWho: 'Recebe', rWhy: 'Porquê', rHot: 'Prioritário', rAlert: 'Avisos por WhatsApp', rWhen: 'Quando', yes: 'Sim', no: 'Não',
    why: { fijo: 'Pessoa fixa para {a}', rotacion: 'Rotação em {a}', carga: 'Menos casos em {a}', fallback: 'Ninguém disponível em {a}: vai para o responsável geral', noRule: 'Sem regra para {a}: vai para o responsável geral', no: 'O escritório não atende {a}' },
    now: 'Agora mesmo', later: 'Horário de descanso: aviso às {t}', nowQuiet: 'Agora, mesmo em horário de descanso (prioritário)',
    waNew: '📥 Caso novo · {a}', waHot: '🔥 Caso prioritário · {a}', waBtns: ['✅ Fico com ele', '↪️ Passar a um colega', '📄 Ver resumo'], waTo: 'WhatsApp de {n}',
    reasons: { plazo: 'prazo próximo', detencion: 'pessoa detida', medidas: 'medida urgente', monto: 'valor elevado', cliente: 'já é cliente', palabras: 'palavra-chave «{k}»' },
    errNet: 'Sem ligação. Tente novamente.', errName: 'Falta o nome de alguém da equipa.',
  });
  const BR = Object.assign({}, PT, {
    statusOn: 'WhatsApp da Holly conectado',
    trialBadge: 'Teste grátis · faltam {n} dias', expiredBadge: 'Seu teste terminou',
    planH: 'Seu <i>plano</i>', planTrial: 'Você tem {n} dias de teste grátis. Nada é cobrado até você escolher um plano e pagar.',
    planExpired: 'Seu teste grátis de 15 dias terminou. Escolha um plano para a Holly continuar atendendo seus clientes e avisando sua equipe.',
    planPaid: 'Seu plano está ativo até {d}. Para renovar ou mudar, escolha um plano.', planKeep: 'Sua configuração está salva e volta a funcionar assim que você pagar.',
    plans: { esencial: ['Essencial', 'R$ 270', 'Atendimento pelo WhatsApp, classificação, agendamentos e lembretes.'], inicial: ['Inicial', 'R$ 400', 'Tudo do Essencial + casos prioritários e distribuição para a equipe.'], redes: ['Redes Sociais', 'R$ 1.350', 'Tudo do Inicial + gestão de redes e captação de clientes.'] },
    salesBtn: 'Ativar', salesMsg: 'Oi, quero ativar o plano {p} para {f}.', locale: 'pt-BR',
    manage: 'Gerenciar assinatura', opening: 'Abrindo o pagamento…', activated: 'Pagamento recebido! Seu plano está ativo.', payPending: 'Ainda não vemos o pagamento. Se já pagou, recarregue em um minuto.', payFree: 'Pagamento seguro com Stripe. Os dias de teste que faltam não são cobrados; cancele quando quiser.',
    phoneHint: 'com DDI', waH: 'Teste no seu WhatsApp', waSteps: ['Adicione seu WhatsApp (com DDI) em “Equipe” e salve.', 'Mande “teste” para o número da Holly.', 'Você vai receber um caso prioritário com botões: assuma ou passe para um colega.'], waBtn: 'Abrir WhatsApp', waTry: 'teste', waOff: 'O número da Holly está sendo conectado. Avisamos quando puder testar.', waMate: 'Para passar casos para um colega, a pessoa precisa ter mandado mensagem para a Holly antes (regra de 24 h do WhatsApp).',
    htmlLang: 'pt-BR', site: 'https://lei.hollyai.app/', title: 'HollyAI · Painel do escritório',
    authP: 'Crie sua conta e decida, sem ligar para ninguém, quais casos chegam para quem e o que a Holly faz pela sua equipe.',
    authSteps: ['Adicione sua equipe e as áreas de cada um', 'Defina quem recebe cada tipo de caso', 'Escolha o que é um caso prioritário', 'Ative as tarefas de rotina que quer delegar'],
    authH: 'Configure a Holly <i>para o seu escritório.</i>', name: 'Seu nome', pass: 'Senha', forgot: 'Esqueceu a senha?', forgotH: 'Crie uma senha nova', forgotP: 'Digite o email da sua conta e enviamos um link para criar uma senha nova.', forgotBtn: 'Enviar link', forgotWa: 'Falar no WhatsApp', forgotWaMsg: 'Oi, esqueci a senha da minha conta HollyAI ({e}).', back: 'Voltar para entrar', resetH: 'Escolha sua senha nova', resetBtn: 'Salvar e entrar', newPass: 'Senha nova',
    terms: 'Ao criar a conta você concorda com os {t} e a {p}.', termsL: ['Termos de uso', 'https://lei.hollyai.app/termos'], privL: ['Política de privacidade', 'https://lei.hollyai.app/privacidade'],
    save: 'Salvar alterações', saved: 'Tudo salvo', saving: 'Salvando…', dirty: 'Você tem alterações não salvas', leave: 'Você tem alterações não salvas.',
    profile: 'Meu perfil', profileH: 'Meu <i>perfil</i>', meH: 'Seus dados', firmH: 'Seu escritório', passH: 'Trocar senha', curPass: 'Senha atual', saveProfile: 'Salvar', profileOk: 'Salvo', passOk: 'Senha alterada',
    roleOwner: 'Titular da conta', roleMember: 'Membro da equipe', ownerL: 'Titular', loginsH: 'Pessoas com acesso ao painel', loginsP: 'Convide sua equipe em “Equipe”: cada pessoa precisa do email na ficha. Elas não veem pagamentos nem podem mudar a configuração.',
    accessL: 'Acesso ao painel', invite: 'Convidar para o painel', invited: 'Convite enviado', resend: 'Reenviar', revoke: 'Tirar acesso', hasAccess: 'Pode entrar no painel', needEmail: 'Adicione o email para convidar.', saveFirst: 'Salve as alterações antes de convidar.',
    inviteSent: 'Enviamos o convite para {e}.', inviteLink: 'Não conseguimos enviar o email. Copie este link e envie para a pessoa:', confirmRevoke: 'Tirar o acesso de {e} ao painel?',
    readOnly: 'Só {o}, titular da conta, pode mudar esta configuração.', memberExpired: 'O teste grátis do seu escritório terminou. Peça para {o} ativar um plano.',
    inviteH: 'Crie sua senha', inviteBtn: 'Criar senha e entrar',
    mHomeP: 'Você faz parte da equipe de {f}. A Holly manda para o seu WhatsApp os casos novos das suas áreas.', myAreas: 'Suas áreas', myMax: 'Casos novos por dia', myWa: 'Seu WhatsApp', noAreas: 'Ainda sem áreas', mGo: { routing: 'Ver distribuição', test: 'Testar regras', profile: 'Completar meu perfil' },
    homeH: 'Oi, {n}. <i>Boas-vindas à Holly.</i>', homeP: 'A Holly atende o WhatsApp do seu escritório, entende cada caso e passa para o advogado certo. Deixe tudo pronto em poucos minutos:',
    steps: { team: ['Adicione sua equipe', 'Quem trabalha com você, o WhatsApp e as áreas de cada pessoa.', 'Ir para Equipe'], routing: ['Decida quem recebe cada caso', 'Por área: em rodízio, para quem tiver menos carga ou sempre para a mesma pessoa.', 'Configurar distribuição'], hot: ['Defina os casos prioritários', 'Prazos vencendo, pessoas presas, valores altos… A Holly avisa na hora.', 'Revisar'], test: ['Teste', 'Escreva um caso de exemplo e veja para quem a Holly mandaria.', 'Testar agora'], plan: ['Ative seu plano', 'Você tem {n} dias grátis. Ative quando quiser continuar com a Holly.', 'Ver planos'] },
    stepDone: 'Pronto', progress: '{d} de {t} passos', allDone: 'Tudo pronto. A Holly já sabe como seu escritório trabalha.', sumTeam: 'Pessoas na equipe', sumAreas: 'Áreas com advogado', sumTrial: 'Dias de teste', sumPlan: 'Plano',
    tabs: { home: 'Início', team: 'Equipe', routing: 'Distribuição de casos', hot: 'Casos prioritários', autos: 'Tarefas automáticas', test: 'Testar regras', plan: 'Plano e pagamento' },
    statusH: 'WhatsApp a conectar', statusP: 'Sua configuração fica salva. A equipe HollyAI conecta o número do escritório e ativa essas regras.',
    areas: { laboral: 'Trabalhista', familia: 'Família', penal: 'Criminal', civil: 'Cível', comercial: 'Empresarial', fiscal: 'Tributário', inmobiliario: 'Imobiliário', administrativo: 'Administrativo', migratorio: 'Migratório', consumo: 'Consumidor' },
    roles: { socio: 'Sócio/a', abogado: 'Advogado/a', asistente: 'Assistente' },
    teamH: 'Sua <i>equipe</i>', teamP: 'Cada pessoa recebe no WhatsApp os casos dela. Indique as áreas e quantos casos novos pode atender por dia.',
    mRole: 'Função', mActive: 'Disponível para receber casos', confirmRemove: 'Remover {n} da equipe?',
    routeP: 'Quando um caso chega no WhatsApp geral, a Holly classifica por área e encaminha conforme estas regras.',
    nobody: 'Ninguém da equipe tem esta área', pick: 'Escolha…', fallbackL: 'Se não houver regra ou ninguém estiver disponível, o caso vai para',
    noArea: 'A Holly explica com gentileza ao cliente e não agenda.',
    hotH: 'O que é um caso <i>prioritário</i> pra você?', hotP: 'Se um caso cumprir alguma condição, a Holly manda o resumo no WhatsApp do advogado na hora, com botões para assumir ou passar para um colega.',
    hot: { plazo: ['Um prazo vence logo', 'Prescrição, decadência ou prazo processual nos próximos {n} dias.'], detencion: ['Pessoa presa ou audiência criminal próxima', 'Prisões, audiências de custódia ou intimações urgentes.'], medidas: ['Medida urgente', 'Despejo, penhora, liminar, medida protetiva ou semelhante.'], monto: ['Valor alto', 'A causa vale {n} ou mais.'], cliente: ['Já é cliente', 'Quem escreve já é cliente do escritório.'], palabras: ['Palavras-chave', 'A mensagem contém alguma destas palavras (separadas por vírgula):'] },
    currency: 'R$', kwPh: 'urgente, amanhã, audiência',
    notify: { asignado: 'Só o advogado responsável', socios: 'O responsável e os sócios', todos: 'O responsável e toda a equipe da área' },
    quietP: 'Fora do expediente, a Holly guarda os avisos e envia logo cedo.', from: 'Das', to: 'Às', quietUrgent: 'Casos prioritários são avisados na hora',
    autosH: 'Tarefas de rotina <i>que a Holly faz por você</i>', autosP: 'Ative o que quiser delegar. Cada tarefa é feita pelo WhatsApp, com o tom do seu escritório.',
    autos: Object.assign({}, PT.autos, {
      recordatorios: ['Lembretes de reunião', 'A Holly lembra o cliente 24 h e 2 h antes, e remarca se ele não puder vir.'],
      plazos: ['Controle de prazos e audiências', 'Avisa o advogado responsável 7, 3 e 1 dia antes de cada prazo.'],
      estado: ['“Como está meu processo?”', 'Responde ao cliente com a última atualização do advogado, sem interromper.'],
      seguimiento: ['Follow-up de consultas', 'Escreve depois de 3 dias para quem consultou e não fechou, para retomar a conversa.'],
      cobros: ['Lembretes de honorários', 'Lembra com tato as parcelas pendentes e envia o Pix ou boleto.'],
      resenas: ['Avaliações no fim do caso', 'Pede uma avaliação no Google ao cliente satisfeito quando o caso termina.'],
    }),
    digest: 'Horário do resumo diário', autosNote: 'Ao ativar uma tarefa você salva sua preferência. A equipe HollyAI configura com os dados do escritório (modelos, agenda, dados de pagamento).',
    testH: 'Teste <i>suas regras</i>', testP: 'Simule um caso novo e veja para quem iria e se seria prioritário. Usa também as alterações não salvas.',
    tMsgV: 'Oi, fui demitido e não pagaram minha rescisão. Trabalhei lá 4 anos.', tFacts: 'O que a Holly detectou', tFlags: { plazo: 'Prazo próximo', detencion: 'Pessoa presa', medidas: 'Medida urgente', monto: 'Valor alto', cliente: 'Já é cliente' },
    tRun: 'Simular caso', tEmpty: 'Preencha o caso e clique em “Simular caso”.',
    why: { fijo: 'Pessoa fixa para {a}', rotacion: 'Rodízio em {a}', carga: 'Menos casos em {a}', fallback: 'Ninguém disponível em {a}: vai para o responsável geral', noRule: 'Sem regra para {a}: vai para o responsável geral', no: 'O escritório não atende {a}' },
    waBtns: ['✅ Assumo', '↪️ Passar para um colega', '📄 Ver resumo'],
    modes: { rotacion: 'Rodízio dentro da área', carga: 'Para quem tiver menos casos', fijo: 'Sempre para uma pessoa', no: 'Não atendemos esta área' },
    reasons: { plazo: 'prazo próximo', detencion: 'pessoa presa', medidas: 'medida urgente', monto: 'valor alto', cliente: 'já é cliente', palabras: 'palavra-chave “{k}”' },
    errNet: 'Sem conexão. Tente de novo.', errName: 'Falta o nome de alguém da equipe.',
  });
  const T = { es: ES, en: EN, pt: PT, br: BR }[LANG];
  // Client link + real cases (Holly's client chats).
  Object.assign(T, {
    es: { ntfH: 'Cómo recibes los casos', ntfP: 'Elige por dónde te avisa Holly de los casos nuevos.', ntf: { wa: ['WhatsApp', 'Con botones para tomarlo o pasarlo. Si WhatsApp no puede entregarlo, te llega por email.'], both: ['WhatsApp y email', 'El aviso de WhatsApp y además una copia por email.'], email: ['Solo email', 'Nada por WhatsApp; cada caso te llega por email.'] }, myQuietP: 'Durante este horario no te llegan avisos por WhatsApp. Al terminar, Holly te envía un resumen con los casos que llegaron, y luego cada uno con sus botones. El email no se detiene.', tzL: 'Zona horaria', mailDirect: '¿Prefieres poner esta dirección en tu web o formulario?', mailDirectP: 'Puedes usarla como correo de contacto de tu web, formulario, perfil de Google o Instagram, sin configurar reenvíos. Para no perder nada, Holly te envía una copia de todos los correos que lleguen (casos o no, con sus adjuntos); al responder, le contestas directamente a quien escribió. Si ya reenvías tu Gmail aquí, deja este campo vacío.', mailCopyL: 'Enviar una copia de cada correo a', mailH: 'Tu correo de casos', mailP: 'Reenvía aquí el correo de contacto de tu firma. Holly lee cada email (y sus adjuntos), ignora lo que no es una consulta legal y te pasa el caso al WhatsApp de la persona que corresponda, igual que los de WhatsApp.', mailHow: '¿Cómo lo configuro?', mailSteps: ['<b>Gmail / Google Workspace:</b> Configuración → Ver todos los ajustes → Reenvío y correo POP/IMAP → «Añadir una dirección de reenvío» → pega esta dirección. Holly te enviará por email el enlace (o código) de confirmación de Gmail: ábrelo y confirma. Luego elige «Reenviar una copia del correo entrante» y guarda.', '<b>Outlook / Microsoft 365:</b> Configuración → Correo → Reenvío → «Habilitar reenvío» → pega esta dirección y marca «Conservar una copia». Si tu empresa bloquea el reenvío externo, pídelo a quien administra el correo (o crea una regla solo para el buzón de contacto).', '<b>Otro proveedor:</b> crea una regla que reenvíe los correos del buzón de contacto a esta dirección.'], viaMail: 'Email', linkH: 'Tu enlace de WhatsApp para clientes', linkP: 'Ponlo en tu web, Instagram y perfil de Google. Quien lo abra habla con Holly: le hace unas preguntas, recoge sus documentos y te pasa el caso con el resumen al WhatsApp de la persona que corresponda.', copy: 'Copiar enlace', copied: 'Copiado ✓', open: 'Abrir', tryClient: 'Pruébalo tú como cliente: escribe «cliente» a Holly desde tu WhatsApp (y «salir» para terminar).', casesH: 'Últimos casos', casesEmpty: 'Aún no hay casos de clientes. Comparte tu enlace o pruébalo como cliente.', cst: { nuevo: 'Nuevo', asignado: 'Asignado', reasignado: 'Reasignado', declinado: 'Área no atendida' }, unassigned: 'Sin asignar' },
    en: { ntfH: 'How you get cases', ntfP: 'Choose how Holly tells you about new cases.', ntf: { wa: ['WhatsApp', 'With buttons to take it or pass it. If WhatsApp can’t deliver it, you get it by email.'], both: ['WhatsApp and email', 'The WhatsApp alert plus an email copy.'], email: ['Email only', 'Nothing on WhatsApp; every case comes by email.'] }, myQuietP: 'During these hours you get no WhatsApp alerts. When they end, Holly sends a summary of the cases that came in, then each one with its buttons. Email is never held.', tzL: 'Time zone', mailDirect: 'Rather put this address on your website or form?', mailDirectP: 'You can use it as the contact email on your website, contact form, Google profile or Instagram, with no forwarding to set up. So you miss nothing, Holly sends you a copy of every email that arrives (cases or not, with attachments); hitting reply answers the sender directly. If you already forward your Gmail here, leave this empty.', mailCopyL: 'Send a copy of every email to', mailH: 'Your case email address', mailP: 'Forward your firm’s contact inbox here. Holly reads every email (and its attachments), ignores anything that isn’t a legal inquiry and sends the case to the right person’s WhatsApp, just like WhatsApp cases.', mailHow: 'How do I set it up?', mailSteps: ['<b>Gmail / Google Workspace:</b> Settings → See all settings → Forwarding and POP/IMAP → “Add a forwarding address” → paste this address. Holly emails you Gmail’s confirmation link (or code): open it and confirm. Then choose “Forward a copy of incoming mail” and save.', '<b>Outlook / Microsoft 365:</b> Settings → Mail → Forwarding → “Enable forwarding” → paste this address and tick “Keep a copy”. If your company blocks external forwarding, ask your email admin (or create a rule for the contact mailbox only).', '<b>Other providers:</b> create a rule that forwards the contact mailbox’s email to this address.'], viaMail: 'Email', linkH: 'Your WhatsApp link for clients', linkP: 'Put it on your website, Instagram and Google profile. Whoever opens it talks to Holly: she asks a few questions, collects their documents and sends the case with a summary to the right person’s WhatsApp.', copy: 'Copy link', copied: 'Copied ✓', open: 'Open', tryClient: 'Try it yourself as a client: text “client” to Holly from your WhatsApp (and “exit” to finish).', casesH: 'Latest cases', casesEmpty: 'No client cases yet. Share your link or try it as a client.', cst: { nuevo: 'New', asignado: 'Assigned', reasignado: 'Reassigned', declinado: 'Area not handled' }, unassigned: 'Unassigned' },
    pt: { ntfH: 'Como recebe os casos', ntfP: 'Escolha por onde a Holly o avisa dos casos novos.', ntf: { wa: ['WhatsApp', 'Com botões para assumir ou passar. Se o WhatsApp não o conseguir entregar, recebe-o por email.'], both: ['WhatsApp e email', 'O aviso do WhatsApp e também uma cópia por email.'], email: ['Só email', 'Nada por WhatsApp; cada caso chega por email.'] }, myQuietP: 'Neste horário não recebe avisos por WhatsApp. No fim, a Holly envia um resumo dos casos que chegaram e depois cada um com os botões. O email não para.', tzL: 'Fuso horário', mailDirect: 'Prefere pôr este endereço no site ou formulário?', mailDirectP: 'Pode usá-lo como email de contacto no site, formulário, perfil do Google ou Instagram, sem configurar reencaminhamentos. Para não perder nada, a Holly envia-lhe uma cópia de todos os emails que chegam (casos ou não, com anexos); ao responder, responde diretamente a quem escreveu. Se já reencaminha o Gmail para aqui, deixe vazio.', mailCopyL: 'Enviar uma cópia de cada email para', mailH: 'O seu email de casos', mailP: 'Reencaminhe para aqui o email de contacto do escritório. A Holly lê cada email (e os anexos), ignora o que não é um pedido jurídico e envia o caso para o WhatsApp da pessoa certa, tal como os do WhatsApp.', mailHow: 'Como configuro?', mailSteps: ['<b>Gmail / Google Workspace:</b> Definições → Ver todas as definições → Encaminhamento e POP/IMAP → «Adicionar um endereço de encaminhamento» → cole este endereço. A Holly envia-lhe por email o link (ou código) de confirmação do Gmail: abra-o e confirme. Depois escolha «Encaminhar uma cópia do correio recebido» e guarde.', '<b>Outlook / Microsoft 365:</b> Definições → Correio → Reencaminhamento → «Ativar reencaminhamento» → cole este endereço e marque «Manter uma cópia». Se a empresa bloquear o reencaminhamento externo, peça ao administrador do email.', '<b>Outro fornecedor:</b> crie uma regra que reencaminhe os emails da caixa de contacto para este endereço.'], viaMail: 'Email', linkH: 'O seu link de WhatsApp para clientes', linkP: 'Coloque-o no site, no Instagram e no perfil do Google. Quem o abrir fala com a Holly: ela faz algumas perguntas, recolhe os documentos e envia o caso com o resumo para o WhatsApp da pessoa certa.', copy: 'Copiar link', copied: 'Copiado ✓', open: 'Abrir', tryClient: 'Teste como cliente: escreva «cliente» à Holly pelo seu WhatsApp (e «sair» para terminar).', casesH: 'Últimos casos', casesEmpty: 'Ainda não há casos de clientes. Partilhe o link ou teste como cliente.', cst: { nuevo: 'Novo', asignado: 'Atribuído', reasignado: 'Reatribuído', declinado: 'Área não atendida' }, unassigned: 'Por atribuir' },
    br: { ntfH: 'Como você recebe os casos', ntfP: 'Escolha por onde a Holly avisa você dos casos novos.', ntf: { wa: ['WhatsApp', 'Com botões para assumir ou passar. Se o WhatsApp não conseguir entregar, chega por email.'], both: ['WhatsApp e email', 'O aviso no WhatsApp e também uma cópia por email.'], email: ['Só email', 'Nada no WhatsApp; cada caso chega por email.'] }, myQuietP: 'Nesse horário você não recebe avisos no WhatsApp. No fim, a Holly manda um resumo dos casos que chegaram e depois cada um com os botões. O email não para.', tzL: 'Fuso horário', mailDirect: 'Prefere colocar este endereço no site ou formulário?', mailDirectP: 'Você pode usá-lo como email de contato no site, formulário, perfil do Google ou Instagram, sem configurar encaminhamento. Para não perder nada, a Holly manda uma cópia de todos os emails que chegarem (casos ou não, com anexos); ao responder, você responde direto para quem escreveu. Se já encaminha o Gmail para cá, deixe vazio.', mailCopyL: 'Enviar uma cópia de cada email para', mailH: 'Seu email de casos', mailP: 'Encaminhe para cá o email de contato do escritório. A Holly lê cada email (e os anexos), ignora o que não é consulta jurídica e manda o caso para o WhatsApp da pessoa certa, igual aos do WhatsApp.', mailHow: 'Como configuro?', mailSteps: ['<b>Gmail / Google Workspace:</b> Configurações → Ver todas as configurações → Encaminhamento e POP/IMAP → “Adicionar um endereço de encaminhamento” → cole este endereço. A Holly manda por email o link (ou código) de confirmação do Gmail: abra e confirme. Depois escolha “Encaminhar uma cópia dos e-mails recebidos” e salve.', '<b>Outlook / Microsoft 365:</b> Configurações → Email → Encaminhamento → “Habilitar encaminhamento” → cole este endereço e marque “Manter uma cópia”. Se a empresa bloquear encaminhamento externo, peça ao administrador do email.', '<b>Outro provedor:</b> crie uma regra que encaminhe os emails da caixa de contato para este endereço.'], viaMail: 'Email', linkH: 'Seu link de WhatsApp para clientes', linkP: 'Coloque no site, no Instagram e no perfil do Google. Quem abrir conversa com a Holly: ela faz algumas perguntas, recebe os documentos e manda o caso com o resumo para o WhatsApp da pessoa certa.', copy: 'Copiar link', copied: 'Copiado ✓', open: 'Abrir', tryClient: 'Teste como cliente: mande “cliente” para a Holly pelo seu WhatsApp (e “sair” para terminar).', casesH: 'Últimos casos', casesEmpty: 'Ainda não há casos de clientes. Compartilhe seu link ou teste como cliente.', cst: { nuevo: 'Novo', asignado: 'Atribuído', reasignado: 'Reatribuído', declinado: 'Área não atendida' }, unassigned: 'Sem responsável' },
  }[LANG]);
  const AREAS = Object.keys(ES.areas);
  const HOT = ['plazo', 'detencion', 'medidas', 'monto', 'cliente', 'palabras'];
  const AUTOS = Object.keys(ES.autos);

  // ---------- helpers ----------
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k] != null ? o[k] : '');
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), b => b.toString(16).padStart(2, '0')).join('');
  async function api(action, data = {}) {
    let r;
    try {
      r = await fetch('/api/account', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(Object.assign({ action, lang: LANG }, data)) });
    } catch (_) { throw new Error(T.errNet); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || T.errNet); e.status = r.status; e.data = j; throw e; }
    return j;
  }

  document.documentElement.lang = T.htmlLang;
  document.title = T.title;
  $('#brandWord').textContent = T.brand;
  $('#brand').href = T.site;
  $('#langs').innerHTML = LANGS.map(l => `<a href="?lang=${l}" class="lang"${l === LANG ? ' aria-current="page"' : ''}>${l.toUpperCase()}</a>`).join('');
  $('#langs').addEventListener('click', e => {
    const a = e.target.closest('a'); if (!a) return;
    if (dirty && !confirm(T.leave)) e.preventDefault();
    else dirty = false;
  });

  let me = null, clientLink = '', caseEmail = '', cases = [], wa = { number: '', live: false }, acc = { active: true, trial: true, daysLeft: 15 }, pay = {}, payMsg = '', logins = [], cfg = null, dirty = false, tab = store.get('hl_tab') || 'home', sim = null;
  if (!T.tabs[tab] && tab !== 'profile') tab = 'home';
  const isOwner = () => !me || me.role !== 'member';
  const navTabs = () => Object.keys(T.tabs).filter(k => isOwner() || k !== 'plan');
  const myMember = () => cfg.members.find(m => m.email && m.email === me.email) || (isOwner() ? cfg.members[0] : null);
  const initials = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();

  // ---------- auth ----------
  function renderAuth(mode = 'reg', err = '') {
    $('#who').hidden = true; $('#savebar').hidden = true; me = null; $('#brand').href = T.site;
    const reg = mode === 'reg', login = mode === 'login', forgot = mode === 'forgot', reset = mode === 'reset';
    const passLabel = reset ? T.newPass : T.pass, invite = reset && /[?&]invite=1/.test(location.search);
    $('#view').innerHTML = `
      <section class="auth">
        <div>
          <p class="eyebrow">HollyAI ${esc(T.brand)}</p>
          <h1>${T.authH}</h1>
          <p class="lead">${esc(T.authP)}</p>
          <ul>${T.authSteps.map((s, i) => `<li><b>0${i + 1}</b>${esc(s)}</li>`).join('')}</ul>
          <img class="auth-owl" src="/img/owl-wave.webp" alt="" width="120" height="120">
        </div>
        <form class="box" id="authForm" novalidate>
          ${reg || login ? `<div class="tabs2" role="tablist">
            <button type="button" role="tab" data-mode="reg" aria-selected="${reg}">${esc(T.tabReg)}</button>
            <button type="button" role="tab" data-mode="login" aria-selected="${login}">${esc(T.tabLogin)}</button>
          </div>` : `<h2 class="auth-h">${esc(forgot ? T.forgotH : invite ? T.inviteH : T.resetH)}</h2>${forgot ? `<p class="fine">${esc(T.forgotP)}</p>` : ''}`}
          ${reg ? `
            <label for="aName">${esc(T.name)}</label><input id="aName" name="name" autocomplete="name" required>
            <label for="aFirm">${esc(T.firm)}</label><input id="aFirm" name="firm" autocomplete="organization" required>
            <label for="aPhone">${esc(T.phone)}</label><input id="aPhone" name="phone" type="tel" autocomplete="tel" required>` : ''}
          ${reset ? '' : `<label for="aEmail">${esc(T.email)}</label><input id="aEmail" name="email" type="email" autocomplete="email" required>`}
          ${forgot ? '' : `<label for="aPass">${esc(passLabel)} ${reg || reset ? `<span class="muted">· ${esc(T.passHint)}</span>` : ''}</label>
          <input id="aPass" name="password" type="password" autocomplete="${login ? 'current-password' : 'new-password'}" minlength="${login ? 1 : 8}" required>`}
          <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
          <p class="err" role="alert">${esc(err)}</p>
          <p class="ok" role="status" hidden></p>
          <button class="btn" type="submit">${esc(reg ? T.reg : login ? T.login : forgot ? T.forgotBtn : invite ? T.inviteBtn : T.resetBtn)}</button>
          ${reg ? `<p class="fine">${fmt(esc(T.terms), { t: `<a href="${T.termsL[1]}" target="_blank" rel="noopener">${esc(T.termsL[0])}</a>`, p: `<a href="${T.privL[1]}" target="_blank" rel="noopener">${esc(T.privL[0])}</a>` })}</p>` : login ? `<p class="fine"><button type="button" class="linkbtn" data-mode="forgot">${esc(T.forgot)}</button></p>`
            : `<p class="fine"><button type="button" class="linkbtn" data-mode="login">${esc(T.back)}</button></p>`}
        </form>
      </section>`;
    $('#authForm').addEventListener('click', e => {
      const b = e.target.closest('[data-mode]'); if (!b) return;
      if (reset) history.replaceState(null, '', location.pathname + location.search);
      renderAuth(b.dataset.mode);
    });
    $('#authForm').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, data = Object.fromEntries(new FormData(f)), btn = f.querySelector('.btn[type=submit]');
      const err = f.querySelector('.err'), ok = f.querySelector('.ok');
      btn.disabled = true; err.textContent = '';
      try {
        if (forgot) {
          const j = await api('forgot', { email: data.email });
          ok.hidden = false; ok.textContent = j.msg;
          const sales = j.pay && j.pay.sales;
          if (!j.sent && sales) ok.insertAdjacentHTML('beforeend', ` <a class="btn sm" target="_blank" rel="noopener" href="https://wa.me/${esc(sales)}?text=${encodeURIComponent(fmt(T.forgotWaMsg, { e: data.email }))}">${esc(T.forgotWa)}</a>`);
          return;
        }
        if (reset) {
          const j = await api('reset', { token: resetToken(), password: data.password });
          history.replaceState(null, '', location.pathname + location.search);
          tab = 'home'; store.set('hl_tab', tab); return start(j);
        }
        const j = await api(reg ? 'register' : 'login', data); tab = 'home'; store.set('hl_tab', tab); start(j);
      } catch (x) { err.textContent = x.message; btn.disabled = false; }
    });
    const first = reg ? $('#aName') : reset ? $('#aPass') : $('#aEmail'); if (first) first.focus();
  }
  const resetToken = () => (location.hash.match(/^#reset=([\w.-]+)$/) || [])[1] || '';

  // ---------- dashboard ----------
  function start(j) {
    me = j.me; cfg = j.config; clientLink = j.clientLink || ''; caseEmail = j.caseEmail || ''; cases = j.cases || []; if (j.wa) wa = j.wa; if (j.access) acc = j.access; pay = j.pay || {}; logins = j.logins || [];
    if (!navTabs().includes(tab) && tab !== 'profile') tab = 'home';
    if (!acc.active) tab = isOwner() ? 'plan' : 'home';
    dirty = false; store.set('hl_had', '1');
    $('#who').hidden = false; $('#logout').textContent = T.logout; $('#whoProfile').textContent = T.profile;
    renderWho();
    $('#savebar').hidden = false; $('#saveBtn').textContent = T.save;
    renderDash();
  }
  function renderWho() {
    $('#whoInit').textContent = initials(me.name); $('#whoName').textContent = me.name || me.email;
    $('#firmName').textContent = cfg.firm.name || '';
  }
  function setDirty(v) {
    dirty = v;
    const m = $('#saveMsg'); m.className = v ? 'dirty' : ''; m.textContent = v ? T.dirty : T.saved;
    $('#saveBtn').disabled = !v;
  }
  function renderDash() {
    $('#view').innerHTML = `
      <div class="dash${acc.active ? '' : ' locked'}">
        <aside class="side">
          <nav aria-label="Panel">${navTabs().map((k, i) => `<button type="button" data-tab="${k}" aria-current="${k === tab}"><span>${i ? '0' + i : ''}</span>${esc(T.tabs[k])}</button>`).join('')}</nav>
          ${isOwner() ? `<div class="status plan-status"><b>${esc(badge())}</b><button type="button" class="linkbtn" data-tab="plan">${esc(T.tabs.plan)}</button></div>`
            : `<div class="status plan-status"><b>${esc(cfg.firm.name)}</b>${esc(T.roleMember)}</div>`}
          ${wa.live && wa.number ? `<div class="status"><b><span class="dot on"></span>${esc(T.statusOn)}</b>+${esc(wa.number)}</div>` : `<div class="status"><b><span class="dot"></span>${esc(T.statusH)}</b>${esc(T.statusP)}</div>`}
        </aside>
        <section class="panel" id="panel"></section>
      </div>`;
    $('.side').addEventListener('click', e => {
      const b = e.target.closest('[data-tab]'); if (!b) return;
      if (!acc.active && isOwner() && b.dataset.tab !== 'plan') return;
      go(b.dataset.tab);
    });
    renderPanel(); setDirty(dirty);
  }
  const day = t => new Date(t).toLocaleDateString(T.locale, { day: 'numeric', month: 'long', year: 'numeric' });
  const badge = () => !acc.active ? T.expiredBadge : acc.trial ? fmt(T.trialBadge, { n: acc.daysLeft }) : fmt(T.paidBadge, { d: day(acc.until) });
  const memberById = id => cfg.members.find(m => m.id === id);
  const memberOpts = (sel, blank) => `<option value="">${esc(blank)}</option>` + cfg.members.map(m => `<option value="${m.id}"${m.id === sel ? ' selected' : ''}>${esc(m.name || T.newMember)}</option>`).join('');

  // Onboarding checklist on the home tab. "Seen" steps are remembered in this browser.
  function steps() {
    const seen = k => !!store.get('hl_seen_' + k);
    return [
      ['team', cfg.members.some(m => m.phone && m.areas.length)],
      ['routing', seen('routing')],
      ['hot', seen('hot')],
      ['test', seen('test')],
      ['plan', !acc.trial],
    ];
  }
  function linkBox() {
    if (!clientLink) return '';
    return `<div class="linkbox"><h3>${esc(T.linkH)}</h3><p class="fine">${esc(T.linkP)}</p>
      <div class="linkrow"><input id="cLink" readonly value="${esc(decodeURIComponent(clientLink))}" aria-label="${esc(T.linkH)}"><button type="button" class="btn sm" id="cCopy">${esc(T.copy)}</button><a class="btn sm ghost" target="_blank" rel="noopener" href="${esc(clientLink)}">${esc(T.open)}</a></div>
      <p class="fine">${esc(T.tryClient)}</p></div>`;
  }
  function mailBox() {
    if (!caseEmail) return '';
    return `<div class="linkbox"><h3>✉️ ${esc(T.mailH)}</h3><p class="fine">${esc(T.mailP)}</p>
      <div class="linkrow"><input id="mLink" readonly value="${esc(caseEmail)}" aria-label="${esc(T.mailH)}"><button type="button" class="btn sm" id="mCopy">${esc(T.copy)}</button></div>
      <details class="mailhow"><summary>${esc(T.mailHow)}</summary><ul>${T.mailSteps.map(x => `<li>${x}</li>`).join('')}</ul></details>
      <details class="mailhow"${cfg.firm.mailCopy ? ' open' : ''}><summary>${esc(T.mailDirect)}</summary><p class="fine">${esc(T.mailDirectP)}</p>
        <label for="mCopyTo" class="fine"><b>${esc(T.mailCopyL)}</b></label><input id="mCopyTo" type="email" data-bind="firm.mailCopy" value="${esc(cfg.firm.mailCopy || '')}" placeholder="info@…"></details></div>`;
  }
  function casesBox() {
    const when = t => new Date(t).toLocaleString(T.htmlLang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    return `<h3>${esc(T.casesH)}</h3>${cases.length ? `<ul class="caselist">${cases.map(c => `<li>
      <div><b>${c.hot ? '🔥 ' : ''}${c.mail ? '✉️ ' : ''}${esc(c.client)}</b> <span class="muted">· ${esc(c.area)}</span><small>${esc(c.title || '')}</small></div>
      <div class="cmeta"><span class="pill${c.status === 'declinado' ? ' off' : ''}">${esc(T.cst[c.status] || c.status)}</span><small>${esc(c.toName || T.unassigned)} · ${esc(when(c.created))}</small>${c.phone ? `<a class="linkbtn" target="_blank" rel="noopener" href="https://wa.me/${esc(c.phone)}">+${esc(c.phone)}</a>` : ''}${c.email ? `<a class="linkbtn" href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : ''}</div>
    </li>`).join('')}</ul>` : `<p class="empty">${esc(T.casesEmpty)}</p>`}`;
  }
  function wireLink(p) {
    const mb = p.querySelector('#mCopy');
    if (mb) mb.onclick = async () => { try { await navigator.clipboard.writeText(caseEmail); } catch (_) { const i = p.querySelector('#mLink'); i.select(); document.execCommand('copy'); } mb.textContent = T.copied; setTimeout(() => { mb.textContent = T.copy; }, 1800); };
    const b = p.querySelector('#cCopy'); if (!b) return;
    b.onclick = async () => { try { await navigator.clipboard.writeText(clientLink); } catch (_) { const i = p.querySelector('#cLink'); i.value = clientLink; i.select(); document.execCommand('copy'); } b.textContent = T.copied; setTimeout(() => { b.textContent = T.copy; }, 1800); };
  }
  function renderMemberHome(p) {
    const m = myMember() || { areas: [], max: 0, phone: '' };
    p.innerHTML = `
      <h2>${fmt(T.homeH, { n: esc((me.name || '').split(' ')[0]) })}</h2><p class="lead">${esc(fmt(T.mHomeP, { f: cfg.firm.name }))}</p>
      ${acc.active ? '' : `<p class="note warnbox">${esc(fmt(T.memberExpired, { o: me.owner }))}</p>`}
      <div class="sums">
        <div><b class="sm">${esc(m.areas.map(a => T.areas[a]).join(', ') || T.noAreas)}</b><span>${esc(T.myAreas)}</span></div>
        <div><b>${m.max || '—'}</b><span>${esc(T.myMax)}</span></div>
        <div><b class="sm">${esc(m.phone || '—')}</b><span>${esc(T.myWa)}</span></div>
      </div>
      <div class="gorow">${Object.keys(T.mGo).map((k, i) => `<button type="button" class="btn sm${i ? ' ghost' : ''}" data-go="${k}">${esc(T.mGo[k])}</button>`).join('')}</div>
      ${linkBox()}${casesBox()}`;
    p.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go)); wireLink(p);
  }
  function renderHome(p) {
    if (!isOwner()) return renderMemberHome(p);
    const st = steps(), done = st.filter(x => x[1]).length, first = (me.name || '').split(' ')[0];
    const covered = AREAS.filter(a => cfg.members.some(m => m.active && m.areas.includes(a))).length;
    const next = (st.find(x => !x[1]) || [])[0];
    p.innerHTML = `
      <h2>${fmt(T.homeH, { n: esc(first) })}</h2><p class="lead">${esc(T.homeP)}</p>
      <div class="progress"><span style="width:${Math.round(done / st.length * 100)}%"></span></div>
      <p class="progress-l">${esc(done === st.length ? T.allDone : fmt(T.progress, { d: done, t: st.length }))}</p>
      <ol class="obsteps">${st.map(([k, ok], i) => `<li class="obstep${ok ? ' done' : ''}${k === next ? ' next' : ''}">
        <span class="num">${ok ? '✓' : i + 1}</span>
        <div><b>${esc(T.steps[k][0])}</b><small>${esc(fmt(T.steps[k][1], { n: acc.daysLeft }))}</small></div>
        ${ok ? `<span class="pill">${esc(T.stepDone)}</span>` : `<button type="button" class="btn sm${k === next ? '' : ' ghost'}" data-go="${k}">${esc(T.steps[k][2])}</button>`}
      </li>`).join('')}</ol>
      <div class="sums">
        <div><b>${cfg.members.length}</b><span>${esc(T.sumTeam)}</span></div>
        <div><b>${covered}/${AREAS.length}</b><span>${esc(T.sumAreas)}</span></div>
        ${acc.trial ? `<div><b>${acc.daysLeft}</b><span>${esc(T.sumTrial)}</span></div>` : `<div><b>${esc((T.plans[acc.plan] || [''])[0] || '✓')}</b><span>${esc(T.sumPlan)}</span></div>`}
      </div>
      ${linkBox()}${mailBox()}${casesBox()}`;
    p.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go)); wireLink(p);
  }
  function go(k) {
    tab = k; store.set('hl_tab', tab);
    $('#whoMenu').hidden = true; $('#whoBtn').setAttribute('aria-expanded', 'false');
    if (!$('.side')) renderDash();
    document.querySelectorAll('.side nav button').forEach(x => x.setAttribute('aria-current', x.dataset.tab === tab));
    renderPanel(); window.scrollTo({ top: 0 });
  }

  function renderProfile(p) {
    const m = myMember() || {}, q = m.quiet || (cfg.hot && cfg.hot.quiet) || {};
    const TZS = ['America/Bogota', 'America/Mexico_City', 'America/Lima', 'America/Santiago', 'America/Buenos_Aires', 'America/Sao_Paulo', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Europe/Lisbon', 'Europe/Madrid', 'Europe/London'];
    const tz = cfg.firm.tz || { es: 'America/Bogota', en: 'America/New_York', pt: 'Europe/Lisbon', br: 'America/Sao_Paulo' }[cfg.firm.lang] || 'America/Bogota';
    p.innerHTML = `
      <h2>${T.profileH}</h2>
      <div class="prof-head"><span class="avatar lg">${esc(initials(me.name))}</span><div><b>${esc(me.name)}</b><small>${esc(me.email)} · ${esc(isOwner() ? T.roleOwner : T.roleMember)}</small></div></div>
      <h3>${esc(T.meH)}</h3>
      <form class="firmbox" id="meForm">
        <div><label for="pName">${esc(T.mName)}</label><input id="pName" name="name" value="${esc(me.name)}" autocomplete="name" required></div>
        <div><label for="pPhone">${esc(T.mPhone)} <span class="muted">· ${esc(T.phoneHint)}</span></label><input id="pPhone" name="phone" type="tel" value="${esc(m.phone || '')}" autocomplete="tel"></div>
        <div><label>${esc(T.mEmail)}</label><p class="ro">${esc(me.email)}</p></div>
        <div class="span2"><h4 class="subh">${esc(T.ntfH)}</h4><p class="fine">${esc(T.ntfP)}</p>
          <div class="radios">${['wa', 'both', 'email'].map(k => `<label class="radio"><input type="radio" name="notify" value="${k}" ${(m.notify || 'wa') === k ? 'checked' : ''}><span><b>${esc(T.ntf[k][0])}</b><small>${esc(T.ntf[k][1])}</small></span></label>`).join('')}</div></div>
        <div class="span2"><h4 class="subh">${esc(T.quietH)}</h4><p class="fine">${esc(T.myQuietP)}</p>
          <label class="check"><input type="checkbox" name="qOn" ${q.on ? 'checked' : ''}> ${esc(T.quietOn)}</label>
          <div class="qrow"><label>${esc(T.from)} <input type="time" name="qFrom" value="${esc(q.from || '22:00')}"></label><label>${esc(T.to)} <input type="time" name="qTo" value="${esc(q.to || '07:00')}"></label></div>
          <label class="check"><input type="checkbox" name="qUrgent" ${q.urgent ? 'checked' : ''}> ${esc(T.quietUrgent)}</label></div>
        <div class="formfoot"><span class="msg" role="status"></span><button class="btn sm" type="submit">${esc(T.saveProfile)}</button></div>
      </form>
      <h3>${esc(T.firmH)}</h3>
      ${isOwner() ? `<div class="firmbox">
          <div><label for="fName">${esc(T.firmName)}</label><input id="fName" data-bind="firm.name" value="${esc(cfg.firm.name)}"></div>
          <div><label for="fWa">${esc(T.firmWa)}</label><input id="fWa" type="tel" data-bind="firm.whatsapp" value="${esc(cfg.firm.whatsapp)}"></div>
          <div><label for="fTz">${esc(T.tzL)}</label><select id="fTz" data-bind="firm.tz">${(TZS.includes(tz) ? TZS : [tz].concat(TZS)).map(z => `<option value="${z}" ${z === tz ? 'selected' : ''}>${z.split('/').pop().replace(/_/g, ' ')} (${z})</option>`).join('')}</select></div>
          <div class="formfoot"><span class="msg" role="status" id="firmMsg"></span><button class="btn sm" type="button" id="firmSave">${esc(T.save)}</button></div>
        </div>`
        : `<div class="firmbox"><div><label>${esc(T.firmName)}</label><p class="ro">${esc(cfg.firm.name)}</p></div><div><label>${esc(T.ownerL)}</label><p class="ro">${esc(me.owner || '')}</p></div></div>`}
      ${isOwner() ? `<h3>${esc(T.loginsH)}</h3><p class="note" style="margin-top:0">${esc(T.loginsP)}</p>
        <ul class="logins">${logins.map(l => `<li><span class="avatar">${esc(initials(l.name))}</span><div><b>${esc(l.name)}</b><small>${esc(l.email)}</small></div>
          <span class="pill${l.role === 'owner' || !l.pending ? ' ok' : ''}">${esc(l.role === 'owner' ? T.ownerL : l.pending ? T.invited : T.hasAccess)}</span></li>`).join('')}</ul>` : ''}
      <h3>${esc(T.passH)}</h3>
      <form class="firmbox" id="pwForm">
        <div><label for="pCur">${esc(T.curPass)}</label><input id="pCur" name="current" type="password" autocomplete="current-password" required></div>
        <div><label for="pNew">${esc(T.newPass)} <span class="muted">· ${esc(T.passHint)}</span></label><input id="pNew" name="password" type="password" autocomplete="new-password" minlength="8" required></div>
        <div class="formfoot"><span class="msg" role="status"></span><button class="btn sm ghost" type="submit">${esc(T.passH)}</button></div>
      </form>`;
    const wire = (id, action, after) => $(id).addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, msg = f.querySelector('.msg'), btn = f.querySelector('button');
      btn.disabled = true; msg.className = 'msg'; msg.textContent = T.saving;
      try {
        const j = await api(action, Object.fromEntries(new FormData(f))); after(j, f);
        const m2 = $(id + ' .msg'); m2.className = 'msg'; m2.textContent = action === 'password' ? T.passOk : T.profileOk; return;
      }
      catch (x) { if (x.status === 401) return renderAuth('login', x.message); msg.className = 'msg bad'; msg.textContent = x.message; }
      btn.disabled = false;
    });
    wire('#meForm', 'profile', j => {
      me = j.me; const keep = dirty ? cfg : null; cfg = j.config;
      if (keep) { cfg.firm = keep.firm; } logins = j.logins || logins; renderWho(); renderProfile(p);
      if (keep) $('#saveBtn').click(); // also save the firm name/WhatsApp if they were edited
    });
    const fs = p.querySelector('#firmSave');
    if (fs) fs.onclick = async () => {
      $('#saveBtn').click();
      const m = p.querySelector('#firmMsg');
      for (let i = 0; i < 40 && $('#saveMsg').textContent === T.saving; i++) await new Promise(r => setTimeout(r, 150));
      await new Promise(r => setTimeout(r, 300));
      if (m) { m.className = 'msg' + (dirty ? ' bad' : ' ok'); m.textContent = $('#saveMsg').textContent; }
    };
    wire('#pwForm', 'password', (j, f) => f.reset());
  }
  // Team members (not the owner) see the setup but can't change it.
  function lockPanel(p) {
    p.querySelectorAll('input, select, textarea, button').forEach(el => { if (!el.closest('#simForm') && !el.dataset.go) el.disabled = true; });
    p.querySelectorAll('#addMember, [data-remove], .access').forEach(el => el.remove());
    p.querySelector('h2').insertAdjacentHTML('afterend', `<p class="note readonly">${esc(fmt(T.readOnly, { o: me.owner || '' }))}</p>`);
  }

  function renderPanel() {
    const p = $('#panel');
    if (tab === 'profile') renderProfile(p);
    if (['routing', 'hot', 'test'].includes(tab)) store.set('hl_seen_' + tab, '1');
    if (tab === 'home') renderHome(p);
    if (tab === 'team') {
      p.innerHTML = `
        <h2>${T.teamH}</h2><p class="lead">${esc(T.teamP)}</p>
        <h3>${esc(T.tabs.team)} · ${cfg.members.length}</h3>
        <div id="members">${cfg.members.map(memberCard).join('')}</div>
        <button type="button" class="btn ghost add" id="addMember">${esc(T.add)}</button>`;
      $('#addMember').onclick = () => {
        cfg.members.push({ id: rid(), name: '', phone: '', email: '', role: 'abogado', areas: [], max: 10, active: true });
        setDirty(true); renderPanel();
        const cards = document.querySelectorAll('.member'); cards[cards.length - 1].querySelector('input').focus();
      };
    }
    if (tab === 'routing') {
      p.innerHTML = `
        <h2>${T.routeH}</h2><p class="lead">${esc(T.routeP)}</p>
        <table class="rules"><thead><tr><th>${esc(T.colArea)}</th><th>${esc(T.colMode)}</th><th>${esc(T.colWho)}</th><th>${esc(T.colCc)}</th></tr></thead>
        <tbody>${AREAS.map(routeRow).join('')}</tbody></table>
        <div class="fallback"><span>${esc(T.fallbackL)}</span><select data-bind="fallback" aria-label="${esc(T.fallbackL)}">${memberOpts(cfg.fallback, T.pick)}</select></div>`;
    }
    if (tab === 'hot') {
      const h = cfg.hot;
      const desc = k => {
        if (k === 'plazo') return esc(T.hot.plazo[1]).replace('{n}', `<input class="inline" type="number" min="1" max="60" data-bind="hot.days" data-num value="${h.days}" aria-label="${esc(T.days)}">`);
        if (k === 'monto') return esc(T.hot.monto[1]).replace('{n}', `${esc(T.currency)} <input class="inline" style="width:140px" type="number" min="0" step="1000" data-bind="hot.amount" data-num value="${h.amount}" aria-label="${esc(T.currency)}">`);
        if (k === 'palabras') return esc(T.hot.palabras[1]) + `<input class="wide" data-bind="hot.keywords" data-list value="${esc(h.keywords.join(', '))}" placeholder="${esc(T.kwPh)}">`;
        return esc(T.hot[k][1]);
      };
      p.innerHTML = `
        <h2>${T.hotH}</h2><p class="lead">${esc(T.hotP)}</p>
        <div class="opts">${HOT.map(k => `<div class="opt"><input type="checkbox" id="h_${k}" data-bind="hot.rules.${k}" ${h.rules[k] ? 'checked' : ''}><div><label for="h_${k}" style="all:unset;cursor:pointer"><b>${esc(T.hot[k][0])}</b></label><small>${desc(k)}</small></div></div>`).join('')}</div>
        <div class="grid2">
          <div><h3>${esc(T.notifyH)}</h3><div class="radio">${Object.keys(T.notify).map(k => `<label><input type="radio" name="notify" value="${k}" data-bind="hot.notify" ${h.notify === k ? 'checked' : ''}>${esc(T.notify[k])}</label>`).join('')}</div></div>
          <div><h3>${esc(T.quietH)}</h3><p>${esc(T.quietP)}</p>
            <label class="check" style="margin:8px 0"><input type="checkbox" data-bind="hot.quiet.on" ${h.quiet.on ? 'checked' : ''}> ${esc(T.quietOn)}</label>
            <div class="grid2" style="gap:16px;grid-template-columns:1fr 1fr">
              <div><label for="qf">${esc(T.from)}</label><input id="qf" type="time" data-bind="hot.quiet.from" value="${h.quiet.from}"></div>
              <div><label for="qt">${esc(T.to)}</label><input id="qt" type="time" data-bind="hot.quiet.to" value="${h.quiet.to}"></div>
            </div>
            <label class="check"><input type="checkbox" data-bind="hot.quiet.urgent" ${h.quiet.urgent ? 'checked' : ''}> ${esc(T.quietUrgent)}</label>
          </div>
        </div>`;
    }
    if (tab === 'autos') {
      p.innerHTML = `
        <h2>${T.autosH}</h2><p class="lead">${esc(T.autosP)}</p>
        <div class="opts">${AUTOS.map(k => `<div class="opt"><input type="checkbox" id="a_${k}" data-bind="autos.${k}" ${cfg.autos[k] ? 'checked' : ''}><div><label for="a_${k}" style="all:unset;cursor:pointer"><b>${esc(T.autos[k][0])}</b></label><small>${esc(T.autos[k][1])}</small>
          ${k === 'agenda' ? `<small style="margin-top:8px">${esc(T.digest)} <input class="inline" type="time" data-bind="digestTime" value="${cfg.digestTime}" aria-label="${esc(T.digest)}"></small>` : ''}</div></div>`).join('')}</div>
        <p class="note">${esc(T.autosNote)}</p>`;
    }
    if (tab === 'test') renderSim();
    if (tab === 'plan') {
      const viaMp = LANG === 'es' && !!pay.mp, online = viaMp || !!pay.stripe;
      const sales = p => pay.sales ? `https://wa.me/${pay.sales}?text=${encodeURIComponent(fmt(T.salesMsg, { p: T.plans[p][0], f: cfg.firm.name || me.name }))}` : (T.site.startsWith('http') ? T.site : '/' + T.site.replace(/^\//, '')) + '#empezar';
      p.innerHTML = `
        <h2>${T.planH}</h2>
        ${payMsg ? `<p class="note ${payMsg === T.activated ? 'okbox' : 'warnbox'}">${esc(payMsg)}</p>` : ''}
        <p class="lead">${esc(!acc.active ? T.planExpired : acc.trial ? fmt(T.planTrial, { n: acc.daysLeft }) : fmt(T.planPaid, { d: day(acc.until) }))}</p>
        <div class="paycards">${Object.keys(T.plans).map(k => `<div class="paycard${k === 'inicial' ? ' feat' : ''}${acc.plan === k ? ' current' : ''}">
          <h3>${esc(T.plans[k][0])}</h3><p class="price">${esc(T.plans[k][1])} <span>${esc(T.per)}</span></p><p>${esc(T.plans[k][2])}</p>
          ${online ? `<button type="button" class="btn${k === 'inicial' ? '' : ' ghost'}" data-buy="${k}">${esc(T.salesBtn)}</button>` : pay[k] ? `<a class="btn" href="${esc(pay[k])}" target="_blank" rel="noopener">${esc(T.payBtn)}</a>` : `<a class="btn${k === 'inicial' ? '' : ' ghost'}" href="${esc(sales(k))}" target="_blank" rel="noopener">${esc(T.salesBtn)}</a>`}
        </div>`).join('')}</div>
        ${online ? `<p class="note">${esc(viaMp ? T.payFreeMp : T.payFree)}</p>` : ''}
        ${pay.portal ? `<p><button type="button" class="btn ghost" id="portalBtn">${esc(T.manage)}</button></p>` : ''}
        ${!acc.active ? `<p class="note">${esc(T.planKeep)}</p>` : ''}`;
      const go = async (btn, action, data) => {
        const was = btn.textContent; btn.disabled = true; btn.textContent = T.opening;
        try { const j = await api(action, data); if (j.url) { location.href = j.url; return; } throw new Error(T.errNet); }
        catch (x) { btn.disabled = false; btn.textContent = was; payMsg = x.message; renderDash(); }
      };
      p.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => go(b, 'checkout', { plan: b.dataset.buy })));
      const pb = p.querySelector('#portalBtn'); if (pb) pb.addEventListener('click', () => go(pb, 'portal'));
    }
    if (!isOwner() && ['team', 'routing', 'hot', 'autos'].includes(tab)) lockPanel(p);
    $('#savebar').hidden = !isOwner() || !acc.active || (['home', 'plan', 'profile'].includes(tab) && !dirty);
  }

  function memberCard(m, i) {
    return `<article class="member${m.active ? '' : ' off'}" data-i="${i}">
      <div class="row">
        <div><label>${esc(T.mName)}</label><input data-m="name" value="${esc(m.name)}" autocomplete="off" aria-label="${esc(T.mName)}"></div>
        <div><label>${esc(T.mPhone)} <span class="muted">· ${esc(T.phoneHint)}</span></label><input data-m="phone" type="tel" placeholder="+57 300 123 4567" value="${esc(m.phone)}" aria-label="${esc(T.mPhone)}"></div>
        <div><label>${esc(T.mEmail)} <span class="muted">· ${esc(T.optional)}</span></label><input data-m="email" type="email" value="${esc(m.email)}" aria-label="${esc(T.mEmail)}"></div>
      </div>
      <div class="row2">
        <div><label>${esc(T.mRole)}</label><select data-m="role" aria-label="${esc(T.mRole)}">${Object.keys(T.roles).map(r => `<option value="${r}"${m.role === r ? ' selected' : ''}>${esc(T.roles[r])}</option>`).join('')}</select></div>
        <div><label>${esc(T.mMax)}</label><input data-m="max" type="number" min="1" max="99" value="${m.max}" aria-label="${esc(T.mMax)}"></div>
        <div></div>
      </div>
      <label>${esc(T.mAreas)}</label>
      <div class="chips">${AREAS.map(a => `<button type="button" class="chip" data-area="${a}" aria-pressed="${m.areas.includes(a)}">${esc(T.areas[a])}</button>`).join('')}</div>
      ${accessRow(m)}
      <div class="member-foot">
        <label class="check"><input type="checkbox" data-m="active" ${m.active ? 'checked' : ''}> ${esc(T.mActive)}</label>
        ${cfg.members.length > 1 ? `<button type="button" class="linkbtn" data-remove>${esc(T.remove)}</button>` : ''}
      </div>
    </article>`;
  }

  function accessRow(m) {
    if (!isOwner()) return '';
    const email = (m.email || '').trim().toLowerCase();
    if (email && email === me.email) return `<div class="access"><span class="pill ok">${esc(T.ownerL)}</span><small>${esc(T.roleOwner)}</small></div>`;
    if (!email) return `<div class="access"><small>${esc(T.needEmail)}</small></div>`;
    const l = logins.find(x => x.email === email);
    const saved = (cfg.members.find(x => x.id === m.id) && !dirty);
    if (!l) return `<div class="access"><small>${esc(T.accessL)}</small>${saved ? `<button type="button" class="btn sm ghost" data-invite="${esc(email)}">${esc(T.invite)}</button>` : `<small class="muted">${esc(T.saveFirst)}</small>`}</div>`;
    return `<div class="access"><span class="pill${l.pending ? '' : ' ok'}">${esc(l.pending ? T.invited : T.hasAccess)}</span>
      ${l.pending ? `<button type="button" class="linkbtn" data-invite="${esc(email)}">${esc(T.resend)}</button>` : ''}
      <button type="button" class="linkbtn" data-revoke="${esc(email)}">${esc(T.revoke)}</button></div>`;
  }
  async function accessAction(kind, email, btn) {
    if (kind === 'revoke' && !confirm(fmt(T.confirmRevoke, { e: email }))) return;
    btn.disabled = true;
    try {
      const j = await api(kind, { email });
      logins = j.logins || logins; renderPanel();
      if (j.invited) { if (j.invited.sent) alert(fmt(T.inviteSent, { e: email })); else prompt(T.inviteLink, j.invited.link); }
    } catch (x) { btn.disabled = false; if (x.status === 401) return renderAuth('login', x.message); alert(x.message); }
  }

  function routeRow(a) {
    const r = cfg.routing[a] || { mode: 'rotacion', member: '', cc: '' };
    const people = cfg.members.filter(m => m.areas.includes(a) && m.active);
    const who = people.length ? people.map(m => m.name).join(', ') : `<span class="warn">${esc(T.nobody)}</span>`;
    return `<tr data-area="${a}">
      <td>${esc(T.areas[a])}<span class="who">${r.mode === 'no' ? esc(T.noArea) : people.length ? esc(who) : who}</span></td>
      <td><select data-r="mode" aria-label="${esc(T.colMode)} · ${esc(T.areas[a])}">${Object.keys(T.modes).map(k => `<option value="${k}"${r.mode === k ? ' selected' : ''}>${esc(T.modes[k])}</option>`).join('')}</select></td>
      <td>${r.mode === 'fijo' ? `<select data-r="member" aria-label="${esc(T.colWho)} · ${esc(T.areas[a])}">${memberOpts(r.member, T.pick)}</select>` : `<span class="muted">${r.mode === 'no' ? T.none : esc(T.inArea)}</span>`}</td>
      <td>${r.mode === 'no' ? '' : `<select data-r="cc" aria-label="${esc(T.colCc)} · ${esc(T.areas[a])}">${memberOpts(r.cc, T.none)}</select>`}</td>
    </tr>`;
  }

  // ---------- simulator ----------
  const load = {}; let turn = 0;
  function renderSim() {
    const s = sim || (sim = { client: T.tClientV, area: 'laboral', msg: T.tMsgV, time: '23:14', flags: { plazo: true } });
    $('#panel').innerHTML = `
      <h2>${T.testH}</h2><p class="lead">${esc(T.testP)}</p>
      <div class="watry">
        <div><h3>${esc(T.waH)}</h3>
          <ol>${T.waSteps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
          <p class="fine">${esc(T.waMate)}</p></div>
        ${wa.number && wa.live ? `<div class="watry-cta"><b>+${esc(wa.number)}</b><a class="btn" target="_blank" rel="noopener" href="https://wa.me/${esc(wa.number)}?text=${encodeURIComponent(T.waTry)}">${esc(T.waBtn)}</a></div>`
          : `<div class="watry-cta"><span class="muted">${esc(T.waOff)}</span></div>`}
      </div>
      <div class="sim">
        <form id="simForm">
          <div class="grid2">
            <div><label for="sC">${esc(T.tClient)}</label><input id="sC" name="client" value="${esc(s.client)}"></div>
            <div><label for="sA">${esc(T.tArea)}</label><select id="sA" name="area">${AREAS.map(a => `<option value="${a}"${s.area === a ? ' selected' : ''}>${esc(T.areas[a])}</option>`).join('')}</select></div>
          </div>
          <label for="sM">${esc(T.tMsg)}</label><textarea id="sM" name="msg">${esc(s.msg)}</textarea>
          <label for="sT">${esc(T.tTime)}</label><input id="sT" name="time" type="time" value="${s.time}" style="max-width:160px">
          <label>${esc(T.tFacts)}</label>
          <div class="checks">${Object.keys(T.tFlags).map(k => `<label class="check"><input type="checkbox" name="f_${k}" ${s.flags[k] ? 'checked' : ''}> ${esc(T.tFlags[k])}</label>`).join('')}</div>
          <button class="btn" type="submit" style="margin-top:18px">${esc(T.tRun)}</button>
        </form>
        <div class="result" id="simOut"><p class="empty">${esc(T.tEmpty)}</p></div>
      </div>`;
    $('#simForm').addEventListener('submit', e => {
      e.preventDefault();
      const d = new FormData(e.target);
      sim = { client: d.get('client'), area: d.get('area'), msg: d.get('msg'), time: d.get('time') || '12:00', flags: {} };
      Object.keys(T.tFlags).forEach(k => { sim.flags[k] = d.get('f_' + k) === 'on'; });
      showResult(simulate(sim));
    });
  }
  function simulate(s) {
    const A = T.areas[s.area], r = cfg.routing[s.area];
    const mode = r ? r.mode : 'rotacion';
    const fallback = memberById(cfg.fallback) || cfg.members[0];
    let to = null, why;
    if (mode === 'no') return { declined: true, why: fmt(T.why.no, { a: A }) };
    const pool = cfg.members.filter(m => m.active && m.areas.includes(s.area));
    if (mode === 'fijo') { const m = memberById(r.member); if (m && m.active) { to = m; why = fmt(T.why.fijo, { a: A }); } }
    else if (pool.length && mode === 'carga') { to = pool.slice().sort((x, y) => ((load[x.id] || 0) / x.max) - ((load[y.id] || 0) / y.max))[0]; why = fmt(T.why.carga, { a: A }); }
    else if (pool.length) { to = pool[turn++ % pool.length]; why = fmt(T.why.rotacion, { a: A }); }
    if (!to) { to = fallback; why = fmt(r ? T.why.fallback : (pool.length ? T.why.fallback : T.why.noRule), { a: A }); }
    if (to) load[to.id] = (load[to.id] || 0) + 1;

    const h = cfg.hot, reasons = [];
    ['plazo', 'detencion', 'medidas', 'monto', 'cliente'].forEach(k => { if (h.rules[k] && s.flags[k]) reasons.push(T.reasons[k]); });
    if (h.rules.palabras) { const text = norm(s.msg); const k = h.keywords.find(w => w && text.includes(norm(w))); if (k) reasons.push(fmt(T.reasons.palabras, { k })); }
    const hot = reasons.length > 0;

    const alert = new Map();
    if (to) alert.set(to.id, to);
    if (h.notify === 'socios') cfg.members.filter(m => m.role === 'socio' && m.active).forEach(m => alert.set(m.id, m));
    if (h.notify === 'todos') pool.forEach(m => alert.set(m.id, m));
    const cc = r && memberById(r.cc); if (cc) alert.set(cc.id, cc);

    const mins = t => { const [a, b] = t.split(':').map(Number); return a * 60 + b; };
    const q = h.quiet, t = mins(s.time), f = mins(q.from), e = mins(q.to);
    const quiet = q.on && (f > e ? (t >= f || t < e) : (t >= f && t < e));
    const when = !quiet ? T.now : hot && q.urgent ? T.nowQuiet : fmt(T.later, { t: q.to });
    const lines = [fmt(hot ? T.waHot : T.waNew, { a: A }), `${s.client} · ${s.msg.length > 110 ? s.msg.slice(0, 110) + '…' : s.msg}`];
    if (hot) lines.push('⚠️ ' + reasons.join(' · '));
    return { to, why, hot, reasons, alert: [...alert.values()], when, wa: lines.join('\n') };
  }
  function showResult(r) {
    const o = $('#simOut');
    if (r.declined) { o.innerHTML = `<dl><dt>${esc(T.rWho)}</dt><dd>—</dd><dt>${esc(T.rWhy)}</dt><dd>${esc(r.why)}. ${esc(T.noArea)}</dd></dl>`; return; }
    o.innerHTML = `<dl>
        <dt>${esc(T.rWho)}</dt><dd><b>${esc(r.to ? r.to.name || T.newMember : '—')}</b></dd>
        <dt>${esc(T.rWhy)}</dt><dd>${esc(r.why)}</dd>
        <dt>${esc(T.rHot)}</dt><dd>${r.hot ? '🔥 ' + esc(T.yes) + ' · ' + esc(r.reasons.join(', ')) : esc(T.no)}</dd>
        <dt>${esc(T.rAlert)}</dt><dd>${esc(r.alert.map(m => m.name || T.newMember).join(', ') || '—')}</dd>
        <dt>${esc(T.rWhen)}</dt><dd>${esc(r.when)}</dd>
      </dl>
      ${r.to ? `<div class="swa"><small>${esc(fmt(T.waTo, { n: r.to.name || T.newMember }))}</small><div class="m">${esc(r.wa)}</div>
        <div class="qr">${T.waBtns.map(b => `<span>${esc(b)}</span>`).join('')}</div></div>` : ''}`;
  }

  // ---------- edits (event delegation over the panel) ----------
  function setPath(path, v) {
    const ks = path.split('.'); let o = cfg;
    ks.slice(0, -1).forEach(k => { o = o[k] = o[k] || {}; });
    o[ks[ks.length - 1]] = v;
  }
  document.addEventListener('input', e => onEdit(e.target, false));
  document.addEventListener('change', e => onEdit(e.target, true));
  function onEdit(el, committed) {
    if (!cfg || !el.closest('#panel') || el.closest('#simForm')) return;
    if (el.dataset.bind) {
      let v = el.type === 'checkbox' ? el.checked : el.value;
      if ('num' in el.dataset) v = Number(v) || 0;
      if ('list' in el.dataset) v = v.split(',').map(x => x.trim()).filter(Boolean);
      if (el.type === 'radio' && !el.checked) return;
      setPath(el.dataset.bind, v);
      if (el.dataset.bind === 'firm.name') $('#firmName').textContent = v;
      setDirty(true);
    }
    const card = el.closest('.member');
    if (card && el.dataset.m) {
      const m = cfg.members[+card.dataset.i], k = el.dataset.m;
      m[k] = k === 'active' ? el.checked : k === 'max' ? Math.max(1, Math.min(99, parseInt(el.value, 10) || 1)) : el.value;
      if (k === 'active') card.classList.toggle('off', !el.checked);
      setDirty(true);
    }
    const row = el.closest('tr[data-area]');
    if (row && el.dataset.r && committed) {
      const a = row.dataset.area, r = cfg.routing[a] = Object.assign({ mode: 'rotacion', member: '', cc: '' }, cfg.routing[a]);
      r[el.dataset.r] = el.value;
      setDirty(true);
      if (el.dataset.r === 'mode') row.outerHTML = routeRow(a);
    }
  }
  document.addEventListener('click', e => {
    if (!cfg) return;
    const chip = e.target.closest('.member .chip[data-area]');
    if (chip) {
      const m = cfg.members[+chip.closest('.member').dataset.i], a = chip.dataset.area;
      m.areas = m.areas.includes(a) ? m.areas.filter(x => x !== a) : m.areas.concat(a);
      chip.setAttribute('aria-pressed', m.areas.includes(a)); setDirty(true); return;
    }
    const rm = e.target.closest('[data-remove]');
    if (rm) {
      const i = +rm.closest('.member').dataset.i, m = cfg.members[i];
      if (!confirm(fmt(T.confirmRemove, { n: m.name || T.newMember }))) return;
      cfg.members.splice(i, 1);
      if (cfg.fallback === m.id) cfg.fallback = cfg.members[0].id;
      Object.values(cfg.routing).forEach(r => { if (r.member === m.id) r.member = ''; if (r.cc === m.id) r.cc = ''; });
      setDirty(true); renderPanel();
    }
  });

  $('#saveBtn').addEventListener('click', async () => {
    if (cfg.members.some(m => !m.name.trim())) { const s = $('#saveMsg'); s.className = 'bad'; s.textContent = T.errName; return; }
    const btn = $('#saveBtn'), msg = $('#saveMsg');
    btn.disabled = true; msg.className = ''; msg.textContent = T.saving;
    try {
      const j = await api('save', { config: cfg });
      cfg = j.config; if (j.clientLink) clientLink = j.clientLink; if (j.caseEmail) caseEmail = j.caseEmail; if (j.cases) cases = j.cases; if (j.wa) wa = j.wa; if (j.access) acc = j.access; if (j.logins) logins = j.logins; setDirty(false); renderWho();
      if (tab !== 'test') renderPanel();
    } catch (x) {
      if (x.status === 401) { dirty = false; return renderAuth('login', x.message); }
      if (x.status === 402) { acc = x.data.access || { active: false }; tab = 'plan'; return renderDash(); }
      msg.className = 'bad'; msg.textContent = x.message; btn.disabled = false;
    }
  });
  $('#logout').addEventListener('click', async () => {
    if (dirty && !confirm(T.leave)) return;
    try { await api('logout'); } catch (_) {}
    me = cfg = null; dirty = false; renderAuth('login');
  });
  // Header: the logo goes to Home while logged in (the public site only when logged out); profile menu.
  $('#brand').addEventListener('click', e => { if (me) { e.preventDefault(); go('home'); } });
  $('#whoBtn').addEventListener('click', e => {
    e.stopPropagation(); const m = $('#whoMenu'); m.hidden = !m.hidden; $('#whoBtn').setAttribute('aria-expanded', String(!m.hidden));
  });
  document.addEventListener('click', e => { if (!e.target.closest('#who')) { $('#whoMenu').hidden = true; $('#whoBtn').setAttribute('aria-expanded', 'false'); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') $('#whoMenu').hidden = true; });
  $('#whoProfile').addEventListener('click', () => go('profile'));
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-invite], [data-revoke]'); if (!b || !b.closest('#panel')) return;
    accessAction(b.dataset.invite ? 'invite' : 'revoke', b.dataset.invite || b.dataset.revoke, b);
  });
  addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  // ---------- boot ----------
  // First visit opens "Create account"; anyone who has logged in on this browser before gets "Log in".
  if (resetToken()) renderAuth('reset');
  else if (/^cs_\w+$/.test(new URLSearchParams(location.search).get('paid') || '') || /^[\w-]{8,64}$/.test(new URLSearchParams(location.search).get('preapproval_id') || '')) {
    // back from Stripe Checkout (?paid=cs_…) or Mercado Pago (?preapproval_id=…): confirm the payment, then show the plan tab
    const q = new URLSearchParams(location.search), sid = q.get('paid') || q.get('preapproval_id');
    history.replaceState(null, '', location.pathname + '?lang=' + LANG);
    api('paid', { session: sid }).then(j => { payMsg = j.activated ? T.activated : T.payPending; tab = 'plan'; start(j); })
      .catch(x => renderAuth(store.get('hl_had') ? 'login' : 'reg', x.status === 401 ? '' : x.message));
  }
  else api('me').then(start).catch(x => renderAuth(store.get('hl_had') ? 'login' : 'reg', x.status === 401 ? '' : x.message));
})();

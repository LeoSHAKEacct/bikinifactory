// WhatsApp webhook for Holly's number (Meta Cloud API).
// Clients: a person opens the firm's link (wa.me/<Holly>?text=… (ref ABC123)). Holly (Claude, see _intake.js)
//   interviews them, writes the summary, routes the case with the firm's rules and alerts the lawyer.
//   A lawyer plays the client by writing anything except "prueba" (and "salir" to stop).
// Lawyers (phones on a firm's team): get case alerts with buttons: take it, pass it to a colleague, see the summary.
//   "prueba" from a lawyer sends a sample case to try the buttons.
// GET answers Meta's webhook verification; POST receives messages (X-Hub-Signature-256 checked with META_APP_SECRET, the 32-char App secret).
const crypto = require('crypto');
const { ready } = require('./_store');
const db = require('./_db');
const billing = require('./_pay');
const { waReady, digits, send, text, buttons, listMsg, upload } = require('./_wa');
const intake = require('./_intake');
const consult = require('./_consult');
const { sendMail } = require('./_mail');
let waitUntil = p => p; try { ({ waitUntil } = require('@vercel/functions')); } catch (_) {}

const L = {
  es: {
    expired: 'Tu prueba gratuita de 15 días terminó. Activa tu plan en https://ley.hollyai.app/app para seguir recibiendo casos aquí.',
    unknown: 'Hola 👋 Soy Holly, de HollyAI Ley.\n\nPara probarme como abogado:\n1. Crea tu cuenta en https://ley.hollyai.app/app\n2. En «Equipo», añade tu WhatsApp con código de país y guarda.\n3. Escríbeme «prueba» aquí.',
    alert: (c, who) => `🔥 Caso prioritario · ${c.area}\n${c.client} · despido sin pago de liquidación (4 años).\nPendiente: liquidación, vacaciones, prima.\n⚠️ Revisar plazo de reclamación.\n📅 Cita propuesta: jueves 10:00 · 📎 3 documentos${who ? `\n\n↪️ Te lo pasó ${who}.` : ''}\n\n(Caso de prueba)`,
    take: '✅ Lo tomo', pass: '↪️ Pasar a colega', sum: '📄 Ver resumen',
    taken: c => `Listo ✅ El caso de ${c.client} es tuyo. Le confirmé la cita del jueves a las 10:00 y le pedí los documentos que faltan.`,
    pick: '¿A quién se lo paso? Elige a alguien de tu equipo.', pickBtn: 'Elegir colega',
    noMates: 'Aún no hay más personas en tu equipo. Añádelas en https://ley.hollyai.app/app (con su WhatsApp) y vuelve a probar.',
    passed: (c, n) => `Listo ✅ Asignado a ${n}. Le envié el resumen y los documentos, y avisé a ${c.client} del cambio.`,
    failMate: n => `No pude escribir a ${n}: WhatsApp solo deja escribirle si ha escrito a este número en las últimas 24 h. Pídele que me envíe «hola» y vuelve a pasárselo.`,
    summary: c => `📄 Resumen · ${c.client}\n\nÁrea: ${c.area}\nHechos: trabajó 4 años con contrato indefinido; lo despidieron el viernes sin pagarle la liquidación.\nPendiente: liquidación, vacaciones y prima.\nPruebas: contrato, carta de despido, últimas nóminas.\nUrgencia: alta · revisar plazo de reclamación.\nCita: jueves 10:00.\n\n(Resumen preliminar para revisión del abogado.)`,
    gone: 'Ese caso ya no está disponible. Escribe «prueba» para recibir uno nuevo.', cases: 'casos/día',
  },
  en: {
    expired: 'Your 15-day free trial has ended. Choose a plan at https://law.hollyai.app/app to keep getting cases here.',
    unknown: 'Hi 👋 I’m Holly from HollyAI Law.\n\nTo try me as an attorney:\n1. Create your account at https://law.hollyai.app/app\n2. Under “Team”, add your WhatsApp with country code and save.\n3. Text me “test” here.',
    alert: (c, who) => `🔥 Hot case · ${c.area}\n${c.client} · fired, final wages unpaid (4 years).\nOwed: final wages, accrued PTO, overtime.\n⚠️ Check filing deadline.\n📅 Proposed meeting: Thursday 10:00 am · 📎 3 documents${who ? `\n\n↪️ Passed to you by ${who}.` : ''}\n\n(Test case)`,
    take: '✅ I’ll take it', pass: '↪️ Pass it on', sum: '📄 Summary',
    taken: c => `Done ✅ ${c.client}’s case is yours. I confirmed Thursday at 10:00 am and asked for the missing documents.`,
    pick: 'Who should I pass it to? Pick someone from your team.', pickBtn: 'Choose colleague',
    noMates: 'There’s nobody else on your team yet. Add them at https://law.hollyai.app/app (with their WhatsApp) and try again.',
    passed: (c, n) => `Done ✅ Assigned to ${n}. I sent the summary and documents, and let ${c.client} know about the change.`,
    failMate: n => `I couldn’t message ${n}: WhatsApp only allows it if they wrote to this number in the last 24 hours. Ask them to text me “hi”, then pass it again.`,
    summary: c => `📄 Summary · ${c.client}\n\nArea: ${c.area}\nFacts: worked 4 years; fired last Friday and final wages were never paid.\nOwed: final wages, accrued PTO, overtime.\nEvidence: offer letter, termination letter, last pay stubs.\nUrgency: high · check filing deadline.\nMeeting: Thursday 10:00 am.\n\n(Preliminary summary for attorney review.)`,
    gone: 'That case is no longer available. Text “test” to get a new one.', cases: 'cases/day',
  },
  pt: {
    expired: 'O seu teste gratuito de 15 dias terminou. Ative o plano em https://lei.hollyai.app/app?lang=pt para continuar a receber casos aqui.',
    unknown: 'Olá 👋 Sou a Holly, da HollyAI Lei.\n\nPara me testar como advogado:\n1. Crie a sua conta em https://lei.hollyai.app/app?lang=pt\n2. Em «Equipa», adicione o seu WhatsApp com indicativo e guarde.\n3. Escreva-me «teste» aqui.',
    alert: (c, who) => `🔥 Caso prioritário · ${c.area}\n${c.client} · despedimento sem pagamento dos créditos (4 anos).\nEm dívida: compensação, férias, subsídios.\n⚠️ Verificar prazo de reclamação.\n📅 Reunião proposta: quinta 10:00 · 📎 3 documentos${who ? `\n\n↪️ Passado por ${who}.` : ''}\n\n(Caso de teste)`,
    take: '✅ Fico com ele', pass: '↪️ Passar a colega', sum: '📄 Ver resumo',
    taken: c => `Feito ✅ O caso de ${c.client} é seu. Confirmei a reunião de quinta às 10:00 e pedi os documentos em falta.`,
    pick: 'A quem o passo? Escolha alguém da equipa.', pickBtn: 'Escolher colega',
    noMates: 'Ainda não há mais pessoas na sua equipa. Adicione-as em https://lei.hollyai.app/app?lang=pt (com o WhatsApp) e teste de novo.',
    passed: (c, n) => `Feito ✅ Atribuído a ${n}. Enviei-lhe o resumo e os documentos e avisei ${c.client} da mudança.`,
    failMate: n => `Não consegui escrever a ${n}: o WhatsApp só o permite se essa pessoa escreveu para este número nas últimas 24 h. Peça-lhe que me envie «olá» e passe-o de novo.`,
    summary: c => `📄 Resumo · ${c.client}\n\nÁrea: ${c.area}\nFactos: trabalhou 4 anos sem termo; foi despedido na sexta sem receber os créditos.\nEm dívida: compensação, férias e subsídios.\nProvas: contrato, carta de despedimento, recibos.\nUrgência: alta · verificar prazo de reclamação.\nReunião: quinta 10:00.\n\n(Resumo preliminar para revisão do advogado.)`,
    gone: 'Esse caso já não está disponível. Escreva «teste» para receber outro.', cases: 'casos/dia',
  },
};
L.br = Object.assign({}, L.pt, {
  expired: 'Seu teste grátis de 15 dias terminou. Ative seu plano em https://lei.hollyai.app/app?lang=br para continuar recebendo casos aqui.',
  unknown: 'Oi 👋 Sou a Holly, da HollyAI Lei.\n\nPara me testar como advogado:\n1. Crie sua conta em https://lei.hollyai.app/app?lang=br\n2. Em “Equipe”, adicione seu WhatsApp com DDI e salve.\n3. Me mande “teste” aqui.',
  alert: (c, who) => `🔥 Caso prioritário · ${c.area}\n${c.client} · demissão sem pagamento da rescisão (4 anos).\nPendente: verbas rescisórias, férias, 13º, FGTS + 40%.\n⚠️ Verificar prazo prescricional.\n📅 Reunião proposta: quinta 10:00 · 📎 3 documentos${who ? `\n\n↪️ Passado por ${who}.` : ''}\n\n(Caso de teste)`,
  take: '✅ Assumo', pass: '↪️ Passar p/ colega',
  taken: c => `Pronto ✅ O caso de ${c.client} é seu. Confirmei a reunião de quinta às 10:00 e pedi os documentos que faltam.`,
  pick: 'Para quem eu passo? Escolha alguém da sua equipe.',
  noMates: 'Ainda não tem mais ninguém na sua equipe. Adicione em https://lei.hollyai.app/app?lang=br (com o WhatsApp) e teste de novo.',
  passed: (c, n) => `Pronto ✅ Direcionado para ${n}. Enviei o resumo e os documentos e avisei ${c.client} da mudança.`,
  failMate: n => `Não consegui escrever para ${n}: o WhatsApp só deixa se a pessoa mandou mensagem para este número nas últimas 24 h. Peça para ela me mandar “oi” e passe de novo.`,
  summary: c => `📄 Resumo · ${c.client}\n\nÁrea: ${c.area}\nFatos: trabalhou 4 anos com carteira assinada; foi demitido na sexta sem receber a rescisão.\nPendente: verbas rescisórias, férias, 13º, FGTS + 40%.\nProvas: CTPS, carta de demissão, holerites.\nUrgência: alta · verificar prazo prescricional.\nReunião: quinta 10:00.\n\n(Resumo preliminar para revisão do advogado.)`,
  gone: 'Esse caso não está mais disponível. Mande “teste” para receber outro.',
});
// Real cases (from client chats): alerts, summary, and what Holly tells the client.
const R = {
  es: {
    hot: a => `🔥 Caso prioritario · ${a}`, fresh: a => `📥 Caso nuevo · ${a}`,
    why: { plazo: 'Plazo cercano', detencion: 'Persona detenida', medidas: 'Medida urgente', monto: 'Cuantía alta', cliente: 'Ya es cliente', palabras: 'Palabra clave' },
    docs: n => `📎 ${n} documento${n === 1 ? '' : 's'}`, avail: '🗓️ ', by: w => `↪️ Te lo pasó ${w}.`,
    taken: c => `Listo ✅ El caso de ${c.client} es tuyo. Le avisé que lo contactarás. Escríbele aquí: https://wa.me/${c.phone}`,
    already: n => `Este caso ya lo tomó ${n}.`,
    toClient: (n, f) => `Buenas noticias: ${n}, de ${f}, llevará tu caso y te escribirá pronto.`,
    passed: (c, n) => `Listo ✅ Asignado a ${n}. Le envié el caso de ${c.client}.`,
    lab: { area: 'Área', facts: 'Hechos', wants: 'Quiere', other: 'Contraparte', dates: 'Fechas clave', amount: 'Cuantía', docs: 'Documentos', missing: 'Falta', avail: 'Disponibilidad', urgency: 'Urgencia', phone: 'WhatsApp' },
    urg: { alta: 'alta', media: 'media', baja: 'baja' }, foot: '(Resumen de Holly para revisión del abogado.)', other: 'Otro',
    off: f => `Gracias por escribir a ${f}. Un abogado revisará tu mensaje y te contactará pronto por aquí.`,
    err: 'Perdona, tuve un problema técnico. ¿Me repites tu último mensaje?',
    closed: f => `Gracias por escribir a ${f}. En este momento no podemos recibir casos por aquí; por favor contacta directamente con la firma.`,
    docOk: 'Recibido ✅ Se lo pasé al abogado de tu caso.', docNew: c => `📎 ${c.client} envió un documento nuevo para su caso (${c.area}).`,
    exit: 'Listo, saliste del modo cliente. Escribe «prueba» para recibir un caso de ejemplo o «cliente» para volver a probar como cliente.',
    unknown: 'Hola 👋 Soy Holly, de HollyAI Ley.\n\n¿Eres cliente de una firma? Escríbeles desde el enlace de WhatsApp de su web para que tu mensaje llegue a la firma correcta.\n\n¿Eres abogado? Crea tu cuenta en https://ley.hollyai.app/app, añade tu WhatsApp en «Equipo» y escríbeme «prueba».',
    mailSubj: (c, a) => `Caso nuevo de ${c.client} · ${a}`,
    mailIntro: n => `Hola ${n},\n\nHolly recibió un caso nuevo para ti. No pudimos enviártelo por WhatsApp (WhatsApp solo deja escribirte si le has escrito a Holly en las últimas 24 h; escríbele «hola» para recibir los próximos ahí).\n\n`,
    missed: n => `📬 Mientras no estabas, WhatsApp no me dejó enviarte ${n === 1 ? '1 caso' : n + ' casos'} (también te ${n === 1 ? 'lo' : 'los'} mandé por email). Aquí ${n === 1 ? 'está' : 'están'}:`,
    morning: (n, k) => `☀️ Buenos días${n ? ', ' + n : ''}. Mientras descansabas ${k === 1 ? 'llegó 1 caso' : 'llegaron ' + k + ' casos'}:`,
    viaMail: '✉️ Llegó por email', email: 'Email',
    takenMail: c => `Listo ✅ El caso de ${c.client} es tuyo. Le escribí por email que lo contactarás.${c.details.client_email ? ` Su email: ${c.details.client_email}` : ''}${c.phone ? `\nWhatsApp: https://wa.me/${c.phone}` : ''}`,
    clientSubj: f => `Tu consulta a ${f}`,
    clientMail: (n, f) => `Hola,\n\nGracias por escribir a ${f}. ${n} llevará tu caso y te contactará pronto. Si quieres añadir algo, responde a este correo y le llegará directamente.\n\n${f}`,
    gmailSubj: 'Confirma el reenvío de Gmail a Holly',
    gmailText: (code, link) => `Hola,\n\nGmail pide confirmar que quieres reenviar tus correos a Holly.\n\n${code ? `Código de confirmación: ${code}\n(Gmail → Configuración → Reenvío y correo POP/IMAP → «Verificar»)\n\n` : ''}${link ? `${code ? 'O abre' : 'Abre'} este enlace y haz clic en «Confirmar»:\n${link}\n\n` : ''}Después, en esa misma pantalla, elige «Reenviar una copia del correo entrante a» tu dirección de casos y guarda.\n\nHollyAI`,
  },
  en: {
    hot: a => `🔥 Hot case · ${a}`, fresh: a => `📥 New case · ${a}`,
    why: { plazo: 'Close deadline', detencion: 'Person in custody', medidas: 'Urgent measure', monto: 'High value', cliente: 'Existing client', palabras: 'Keyword' },
    docs: n => `📎 ${n} document${n === 1 ? '' : 's'}`, avail: '🗓️ ', by: w => `↪️ Passed to you by ${w}.`,
    taken: c => `Done ✅ ${c.client}’s case is yours. I told them you’ll reach out. Message them here: https://wa.me/${c.phone}`,
    already: n => `${n} already took this case.`,
    toClient: (n, f) => `Good news: ${n} from ${f} will handle your case and will message you soon.`,
    passed: (c, n) => `Done ✅ Assigned to ${n}. I sent them ${c.client}’s case.`,
    lab: { area: 'Area', facts: 'Facts', wants: 'Wants', other: 'Other party', dates: 'Key dates', amount: 'Amount', docs: 'Documents', missing: 'Missing', avail: 'Availability', urgency: 'Urgency', phone: 'WhatsApp' },
    urg: { alta: 'high', media: 'medium', baja: 'low' }, foot: '(Holly’s summary for attorney review.)', other: 'Other',
    off: f => `Thanks for writing to ${f}. An attorney will review your message and get back to you here soon.`,
    err: 'Sorry, I had a technical problem. Could you send your last message again?',
    closed: f => `Thanks for writing to ${f}. We can’t take cases here right now; please contact the firm directly.`,
    docOk: 'Got it ✅ I passed it to the attorney on your case.', docNew: c => `📎 ${c.client} sent a new document for their case (${c.area}).`,
    exit: 'Done, you left client mode. Text “test” for a sample case or “client” to try the client side again.',
    unknown: 'Hi 👋 I’m Holly from HollyAI Law.\n\nAre you a law firm’s client? Write to them from the WhatsApp link on their website so your message reaches the right firm.\n\nAre you an attorney? Create your account at https://law.hollyai.app/app, add your WhatsApp under “Team” and text me “test”.',
    mailSubj: (c, a) => `New case from ${c.client} · ${a}`,
    mailIntro: n => `Hi ${n},\n\nHolly received a new case for you. We couldn’t send it on WhatsApp (WhatsApp only allows it if you texted Holly in the last 24 hours; text her “hi” to get the next ones there).\n\n`,
    missed: n => `📬 While you were away, WhatsApp didn’t let me send you ${n === 1 ? '1 case' : n + ' cases'} (I also emailed ${n === 1 ? 'it' : 'them'}). Here ${n === 1 ? 'it is' : 'they are'}:`,
    morning: (n, k) => `☀️ Good morning${n ? ', ' + n : ''}. While you were off, ${k === 1 ? '1 case' : k + ' cases'} came in:`,
    viaMail: '✉️ Came in by email', email: 'Email',
    takenMail: c => `Done ✅ ${c.client}’s case is yours. I emailed them that you’ll reach out.${c.details.client_email ? ` Their email: ${c.details.client_email}` : ''}${c.phone ? `\nWhatsApp: https://wa.me/${c.phone}` : ''}`,
    clientSubj: f => `Your inquiry to ${f}`,
    clientMail: (n, f) => `Hello,\n\nThank you for writing to ${f}. ${n} will handle your matter and will contact you soon. To add anything, just reply to this email and it will go straight to them.\n\n${f}`,
    gmailSubj: 'Confirm Gmail forwarding to Holly',
    gmailText: (code, link) => `Hi,\n\nGmail is asking you to confirm forwarding your email to Holly.\n\n${code ? `Confirmation code: ${code}\n(Gmail → Settings → Forwarding and POP/IMAP → “Verify”)\n\n` : ''}${link ? `${code ? 'Or open' : 'Open'} this link and click “Confirm”:\n${link}\n\n` : ''}Then, on the same screen, choose “Forward a copy of incoming mail to” your case address and save.\n\nHollyAI`,
  },
  pt: {
    hot: a => `🔥 Caso prioritário · ${a}`, fresh: a => `📥 Caso novo · ${a}`,
    why: { plazo: 'Prazo próximo', detencion: 'Pessoa detida', medidas: 'Medida urgente', monto: 'Valor elevado', cliente: 'Já é cliente', palabras: 'Palavra-chave' },
    docs: n => `📎 ${n} documento${n === 1 ? '' : 's'}`, avail: '🗓️ ', by: w => `↪️ Passado por ${w}.`,
    taken: c => `Feito ✅ O caso de ${c.client} é seu. Avisei que vai entrar em contacto. Escreva-lhe aqui: https://wa.me/${c.phone}`,
    already: n => `${n} já ficou com este caso.`,
    toClient: (n, f) => `Boas notícias: ${n}, da ${f}, vai tratar do seu caso e vai escrever-lhe em breve.`,
    passed: (c, n) => `Feito ✅ Atribuído a ${n}. Enviei-lhe o caso de ${c.client}.`,
    lab: { area: 'Área', facts: 'Factos', wants: 'Pretende', other: 'Contraparte', dates: 'Datas-chave', amount: 'Valor', docs: 'Documentos', missing: 'Em falta', avail: 'Disponibilidade', urgency: 'Urgência', phone: 'WhatsApp' },
    urg: { alta: 'alta', media: 'média', baja: 'baixa' }, foot: '(Resumo da Holly para revisão do advogado.)', other: 'Outro',
    off: f => `Obrigado por escrever à ${f}. Um advogado vai rever a sua mensagem e responder-lhe aqui em breve.`,
    err: 'Desculpe, tive um problema técnico. Pode repetir a última mensagem?',
    closed: f => `Obrigado por escrever à ${f}. Neste momento não recebemos casos por aqui; contacte diretamente o escritório.`,
    docOk: 'Recebido ✅ Passei ao advogado do seu caso.', docNew: c => `📎 ${c.client} enviou um documento novo para o caso (${c.area}).`,
    exit: 'Feito, saiu do modo cliente. Escreva «teste» para receber um caso de exemplo ou «cliente» para voltar a testar como cliente.',
    unknown: 'Olá 👋 Sou a Holly, da HollyAI Lei.\n\nÉ cliente de um escritório? Escreva-lhe pelo link de WhatsApp do site dele para a mensagem chegar ao escritório certo.\n\nÉ advogado? Crie a sua conta em https://lei.hollyai.app/app?lang=pt, adicione o seu WhatsApp em «Equipa» e escreva-me «teste».',
    mailSubj: (c, a) => `Caso novo de ${c.client} · ${a}`,
    mailIntro: n => `Olá ${n},\n\nA Holly recebeu um caso novo para si. Não foi possível enviá-lo por WhatsApp (o WhatsApp só o permite se escreveu à Holly nas últimas 24 h; envie-lhe «olá» para receber os próximos lá).\n\n`,
    missed: n => `📬 Enquanto esteve fora, o WhatsApp não me deixou enviar-lhe ${n === 1 ? '1 caso' : n + ' casos'} (também ${n === 1 ? 'o' : 'os'} enviei por email). Aqui ${n === 1 ? 'está' : 'estão'}:`,
    morning: (n, k) => `☀️ Bom dia${n ? ', ' + n : ''}. Enquanto descansava ${k === 1 ? 'chegou 1 caso' : 'chegaram ' + k + ' casos'}:`,
    viaMail: '✉️ Chegou por email', email: 'Email',
    takenMail: c => `Feito ✅ O caso de ${c.client} é seu. Escrevi-lhe por email a avisar que vai entrar em contacto.${c.details.client_email ? ` Email: ${c.details.client_email}` : ''}${c.phone ? `\nWhatsApp: https://wa.me/${c.phone}` : ''}`,
    clientSubj: f => `O seu pedido à ${f}`,
    clientMail: (n, f) => `Olá,\n\nObrigado por escrever à ${f}. ${n} vai tratar do seu caso e entrará em contacto em breve. Para acrescentar algo, basta responder a este email.\n\n${f}`,
    gmailSubj: 'Confirme o reencaminhamento do Gmail para a Holly',
    gmailText: (code, link) => `Olá,\n\nO Gmail pede para confirmar o reencaminhamento dos seus emails para a Holly.\n\n${code ? `Código de confirmação: ${code}\n(Gmail → Definições → Encaminhamento e POP/IMAP → «Verificar»)\n\n` : ''}${link ? `${code ? 'Ou abra' : 'Abra'} este link e clique em «Confirmar»:\n${link}\n\n` : ''}Depois, no mesmo ecrã, escolha «Encaminhar uma cópia do correio recebido para» o seu endereço de casos e guarde.\n\nHollyAI`,
  },
};
R.br = Object.assign({}, R.pt, {
  taken: c => `Pronto ✅ O caso de ${c.client} é seu. Avisei que você vai entrar em contato. Mande mensagem aqui: https://wa.me/${c.phone}`,
  already: n => `${n} já assumiu este caso.`,
  toClient: (n, f) => `Boa notícia: ${n}, do ${f}, vai cuidar do seu caso e vai te mandar mensagem em breve.`,
  passed: (c, n) => `Pronto ✅ Direcionado para ${n}. Enviei o caso de ${c.client}.`,
  lab: Object.assign({}, R.pt.lab, { facts: 'Fatos', wants: 'Quer', dates: 'Datas importantes', missing: 'Falta' }),
  urg: { alta: 'alta', media: 'média', baja: 'baixa' },
  off: f => `Obrigado por escrever para ${f}. Um advogado vai analisar sua mensagem e responder aqui em breve.`,
  err: 'Desculpe, tive um problema técnico. Pode mandar sua última mensagem de novo?',
  closed: f => `Obrigado por escrever para ${f}. No momento não recebemos casos por aqui; fale direto com o escritório.`,
  docOk: 'Recebido ✅ Passei para o advogado do seu caso.',
  exit: 'Pronto, você saiu do modo cliente. Mande “teste” para receber um caso de exemplo ou “cliente” para testar como cliente de novo.',
  unknown: 'Oi 👋 Sou a Holly, da HollyAI Lei.\n\nVocê é cliente de um escritório? Mande mensagem pelo link de WhatsApp do site dele para chegar ao escritório certo.\n\nVocê é advogado? Crie sua conta em https://lei.hollyai.app/app?lang=br, adicione seu WhatsApp em “Equipe” e me mande “teste”.',
  mailSubj: (c, a) => `Caso novo de ${c.client} · ${a}`,
  takenMail: c => `Pronto ✅ O caso de ${c.client} é seu. Mandei um email avisando que você vai entrar em contato.${c.details.client_email ? ` Email: ${c.details.client_email}` : ''}${c.phone ? `\nWhatsApp: https://wa.me/${c.phone}` : ''}`,
  clientSubj: f => `Sua consulta ao ${f}`,
  clientMail: (n, f) => `Olá,\n\nObrigado por escrever para ${f}. ${n} vai cuidar do seu caso e vai entrar em contato em breve. Se quiser acrescentar algo, é só responder este email.\n\n${f}`,
  mailIntro: n => `Oi ${n},\n\nA Holly recebeu um caso novo para você. Não deu para enviar por WhatsApp (o WhatsApp só deixa se você mandou mensagem para a Holly nas últimas 24 h; mande “oi” para receber os próximos lá).\n\n`,
});
const AREA = {
  es: { laboral: 'Laboral', familia: 'Familia', penal: 'Penal', civil: 'Civil', comercial: 'Comercial', fiscal: 'Tributario', inmobiliario: 'Inmobiliario', administrativo: 'Administrativo', migratorio: 'Migratorio', consumo: 'Consumidor' },
  en: { laboral: 'Employment', familia: 'Family', penal: 'Criminal', civil: 'Civil', comercial: 'Business', fiscal: 'Tax', inmobiliario: 'Real estate', administrativo: 'Administrative', migratorio: 'Immigration', consumo: 'Consumer' },
  pt: { laboral: 'Laboral', familia: 'Família', penal: 'Penal', civil: 'Cível', comercial: 'Comercial', fiscal: 'Fiscal', inmobiliario: 'Imobiliário', administrativo: 'Administrativo', migratorio: 'Imigração', consumo: 'Consumo' },
  br: { laboral: 'Trabalhista', familia: 'Família', penal: 'Criminal', civil: 'Cível', comercial: 'Empresarial', fiscal: 'Tributário', inmobiliario: 'Imobiliário', administrativo: 'Administrativo', migratorio: 'Migratório', consumo: 'Consumidor' },
};
const CLIENT = { es: 'Carlos Rojas', en: 'Carlos Rivera', pt: 'Carlos Rocha', br: 'Carlos Rocha' };
const langOf = waId => { const d = digits(waId); return d.startsWith('55') ? 'br' : d.startsWith('351') ? 'pt' : /^(1|44|61|64|353)/.test(d) ? 'en' : 'es'; };

const seen = new Map(); // Meta may deliver the same message twice
function dup(id) { if (!id) return false; if (seen.has(id)) return true; seen.set(id, 1); if (seen.size > 2000) seen.clear(); return false; }

// Vercel's Node runtime reads the request before the handler runs and only exposes it parsed (req.body).
// Meta signs the exact bytes, so capture the string the runtime hands to JSON.parse.
async function rawBody(req) {
  if (typeof req.rawBody === 'string') return req.rawBody;
  let captured = null;
  const parse = JSON.parse;
  JSON.parse = function (s, r) { captured = String(s); return parse.call(this, s, r); };
  let parsed;
  try { parsed = req.body; } catch (_) { parsed = null; } finally { JSON.parse = parse; }
  if (captured != null) return captured;
  if (Buffer.isBuffer(parsed)) return parsed.toString('utf8');
  if (typeof parsed === 'string') return parsed;
  if (parsed && typeof parsed === 'object') return JSON.stringify(parsed);
  const chunks = [];
  for await (const c of req) chunks.push(Buffer.from(c));
  return Buffer.concat(chunks).toString('utf8');
}
function signed(req, raw) {
  const secret = (process.env.META_APP_SECRET || "").trim();
  if (!secret) return true;
  const got = String(req.headers['x-hub-signature-256'] || '');
  const want = 'sha256=' + crypto.createHmac('sha256', secret).update(raw, 'utf8').digest('hex');
  return got.length === want.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want));
}


async function newAlert(to, firmId, lang, by) {
  const c = { id: crypto.randomBytes(5).toString('hex'), client: CLIENT[lang], area: AREA[lang].laboral, status: 'nuevo', to: to.id, created: Date.now() };
  await db.saveCase(firmId, c);
  const T = L[lang];
  await buttons(to.phone, T.alert(c, by), [['take:' + c.id, T.take], ['pass:' + c.id, T.pass], ['sum:' + c.id, T.sum]]);
}

// ---------- real cases ----------
const langOfCfg = cfg => (L[cfg.firm.lang] ? cfg.firm.lang : 'es');
const reasonText = (k, lang) => { const [key, w] = k.split(':'); return R[lang].why[key] + (w ? ` «${w}»` : ''); };
function alertText(c, lang, by) {
  const T = R[lang], d = c.details || {};
  const lines = [(c.hot ? T.hot : T.fresh)(c.area), `${c.client} · ${d.title || ''}`.trim()];
  if (c.hot && d.reasons && d.reasons.length) lines.push('⚠️ ' + d.reasons.map(k => reasonText(k, lang)).join(' · '));
  const extra = [];
  if (d.key_dates) extra.push('📅 ' + d.key_dates);
  if (d.docs && d.docs.length) extra.push(T.docs(d.docs.length));
  if (extra.length) lines.push(extra.join(' · '));
  if (d.availability) lines.push(T.avail + d.availability);
  if (d.source === 'email') lines.push(T.viaMail + (d.client_email ? ` · ${d.client_email}` : ''));
  if (by) lines.push('', T.by(by));
  return lines.join('\n');
}
function summaryText(c, lang) {
  const T = R[lang], d = c.details || {}, l = T.lab, rows = [`📄 ${L[lang].sum.replace(/^📄\s*/, '')} · ${c.client}`, ''];
  const add = (k, v) => { if (v && String(v).trim()) rows.push(`${l[k]}: ${v}`); };
  add('area', c.area); add('facts', d.facts); add('wants', d.wants); add('other', d.other_party); add('dates', d.key_dates); add('amount', d.amount);
  add('docs', (d.documents || []).join(', ')); add('missing', (d.missing || []).join(', ')); add('avail', d.availability);
  add('urgency', (T.urg[d.urgency] || d.urgency || '') + (d.reasons && d.reasons.length ? ' · ' + d.reasons.map(k => reasonText(k, lang)).join(', ') : ''));
  if (c.phone) add('phone', '+' + c.phone);
  if (d.client_email) rows.push(`${T.email}: ${d.client_email}`);
  rows.push('', T.foot);
  return rows.join('\n');
}
async function emailAlert(m, c, lang, firmId) {
  let to = m.email;
  if (!to) { const o = await db.firmOwner(firmId).catch(() => null); to = o && o.email; }
  if (!to) return false;
  const T = R[lang];
  return sendMail({ to, subject: T.mailSubj(c, c.area), text: T.mailIntro(m.name) + alertText(c, lang) + '\n\n' + summaryText(c, lang) }).catch(() => false);
}
// ---------- how and when each lawyer gets alerts ----------
// m.notify: 'wa' (WhatsApp; email only if WhatsApp fails), 'both' (WhatsApp + email copy), 'email' (email only).
// Quiet hours (the lawyer's own, else the firm's): WhatsApp alerts wait until they end and arrive together as a
// morning summary (see morning()); hot cases still go right away if quiet.urgent. Email is never held.
const TZ_BY_LANG = { es: 'America/Bogota', en: 'America/New_York', pt: 'Europe/Lisbon', br: 'America/Sao_Paulo' };
const mins = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
function localMins(tz, now) {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(now));
  return Number(p.find(x => x.type === 'hour').value) * 60 + Number(p.find(x => x.type === 'minute').value);
}
// When the lawyer's quiet hours end (ms), or 0 if they aren't in quiet hours now.
function quietUntil(m, cfg, now = Date.now()) {
  const q = m.quiet || (cfg && cfg.hot && cfg.hot.quiet);
  if (!q || !q.on || q.from === q.to) return 0;
  let tz = cfg && cfg.firm && cfg.firm.tz;
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); } catch (_) { tz = ''; }
  tz = tz || TZ_BY_LANG[cfg && cfg.firm && cfg.firm.lang] || 'America/Bogota';
  const t = localMins(tz, now), a = mins(q.from), b = mins(q.to);
  const inQ = a < b ? t >= a && t < b : t >= a || t < b;
  return inQ ? now + (((b - t) + 1440) % 1440) * 60e3 : 0;
}
const quietPolicy = (m, cfg) => m.quiet || (cfg && cfg.hot && cfg.hot.quiet) || {};

async function alertMember(m, c, lang, firmId, by, cfg, now) {
  const mode = m.notify || 'wa';
  if (mode === 'email') return emailAlert(m, c, lang, firmId);
  if (mode === 'both') await emailAlert(m, c, lang, firmId);
  const until = now || !cfg ? 0 : quietUntil(m, cfg);
  if (until && !(c.hot && quietPolicy(m, cfg).urgent) && m.phone && (await db.holdAlert(firmId, c.id, m.id, until).catch(() => false))) return true;
  if (m.phone) {
    try {
      const j = await buttons(m.phone, alertText(c, lang, by), [['take:' + c.id, L[lang].take], ['pass:' + c.id, L[lang].pass], ['sum:' + c.id, L[lang].sum]]);
      // WhatsApp may still drop it later (24-hour rule): the status webhook then emails it (see failed()).
      await db.saveAlert(j && j.messages && j.messages[0] && j.messages[0].id, firmId, c.id, m.id, m.phone).catch(e => console.error('save alert', e.message));
      return j;
    }
    catch (e) { console.error('alert wa', e.code || '', e.message); }
  }
  return emailAlert(m, c, lang, firmId);
}
async function sendDocs(to, docs) {
  for (const d of (docs || []).slice(0, 8)) {
    const body = { id: d.id }; if (d.type === 'document' && d.filename) body.filename = d.filename;
    try { await send(to, { type: d.type, [d.type]: body }); } catch (e) { console.error('doc fwd', e.message); }
  }
}

// What the client sent, as text for Holly, plus the media to keep.
function incoming(msg) {
  const t = msg.type;
  if (t === 'text') return { text: msg.text.body || '' };
  if (['image', 'document', 'video', 'audio', 'sticker'].includes(t)) {
    const m = msg[t] || {}, cap = m.caption ? `: ${m.caption}` : '';
    const media = t === 'sticker' ? null : { type: t, id: m.id, filename: m.filename || '', mime: m.mime_type || '' };
    const note = t === 'audio' ? '[The client sent a voice note. You cannot listen to it: ask them kindly to write it instead.]'
      : t === 'image' ? `[The client sent a photo${cap}]` : t === 'document' ? `[The client sent a document "${m.filename || 'file'}"${cap}]`
      : t === 'video' ? `[The client sent a video${cap}]` : '[sticker]';
    return { text: note, media };
  }
  if (t === 'location') return { text: `[The client shared a location: ${msg.location.name || ''} ${msg.location.address || ''}]` };
  return { text: `[unsupported message: ${t}]` };
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function clientTurn(from, chat, msg, profileName) {
  const cfg = await db.getConfig(chat.firmId);
  if (!cfg) return;
  const lang = langOfCfg(cfg), T = R[lang], firm = cfg.firm.name || 'la firma';
  const owner = await db.firmOwner(chat.firmId).catch(() => null);
  if (owner) await billing.fresh(owner);
  if (owner && !db.access(owner).active) return text(from, T.closed(firm));
  const inc = incoming(msg);
  const row = await db.addChatMsg(from, 'user', inc.text, inc.media);
  await sleep(2500); // the client often sends several messages in a row: answer once, after the last one
  const msgs = await db.chatMsgs(from, chat.started);
  const last = msgs[msgs.length - 1];
  if (!row || !last || last.id !== row.id) return;

  const routing = cfg.routing || {};
  const areas = intake.AREAS.filter(a => !routing[a] || routing[a].mode !== 'no').map(a => AREA[lang][a]);
  const declined = intake.AREAS.filter(a => routing[a] && routing[a].mode === 'no').map(a => AREA[lang][a]);
  let prior = '';
  if (chat.caseId) { const pc = await db.getCase(chat.firmId, chat.caseId).catch(() => null); prior = pc && pc.details ? pc.details.title : ''; }

  let res = null;
  try { res = await intake.turn({ firm, lang, areas, declined, prior, history: msgs.map(m => ({ role: m.role, text: m.text })) }); }
  catch (e) { console.error('intake', e.status || '', e.message); }
  if (!res) {
    if (intake.ready()) return text(from, T.err);
    // No Claude key: pass the first message on as it is.
    const said = msgs.filter(m => m.role === 'user').map(m => m.text).join('\n');
    res = { reply: T.off(firm), done: true, case: { client_name: profileName || '', area: 'otro', title: said.slice(0, 70), facts: said, wants: '', other_party: '',
      key_dates: '', amount: '', amount_value: 0, documents: [], missing: [], availability: '', urgency: 'media', deadline_days: -1, in_custody: false, urgent_measure: false, existing_client: false } };
  }
  await db.addChatMsg(from, 'assistant', res.reply);
  await text(from, res.reply);
  if (res.done) await finishCase(from, chat, cfg, res.case || {}, msgs, profileName);
}

async function finishCase(from, chat, cfg, k, msgs, profileName) {
  const said = msgs.filter(m => m.role === 'user').map(m => m.text).join('\n');
  const docs = msgs.filter(m => m.media && m.media.id).map(m => m.media);
  await deliver(chat.firmId, cfg, k, { said, docs, phone: digits(from), name: profileName || '+' + digits(from),
    saved: c => db.saveChat(Object.assign({}, chat, { status: 'done', caseId: c.id })) });
}

// Saves a finished case (from a WhatsApp chat or an email), routes it with the firm's rules and alerts the lawyers.
async function deliver(firmId, cfg, k, { said, docs, phone, name, id, extra, saved }) {
  const lang = langOfCfg(cfg);
  const areaKey = intake.AREAS.includes(k.area) ? k.area : 'otro';
  const rt = intake.route(cfg, areaKey, await db.recentCases(firmId).catch(() => []));
  const reasons = rt.declined ? [] : intake.hotReasons(cfg, k, said);
  const c = {
    id: id || crypto.randomBytes(5).toString('hex'), client: (k.client_name || name || '?').slice(0, 80),
    area: AREA[lang][areaKey] || R[lang].other, status: rt.declined ? 'declinado' : 'nuevo', to: rt.to ? rt.to.id : null,
    created: Date.now(), phone: phone || '', hot: reasons.length > 0,
    details: Object.assign({}, k, { areaKey, reasons, docs: docs || [], lang }, extra || {}),
  };
  await db.saveCase(firmId, c);
  if (saved) await saved(c);
  if (rt.declined || !rt.to) return c;
  const who = new Map([[rt.to.id, rt.to]]);
  if (rt.cc) who.set(rt.cc.id, rt.cc);
  const notify = (cfg.hot || {}).notify;
  if (c.hot && notify === 'socios') cfg.members.filter(m => m.role === 'socio' && m.active).forEach(m => who.set(m.id, m));
  if (c.hot && notify === 'todos') rt.pool.forEach(m => who.set(m.id, m));
  for (const m of who.values()) await alertMember(m, c, lang, firmId, '', cfg);
  return c;
}

async function startChat(from, firmId, profileName, prior) {
  const chat = { phone: digits(from), firmId, status: 'open', caseId: prior || '', started: Date.now(), name: profileName || '' };
  await db.saveChat(chat);
  return chat;
}

async function addDoc(from, chat, c, media) {
  const cfg = await db.getConfig(chat.firmId); const lang = langOfCfg(cfg);
  c.details.docs = (c.details.docs || []).concat(media); await db.saveCase(chat.firmId, c);
  await text(from, R[lang].docOk);
  const m = cfg.members.find(x => x.id === c.to);
  if (m && m.phone) { try { await text(m.phone, R[lang].docNew(c)); await sendDocs(m.phone, [media]); } catch (e) { console.error('doc to lawyer', e.message); } }
}

// ---------- cases that arrive by email (see mail-in.js) ----------
// m: { firmId, messageId, from, fromName, subject, text, files:[{name,type,data(base64)}] }
async function emailCase(m) {
  const firmId = m.firmId;
  const id = crypto.createHash('sha256').update(firmId + '|' + (m.messageId || m.from + m.subject + m.text)).digest('hex').slice(0, 10);
  if (await db.getCase(firmId, id).catch(() => null)) return { skip: 'duplicate' };
  const cfg = await db.getConfig(firmId);
  if (!cfg) return { skip: 'no firm' };
  const lang = langOfCfg(cfg), firm = cfg.firm.name || 'la firma';
  const owner = await db.firmOwner(firmId).catch(() => null);
  if (owner) await billing.fresh(owner);
  if (owner && !db.access(owner).active) return { skip: 'inactive' };

  // Gmail asks to confirm forwarding before it starts: send the code/link to the firm's owner.
  if (/forwarding-noreply@google\.com/i.test(m.from)) {
    const code = ((m.subject + ' ' + m.text).match(/\b(\d{8,10})\b/) || [])[1] || '';
    const link = (m.text.match(/https:\/\/mail(?:-settings)?\.google\.com\/mail\/[^\s>"]+/) || [])[0] || '';
    if (owner && owner.email) await sendMail({ to: owner.email, subject: R[lang].gmailSubj, text: R[lang].gmailText(code, link) });
    return { skip: 'gmail confirmation' };
  }

  const routing = cfg.routing || {};
  const areas = intake.AREAS.filter(a => !routing[a] || routing[a].mode !== 'no').map(a => AREA[lang][a]);
  const declined = intake.AREAS.filter(a => routing[a] && routing[a].mode === 'no').map(a => AREA[lang][a]);
  let r = null;
  try { r = await intake.fromEmail({ firm, lang, areas, declined, from: m.fromName ? `${m.fromName} <${m.from}>` : m.from, subject: m.subject, text: m.text, files: m.files }); }
  catch (e) { console.error('email intake', e.status || '', e.message); }
  if (!r) {
    if (intake.ready()) return { skip: 'intake failed' };
    // No Claude key: pass the email on as it is.
    r = { kind: 'new_case', client_email: m.from, client_phone: '', case: { client_name: m.fromName || m.from, area: 'otro', title: m.subject.slice(0, 70), facts: m.text.slice(0, 3000), wants: '', other_party: '',
      key_dates: '', amount: '', amount_value: 0, documents: [], missing: [], availability: '', urgency: 'media', deadline_days: -1, in_custody: false, urgent_measure: false, existing_client: false } };
  }
  if (r.kind === 'not_case') return { skip: 'not a case', reason: r.reason };
  const k = Object.assign({}, r.case, r.kind === 'existing_client' ? { existing_client: true } : {});
  // Documents: uploaded to WhatsApp so the lawyer gets them with the summary, like a client's documents.
  const docs = [];
  if (waReady()) for (const f of (m.files || []).slice(0, 8)) {
    const type = /^image\/(jpeg|png)$/.test(f.type) ? 'image' : 'document';
    try { docs.push({ type, id: await upload(Buffer.from(f.data, 'base64'), f.type || 'application/octet-stream', f.name), filename: f.name, mime: f.type }); }
    catch (e) { console.error('mail doc upload', f.name, e.message); }
  }
  const email = /@/.test(r.client_email || '') ? r.client_email.trim().toLowerCase() : m.from;
  const c = await deliver(firmId, cfg, k, { id, said: m.subject + '\n' + m.text, docs, phone: digits(r.client_phone), name: m.fromName || email,
    extra: { source: 'email', client_email: email, subject: m.subject.slice(0, 200) } });
  return { case: c.id, status: c.status, to: c.to, hot: c.hot };
}

// WhatsApp could not deliver an alert (usually: the lawyer hasn't written to Holly in 24 h): email it now;
// it is sent again on WhatsApp the next time that lawyer writes (see handle()).
async function failed(st) {
  const a = await db.failAlert(st.id).catch(() => null);
  if (!a) return;
  if (a.firmId === 'consulta') return consult.undelivered(a.caseId);
  const cfg = await db.getConfig(a.firmId), c = await db.getCase(a.firmId, a.caseId).catch(() => null);
  const m = cfg && cfg.members.find(x => x.id === a.memberId);
  if (!m || !c || !c.details) return;
  const lang = langOfCfg(cfg);
  console.log('alert undelivered', st.errors && st.errors[0] && st.errors[0].code, c.id);
  // With an approved template (WA_ALERT_TEMPLATE), WhatsApp delivers it even outside the 24-hour window.
  // If the template itself failed, only email is left.
  let tpl = false;
  if (TPL_NAME() && !a.tpl) {
    try { const j = await templateAlert(a.phone, c, lang); tpl = true; await db.saveAlert(j && j.messages && j.messages[0] && j.messages[0].id, a.firmId, c.id, m.id, a.phone, true).catch(() => {}); }
    catch (e) { console.error('template alert', e.message); }
  }
  if (!tpl && (m.notify || 'wa') === 'wa') await emailAlert(m, c, lang, a.firmId);
}
// Template "holly_caso_nuevo" (Utility), body: {{1}} area, {{2}} client, {{3}} summary; quick replies: take / pass / summary.
// 'off' turns it off; until Meta approves it, the send fails and the email goes as before.
const TPL_NAME = () => { const t = (process.env.WA_ALERT_TEMPLATE || 'holly_caso_nuevo').trim(); return t === 'off' ? '' : t; };
const TPL_LANG = { es: 'es', en: 'en_US', pt: 'pt_PT', br: 'pt_BR' };
function templateAlert(to, c, lang) {
  const d = c.details || {};
  return send(to, { type: 'template', template: { name: TPL_NAME(), language: { code: TPL_LANG[lang] || 'es' }, components: [
    { type: 'body', parameters: [(c.hot ? '🔥 ' : '') + c.area, c.client, (d.title || '').slice(0, 200) || '-'].map(t => ({ type: 'text', text: String(t) })) },
    ...['take', 'pass', 'sum'].map((k, i) => ({ type: 'button', sub_type: 'quick_reply', index: String(i), parameters: [{ type: 'payload', payload: `${k}:${c.id}` }] })),
  ] } });
}

// Called by /api/cron: alerts held during quiet hours go out as one summary per lawyer, then each case with its buttons.
async function morning() {
  const due = await db.dueHeld();
  const groups = new Map();
  for (const h of due) { const k = h.firmId + '|' + h.memberId; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(h); }
  let sent = 0;
  for (const list of groups.values()) {
    const { firmId, memberId } = list[0];
    const cfg = await db.getConfig(firmId).catch(() => null);
    const m = cfg && cfg.members.find(x => x.id === memberId);
    if (!m || !m.phone) continue;
    const lang = langOfCfg(cfg), T = R[lang];
    const cases = [];
    for (const h of list) { const c = await db.getCase(firmId, h.caseId).catch(() => null); if (c && c.details && !['asignado', 'declinado'].includes(c.status)) cases.push(c); }
    if (!cases.length) continue;
    cases.sort((x, y) => (y.hot - x.hot) || (x.created - y.created));
    const lines = cases.map(c => `${c.hot ? '🔥' : '•'} ${c.area} · ${c.client}${c.details.title ? ' — ' + c.details.title : ''}`);
    try { await text(m.phone, T.morning((m.name || '').split(' ')[0], cases.length) + '\n\n' + lines.join('\n')); } catch (e) { console.error('morning', e.message); }
    for (const c of cases.slice(0, 8)) { await alertMember(m, c, lang, firmId, '', cfg, true); sent++; }
  }
  return { held: due.length, sent };
}
async function resendMissed(from, who, missed) {
  const lang = langOfCfg(who.cfg);
  await text(from, R[lang].missed(missed.length));
  for (const a of missed) {
    const c = await db.getCase(a.firmId, a.caseId).catch(() => null);
    if (c && c.details && !['asignado', 'declinado'].includes(c.status)) await alertMember(Object.assign({}, who.member, { phone: from }), c, lang, a.firmId, '', who.cfg, true);
  }
}

const CLIENT_WORD = /^\s*(cliente|client|soy cliente|sou cliente)\s*[.!]?\s*$/i;
const DEMO_WORD = /^\s*(prueba|test|teste|demo)\s*[.!]?\s*$/i;
const EXIT_WORD = /^\s*(salir|exit|sair|stop)\s*[.!]?\s*$/i;
const DAY = 864e5;

async function handle(msg, profileName) {
  const from = msg.from;
  const isButton = msg.type === 'interactive' || msg.type === 'button';
  const btnId = msg.type === 'interactive' ? (msg.interactive.button_reply || msg.interactive.list_reply || {}).id : msg.type === 'button' ? msg.button.payload : '';
  const body0 = msg.type === 'text' ? msg.text.body || '' : '';
  // HollyAI's own lawyer: approving and editing written consultations (see _consult.js).
  if (consult.isLawyer(from) && db.usingSupabase()) {
    if (/^q(pay|can|ok|ed):[a-f0-9]{8}$/.test(btnId || '')) return consult.lawyerButton(from, btnId);
    if (!isButton) {
      const missed = await db.missedAlerts(from).catch(() => []);
      const mine = missed.filter(a => a.firmId === 'consulta'), rest = missed.filter(a => a.firmId !== 'consulta');
      if (mine.length) await consult.resend(mine.map(a => a.caseId));
      if (body0 && await consult.lawyerText(from, body0)) return;
      if (mine.length && !rest.length) return;
      if (rest.length) { const w = await db.findByPhone(from); if (w) return resendMissed(from, w, rest); }
    }
  }
  const who = await db.findByPhone(from);
  if (who && !isButton && db.usingSupabase()) {
    const missed = await db.missedAlerts(from).catch(() => []);
    if (missed.length) return resendMissed(from, who, missed);
  }
  // A client of a consultation with HollyAI's lawyer (unless they write with a firm's ref).
  if (!isButton && db.usingSupabase() && !/\bref[\s:#.]*[a-z0-9]{6}\b/i.test(body0) && !consult.isLawyer(from)) {
    const m = body0.match(/\bconsulta[\s:#.]*([a-f0-9]{8})\b/i);
    let c = m ? await db.getConsult(m[1].toLowerCase()).catch(() => null) : null;
    if (c && digits(c.phone) !== digits(from)) c = null;
    if (!c) { c = await db.openConsult(from).catch(() => null); if (c && Date.now() - c.created > 30 * DAY) c = null; }
    if (c) return consult.clientMessage(from, c, incoming(msg));
  }

  if (!isButton && db.usingSupabase()) {
    const body = msg.type === 'text' ? msg.text.body || '' : '';
    const ref = body.match(/\bref[\s:#.]*([a-z0-9]{6})\b/i);
    let chat = await db.getChat(from).catch(() => null);
    const refFirm = ref ? await db.firmByCode(ref[1]) : null;
    // A document sent after Holly handed the case over goes to that case and its lawyer.
    const inc = incoming(msg);
    if (!refFirm && inc.media && chat && chat.status === 'done' && chat.caseId && Date.now() - chat.updated < 3 * DAY) {
      const c = await db.getCase(chat.firmId, chat.caseId).catch(() => null);
      if (c && c.details) return addDoc(from, chat, c, inc.media);
    }
    if (refFirm) {
      const same = chat && chat.firmId === refFirm && chat.status === 'open' && Date.now() - chat.updated < DAY;
      return clientTurn(from, same ? chat : await startChat(from, refFirm, profileName, chat && chat.firmId === refFirm ? chat.caseId : ''), msg, profileName);
    }
    // A lawyer writing anything but "prueba" plays the client (to try the intake from their own phone).
    const openChat = chat && chat.status === 'open' && Date.now() - chat.updated < 7 * DAY;
    if (who && !openChat && !DEMO_WORD.test(body) && !EXIT_WORD.test(body) && (CLIENT_WORD.test(body) || body.trim() || msg.type !== 'text'))
      return clientTurn(from, await startChat(from, who.firmId, profileName), msg, profileName);
    if (chat && chat.status === 'open' && Date.now() - chat.updated < 7 * DAY) {
      if (who && EXIT_WORD.test(body)) { await db.saveChat(Object.assign({}, chat, { status: 'done' })); return text(from, R[langOfCfg(who.cfg)].exit); }
      await db.saveChat(chat); // keeps the chat fresh
      return clientTurn(from, chat, msg, profileName);
    }
    if (!who && chat && Date.now() - chat.updated < 60 * DAY)
      return clientTurn(from, await startChat(from, chat.firmId, profileName, chat.caseId), msg, profileName);
  }

  if (!who) return text(from, R[langOf(from)].unknown);
  const { firmId, cfg, member, account } = who;
  const lang = langOfCfg(cfg), T = L[lang];
  if (account) await billing.fresh(account);
  if (account && !db.access(account).active) return text(from, T.expired);
  const me = Object.assign({}, member, { phone: from });

  const id = msg.type === 'interactive' ? (msg.interactive.button_reply || msg.interactive.list_reply || {}).id
    : msg.type === 'button' ? msg.button.payload : '';
  if (!id) return newAlert(me, firmId, lang); // "prueba" starts a test case

  const [kind, caseId, mateId] = String(id).split(':');
  if (!/^[a-f0-9]{10}$/.test(caseId || '')) return newAlert(me, firmId, lang);
  const c = await db.getCase(firmId, caseId);
  if (!c) return text(from, T.gone);
  const real = !!c.details, byMail = real && c.details.source === 'email';
  const nameOf = mid => (cfg.members.find(m => m.id === mid) || {}).name || '';

  if (kind === 'take') {
    if (real && c.status === 'asignado' && c.to && c.to !== member.id) return text(from, R[lang].already(nameOf(c.to)));
    c.status = 'asignado'; c.to = member.id; await db.saveCase(firmId, c);
    if (!real) return text(from, T.taken(c));
    if (byMail) {
      // The client wrote by email: tell them by email; their reply goes to the lawyer.
      await text(from, R[lang].takenMail(c));
      if (c.details.client_email) {
        const replyTo = member.email || ((await db.firmOwner(firmId).catch(() => null)) || {}).email;
        await sendMail({ to: c.details.client_email, replyTo, subject: R[lang].clientSubj(cfg.firm.name), text: R[lang].clientMail(member.name, cfg.firm.name) }).catch(e => console.error('client mail', e.message));
      }
      return;
    }
    await text(from, R[lang].taken(c));
    try { await text(c.phone, R[lang].toClient(member.name, cfg.firm.name)); } catch (e) { console.error('client notify', e.message); }
    return;
  }
  if (kind === 'sum') {
    if (!real) return text(from, T.summary(c));
    await text(from, summaryText(c, lang));
    return sendDocs(from, c.details.docs);
  }
  if (kind === 'pass') {
    const mates = cfg.members.filter(m => m.id !== member.id && m.active && m.phone);
    if (!mates.length) return text(from, T.noMates);
    return listMsg(from, T.pick, T.pickBtn, mates.map(m => ['to:' + c.id + ':' + m.id, m.name,
      [(m.areas || []).map(a => AREA[lang][a]).join(', '), `${m.max} ${T.cases}`].filter(Boolean).join(' · ')]));
  }
  if (kind === 'to') {
    const mate = cfg.members.find(m => m.id === mateId);
    if (!mate) return text(from, T.gone);
    c.status = 'reasignado'; c.to = mate.id; await db.saveCase(firmId, c);
    if (real) { const ok = await alertMember(mate, c, lang, firmId, member.name, cfg); return text(from, ok ? R[lang].passed(c, mate.name) : T.failMate(mate.name)); }
    try { await newAlert(mate, firmId, lang, member.name); }
    catch (e) { return text(from, T.failMate(mate.name)); }
    return text(from, T.passed(c, mate.name));
  }
  return newAlert(me, firmId, lang);
}

module.exports = async (req, res) => {
  if (req.method === 'GET') {
    const q = req.query || {};
    if (q['hub.mode'] === 'subscribe' && process.env.WA_VERIFY_TOKEN && q['hub.verify_token'] === process.env.WA_VERIFY_TOKEN)
      return res.status(200).send(String(q['hub.challenge'] || ''));
    return res.status(403).send('forbidden');
  }
  if (req.method !== 'POST') return res.status(405).send('method not allowed');
  const raw = await rawBody(req);
  if (!signed(req, raw)) return res.status(401).send('bad signature');
  let body; try { body = JSON.parse(raw || '{}'); } catch (_) { return res.status(400).send('bad json'); }
  if (!waReady() || (!ready() && !db.usingSupabase())) return res.status(200).json({ ok: false, reason: 'not configured' });
  const msgs = [];
  for (const e of body.entry || []) for (const ch of e.changes || []) {
    const v = ch.value || {}, names = {};
    for (const c of v.contacts || []) names[c.wa_id] = c.profile && c.profile.name;
    for (const m of v.messages || []) msgs.push([m, names[m.from] || '']);
    for (const st of v.statuses || []) if (st.status === 'failed') msgs.push([{ id: 'st:' + st.id, status: st }, '']);
  }
  // Answer Meta right away (it retries slow webhooks) and do the work after the response.
  const work = (async () => {
    for (const [m, name] of msgs) {
      if (dup(m.id)) continue;
      try { await (m.status ? failed(m.status) : handle(m, name)); } catch (e) { console.error('wa handle', e.code || '', e.message); }
    }
  })();
  waitUntil(work);
  return res.status(200).json({ ok: true });
};
module.exports.emailCase = emailCase;
module.exports.morning = morning;
module.exports.quietUntil = quietUntil;

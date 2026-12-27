// The page's words in each language. English is the key, so index.html and the code stay readable.
// Each line: English | Portuguese | Spanish. {0}, {1} are filled in by tr().
const WORDS = `
Hoptowns: a map and video of every city you’ve lived in | Hoptowns: um mapa e um vídeo de todas as cidades onde viveste | Hoptowns: un mapa y un vídeo de cada ciudad donde has vivido
Every city you’ve lived in, on one map | Todas as cidades onde viveste, num só mapa | Todas las ciudades donde has vivido, en un mapa
Add them in order and get a video to share on Instagram. Your first 5 cities are free. | Junta-as por ordem e recebe um vídeo para partilhar no Instagram. As primeiras 5 cidades são grátis. | Añádelas en orden y consigue un vídeo para compartir en Instagram. Las 5 primeras ciudades son gratis.
Title | Título | Título
Everywhere I’ve lived | Onde já vivi | Donde he vivido
Swipe a city left to delete it. | Desliza uma cidade para a esquerda para a apagar. | Desliza una ciudad a la izquierda para borrarla.
Where does your story start? | Onde começa a tua história? | ¿Dónde empieza tu historia?
Where did you move next? | Para onde foste a seguir? | ¿Adónde te mudaste después?
Search for a city or town | Procura uma cidade ou vila | Busca una ciudad o un pueblo
Matching places | Lugares encontrados | Lugares encontrados
Fill it in for me | Preenche por mim | Rellénalo por mí
Let your phone remember | Deixa o telemóvel lembrar-se | Deja que tu móvil se acuerde
We’ll suggest cities and years, and you pick the right ones. Everything is read on this device. | Sugerimos cidades e anos, e tu escolhes os certos. Tudo é lido neste aparelho. | Te sugerimos ciudades y años, y tú eliges los correctos. Todo se lee en este dispositivo.
Old photos | Fotos antigas | Fotos antiguas
Pick some from each place you’ve lived. Their saved dates and places do the rest. | Escolhe algumas de cada lugar onde viveste. As datas e os locais guardados nelas fazem o resto. | Elige algunas de cada lugar donde has vivido. Las fechas y los lugares guardados hacen el resto.
Google Maps Timeline | Cronologia do Google Maps | Cronología de Google Maps
Pick the Timeline file you exported from your phone. | Escolhe o ficheiro da Cronologia que exportaste do telemóvel. | Elige el archivo de Cronología que exportaste desde tu móvil.
How to get that file | Como obter esse ficheiro | Cómo conseguir ese archivo
Settings, Location, Location services, Timeline, Export Timeline data. | Definições, Localização, Serviços de localização, Cronologia, Exportar dados da Cronologia. | Ajustes, Ubicación, Servicios de ubicación, Cronología, Exportar datos de Cronología.
Google Maps, your picture, Your Timeline, the ••• menu, Location and privacy settings, Export Timeline data. | Google Maps, a tua foto, A sua Cronologia, o menu •••, Definições de localização e privacidade, Exportar dados da Cronologia. | Google Maps, tu foto, Tu cronología, el menú •••, Ajustes de ubicación y privacidad, Exportar datos de Cronología.
Where I am now | Onde estou agora | Donde estoy ahora
Add the city you’re in today. | Junta a cidade onde estás hoje. | Añade la ciudad donde estás hoy.
Did you live here? | Viveste aqui? | ¿Viviste aquí?
Untick the trips. You can fix the years afterwards. | Desmarca as viagens. Podes corrigir os anos depois. | Desmarca los viajes. Puedes corregir los años después.
Start over | Recomeçar | Empezar de nuevo
By paying you agree to the | Ao pagar, aceitas os | Al pagar aceptas los
terms | termos (em inglês) | términos (en inglés)
Someone shared their story with you. Where have you lived? | Alguém partilhou a sua história contigo. E tu, onde viveste? | Alguien ha compartido su historia contigo. ¿Y tú, dónde has vivido?
Make my own map | Fazer o meu mapa | Hacer mi propio mapa
See my video | Ver o meu vídeo | Ver mi vídeo
Recap video | Vídeo | Vídeo
Recap preview | Pré-visualização do vídeo | Vista previa del vídeo
Example | Exemplo | Ejemplo
Play | Reproduzir | Reproducir
Pause | Pausa | Pausa
Edit my cities | Editar as minhas cidades | Editar mis ciudades
Your video | O teu vídeo | Tu vídeo
Position in video | Posição no vídeo | Posición en el vídeo
Making your video | A criar o teu vídeo | Creando tu vídeo
Making your video: {0}% | A criar o teu vídeo: {0}% | Creando tu vídeo: {0} %
Cancel | Cancelar | Cancelar
Stopping | A parar | Parando
Make the video | Criar o vídeo | Crear el vídeo
Share | Partilhar | Compartir
Save video | Guardar vídeo | Guardar vídeo
Hoptowns now lives at hoptowns.com. | O Hoptowns mudou-se para hoptowns.com. | Hoptowns ahora está en hoptowns.com.
Take my map and photos there | Levar o meu mapa e as fotos para lá | Llevar mi mapa y mis fotos allí
Bringing your map and photos over | A trazer o teu mapa e as fotos | Trayendo tu mapa y tus fotos
Done. {0} photos came over. | Pronto. Vieram {0} fotos. | Listo. Han llegado {0} fotos.
Nothing came over. Go back to the old page and press the button again. | Não veio nada. Volta à página antiga e carrega outra vez no botão. | No ha llegado nada. Vuelve a la página antigua y pulsa el botón otra vez.
Share it on | Partilhar no | Compartir en
Post on {0} | Publicar no {0} | Publicar en {0}
Pick {0} in the list. | Escolhe {0} na lista. | Elige {0} en la lista.
Your video is ready. | O teu vídeo está pronto. | Tu vídeo está listo.
Copy link | Copiar link | Copiar enlace
Your cities, notes and photos stay on this device. Nothing is uploaded. | As tuas cidades, notas e fotos ficam neste aparelho. Nada é enviado. | Tus ciudades, notas y fotos se quedan en este dispositivo. No se sube nada.
Example photos from Wikimedia Commons: | Fotos de exemplo da Wikimedia Commons: | Fotos de ejemplo de Wikimedia Commons:
names and licences | nomes e licenças | nombres y licencias
City data © | Dados das cidades © | Datos de ciudades ©
. Map from Natural Earth. | . Mapa da Natural Earth. | . Mapa de Natural Earth.
Terms | Termos (em inglês) | Términos (en inglés)
Privacy | Privacidade (em inglês) | Privacidad (en inglés)
© 2026 SHAKEapp Inc. All rights reserved. Built by | © 2026 SHAKEapp Inc. Todos os direitos reservados. Criado por | © 2026 SHAKEapp Inc. Todos los derechos reservados. Creado por
Language | Idioma | Idioma
Find my cities in my photos | Encontrar as minhas cidades nas fotos | Encontrar mis ciudades en mis fotos
Other ways | Outras formas | Otras formas
Pick lots of old photos at once. We read where and when they were taken, on your phone, and suggest your cities. | Escolhe muitas fotos antigas de uma vez. Lemos onde e quando foram tiradas, no teu telemóvel, e sugerimos as tuas cidades. | Elige muchas fotos antiguas a la vez. Leemos dónde y cuándo se hicieron, en tu móvil, y te sugerimos tus ciudades.
Unlock your {0} cities | Desbloqueia as tuas {0} cidades | Desbloquea tus {0} ciudades
The first {0} are free. | As primeiras {0} são grátis. | Las {0} primeras son gratis.
You’ve unlocked {0}. | Já desbloqueaste {0}. | Ya desbloqueaste {0}.
To make or share your video with all of them, pay ${0} once. No subscription. | Para criares ou partilhares o vídeo com todas, pagas {0} $ uma só vez. Sem subscrição. | Para crear o compartir el vídeo con todas, pagas {0} $ una sola vez. Sin suscripción.
Unlock them for ${0} | Desbloquear por {0} $ | Desbloquear por {0} $
Thank you! You can now publish up to {0} cities. | Obrigado! Agora podes publicar até {0} cidades. | ¡Gracias! Ahora puedes publicar hasta {0} ciudades.
Sign in | Entrar | Entrar
Account | Conta | Cuenta
Your account | A tua conta | Tu cuenta
Close | Fechar | Cerrar
Sign in to save your cities and notes to your account, open them on any device and get a short link to share. Photos stay on this device. | Entra para guardar as tuas cidades e notas na tua conta, abri-las em qualquer aparelho e ter um link curto para partilhar. As fotos ficam neste aparelho. | Entra para guardar tus ciudades y notas en tu cuenta, abrirlas en cualquier dispositivo y tener un enlace corto para compartir. Las fotos se quedan en este dispositivo.
Continue with Google | Continuar com o Google | Continuar con Google
By signing in you agree to the | Ao entrar, aceitas os | Al entrar aceptas los
Signed in as {0}. | Entraste como {0}. | Has entrado como {0}.
Sign out | Sair | Salir
Delete saved copy | Apagar a cópia guardada | Borrar la copia guardada
You have two different maps. Which one do you want to keep? The other one will be replaced. | Tens dois mapas diferentes. Qual queres manter? O outro será substituído. | Tienes dos mapas distintos. ¿Cuál quieres conservar? El otro será reemplazado.
From my account ({0}) | O da minha conta ({0}) | El de mi cuenta ({0})
From this device ({0}) | O deste aparelho ({0}) | El de este dispositivo ({0})
Your cities and notes are saved in your account. | As tuas cidades e notas estão guardadas na tua conta. | Tus ciudades y notas están guardadas en tu cuenta.
Saving | A guardar | Guardando
Your map couldn’t be saved to your account just now. It’s still on this device, and we’ll try again when you change something. | Não foi possível guardar o mapa na tua conta agora. Continua neste aparelho, e tentamos de novo quando mudares algo. | No se pudo guardar tu mapa en tu cuenta ahora. Sigue en este dispositivo y lo intentaremos de nuevo cuando cambies algo.
You were signed out. Sign in again to keep saving. | A tua sessão terminou. Entra de novo para continuar a guardar. | Tu sesión terminó. Entra de nuevo para seguir guardando.
Google doesn’t allow signing in inside this app. Open hoptowns.com in Safari or Chrome first. | O Google não deixa entrar dentro desta app. Abre primeiro hoptowns.com no Safari ou no Chrome. | Google no permite entrar dentro de esta app. Abre primero hoptowns.com en Safari o Chrome.
Signing in didn’t work. Try again. | Não foi possível entrar. Tenta de novo. | No se pudo entrar. Inténtalo de nuevo.
You’re signed out. Your map is still on this device. | Saíste da conta. O teu mapa continua neste aparelho. | Has salido. Tu mapa sigue en este dispositivo.
Delete the copy in your account and turn off your link? The map on this device stays. | Apagar a cópia da tua conta e desligar o teu link? O mapa deste aparelho fica. | ¿Borrar la copia de tu cuenta y desactivar tu enlace? El mapa de este dispositivo se queda.
The saved copy is deleted and you’re signed out. | A cópia guardada foi apagada e saíste da conta. | La copia guardada se borró y has salido.
That didn’t work. Try again in a minute. | Não funcionou. Tenta de novo daqui a um minuto. | No funcionó. Inténtalo de nuevo en un minuto.
Your cities and notes are saved in your account. Photos stay on this device. | As tuas cidades e notas ficam na tua conta. As fotos ficam neste aparelho. | Tus ciudades y notas se guardan en tu cuenta. Las fotos se quedan en este dispositivo.
Sign in to get a short link. | Entra para teres um link curto. | Entra para tener un enlace corto.
Pick your link | Escolhe o teu link | Elige tu enlace
Get my link | Criar o meu link | Crear mi enlace
Turn off my link | Desligar o meu link | Desactivar mi enlace
Use 3 to 30 letters, numbers or hyphens. | Usa 3 a 30 letras, números ou hífenes. | Usa de 3 a 30 letras, números o guiones.
That name is taken. Try another one. | Esse nome já existe. Tenta outro. | Ese nombre ya está en uso. Prueba con otro.
Your link is ready: {0} | O teu link está pronto: {0} | Tu enlace está listo: {0}
Anyone with it can see your cities, years and notes, and the changes you make later. | Quem o tiver pode ver as tuas cidades, anos e notas, e as mudanças que fizeres depois. | Quien lo tenga puede ver tus ciudades, años y notas, y los cambios que hagas después.
Copied: {0} | Copiado: {0} | Copiado: {0}
Your link is off. | O teu link está desligado. | Tu enlace está desactivado.
There’s no map at this link. Make your own here. | Não há nenhum mapa neste link. Faz aqui o teu. | No hay ningún mapa en este enlace. Haz el tuyo aquí.
This map couldn’t be loaded. Check your connection and reload the page. | Não foi possível carregar este mapa. Verifica a ligação e recarrega a página. | No se pudo cargar este mapa. Revisa tu conexión y recarga la página.
This browser isn’t saving your story, so keep the page open until you’ve made the video. | Este navegador não está a guardar a tua história. Mantém a página aberta até criares o vídeo. | Este navegador no está guardando tu historia. Deja la página abierta hasta que crees el vídeo.
Add years | Juntar anos | Añadir años
Year | Ano | Año
From | Desde | Desde
Until | Até | Hasta
I live here now | Vivo aqui agora | Vivo aquí ahora
Use a four-digit year between 1900 and {0}. | Usa um ano com quatro algarismos entre 1900 e {0}. | Usa un año de cuatro cifras entre 1900 y {0}.
The last year is before the first one. | O último ano é anterior ao primeiro. | El último año es anterior al primero.
One line about living there | Uma frase sobre viver lá | Una frase sobre vivir allí
First job, best friends, the flat above the bakery… | Primeiro emprego, melhores amigos, a casa por cima da padaria… | Primer trabajo, mejores amigos, el piso encima de la panadería…
That photo couldn’t be opened. Try a JPG or PNG. | Não foi possível abrir essa foto. Tenta um JPG ou PNG. | No se pudo abrir esa foto. Prueba con un JPG o PNG.
Your photo for {0} | A tua foto de {0} | Tu foto de {0}
Change photo | Mudar foto | Cambiar foto
Add a photo | Juntar uma foto | Añadir una foto
Remove photo | Remover foto | Quitar foto
Done | Pronto | Listo
Move up | Subir | Subir
Move down | Descer | Bajar
Delete | Apagar | Borrar
Undo | Anular | Deshacer
{0} deleted | {0}: apagada | {0}: borrada
No place called “{0}” in the list. Try the nearest bigger town. | “{0}” não está na lista. Tenta a cidade maior mais próxima. | “{0}” no está en la lista. Prueba con la ciudad grande más cercana.
World map | Mapa do mundo | Mapa del mundo
Map of {0} | Mapa de {0} | Mapa de {0}
All of it | Tudo | Todo
Start | Início | Inicio
Your video is ready, but this browser can’t make the format Instagram needs. Open Hoptowns in Chrome or Safari to get one that works there. | O teu vídeo está pronto, mas este navegador não cria o formato de que o Instagram precisa. Abre o Hoptowns no Chrome ou no Safari para teres um que funcione. | Tu vídeo está listo, pero este navegador no puede crear el formato que necesita Instagram. Abre Hoptowns en Chrome o Safari para conseguir uno que funcione.
Tap Share and pick Instagram, TikTok, WhatsApp or any other app. You can add a song there. | Toca em Partilhar e escolhe o Instagram, o TikTok, o WhatsApp ou outra app. Podes juntar uma música lá. | Toca Compartir y elige Instagram, TikTok, WhatsApp u otra app. Allí puedes añadir una canción.
Your video is ready. Add a song when you post it. | O teu vídeo está pronto. Junta uma música quando o publicares. | Tu vídeo está listo. Añade una canción al publicarlo.
This browser can’t make videos. Open Hoptowns in an up-to-date Chrome or Safari. | Este navegador não consegue criar vídeos. Abre o Hoptowns num Chrome ou Safari atualizado. | Este navegador no puede crear vídeos. Abre Hoptowns en un Chrome o Safari actualizado.
The video stopped before it was finished. Close other tabs and try again. | O vídeo parou antes de terminar. Fecha outros separadores e tenta de novo. | El vídeo se detuvo antes de terminar. Cierra otras pestañas e inténtalo de nuevo.
Sharing didn’t open. Save the video and post it from Instagram. | A partilha não abriu. Guarda o vídeo e publica-o a partir do Instagram. | No se abrió el menú de compartir. Guarda el vídeo y publícalo desde Instagram.
press Create, then choose hoptowns.mp4 | carrega em Criar e escolhe hoptowns.mp4 | pulsa Crear y elige hoptowns.mp4
choose hoptowns.mp4 | escolhe hoptowns.mp4 | elige hoptowns.mp4
add hoptowns.mp4 to the post | junta hoptowns.mp4 à publicação | añade hoptowns.mp4 a la publicación
open a chat and attach hoptowns.mp4 | abre uma conversa e anexa hoptowns.mp4 | abre un chat y adjunta hoptowns.mp4
Make yours: {0} | Faz o teu: {0} | Haz el tuyo: {0}
The video is saved and a caption is copied. In {0}, {1}. | O vídeo está guardado e a legenda copiada. No {0}, {1}. | El vídeo está guardado y el texto copiado. En {0}, {1}.
Link copied. Anyone with it can see your cities, years and notes. | Link copiado. Quem o tiver pode ver as tuas cidades, anos e notas. | Enlace copiado. Quien lo tenga puede ver tus ciudades, años y notas.
Photos aren’t included. | As fotos não vão incluídas. | Las fotos no se incluyen.
Copy this link to your story: | Copia este link para a tua história: | Copia este enlace a tu historia:
Opening the payment page | A abrir a página de pagamento | Abriendo la página de pago
The payment page didn’t open. You haven’t been charged. Try again in a minute. | A página de pagamento não abriu. Não te cobrámos nada. Tenta de novo daqui a um minuto. | La página de pago no se abrió. No se te ha cobrado nada. Inténtalo de nuevo en un minuto.
Payments aren’t open yet. Your story is saved, so you can add more cities later. | Os pagamentos ainda não estão abertos. A tua história está guardada, podes juntar mais cidades depois. | Los pagos aún no están abiertos. Tu historia está guardada, puedes añadir más ciudades después.
You seem to be offline. Connect and try again. | Parece que estás sem internet. Liga-te e tenta de novo. | Parece que no tienes conexión. Conéctate e inténtalo de nuevo.
That payment didn’t go through, so nothing was unlocked. | O pagamento não foi concluído, por isso nada foi desbloqueado. | El pago no se completó, así que no se desbloqueó nada.
Your payment couldn’t be checked just now. Reload this page in a minute to get your cities. | Não foi possível confirmar o teu pagamento agora. Recarrega a página daqui a um minuto para teres as tuas cidades. | No se pudo comprobar tu pago ahora. Recarga la página en un minuto para tener tus ciudades.
Add cities | Juntar cidades | Añadir ciudades
Add 1 city | Juntar 1 cidade | Añadir 1 ciudad
Add {0} cities | Juntar {0} cidades | Añadir {0} ciudades
Adding your cities | A juntar as tuas cidades | Añadiendo tus ciudades
Looking through your photos | A ver as tuas fotos | Mirando tus fotos
Looking through your photos: {0} of {1} | A ver as tuas fotos: {0} de {1} | Mirando tus fotos: {0} de {1}
There’s no place saved in what you picked. | Não há nenhum local guardado no que escolheste. | No hay ningún lugar guardado en lo que elegiste.
Some phones take it out when you share photos with a website. On iPhone, tap Options while picking and turn Location on. On Android, pick them through the Files app. | Alguns telemóveis retiram-no quando partilhas fotos com um site. No iPhone, toca em Opções ao escolher e ativa a Localização. No Android, escolhe-as através da app Ficheiros. | Algunos móviles lo quitan al compartir fotos con una web. En iPhone, toca Opciones al elegir y activa Ubicación. En Android, elígelas desde la app Archivos.
Pick them through the Files app, so the places stay in them. | Escolhe-as através da app Ficheiros, para os locais não se perderem. | Elígelas desde la app Archivos, para que no se pierdan los lugares.
While picking, tap Options and turn Location on. | Ao escolher, toca em Opções e ativa a Localização. | Al elegir, toca Opciones y activa Ubicación.
One of your cities got a photo. | Uma das tuas cidades recebeu uma foto. | Una de tus ciudades recibió una foto.
{0} of your cities got a photo. | {0} das tuas cidades receberam uma foto. | {0} de tus ciudades recibieron una foto.
No new cities in those photos. | Não há cidades novas nessas fotos. | No hay ciudades nuevas en esas fotos.
{0} of {1} photos have no place or date saved in them. | {0} de {1} fotos não têm local ou data guardados. | {0} de {1} fotos no tienen lugar o fecha guardados.
Those places are already in your story, or they looked like trips. | Esses lugares já estão na tua história, ou pareciam viagens. | Esos lugares ya están en tu historia, o parecían viajes.
Reading your Timeline | A ler a tua Cronologia | Leyendo tu Cronología
There are no places in that file. Pick the Timeline file exported from your phone. | Não há lugares nesse ficheiro. Escolhe o ficheiro da Cronologia exportado do telemóvel. | No hay lugares en ese archivo. Elige el archivo de Cronología exportado desde tu móvil.
That file couldn’t be read. Pick the Timeline file exported from your phone. | Não foi possível ler esse ficheiro. Escolhe o ficheiro da Cronologia exportado do telemóvel. | No se pudo leer ese archivo. Elige el archivo de Cronología exportado desde tu móvil.
This browser can’t share where you are. Search for your city instead. | Este navegador não consegue dizer onde estás. Procura a tua cidade. | Este navegador no puede decir dónde estás. Busca tu ciudad.
Finding your city | À procura da tua cidade | Buscando tu ciudad
No city was found near you. Search for the nearest one instead. | Não encontrámos nenhuma cidade perto de ti. Procura a mais próxima. | No encontramos ninguna ciudad cerca de ti. Busca la más cercana.
{0} is already in your story. | {0} já está na tua história. | {0} ya está en tu historia.
Your phone said no to sharing where you are. Search for your city instead. | O telemóvel não deixou ver onde estás. Procura a tua cidade. | Tu móvil no permitió ver dónde estás. Busca tu ciudad.
Your place couldn’t be found just now. Search for your city instead. | Não foi possível encontrar-te agora. Procura a tua cidade. | No se pudo encontrar tu ubicación ahora. Busca tu ciudad.
The map didn’t load. Check your connection and reload the page. | O mapa não carregou. Verifica a ligação e recarrega a página. | El mapa no se cargó. Revisa tu conexión y recarga la página.
{0}–now | {0}–hoje | {0}–hoy
until {0} | até {0} | hasta {0}
home now | casa agora | hogar ahora
city | cidade | ciudad
cities | cidades | ciudades
country | país | país
countries | países | países
km moved | km feitos | km recorridos
made with Hoptowns | feito com Hoptowns | hecho con Hoptowns
Where I learned to dance | Onde aprendi a dançar | Donde aprendí a bailar
Film school and cheap wine | Escola de cinema e vinho barato | Escuela de cine y vino barato
Nine flatmates, one bathroom | Nove colegas de casa, uma casa de banho | Nueve compañeros de piso, un baño
Six floors up, no elevator | Sexto andar, sem elevador | Sexto piso, sin ascensor
First real job, last techno phase | Primeiro emprego a sério, última fase techno | Primer trabajo de verdad, última etapa techno
Came for a week, stayed for a season | Vim por uma semana, fiquei uma estação | Vine por una semana, me quedé una temporada
First real winter | O primeiro inverno a sério | El primer invierno de verdad
The smallest kitchen of my life | A cozinha mais pequena da minha vida | La cocina más pequeña de mi vida
Got lost every single day | Perdi-me todos os dias | Me perdí todos los días
Home, for now | Casa, por agora | Mi hogar, por ahora
`;
// City names that change: name in the list, country, Portuguese, Spanish
const PLACES = `
Lisbon PT Lisboa Lisboa|London GB Londres Londres|New York City US Nova_Iorque Nueva_York|Berlin DE Berlim Berlín|Paris FR Paris París|Munich DE Munique Múnich|Köln DE Colónia Colonia|Hamburg DE Hamburgo Hamburgo|Frankfurt am Main DE Frankfurt Fráncfort
Stuttgart DE Estugarda Stuttgart|Dresden DE Dresden Dresde|Nürnberg DE Nuremberga Núremberg|Sevilla ES Sevilha Sevilla|Madrid ES Madrid Madrid|Zaragoza ES Saragoça Zaragoza|Granada ES Granada Granada|Rome IT Roma Roma|Milan IT Milão Milán|Florence IT Florença Florencia|Venice IT Veneza Venecia
Naples IT Nápoles Nápoles|Turin IT Turim Turín|Genoa IT Génova Génova|Bologna IT Bolonha Bolonia|Vienna AT Viena Viena|Salzburg AT Salzburgo Salzburgo|Prague CZ Praga Praga|Warsaw PL Varsóvia Varsovia|Kraków PL Cracóvia Cracovia|Copenhagen DK Copenhaga Copenhague|Stockholm SE Estocolmo Estocolmo|Göteborg SE Gotemburgo Gotemburgo
Helsinki FI Helsínquia Helsinki|Amsterdam NL Amesterdão Ámsterdam|The Hague NL Haia La_Haya|Rotterdam NL Roterdão Róterdam|Brussels BE Bruxelas Bruselas|Antwerpen BE Antuérpia Amberes|Brugge BE Bruges Brujas|Luxembourg LU Luxemburgo Luxemburgo|Genève CH Genebra Ginebra|Zürich CH Zurique Zúrich|Bern CH Berna Berna|Basel CH Basileia Basilea|Lausanne CH Lausana Lausana
Lyon FR Lyon Lyon|Marseille FR Marselha Marsella|Bordeaux FR Bordéus Burdeos|Nice FR Nice Niza|Toulouse FR Toulouse Toulouse|Strasbourg FR Estrasburgo Estrasburgo|Edinburgh GB Edimburgo Edimburgo|Dublin IE Dublin Dublín|Athens GR Atenas Atenas|Thessaloníki GR Salónica Salónica|Moscow RU Moscovo Moscú|Saint Petersburg RU São_Petersburgo San_Petersburgo|Kyiv UA Kiev Kiev|Bucharest RO Bucareste Bucarest|Budapest HU Budapeste Budapest|Belgrade RS Belgrado Belgrado|Sofia BG Sófia Sofía|Istanbul TR Istambul Estambul|Reykjavík IS Reiquiavique Reikiavik
Jerusalem IL Jerusalém Jerusalén|Beirut LB Beirute Beirut|Cairo EG Cairo El_Cairo|Marrakesh MA Marraquexe Marrakech|Casablanca MA Casablanca Casablanca|Tangier MA Tânger Tánger|Cape Town ZA Cidade_do_Cabo Ciudad_del_Cabo|Johannesburg ZA Joanesburgo Johannesburgo|Tunis TN Tunes Túnez|Algiers DZ Argel Argel
Tokyo JP Tóquio Tokio|Kyoto JP Quioto Kioto|Seoul KR Seul Seúl|Beijing CN Pequim Pekín|Shanghai CN Xangai Shanghái|Bangkok TH Banguecoque Bangkok|Singapore SG Singapura Singapur|New Delhi IN Nova_Deli Nueva_Delhi|Delhi IN Deli Delhi|Mumbai IN Bombaim Bombay|Ho Chi Minh City VN Ho_Chi_Minh Ho_Chi_Minh|Hanoi VN Hanói Hanói|Jakarta ID Jacarta Yakarta|Dubai AE Dubai Dubái|Abu Dhabi AE Abu_Dhabi Abu_Dabi|Sydney AU Sydney Sídney|Melbourne AU Melbourne Melbourne
Mexico City MX Cidade_do_México Ciudad_de_México|Havana CU Havana La_Habana|Panamá PA Panamá Panamá|Bogotá CO Bogotá Bogotá|San Francisco US São_Francisco San_Francisco|Los Angeles US Los_Angeles Los_Ángeles|Philadelphia US Filadélfia Filadelfia|New Orleans US Nova_Orleães Nueva_Orleans|Washington US Washington Washington|Boston US Boston Boston|Santiago CL Santiago_do_Chile Santiago_de_Chile|Montréal CA Montreal Montreal|Québec CA Quebeque Quebec|Macau MO Macau Macao|Asunción PY Assunção Asunción|Montevideo UY Montevideu Montevideo
`;
const words = new Map(WORDS.trim().split('\n').map(l => { const [en, ...rest] = l.split(' | '); return [en, rest]; }));
const places = new Map(PLACES.trim().split(/[|\n]/).map(l => { const [, name, cc, pt, es] = l.match(/^(.+) ([A-Z]{2}) (\S+) (\S+)$/); return [name + '/' + cc, [pt, es].map(s => s.replace(/_/g, ' '))]; }));

export const LANGS = [['en', 'English'], ['pt', 'Português'], ['es', 'Español']];
const known = l => LANGS.some(([id]) => id === l);
const kept = () => { try { return localStorage.getItem('lang'); } catch { return null; } };
export let lang = [kept(), ...(navigator.languages || []).map(l => l.slice(0, 2))].find(known) || 'en';
const pick = row => row?.[LANGS.findIndex(([id]) => id === lang) - 1];
export function setLang(l) { if (known(l)) { lang = l; try { localStorage.setItem('lang', l); } catch {} } }
export const tr = (en, ...v) => (pick(words.get(en)) || en).replace(/\{(\d)\}/g, (_, i) => v[i]);
export const place = c => pick(places.get(c.name + '/' + c.cc)) || c.name;
export const otherNames = c => places.get(c.name + '/' + c.cc);

// The words that sit in index.html, found once and rewritten on every change
let fixed;
export function translatePage() {
  if (!fixed) {
    fixed = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; n = walk.nextNode();) { const [, a, en, b] = n.data.match(/^(\s*)([^]*?)(\s*)$/); if (words.has(en)) fixed.push(() => { n.data = a + tr(en) + b; }); }
    for (const e of document.body.querySelectorAll('[aria-label],[placeholder]')) for (const k of ['aria-label', 'placeholder']) {
      const en = e.getAttribute(k); if (words.has(en)) fixed.push(() => e.setAttribute(k, tr(en)));
    }
    const title = document.title; fixed.push(() => { document.title = tr(title); });
  }
  document.documentElement.lang = lang; fixed.forEach(f => f());
}

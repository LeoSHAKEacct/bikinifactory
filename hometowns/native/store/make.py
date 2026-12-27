import json
# Store texts. Apple: name 30, subtitle 30, keywords 100, promo 170. Google Play: title 30, short 80, full 4000.
L={
'en-US':dict(name='Hoptowns: Places I’ve Lived',subtitle='Your life as a map and a video',short='Add the cities you’ve lived in and get a map video to share.',keywords='map,travel,story,recap,moving,expat,home,reel,timeline,places,nomad,abroad,journey,photo,world',
promo='Where did your story start? Add your cities and watch your life move across the map.',
text='''Every city you’ve lived in, on one map.

Add your cities and years, and Hoptowns turns them into a short video: your route drawn across the world, city by city, with your own photos. Then share it on Instagram, TikTok or anywhere you like.

YOUR PHOTOS KNOW
Can’t remember the years? Hoptowns can look at where and when your photos were taken and suggest the cities you lived in. It looks for places with photos over at least two months, so trips stay out. Then it picks the best photos with a face in them for each city, and you choose. This happens on your phone.

VIDEO OR CAROUSEL
Get a vertical video for Reels and Stories, or a set of pictures for a carousel post.

TUNE THE RADIO
Pick one of six stations of original music for your video, or leave it silent and add a song later.

KEEP IT, OR SHARE A LINK
No account needed. If you sign in, your map is saved and opens on your other devices, and you can share your video with a short link.

Your first 5 cities are free. After that, you can buy 5 more at a time. No subscription.

Terms: https://hoptowns.com/terms
Privacy: https://hoptowns.com/privacy'''),
'es-ES':dict(name='Hoptowns: dónde has vivido',subtitle='Tu vida en un mapa y un vídeo',short='Añade las ciudades donde has vivido y comparte tu vídeo con el mapa.',keywords='mapa,viajes,historia,resumen,mudanza,expat,casa,reel,cronología,sitios,nómada,extranjero,foto,mundo',
promo='¿Dónde empieza tu historia? Añade tus ciudades y mira tu vida moverse por el mapa.',
text='''Todas las ciudades en las que has vivido, en un solo mapa.

Añade tus ciudades y años, y Hoptowns los convierte en un vídeo corto: tu ruta por el mundo, ciudad a ciudad, con tus propias fotos. Después compártelo en Instagram, TikTok o donde quieras.

TUS FOTOS LO SABEN
¿No recuerdas los años? Hoptowns puede mirar dónde y cuándo se hicieron tus fotos y sugerirte las ciudades en las que viviste. Busca lugares con fotos durante al menos dos meses, así que los viajes quedan fuera. Luego elige las mejores fotos con una cara en cada ciudad, y tú decides. Todo ocurre en tu móvil.

VÍDEO O CARRUSEL
Un vídeo vertical para Reels y Stories, o una serie de imágenes para una publicación en carrusel.

SINTONIZA LA RADIO
Elige una de seis emisoras con música original para tu vídeo, o déjalo en silencio y añade una canción después.

GUÁRDALO O COMPARTE UN ENLACE
No necesitas cuenta. Si inicias sesión, tu mapa se guarda y se abre en tus otros dispositivos, y puedes compartir tu vídeo con un enlace corto.

Tus primeras 5 ciudades son gratis. Después puedes comprar 5 más cada vez. Sin suscripción.

Términos: https://hoptowns.com/es/terms
Privacidad: https://hoptowns.com/es/privacy'''),
'fr-FR':dict(name='Hoptowns : tes villes',subtitle='Ta vie en carte et en vidéo',short='Ajoute les villes où tu as vécu et partage ta vidéo avec la carte.',keywords='carte,voyage,histoire,récap,déménagement,expat,maison,reel,chronologie,lieux,nomade,étranger,photo',
promo='Où commence ton histoire ? Ajoute tes villes et regarde ta vie traverser la carte.',
text='''Toutes les villes où tu as vécu, sur une seule carte.

Ajoute tes villes et tes années, et Hoptowns en fait une courte vidéo : ton trajet à travers le monde, ville après ville, avec tes propres photos. Partage-la ensuite sur Instagram, TikTok ou ailleurs.

TES PHOTOS LE SAVENT
Tu ne te rappelles plus les années ? Hoptowns peut regarder où et quand tes photos ont été prises et te proposer les villes où tu as vécu. L’app cherche les lieux avec des photos sur au moins deux mois, donc pas les voyages. Ensuite, elle choisit les meilleures photos avec un visage dans chaque ville, et tu décides. Tout se passe sur ton téléphone.

VIDÉO OU CARROUSEL
Une vidéo verticale pour les Reels et les Stories, ou une série d’images pour un carrousel.

RÈGLE LA RADIO
Choisis l’une des six stations de musique originale pour ta vidéo, ou laisse-la muette et ajoute une chanson plus tard.

GARDE-LA OU PARTAGE UN LIEN
Aucun compte nécessaire. Si tu te connectes, ta carte est enregistrée et s’ouvre sur tes autres appareils, et tu peux partager ta vidéo avec un lien court.

Tes 5 premières villes sont gratuites. Ensuite, tu peux en acheter 5 de plus à la fois. Sans abonnement.

Conditions : https://hoptowns.com/fr/terms
Confidentialité : https://hoptowns.com/fr/privacy'''),
'de-DE':dict(name='Hoptowns: Wo du gelebt hast',subtitle='Dein Leben als Karte und Video',short='Trag deine Städte ein und teile dein Leben als Kartenvideo.',keywords='karte,reise,geschichte,rückblick,umzug,expat,zuhause,reel,zeitleiste,orte,nomade,ausland,foto,welt',
promo='Wo beginnt deine Geschichte? Trag deine Städte ein und sieh, wie dein Leben über die Karte zieht.',
text='''Jede Stadt, in der du gelebt hast, auf einer Karte.

Trag deine Städte und Jahre ein, und Hoptowns macht daraus ein kurzes Video: deine Route um die Welt, Stadt für Stadt, mit deinen eigenen Fotos. Teile es dann auf Instagram, TikTok oder wo du willst.

DEINE FOTOS WISSEN ES
Du weißt die Jahre nicht mehr? Hoptowns kann nachsehen, wo und wann deine Fotos entstanden sind, und dir Städte vorschlagen, in denen du gelebt hast. Gesucht wird nach Orten mit Fotos über mindestens zwei Monate, Reisen bleiben also draußen. Dann sucht die App für jede Stadt die besten Fotos mit einem Gesicht aus, und du entscheidest. Das passiert auf deinem Handy.

VIDEO ODER KARUSSELL
Ein Hochkantvideo für Reels und Storys oder eine Bilderreihe für einen Karussell-Beitrag.

DREH AM RADIO
Wähl einen von sechs Sendern mit eigener Musik für dein Video, oder lass es stumm und füg später einen Song hinzu.

BEHALTEN ODER PER LINK TEILEN
Kein Konto nötig. Wenn du dich anmeldest, wird deine Karte gespeichert und öffnet sich auf deinen anderen Geräten, und du kannst dein Video mit einem kurzen Link teilen.

Deine ersten 5 Städte sind kostenlos. Danach kannst du jeweils 5 weitere kaufen. Kein Abo.

Nutzungsbedingungen: https://hoptowns.com/de/terms
Datenschutz: https://hoptowns.com/de/privacy'''),
'it':dict(name='Hoptowns: dove hai vissuto',subtitle='La tua vita in mappa e video',short='Aggiungi le città in cui hai vissuto e condividi il video con la mappa.',keywords='mappa,viaggi,storia,riepilogo,trasloco,expat,casa,reel,cronologia,luoghi,nomade,estero,foto,mondo',
promo='Dove inizia la tua storia? Aggiungi le tue città e guarda la tua vita attraversare la mappa.',
text='''Tutte le città in cui hai vissuto, su un’unica mappa.

Aggiungi le tue città e gli anni, e Hoptowns li trasforma in un breve video: il tuo percorso nel mondo, città dopo città, con le tue foto. Poi condividilo su Instagram, TikTok o dove vuoi.

LE TUE FOTO LO SANNO
Non ricordi gli anni? Hoptowns può guardare dove e quando sono state scattate le tue foto e suggerirti le città in cui hai vissuto. Cerca i luoghi con foto per almeno due mesi, quindi i viaggi restano fuori. Poi sceglie le foto migliori con un volto in ogni città, e decidi tu. Avviene sul tuo telefono.

VIDEO O CAROSELLO
Un video verticale per Reel e Storie, oppure una serie di immagini per un post a carosello.

SINTONIZZA LA RADIO
Scegli una delle sei stazioni di musica originale per il tuo video, oppure lascialo muto e aggiungi una canzone dopo.

CONSERVALO O CONDIVIDI UN LINK
Non serve un account. Se accedi, la tua mappa viene salvata e si apre sugli altri tuoi dispositivi, e puoi condividere il video con un link breve.

Le prime 5 città sono gratis. Poi puoi acquistarne altre 5 alla volta. Nessun abbonamento.

Termini: https://hoptowns.com/it/terms
Privacy: https://hoptowns.com/it/privacy'''),
'nl-NL':dict(name='Hoptowns: waar je woonde',subtitle='Je leven als kaart en video',short='Voeg de steden toe waar je hebt gewoond en deel je kaartvideo.',keywords='kaart,reizen,verhaal,terugblik,verhuizen,expat,thuis,reel,tijdlijn,plekken,nomade,buitenland,foto',
promo='Waar begint jouw verhaal? Voeg je steden toe en zie je leven over de kaart bewegen.',
text='''Elke stad waar je hebt gewoond, op één kaart.

Voeg je steden en jaren toe en Hoptowns maakt er een korte video van: jouw route over de wereld, stad voor stad, met je eigen foto’s. Deel hem daarna op Instagram, TikTok of waar je maar wilt.

JE FOTO’S WETEN HET
Weet je de jaren niet meer? Hoptowns kan kijken waar en wanneer je foto’s zijn gemaakt en de steden voorstellen waar je hebt gewoond. Er wordt gezocht naar plekken met foto’s over minstens twee maanden, dus reizen vallen af. Daarna kiest de app voor elke stad de beste foto’s met een gezicht erop, en jij beslist. Dat gebeurt op je telefoon.

VIDEO OF CARROUSEL
Een staande video voor Reels en Stories, of een reeks beelden voor een carrouselpost.

STEM DE RADIO AF
Kies een van de zes zenders met eigen muziek voor je video, of laat hem stil en voeg later een nummer toe.

BEWAAR HEM OF DEEL EEN LINK
Geen account nodig. Als je inlogt, wordt je kaart bewaard en opent hij op je andere apparaten, en kun je je video delen met een korte link.

Je eerste 5 steden zijn gratis. Daarna kun je er steeds 5 bij kopen. Geen abonnement.

Voorwaarden: https://hoptowns.com/nl/terms
Privacy: https://hoptowns.com/nl/privacy'''),
'pt-BR':dict(name='Hoptowns: onde você morou',subtitle='Sua vida em mapa e vídeo',short='Adicione as cidades em que você morou e compartilhe o vídeo do seu mapa.',keywords='mapa,viagem,história,retrospectiva,mudança,expatriado,casa,reel,lugares,nômade,exterior,foto,mundo',
promo='Onde começa a sua história? Adicione suas cidades e veja sua vida atravessar o mapa.',
text='''Todas as cidades em que você morou, em um só mapa.

Adicione suas cidades e anos, e o Hoptowns transforma tudo em um vídeo curto: sua rota pelo mundo, cidade por cidade, com as suas fotos. Depois compartilhe no Instagram, no TikTok ou onde quiser.

SUAS FOTOS SABEM
Não lembra dos anos? O Hoptowns pode ver onde e quando suas fotos foram tiradas e sugerir as cidades em que você morou. Ele procura lugares com fotos por pelo menos dois meses, então viagens ficam de fora. Depois escolhe as melhores fotos com um rosto em cada cidade, e você decide. Isso acontece no seu celular.

VÍDEO OU CARROSSEL
Um vídeo vertical para Reels e Stories, ou uma série de imagens para um post em carrossel.

SINTONIZE O RÁDIO
Escolha uma das seis estações de música original para o seu vídeo, ou deixe sem som e adicione uma música depois.

GUARDE OU COMPARTILHE UM LINK
Não precisa de conta. Se você entrar, seu mapa fica salvo e abre nos seus outros aparelhos, e você pode compartilhar o vídeo com um link curto.

Suas 5 primeiras cidades são grátis. Depois, você pode comprar mais 5 de cada vez. Sem assinatura.

Termos: https://hoptowns.com/pt-BR/terms
Privacidade: https://hoptowns.com/pt-BR/privacy'''),
'pt-PT':dict(name='Hoptowns: onde já viveste',subtitle='A tua vida em mapa e vídeo',short='Junta as cidades onde viveste e partilha o vídeo do teu mapa.',keywords='mapa,viagem,história,retrospetiva,mudança,expatriado,casa,reel,locais,nómada,estrangeiro,foto,mundo',
promo='Onde começa a tua história? Junta as tuas cidades e vê a tua vida atravessar o mapa.',
text='''Todas as cidades onde já viveste, num só mapa.

Junta as tuas cidades e anos, e o Hoptowns transforma tudo num vídeo curto: a tua rota pelo mundo, cidade a cidade, com as tuas fotos. Depois partilha-o no Instagram, no TikTok ou onde quiseres.

AS TUAS FOTOS SABEM
Não te lembras dos anos? O Hoptowns pode ver onde e quando as tuas fotos foram tiradas e sugerir as cidades onde viveste. Procura locais com fotos durante pelo menos dois meses, por isso as viagens ficam de fora. Depois escolhe as melhores fotos com um rosto em cada cidade, e tu decides. Isto acontece no teu telemóvel.

VÍDEO OU CARROSSEL
Um vídeo vertical para Reels e Stories, ou uma série de imagens para uma publicação em carrossel.

SINTONIZA O RÁDIO
Escolhe uma das seis estações de música original para o teu vídeo, ou deixa-o sem som e junta uma música depois.

GUARDA-O OU PARTILHA UM LINK
Não precisas de conta. Se iniciares sessão, o teu mapa fica guardado e abre nos teus outros dispositivos, e podes partilhar o vídeo com um link curto.

As tuas primeiras 5 cidades são grátis. Depois, podes comprar mais 5 de cada vez. Sem subscrição.

Termos: https://hoptowns.com/pt/terms
Privacidade: https://hoptowns.com/pt/privacy''')}
for l,d in L.items():
    for k,n in dict(name=30,subtitle=30,short=80,keywords=100,promo=170,text=4000).items():
        if len(d[k])>n: print('TOO LONG',l,k,len(d[k]),d[k][:60])
json.dump({'bundle':'com.hoptowns.app','category':'PHOTO_AND_VIDEO','second':'TRAVEL','support':'https://hoptowns.com','copyright':'2026 SHAKEapp Inc.','locales':L},open('listing.json','w'),ensure_ascii=False,indent=1)

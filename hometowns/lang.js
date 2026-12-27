// The page's words in each language. English is the key, so index.html and the code stay readable.
// The words live in lang/<id>.js and load when picked; {0}, {1} are filled in by tr().

// id, name in its own language, short name on the button, locale for numbers and countries
export const LANGS = [['en', 'English', 'EN', 'en'], ['es', 'Español', 'ES', 'es'], ['fr', 'Français', 'FR', 'fr'], ['de', 'Deutsch', 'DE', 'de'], ['it', 'Italiano', 'IT', 'it'],
  ['nl', 'Nederlands', 'NL', 'nl'], ['pt-BR', 'Português (Brasil)', 'BR', 'pt-BR'], ['pt', 'Português (Portugal)', 'PT', 'pt-PT']];

// City names that change: name in the list, country, then each language in this order
const ORDER = ['pt', 'es', 'fr', 'de', 'it', 'nl', 'pt-BR'];
const PLACES = `
Lisbon PT Lisboa Lisboa Lisbonne Lissabon Lisbona Lissabon Lisboa
London GB Londres Londres Londres London Londra Londen Londres
New York City US Nova_Iorque Nueva_York New_York New_York New_York New_York Nova_York
Berlin DE Berlim Berlín Berlin Berlin Berlino Berlijn Berlim
Paris FR Paris París Paris Paris Parigi Parijs Paris
Munich DE Munique Múnich Munich München Monaco_di_Baviera München Munique
Köln DE Colónia Colonia Cologne Köln Colonia Keulen Colônia
Hamburg DE Hamburgo Hamburgo Hambourg Hamburg Amburgo Hamburg Hamburgo
Frankfurt am Main DE Frankfurt Fráncfort Francfort Frankfurt Francoforte Frankfurt Frankfurt
Stuttgart DE Estugarda Stuttgart Stuttgart Stuttgart Stoccarda Stuttgart Stuttgart
Dresden DE Dresden Dresde Dresde Dresden Dresda Dresden Dresden
Nürnberg DE Nuremberga Núremberg Nuremberg Nürnberg Norimberga Neurenberg Nuremberg
Sevilla ES Sevilha Sevilla Séville Sevilla Siviglia Sevilla Sevilha
Madrid ES Madrid Madrid Madrid Madrid Madrid Madrid Madri
Zaragoza ES Saragoça Zaragoza Saragosse Saragossa Saragozza Zaragoza Saragoça
Granada ES Granada Granada Grenade Granada Granada Granada Granada
Rome IT Roma Roma Rome Rom Roma Rome Roma
Milan IT Milão Milán Milan Mailand Milano Milaan Milão
Florence IT Florença Florencia Florence Florenz Firenze Florence Florença
Venice IT Veneza Venecia Venise Venedig Venezia Venetië Veneza
Naples IT Nápoles Nápoles Naples Neapel Napoli Napels Nápoles
Turin IT Turim Turín Turin Turin Torino Turijn Turim
Genoa IT Génova Génova Gênes Genua Genova Genua Gênova
Bologna IT Bolonha Bolonia Bologne Bologna Bologna Bologna Bolonha
Vienna AT Viena Viena Vienne Wien Vienna Wenen Viena
Salzburg AT Salzburgo Salzburgo Salzbourg Salzburg Salisburgo Salzburg Salzburgo
Prague CZ Praga Praga Prague Prag Praga Praag Praga
Warsaw PL Varsóvia Varsovia Varsovie Warschau Varsavia Warschau Varsóvia
Kraków PL Cracóvia Cracovia Cracovie Krakau Cracovia Krakau Cracóvia
Copenhagen DK Copenhaga Copenhague Copenhague Kopenhagen Copenaghen Kopenhagen Copenhague
Stockholm SE Estocolmo Estocolmo Stockholm Stockholm Stoccolma Stockholm Estocolmo
Göteborg SE Gotemburgo Gotemburgo Göteborg Göteborg Göteborg Göteborg Gotemburgo
Helsinki FI Helsínquia Helsinki Helsinki Helsinki Helsinki Helsinki Helsinque
Amsterdam NL Amesterdão Ámsterdam Amsterdam Amsterdam Amsterdam Amsterdam Amsterdã
The Hague NL Haia La_Haya La_Haye Den_Haag L’Aia Den_Haag Haia
Rotterdam NL Roterdão Róterdam Rotterdam Rotterdam Rotterdam Rotterdam Roterdã
Brussels BE Bruxelas Bruselas Bruxelles Brüssel Bruxelles Brussel Bruxelas
Antwerpen BE Antuérpia Amberes Anvers Antwerpen Anversa Antwerpen Antuérpia
Brugge BE Bruges Brujas Bruges Brügge Bruges Brugge Bruges
Luxembourg LU Luxemburgo Luxemburgo Luxembourg Luxemburg Lussemburgo Luxemburg Luxemburgo
Genève CH Genebra Ginebra Genève Genf Ginevra Genève Genebra
Zürich CH Zurique Zúrich Zurich Zürich Zurigo Zürich Zurique
Bern CH Berna Berna Berne Bern Berna Bern Berna
Basel CH Basileia Basilea Bâle Basel Basilea Bazel Basileia
Lausanne CH Lausana Lausana Lausanne Lausanne Losanna Lausanne Lausanne
Lyon FR Lyon Lyon Lyon Lyon Lione Lyon Lyon
Marseille FR Marselha Marsella Marseille Marseille Marsiglia Marseille Marselha
Bordeaux FR Bordéus Burdeos Bordeaux Bordeaux Bordeaux Bordeaux Bordeaux
Nice FR Nice Niza Nice Nizza Nizza Nice Nice
Toulouse FR Toulouse Toulouse Toulouse Toulouse Tolosa Toulouse Toulouse
Strasbourg FR Estrasburgo Estrasburgo Strasbourg Straßburg Strasburgo Straatsburg Estrasburgo
Edinburgh GB Edimburgo Edimburgo Édimbourg Edinburgh Edimburgo Edinburgh Edimburgo
Dublin IE Dublin Dublín Dublin Dublin Dublino Dublin Dublin
Athens GR Atenas Atenas Athènes Athen Atene Athene Atenas
Thessaloníki GR Salónica Salónica Thessalonique Thessaloniki Salonicco Thessaloniki Tessalônica
Moscow RU Moscovo Moscú Moscou Moskau Mosca Moskou Moscou
Saint Petersburg RU São_Petersburgo San_Petersburgo Saint-Pétersbourg Sankt_Petersburg San_Pietroburgo Sint-Petersburg São_Petersburgo
Kyiv UA Kiev Kiev Kyiv Kyjiw Kiev Kyiv Kiev
Bucharest RO Bucareste Bucarest Bucarest Bukarest Bucarest Boekarest Bucareste
Budapest HU Budapeste Budapest Budapest Budapest Budapest Boedapest Budapeste
Belgrade RS Belgrado Belgrado Belgrade Belgrad Belgrado Belgrado Belgrado
Sofia BG Sófia Sofía Sofia Sofia Sofia Sofia Sófia
Istanbul TR Istambul Estambul Istanbul Istanbul Istanbul Istanbul Istambul
Reykjavík IS Reiquiavique Reikiavik Reykjavik Reykjavik Reykjavík Reykjavik Reykjavik
Jerusalem IL Jerusalém Jerusalén Jérusalem Jerusalem Gerusalemme Jeruzalem Jerusalém
Beirut LB Beirute Beirut Beyrouth Beirut Beirut Beiroet Beirute
Cairo EG Cairo El_Cairo Le_Caire Kairo Il_Cairo Caïro Cairo
Marrakesh MA Marraquexe Marrakech Marrakech Marrakesch Marrakech Marrakesh Marrakech
Casablanca MA Casablanca Casablanca Casablanca Casablanca Casablanca Casablanca Casablanca
Tangier MA Tânger Tánger Tanger Tanger Tangeri Tanger Tânger
Cape Town ZA Cidade_do_Cabo Ciudad_del_Cabo Le_Cap Kapstadt Città_del_Capo Kaapstad Cidade_do_Cabo
Johannesburg ZA Joanesburgo Johannesburgo Johannesburg Johannesburg Johannesburg Johannesburg Joanesburgo
Tunis TN Tunes Túnez Tunis Tunis Tunisi Tunis Túnis
Algiers DZ Argel Argel Alger Algier Algeri Algiers Argel
Tokyo JP Tóquio Tokio Tokyo Tokio Tokyo Tokio Tóquio
Kyoto JP Quioto Kioto Kyoto Kyoto Kyoto Kyoto Quioto
Seoul KR Seul Seúl Séoul Seoul Seul Seoul Seul
Beijing CN Pequim Pekín Pékin Peking Pechino Peking Pequim
Shanghai CN Xangai Shanghái Shanghai Shanghai Shanghai Shanghai Xangai
Bangkok TH Banguecoque Bangkok Bangkok Bangkok Bangkok Bangkok Bangkok
Singapore SG Singapura Singapur Singapour Singapur Singapore Singapore Singapura
New Delhi IN Nova_Deli Nueva_Delhi New_Delhi Neu-Delhi Nuova_Delhi New_Delhi Nova_Délhi
Delhi IN Deli Delhi Delhi Delhi Delhi Delhi Délhi
Mumbai IN Bombaim Bombay Mumbai Mumbai Mumbai Mumbai Mumbai
Ho Chi Minh City VN Ho_Chi_Minh Ho_Chi_Minh Hô-Chi-Minh-Ville Ho-Chi-Minh-Stadt Ho_Chi_Minh Ho_Chi_Minhstad Ho_Chi_Minh
Hanoi VN Hanói Hanói Hanoï Hanoi Hanoi Hanoi Hanói
Jakarta ID Jacarta Yakarta Jakarta Jakarta Giacarta Jakarta Jacarta
Dubai AE Dubai Dubái Dubaï Dubai Dubai Dubai Dubai
Abu Dhabi AE Abu_Dhabi Abu_Dabi Abou_Dabi Abu_Dhabi Abu_Dhabi Abu_Dhabi Abu_Dhabi
Sydney AU Sydney Sídney Sydney Sydney Sydney Sydney Sydney
Melbourne AU Melbourne Melbourne Melbourne Melbourne Melbourne Melbourne Melbourne
Mexico City MX Cidade_do_México Ciudad_de_México Mexico Mexiko-Stadt Città_del_Messico Mexico-Stad Cidade_do_México
Havana CU Havana La_Habana La_Havane Havanna L’Avana Havana Havana
Panamá PA Panamá Panamá Panama Panama-Stadt Panama Panama-Stad Cidade_do_Panamá
Bogotá CO Bogotá Bogotá Bogota Bogotá Bogotà Bogota Bogotá
San Francisco US São_Francisco San_Francisco San_Francisco San_Francisco San_Francisco San_Francisco São_Francisco
Los Angeles US Los_Angeles Los_Ángeles Los_Angeles Los_Angeles Los_Angeles Los_Angeles Los_Angeles
Philadelphia US Filadélfia Filadelfia Philadelphie Philadelphia Filadelfia Philadelphia Filadélfia
New Orleans US Nova_Orleães Nueva_Orleans La_Nouvelle-Orléans New_Orleans New_Orleans New_Orleans Nova_Orleans
Washington US Washington Washington Washington Washington Washington Washington Washington
Boston US Boston Boston Boston Boston Boston Boston Boston
Santiago CL Santiago_do_Chile Santiago_de_Chile Santiago_du_Chili Santiago_de_Chile Santiago_del_Cile Santiago Santiago_do_Chile
Montréal CA Montreal Montreal Montréal Montreal Montréal Montreal Montreal
Québec CA Quebeque Quebec Québec Québec Québec Quebec Quebec
Macau MO Macau Macao Macao Macau Macao Macau Macau
Asunción PY Assunção Asunción Asunción Asunción Asunción Asunción Assunção
Montevideo UY Montevideu Montevideo Montevideo Montevideo Montevideo Montevideo Montevidéu
`;
const places = new Map(PLACES.trim().split('\n').map(l => { const m = l.match(/^(.+?) ([A-Z]{2})((?: \S+){7})$/); return [m[1] + '/' + m[2], m[3].trim().split(' ').map(s => s.replace(/_/g, ' '))]; }));

const known = l => LANGS.some(([id]) => id === l);
const kept = () => { try { return localStorage.getItem('lang'); } catch { return null; } };
const row = () => LANGS.find(([id]) => id === lang);
export let lang = 'en';
export const short = () => row()[2], locale = () => row()[3];
let words = new Map(), want; // want: the last one asked for, in case two load at once
async function load(l) {
  want = l;
  if (l !== 'en') { const m = await import(`./lang/${l}.js`); if (want !== l) return; words = new Map(m.default.trim().split('\n').map(r => r.split(' | '))); }
  lang = l;
}
export async function setLang(l) { if (!known(l)) return; await load(l); try { localStorage.setItem('lang', l); } catch {} }
export const tr = (en, ...v) => (lang !== 'en' && words.get(en) || en).replace(/\{(\d)\}/g, (_, i) => v[i]);
export const place = c => places.get(c.name + '/' + c.cc)?.[ORDER.indexOf(lang)] || c.name;
export const otherNames = c => places.get(c.name + '/' + c.cc);
// The one in a scanned code, the language they picked before, or the first of the browser's that we have. app.js waits for this before anything else
export const loadLang = () => load([new URLSearchParams(location.search).get('lang'), kept(), ...(navigator.languages || []).flatMap(l => [l, l.slice(0, 2)])].find(known) || 'en').catch(e => console.warn(e));

// The words that sit in index.html, found once and rewritten on every change
let fixed;
export function translatePage() {
  if (!fixed) {
    fixed = [];
    const keep = (en, put) => fixed.push(() => { if (words.has(en)) put(tr(en)); });
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; n = walk.nextNode();) { const node = n, [, a, en, b] = n.data.match(/^(\s*)([^]*?)(\s*)$/); if (en) keep(en, t => { node.data = a + t + b; }); }
    for (const e of document.body.querySelectorAll('[aria-label],[placeholder]')) for (const k of ['aria-label', 'placeholder']) if (e.hasAttribute(k)) keep(e.getAttribute(k), t => e.setAttribute(k, t));
    keep(document.title, t => { document.title = t; });
    for (const e of document.querySelectorAll('a[data-doc]')) fixed.push(() => { e.href = (window.Capacitor ? 'https://hoptowns.com' : '') + (lang === 'en' ? '/' : `/${lang}/`) + e.dataset.doc; });
  }
  document.documentElement.lang = locale(); fixed.forEach(f => f());
}

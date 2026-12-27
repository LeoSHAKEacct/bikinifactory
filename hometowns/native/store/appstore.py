"""Fills in the App Store page of Hoptowns and sends it to Apple's review. Safe to run again: it keeps what is already there.
  python3 appstore.py check|bundle|page|submit
Needs ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY (the text of the .p8 file). The log is public: it prints no names, phone numbers or keys.
Apple has no way to create the app itself or to answer the privacy questions from here; those two are done once on its website."""
import base64, glob, hashlib, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
here = os.path.dirname(os.path.abspath(__file__)); L = json.load(open(here + '/listing.json')); BUNDLE = L['bundle']; VERSION = os.environ.get('VERSION', '1.0')
_t = [0, '']
def pem():
    """The key as Apple's file has it, also when it was pasted without its first and last line or with its lines run together."""
    raw = os.environ['ASC_KEY']; body = re.sub(r'\s|\\n', '', re.sub(r'-+\s*(BEGIN|END)[A-Z ]*-+', '', raw)); body = body.strip('"\'')
    if not re.fullmatch(r'MI[A-Za-z0-9+/]{100,}={0,2}', body): raise SystemExit(f'ASC_KEY is not the text of the key file ({"short, like an ID" if len(body) < 60 else "part of it is missing or there is something else in it"}).')
    return '-----BEGIN PRIVATE KEY-----\n' + '\n'.join(body[i:i + 64] for i in range(0, len(body), 64)) + '\n-----END PRIVATE KEY-----\n'
def token():
    if time.time() > _t[0]:
        import jwt
        _t[:] = [time.time() + 600, jwt.encode({'iss': os.environ['ASC_ISSUER_ID'].strip(), 'exp': int(time.time()) + 1100, 'aud': 'appstoreconnect-v1'}, pem(), algorithm='ES256', headers={'kid': os.environ['ASC_KEY_ID'].strip()})]
    return _t[1]
def api(method, path, body=None, ok=()):
    url = path if path.startswith('http') else 'https://api.appstoreconnect.apple.com' + path
    for n in range(4):
        r = urllib.request.Request(url, json.dumps(body).encode() if body else None, {'Authorization': 'Bearer ' + token(), 'Content-Type': 'application/json'}, method=method)
        try:
            with urllib.request.urlopen(r, timeout=60) as a: t = a.read(); return json.loads(t) if t else {}
        except urllib.error.HTTPError as e:
            t = e.read().decode(errors='replace')
            if e.code in (429, 500, 502, 503) and n < 3: time.sleep(5 * (n + 1)); continue
            if e.code in ok: return None
            try: why = ' / '.join(f"{x.get('code')}: {x.get('detail')}" for x in json.loads(t)['errors'] + [y for x in json.loads(t)['errors'] for z in ((x.get('meta') or {}).get('associatedErrors') or {}).values() for y in z])
            except Exception: why = t[:300]
            raise SystemExit(f'Apple refused {method} {path.split("?")[0]} ({e.code}): {why}')
def every(path):
    out = []
    while path: d = api('GET', path); out += d['data']; path = d.get('links', {}).get('next')
    return out
def data(type, attributes=None, id=None, **rel):
    d = {'type': type}
    if id: d['id'] = id
    if attributes: d['attributes'] = attributes
    if rel: d['relationships'] = {k: {'data': [dict(type=t, id=i) for t, i in v] if isinstance(v, list) else dict(type=v[0], id=v[1])} for k, v in rel.items()}
    return d
def make(kind, *a, version='v1', included=None, **k):
    b = {'data': data(kind, *a, **k)}
    if included: b['included'] = included
    return api('POST', f'/{version}/{kind}', b)['data']
def change(kind, id, attributes=None, **rel): return api('PATCH', f'/v1/{kind}/{id}', {'data': data(kind, attributes, id, **rel)})
def upload(kind, file, **rel):
    b = open(file, 'rb').read(); s = make(kind, {'fileSize': len(b), 'fileName': os.path.basename(file)}, **rel)
    for o in s['attributes']['uploadOperations']:
        urllib.request.urlopen(urllib.request.Request(o['url'], b[o['offset']:o['offset'] + o['length']], {h['name']: h['value'] for h in o['requestHeaders']}, method=o['method']), timeout=120).read()
    change(kind, s['id'], {'uploaded': True, 'sourceFileChecksum': hashlib.md5(b).hexdigest()}); return s['id']
def app():
    a = api('GET', '/v1/apps?filter[bundleId]=' + BUNDLE)['data']
    if not a: raise SystemExit('There is no app "Hoptowns" in App Store Connect yet. Create it there first (My Apps, +, New App, bundle ' + BUNDLE + ').')
    return a[0]['id']

def bundle():
    """The app's id with Sign in with Apple. Prints the team, which the build needs."""
    b = [x for x in api('GET', '/v1/bundleIds?filter[identifier]=' + BUNDLE)['data'] if x['attributes']['identifier'] == BUNDLE]
    b = b[0] if b else make('bundleIds', {'name': 'Hoptowns', 'identifier': BUNDLE, 'platform': 'IOS'})
    have = {c['attributes']['capabilityType'] for c in every(f"/v1/bundleIds/{b['id']}/bundleIdCapabilities")}
    if 'APPLE_ID_AUTH' not in have:
        make('bundleIdCapabilities', {'capabilityType': 'APPLE_ID_AUTH', 'settings': [{'key': 'APPLE_ID_AUTH_APP_CONSENT', 'options': [{'key': 'PRIMARY_APP_CONSENT'}]}]}, bundleId=('bundleIds', b['id']))
    print(b['attributes']['seedId'])

def version(a):
    v = every(f'/v1/apps/{a}/appStoreVersions?filter[platform]=IOS'); open_ = [x for x in v if x['attributes']['appStoreState'] in ('PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED', 'INVALID_BINARY')]
    if open_: return open_[0]['id'], len(v) == 1
    return make('appStoreVersions', {'platform': 'IOS', 'versionString': VERSION, 'copyright': L['copyright'], 'releaseType': 'AFTER_APPROVAL'}, app=('apps', a))['id'], not v

NOTES = '''Hoptowns makes a short map video of the cities a person has lived in.

How to try it: a short film opens the app; press "Get started", then "Not now" to go on without an account. Press "Add a city myself", type a city and pick it, add two or more with the yellow + button, then open the Video tab. No account is needed for any of this.

Photos: "Find my cities in my photos" reads, on the phone, where and when the photos were taken and whether there is a face in them, to suggest cities and a good photo for each. It does not recognise who anyone is, and stores nothing about faces. Nothing is uploaded by it. People can also refuse and add cities by hand.

Purchases: the first 5 cities are free. With more than 5, the video stops after the fifth city and shows the price of the rest and a button to buy it. Each purchase adds 5 cities, so 16 cities ask for three purchases in a row. pack01 to pack19 are the same thing bought again (each adds 5 cities, up to 100). "Restore purchases" is there and in the You tab.

Accounts are optional (Sign in with Apple or Google, to keep the map and share it with a link). In the You tab, "Delete my account" deletes the Hoptowns account there and then: the map, the photos, the shared link and the pack references. No email or call is needed.'''

def page():
    a = app(); v, first = version(a); print('app and version found')
    change('apps', a, {'contentRightsDeclaration': 'USES_THIRD_PARTY_CONTENT'}); change('appStoreVersions', v, {'copyright': L['copyright']})
    info = [i for i in every(f'/v1/apps/{a}/appInfos') if i['attributes'].get('state', i['attributes'].get('appStoreState')) not in ('READY_FOR_DISTRIBUTION', 'READY_FOR_SALE', 'REPLACED_WITH_NEW_INFO')][0]['id']
    change('appInfos', info, primaryCategory=('appCategories', L['category']), secondaryCategory=('appCategories', L['second']))
    names = {x['attributes']['locale']: x['id'] for x in every(f'/v1/appInfos/{info}/appInfoLocalizations')}
    texts = {x['attributes']['locale']: x['id'] for x in every(f'/v1/appStoreVersions/{v}/appStoreVersionLocalizations')}
    for loc, d in L['locales'].items():
        n = {'name': d['name'], 'subtitle': d['subtitle'], 'privacyPolicyUrl': d['text'].split()[-1]}
        change('appInfoLocalizations', names[loc], n) if loc in names else make('appInfoLocalizations', {'locale': loc, **n}, appInfo=('appInfos', info))
    texts = {x['attributes']['locale']: x['id'] for x in every(f'/v1/appStoreVersions/{v}/appStoreVersionLocalizations')} or texts
    for loc, d in L['locales'].items():
        t = {'description': d['text'], 'keywords': d['keywords'], 'promotionalText': d['promo'], 'supportUrl': L['support'], 'marketingUrl': L['support']}
        if loc in texts: change('appStoreVersionLocalizations', texts[loc], t)
        else: texts[loc] = make('appStoreVersionLocalizations', {'locale': loc, **t}, appStoreVersion=('appStoreVersions', v))['id']
        pics = sorted(glob.glob(f'{here}/shots/{loc}/*.png')) or sorted(glob.glob(f'{here}/shots/en-US/*.png'))
        sets = [s for s in every(f'/v1/appStoreVersionLocalizations/{texts[loc]}/appScreenshotSets') if s['attributes']['screenshotDisplayType'] == 'APP_IPHONE_67']
        s = sets[0]['id'] if sets else make('appScreenshotSets', {'screenshotDisplayType': 'APP_IPHONE_67'}, appStoreVersionLocalization=('appStoreVersionLocalizations', texts[loc]))['id']
        there = every(f'/v1/appScreenshotSets/{s}/appScreenshots'); sums = [hashlib.md5(open(p, 'rb').read()).hexdigest() for p in pics]
        old = [p for p in there if p['attributes']['sourceFileChecksum'] not in sums]; have = {p['attributes']['sourceFileChecksum'] for p in there}
        for p in old: api('DELETE', f"/v1/appScreenshots/{p['id']}")  # pictures of an earlier version of the app
        if old: print('old pictures taken away:', len(old))
        for p, sum_ in zip(pics, sums):
            if sum_ not in have: upload('appScreenshots', p, appScreenshotSet=('appScreenshotSets', s))
        print('texts and', len(pics), 'pictures:', loc)
    # Nothing in the app is violent, sexual, gambling and so on; it is for 13 and up, as our terms say
    none = dict.fromkeys('alcoholTobaccoOrDrugUseOrReferences contests gamblingSimulated gunsOrOtherWeapons medicalOrTreatmentInformation profanityOrCrudeHumor sexualContentGraphicAndNudity sexualContentOrNudity horrorOrFearThemes matureOrSuggestiveThemes violenceCartoonOrFantasy violenceRealisticProlongedGraphicOrSadistic violenceRealistic'.split(), 'NONE')
    no = dict.fromkeys('advertising gambling healthOrWellnessTopics lootBox messagingAndChat parentalControls ageAssurance unrestrictedWebAccess userGeneratedContent socialMedia'.split(), False)
    change('ageRatingDeclarations', api('GET', f'/v1/appInfos/{info}/ageRatingDeclaration')['data']['id'], {**none, **no, 'ageRatingOverrideV2': 'THIRTEEN_PLUS'}); print('age rating')
    # Apple answers with a price schedule even when no price is in it, so look at the prices themselves
    prices = lambda: (api('GET', f'/v1/appPriceSchedules/{a}/manualPrices', ok=(404,)) or {}).get('data')
    if not prices():
        free = [p for p in every(f'/v1/apps/{a}/appPricePoints?filter[territory]=USA&limit=200') if float(p['attributes']['customerPrice']) == 0][0]['id']
        make('appPriceSchedules', app=('apps', a), baseTerritory=('territories', 'USA'), manualPrices=[('appPrices', '${p}')], included=[data('appPrices', id='${p}', appPricePoint=('appPricePoints', free))])
    print('price:', 'set' if prices() else 'STILL MISSING')
    # Everywhere but mainland China, which asks for a Chinese licence first
    lands = [t['id'] for t in every('/v1/territories?limit=200')]
    if not (api('GET', f'/v1/apps/{a}/appAvailabilityV2', ok=(404,)) or {}).get('data'):
        make('appAvailabilities', {'availableInNewTerritories': True}, version='v2', app=('apps', a), territoryAvailabilities=[('territoryAvailabilities', '${' + t + '}') for t in lands],
             included=[data('territoryAvailabilities', {'available': t != 'CHN'}, '${' + t + '}', territory=('territories', t)) for t in lands])
    print('free, in', len(lands) - 1, 'countries'); packs(a, [t for t in lands if t != 'CHN']); contact(a, v)

PACK = {'en-US': ('5 more cities ({n})', 'Adds 5 cities to the videos you make'), 'es-ES': ('5 ciudades más ({n})', 'Añade 5 ciudades a los vídeos que creas'), 'fr-FR': ('5 villes de plus ({n})', 'Ajoute 5 villes à tes vidéos'),
        'de-DE': ('5 weitere Städte ({n})', 'Fügt deinen Videos 5 Städte hinzu'), 'it': ('Altre 5 città ({n})', 'Aggiunge 5 città ai tuoi video'), 'nl-NL': ('Nog 5 steden ({n})', 'Voegt 5 steden toe aan je video’s'),
        'pt-BR': ('Mais 5 cidades ({n})', 'Adiciona 5 cidades aos seus vídeos'), 'pt-PT': ('Mais 5 cidades ({n})', 'Junta 5 cidades aos teus vídeos')}
def packs(a, lands):
    have = {p['attributes']['productId']: p['id'] for p in every(f'/v1/apps/{a}/inAppPurchasesV2?limit=200')}; shot = here + '/shots/purchase.png'
    for n in range(1, 20):
        id_ = f'{BUNDLE}.pack{n:02}'; me = 'inAppPurchases'
        p = have.get(id_) or make(me, {'name': f'5 more cities {n:02}', 'productId': id_, 'inAppPurchaseType': 'NON_CONSUMABLE', 'reviewNote': f'Adds 5 cities (pack {n} of 19). Shown when making a video with more than {n * 5} cities.'}, version='v2', app=('apps', a))['id']
        got = {x['attributes']['locale'] for x in every(f'/v2/inAppPurchases/{p}/inAppPurchaseLocalizations')}
        for loc, (name, what) in PACK.items():
            if loc not in got: make('inAppPurchaseLocalizations', {'locale': loc, 'name': name.format(n=n), 'description': what}, inAppPurchaseV2=(me, p))
        if not (api('GET', f'/v2/inAppPurchases/{p}/inAppPurchaseAvailability', ok=(404,)) or {}).get('data'): make('inAppPurchaseAvailabilities', {'availableInNewTerritories': True}, inAppPurchase=(me, p), availableTerritories=[('territories', t) for t in lands])
        if not (api('GET', f'/v1/inAppPurchasePriceSchedules/{p}/manualPrices', ok=(404,)) or {}).get('data'):
            print('price for pack', n)
            point = [x for x in every(f'/v2/inAppPurchases/{p}/pricePoints?filter[territory]=USA&limit=200') if x['attributes']['customerPrice'] == '0.99'][0]['id']
            make('inAppPurchasePriceSchedules', inAppPurchase=(me, p), baseTerritory=('territories', 'USA'), manualPrices=[('inAppPurchasePrices', '${p}')], included=[data('inAppPurchasePrices', id='${p}', inAppPurchaseV2=(me, p), inAppPurchasePricePoint=('inAppPurchasePricePoints', point))])
        if not (api('GET', f'/v2/inAppPurchases/{p}/appStoreReviewScreenshot', ok=(404,)) or {}).get('data'): upload('inAppPurchaseAppStoreReviewScreenshots', shot, inAppPurchaseV2=(me, p))
    print('19 packs of 5 cities:', sorted({x['attributes']['state'] for x in every(f'/v1/apps/{a}/inAppPurchasesV2?limit=200')}))

def contact(a, v):
    """Who Apple can call: the same person as on the company's other apps, so nobody types it again. Never printed."""
    d = (api('GET', f'/v1/appStoreVersions/{v}/appStoreReviewDetail', ok=(404,)) or {}).get('data'); keys = ('contactFirstName', 'contactLastName', 'contactPhone', 'contactEmail'); who = {k: d['attributes'].get(k) for k in keys} if d else {}
    if not all(who.get(k) for k in keys):
        for other in every('/v1/apps?limit=50'):
            for w in api('GET', f"/v1/apps/{other['id']}/appStoreVersions?limit=5")['data']:
                x = (api('GET', f"/v1/appStoreVersions/{w['id']}/appStoreReviewDetail", ok=(404,)) or {}).get('data')
                if x and all(x['attributes'].get(k) for k in keys): who = {k: x['attributes'][k] for k in keys}; break
            if all(who.get(k) for k in keys): break
    t = {**who, 'demoAccountRequired': False, 'notes': NOTES}
    change('appStoreReviewDetails', d['id'], t) if d else make('appStoreReviewDetails', t, appStoreVersion=('appStoreVersions', v))
    print('notes for the reviewer;', 'contact person set' if all(who.get(k) for k in keys) else 'CONTACT PERSON MISSING: fill it in under App Review Information')

def sign_in_ready():
    """Apple turns an app down when its Sign in with Apple button doesn't work, so look at our own sign-in service first."""
    s = open(here + '/../../account.js').read(); key = re.search(r'sb_publishable_[\w-]+|eyJ[\w.-]+', s)[0]; url = re.search(r'https://\w+\.supabase\.co', s)[0]
    with urllib.request.urlopen(urllib.request.Request(url + '/auth/v1/settings', headers={'apikey': key}), timeout=30) as r: return json.load(r)['external']['apple']

def submit():
    if not sign_in_ready(): raise SystemExit('Not sent: Sign in with Apple is still off in Supabase (Authentication, Sign In / Providers, Apple, client ID ' + BUNDLE + ').')
    a = app(); v, first = version(a); b = None
    for _ in range(60):  # Apple takes some minutes to go through an uploaded build
        b = api('GET', f'/v1/builds?filter[app]={a}&filter[preReleaseVersion.version]={VERSION}&sort=-uploadedDate&limit=1')['data']
        if b and b[0]['attributes']['processingState'] != 'PROCESSING': break
        time.sleep(30)
    if not b or b[0]['attributes']['processingState'] != 'VALID': raise SystemExit('Apple has no ready build yet: ' + (b[0]['attributes']['processingState'] if b else 'none uploaded'))
    change('appStoreVersions', v, build=('builds', b[0]['id'])); print('build', b[0]['attributes']['version'], 'chosen')
    old = [r for r in every(f'/v1/reviewSubmissions?filter[app]={a}&filter[platform]=IOS') if r['attributes']['state'] == 'READY_FOR_REVIEW']
    r = old[0]['id'] if old else make('reviewSubmissions', {'platform': 'IOS'}, app=('apps', a))['id']; into = ('reviewSubmissions', r)
    for i in every(f'/v1/reviewSubmissions/{r}/items'): api('DELETE', f"/v1/reviewSubmissionItems/{i['id']}")  # left from a try that stopped halfway
    make('reviewSubmissionItems', reviewSubmission=into, appStoreVersion=('appStoreVersions', v)); n = 0
    for p in every(f'/v1/apps/{a}/inAppPurchasesV2?limit=200'):
        if p['attributes']['state'] == 'APPROVED': continue
        w = every(f"/v2/inAppPurchases/{p['id']}/versions"); w = w[0]['id'] if w else make('inAppPurchaseVersions', inAppPurchase=('inAppPurchases', p['id']))['id']
        make('reviewSubmissionItems', reviewSubmission=into, inAppPurchaseVersion=('inAppPurchaseVersions', w)); n += 1
    print('the app and', n, 'packs go together')
    change('reviewSubmissions', r, {'submitted': True}); print('SENT TO APPLE FOR REVIEW')

def phone():
    """Lets the owner of the Apple account install the newest app through TestFlight. Invites nobody else, prints no address."""
    a = app(); g = [x for x in every(f'/v1/apps/{a}/betaGroups') if x['attributes']['isInternalGroup']]
    g = g[0]['id'] if g else make('betaGroups', {'name': 'Us', 'isInternalGroup': True, 'hasAccessToAllBuilds': True}, app=('apps', a))['id']
    owner = [u['attributes'] for u in every('/v1/users?limit=200') if 'ACCOUNT_HOLDER' in u['attributes']['roles']][0]
    if not every(f'/v1/betaGroups/{g}/betaTesters'):
        make('betaTesters', {'email': owner['username'], 'firstName': owner['firstName'], 'lastName': owner['lastName']}, betaGroups=[('betaGroups', g)])
    want = open(f'{here}/STORE').read().split('\n')[1].strip(); want = int(want) if want.isdigit() else 0 # the build to wait for
    print('the owner can test; the privacy questions are at https://appstoreconnect.apple.com/apps/' + a + '/distribution/privacy')
    for _ in range(40):
        b = api('GET', f'/v1/builds?filter[app]={a}&sort=-uploadedDate&limit=1&include=buildBetaDetail'); st = b['data'][0]['attributes']['processingState'] if b['data'] else 'none'
        if st not in ('PROCESSING', 'none') and int(b['data'][0]['attributes']['version']) >= want: break
        time.sleep(20)
    print('newest build:', b['data'][0]['attributes']['version'] if b['data'] else '-', st, *[i['attributes'].get('internalBuildState') for i in b.get('included', [])])

def check(): print('the key works;', 'the app exists' if app() else '')
if __name__ == '__main__':
    gone = [k for k in ('ASC_KEY_ID', 'ASC_ISSUER_ID', 'ASC_KEY') if not os.environ.get(k, '').strip()]
    if gone: raise SystemExit('Not saved on GitHub yet: ' + ', '.join(gone))
    {'check': check, 'bundle': bundle, 'page': page, 'submit': submit, 'phone': phone, 'keyfile': lambda: open(sys.argv[2], 'w').write(pem())}[sys.argv[1]]()

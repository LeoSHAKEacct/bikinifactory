"""Fills in Hoptowns on Google Play: python3 playstore.py check|bundle|page|packs|all. Needs PLAY_KEY, the service account's JSON. The log is public, so nothing private is printed."""
import hashlib, json, os, sys, time, urllib.error, urllib.request
import jwt
from appstore import PACK
here = os.path.dirname(os.path.abspath(__file__)); APP = 'com.hoptowns.app'; HOST = 'https://androidpublisher.googleapis.com'
LANG = {'it': 'it-IT'}; SITE = 'https://hoptowns.com'; MAIL = 'contact@shakeapp.today'
_token = None

def token():
    global _token
    if not _token:
        k = json.loads(os.environ['PLAY_KEY']); now = int(time.time())
        ask = jwt.encode({'iss': k['client_email'], 'scope': 'https://www.googleapis.com/auth/androidpublisher', 'aud': 'https://oauth2.googleapis.com/token', 'iat': now, 'exp': now + 3000}, k['private_key'], algorithm='RS256')
        body = json.dumps({'grant_type': 'urn:ietf:params:oauth:grant-type:jwt-bearer', 'assertion': ask}).encode()
        _token = json.load(urllib.request.urlopen(urllib.request.Request('https://oauth2.googleapis.com/token', body, {'Content-Type': 'application/json'}), timeout=60))['access_token']
    return _token

def api(method, path, body=None, file=None, ok=()):
    url = f"{HOST}{'/upload' if file else ''}/androidpublisher/v3/applications/{APP}{path}"
    data = open(file, 'rb').read() if file else None if body is None else json.dumps(body).encode()
    for again in range(5):
        r = urllib.request.Request(url, data if data is not None or method == 'GET' else b'', {'Authorization': 'Bearer ' + token(), 'Content-Type': ('image/png' if file.endswith('.png') else 'application/octet-stream') if file else 'application/json'}, method=method)
        try:
            t = urllib.request.urlopen(r, timeout=120).read(); return json.loads(t) if t else {}
        except urllib.error.HTTPError as e:
            if e.code in ok: return None
            if e.code in (429, 500, 502, 503) and again < 4: time.sleep(3 * 2 ** again); continue
            try: why = json.load(e)['error'].get('message', '')
            except Exception: why = ''
            raise SystemExit(f'Google refused {method} {path.split("?")[0]} ({e.code}): {why[:600]}')

def check():
    e = api('POST', '/edits', {})['id']
    for t in api('GET', f'/edits/{e}/tracks').get('tracks', []):
        for r in t.get('releases', []): print('track', t['track'], '| versions', r.get('versionCodes'), '|', r.get('status'))
    print('texts in', [l['language'] for l in api('GET', f'/edits/{e}/listings').get('listings', [])]); api('DELETE', f'/edits/{e}'); print('the key works and the app exists')

def bundle():
    # The signed app file (play/BUNDLE has its SHA-256), to internal testing as a draft
    want = open(here + '/play/BUNDLE').read().strip(); f = here + '/play/hoptowns.aab'
    if hashlib.sha256(open(f, 'rb').read()).hexdigest() != want: raise SystemExit('the app file is not the one that was signed')
    e = api('POST', '/edits', {})['id']; there = [b['versionCode'] for b in api('GET', f'/edits/{e}/bundles').get('bundles', [])]
    v = api('POST', f'/edits/{e}/bundles?uploadType=media', file=f)['versionCode'] if 1 not in there else 1
    api('PUT', f'/edits/{e}/tracks/internal', {'track': 'internal', 'releases': [{'name': '1.0', 'versionCodes': [str(v)], 'status': 'draft'}]})
    api('POST', f'/edits/{e}:commit'); print('APP FILE IN INTERNAL TESTING, as a draft: version', v)

def page():
    e = api('POST', '/edits', {})['id']; texts = json.load(open(here + '/listing.json'))['locales']
    api('PUT', f'/edits/{e}/details', {'defaultLanguage': 'en-US', 'contactEmail': MAIL, 'contactWebsite': SITE})
    for loc, x in texts.items():
        l = LANG.get(loc, loc); api('PUT', f'/edits/{e}/listings/{l}', {'language': l, 'title': x['name'], 'shortDescription': x['short'], 'fullDescription': x['text']})
        for kind, pics in {'icon': ['../../icons/512.png'], 'featureGraphic': ['play/banner.png'], 'phoneScreenshots': [f'shots-android/{loc}/{n}.png' for n in range(1, 6)]}.items():
            api('DELETE', f'/edits/{e}/listings/{l}/{kind}')
            for p in pics: api('POST', f'/edits/{e}/listings/{l}/{kind}?uploadType=media', file=f'{here}/{p}')
        print('texts, icon, banner and 5 pictures:', l)
    api('POST', f'/edits/{e}:commit'); print('STORE PAGE SAVED')

def probe():
    # Which kind of change this key may save: each one is tried alone and says yes or no
    x = json.load(open(here + '/listing.json'))['locales']['en-US']
    def one(name, *calls, end=''):
        e = api('POST', '/edits', {})['id']
        try:
            for m, path, body in calls: api(m, f'/edits/{e}{path}', body)
            api('POST', f'/edits/{e}:commit{end}'); print(name, 'yes')
        except SystemExit as no: print(name, 'NO', no)
    one('nothing changed'); one('texts', ('PUT', '/listings/en-US', {'language': 'en-US', 'title': x['name'], 'shortDescription': x['short'], 'fullDescription': x['text']}))
    one('texts, held back from review', ('PUT', '/listings/en-US', {'language': 'en-US', 'title': x['name'], 'shortDescription': x['short'], 'fullDescription': x['text']}), end='?changesNotSentForReview=true')
    one('contact', ('PUT', '/details', {'defaultLanguage': 'en-US', 'contactEmail': MAIL, 'contactWebsite': SITE}))
    for path in ('/oneTimeProducts?pageSize=10', '/subscriptions?pageSize=10', '/inappproducts'):
        try: print(path, 'yes', list(api('GET', path)))
        except SystemExit as no: print(path, 'NO', no)

def packs():
    # 19 one-time purchases. The app looks them up as pack01 to pack19, and the "buy" option is the one its lookup sees
    money = {'currencyCode': 'USD', 'units': '0', 'nanos': 990000000}; c = api('POST', '/pricing:convertRegionPrices', {'price': money})
    lands = [{'regionCode': k, 'price': v['price'], 'availability': 'AVAILABLE'} for k, v in c['convertedRegionPrices'].items()]
    for r in lands:
        if r['regionCode'] == 'US': r['price'] = money
    other, version = c['convertedOtherRegionsPrice'], c['regionVersion']['version']
    for n in range(1, 20):
        id_ = f'pack{n:02}'
        api('PATCH', f'/onetimeproducts/{id_}?allowMissing=true&updateMask=listings,purchaseOptions&regionsVersion.version={version}', {'packageName': APP, 'productId': id_,
            'listings': [{'languageCode': LANG.get(l, l), 'title': t.format(n=n), 'description': d} for l, (t, d) in PACK.items()],
            'purchaseOptions': [{'purchaseOptionId': 'buy', 'buyOption': {'legacyCompatible': True, 'multiQuantityEnabled': False}, 'regionalPricingAndAvailabilityConfigs': lands,
                                 'newRegionsConfig': {'usdPrice': other['usdPrice'], 'eurPrice': other['eurPrice'], 'availability': 'AVAILABLE'}}]})
        api('POST', f'/oneTimeProducts/{id_}/purchaseOptions:batchUpdateStates', {'requests': [{'activatePurchaseOptionRequest': {'packageName': APP, 'productId': id_, 'purchaseOptionId': 'buy'}}]})
    got = api('GET', '/oneTimeProducts?pageSize=100').get('oneTimeProducts', [])
    print(len(got), 'packs on Google Play,', sum(o.get('state') == 'ACTIVE' for p in got for o in p.get('purchaseOptions', [])), 'on sale, in', len(lands), 'countries')

if __name__ == '__main__':
    if not os.environ.get('PLAY_KEY', '').strip(): raise SystemExit('Not saved on GitHub yet: PLAY_KEY')
    for f in {'check': [check], 'probe': [probe], 'bundle': [bundle], 'page': [page], 'packs': [packs], 'all': [check, bundle, page, packs]}[sys.argv[1]]: f()

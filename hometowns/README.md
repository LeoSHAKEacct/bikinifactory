# Hoptowns

Formerly Hometowns; the folder, Vercel project, saved data and Stripe metadata keep the old id. hoptowns.com is its domain.

Live at https://hoptowns.com and https://hometowns.vercel.app (Vercel project `hometowns`, root directory `hometowns`, production branch `main`).

- `STRIPE_SECRET_KEY` (Production) belongs to the Stripe account "Whaat" of SHAKEapp Inc. It can be a restricted key: it needs
  Checkout Sessions write, and PaymentIntents and Charges read.
- **Changing an environment variable needs a new deployment, and a plain Redeploy is cancelled** by `ignoreCommand`
  because no file changed. Deploy a commit that changes something in this folder.
- Videos are silent on purpose: people add a song on Instagram or TikTok.
- "Fill it in for me" (`found.js`) reads photo EXIF and Google Timeline exports in the browser; nothing is uploaded.
- Example photos are in `demo/`: one invented person, made with AI.
- `shell.js`, `shell.css`, `film.js` and `faces.js` are only used inside the phone app: opening film, sign-in, tabs, sheets, and picking photos with faces.
- Prices and limits: `FREE` and `PACK` in `app.js`, `MAX_CITIES` in `recap.js`, the amount in `api/checkout.js`.
- Accounts (`account.js`): "Continue with Google" uses Hoptowns' own Google client (Google Cloud project `hoptowns`), and Supabase Auth in the
  project "Bikini" turns Google's token into a session. A new site address must be added to that client's redirect addresses, and the client ID
  must stay in Supabase's Google provider, after the first ID, which other apps use.
  Tables `hoptowns_stories` (one row per account, `slug` = public link) and `hoptowns_packs`; row-level security limits people to their own rows.
  A signed-in person's photos are saved in the private bucket `hoptowns-private` (`<user id>/<hash>.jpg`, listed in the `pics` column), which only
  they can read; `filePhotos` in `app.js` keeps devices the same. Photos reach the public bucket only for a video shared by link.
- Sharing: the video is made in the browser as soon as the final page opens. Phones hand the file to the chosen app; computers show a QR code
  (`/<name>?post=Instagram&as=photos&lang=fr`) that opens the same video on the phone, ready for its share menu; LinkedIn and X also open a post with the
  link. The carousel (`slides` in `recap.js`) is the map plus one 1080 × 1350 picture per city. The link page plays the video from the story and smaller photos in
  the public bucket `hoptowns` (`<user id>/p0..99.jpg`, `card.jpg`), listed in the story's `media` column; turning the link off deletes them.
  Deleting a user in Supabase doesn't delete those files, so remove their folder too.
- Music: `radio.js` plays and adds six stations of our own, composed by `tools/radio.py` (needs numpy and ffmpeg) into `radio/*.aac`. The AAC frames
  go into the MP4 as they are, so no sound encoder is needed; `film` keeps the encoded pictures, and `wrapUp` adds the sound. A shared link keeps the
  station in `media.music`. `vendor/mediabunny.js` 1.66.8 is bundled with esbuild from only the classes that `export.js` uses.
- Link previews: `api/card.js`, for the bots named in `vercel.json`.
- `/<slug>` is rewritten to the page in `vercel.json` and read through the `hoptowns_shared()` function. New page names must also be reserved in the
  `hoptowns_slug_ok` constraint.
- Everyone can add up to 100 cities; making or sharing a video with more than 5 is what's paid, all missing packs in one payment (`metadata.packs`).
- Page words: `lang.js` (languages, city names) and one file per language in `lang/` (English, Spanish, French, German, Italian, Dutch,
  Brazilian and European Portuguese). A new or changed sentence needs its line in every file.
- Terms and privacy: English in `terms.html` and `privacy.html`, translations in `tools/legal/`; `node tools/build-legal.mjs` writes `<language>/`.
- Moving from hometowns.vercel.app: photos live in the browser per address, so a bar there opens hoptowns.com and hands the map over with
  `postMessage` between the two tabs (end of `app.js`). Nothing passes through a server.

## The iPhone and Android apps (`native/`)

- The same site packed with Capacitor, plus one plugin of our own (`HoptownsPlugin.swift` and `.java`; the page's side is `native.js`): photos' places and
  dates, the share menu, saving a video, signing in through the phone's browser, Sign in with Apple, and store purchases. App id `com.hoptowns.app`.
- `npm ci && npm run sync` in `native/` copies the site in and prepares both projects (needs Node 24). A change to the site reaches the apps only with a new version.
- `.github/workflows/hoptowns-app.yml` builds both on every push to a `claude/` branch and presses through them on a simulated iPhone and Android phone
  (`ci/selftest.js`, never part of a store build). Results and small pictures are in the job's log.
- Purchases: 19 one-time products, each 5 more cities (`com.hoptowns.app.pack01`…`19` on iPhone, `pack01`…`19` on Android). Stripe is only for the website.
- `store/make.py` writes the store texts to `listing.json`; the pictures are in `store/shots/` (their photos are from Unsplash).
- `.github/workflows/hoptowns-release.yml` uploads to Apple, fills in the App Store page and sends it to review (`store/appstore.py`) when `store/RELEASE` changes.

## Admin

`/admin` (`admin.html`, `api/admin.js`) shows how many people have an account and how much was paid through Stripe, totals only. The code that opens it is stored hashed in the database (table `hoptowns_admin`, function `hoptowns_admin_numbers`), which allows 20 wrong tries a day in all. A device that got in stays in for 90 days. Sales inside the phone apps are not included.

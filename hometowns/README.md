# Hoptowns

Formerly Hometowns; the folder, Vercel project, saved data and Stripe metadata keep the old id. hoptowns.com is its domain.

Live at https://hoptowns.com and https://hometowns.vercel.app (Vercel project `hometowns`, root directory `hometowns`, production branch `main`).

- `STRIPE_SECRET_KEY` (Production) belongs to the Stripe account "Whaat" of SHAKEapp Inc. It can be a restricted key: it needs
  Checkout Sessions write, and PaymentIntents and Charges read.
- **Changing an environment variable needs a new deployment, and a plain Redeploy is cancelled** by `ignoreCommand`
  because no file changed. Deploy a commit that changes something in this folder.
- Videos are silent on purpose: people add a song on Instagram or TikTok.
- "Fill it in for me" (`found.js`) reads photo EXIF and Google Timeline exports in the browser; nothing is uploaded.
- Example photos are in `demo/`, credited in `demo/credits.html`.
- Prices and limits: `FREE` and `PACK` in `app.js`, `MAX_CITIES` in `recap.js`, the amount in `api/checkout.js`.
- Accounts (`account.js`): "Continue with Google" uses Hoptowns' own Google client (Google Cloud project `hoptowns`), and Supabase Auth in the
  project "Bikini" turns Google's token into a session. A new site address must be added to that client's redirect addresses, and the client ID
  must stay in Supabase's Google provider, after the first ID, which other apps use.
  Tables `hoptowns_stories` (one row per account, `slug` = public link) and `hoptowns_packs`; row-level security limits people to their own rows.
  Photos are never uploaded.
- `/<slug>` is rewritten to the page in `vercel.json` and read through the `hoptowns_shared()` function. New page names must also be reserved in the
  `hoptowns_slug_ok` constraint.
- Everyone can add up to 100 cities; making or sharing a video with more than 5 is what's paid, all missing packs in one payment (`metadata.packs`).
- Page words: `lang.js` (languages, city names) and one file per language in `lang/` (English, Spanish, French, German, Italian, Dutch,
  Brazilian and European Portuguese). A new or changed sentence needs its line in every file.
- Terms and privacy: English in `terms.html` and `privacy.html`, translations in `tools/legal/`; `node tools/build-legal.mjs` writes `<language>/`.
- Moving from hometowns.vercel.app: photos live in the browser per address, so a bar there opens hoptowns.com and hands the map over with
  `postMessage` between the two tabs (end of `app.js`). Nothing passes through a server.

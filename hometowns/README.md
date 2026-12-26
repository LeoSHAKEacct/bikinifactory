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

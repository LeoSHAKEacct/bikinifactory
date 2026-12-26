# Hometowns

Live at https://hometowns.vercel.app (Vercel project `hometowns`, root directory `hometowns`, production branch `main`).

- `STRIPE_SECRET_KEY` (Production) belongs to the Stripe account "Whaat" of SHAKEapp Inc. It can be a restricted key: it needs
  Checkout Sessions write, and PaymentIntents and Charges read.
- **Changing an environment variable needs a new deployment, and a plain Redeploy is cancelled** by `ignoreCommand`
  because no file changed. Deploy a commit that changes something in this folder.
- Songs (`music.js`) are by Jason Shaw, CC BY 3.0, and are fetched from Wikimedia Commons only when someone picks one. The licence needs the
  credit that `recap.js` draws on the last frame, so keep it. `sound.js` is our own tune.
- "Fill it in for me" (`found.js`) reads photo EXIF and Google Timeline exports in the browser; nothing is uploaded.
- Example photos are in `demo/`, credited in `demo/credits.html`.
- Prices and limits: `FREE` and `PACK` in `app.js`, `MAX_CITIES` in `recap.js`, the amount in `api/checkout.js`.

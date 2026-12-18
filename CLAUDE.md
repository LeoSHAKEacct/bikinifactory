# Repository rules (read before pushing)

This repo holds several separate websites. Each folder is deployed by its own Vercel project:

| Folder     | Vercel project                         | Live URL                           |
|------------|----------------------------------------|------------------------------------|
| `pranav/`  | `pranav`                               | https://pranav-sepia.vercel.app (Pranav's own page only) |
| `lase/`    | `lase-properties` (was `bikinifactory-5h36`) | LASE Properties site. `/ceo` (`lase/ceo/`) is the CEO Community Centre partner page (fund & asset management, investment, immigration, import/export), kept inside the LASE project on purpose; its own domain will be a host rewrite in `lase/vercel.json` |
| `sitios/`  | `sitios` (to be created)               | Admin, student feed and student sites (`/admin`, `/editor`, `/feed`, `/<slug>`) |
| `hospital/` | `hospital` (to be created)            | Hospital patient app: booking, self-triage, AI assistant |
| `davidmelul/` | `davidmelul` (to be created)     | davidmelul.com: David Melul real estate (eXp Realty). `/nobe-parc` immersive walkthrough of NoBe Parc Residences (ES/EN); `/` redirects there until the main site is built |
| `lisbonhiking/` | `lisbonhiking` (to be created)     | Lisbon Hiking & Meditation Group: events calendar with RSVP, trails, breathing exercise, EN/PT |
| `ley/`     | `ley`                                  | https://ley.hollyai.app — HollyAI for law firms in ES (`/`, COP); EN at law.hollyai.app (`/en`, USD); PT-BR at lei.hollyai.app (`/br`, BRL) and PT-PT at lei.hollyai.app/pt (EUR) (host rewrites in `ley/vercel.json`); "Empezar" signup, `/app` firm portal (team, routing, 15-day trial, forgot-password links, Supabase), `/api/wa` WhatsApp webhook (client intake with Claude: needs `ANTHROPIC_API_KEY`; lawyer alerts), `/api/mail-in` email intake (Postmark inbound webhook on server "Ley.Holly.AI", MX in.hollyai.app; messages verified with `POSTMARK_TOKEN`; each firm forwards its inbox to `casos-<code>@MAIL_IN_DOMAIN`), Stripe for "Activar" (needs `STRIPE_SECRET_KEY`; SHAKEapp Inc.) and Mercado Pago for Colombian firms (needs `MP_ACCESS_TOKEN`; Mamacitacacao S.A.S.; `ley/api/_pay.js` picks one), `/admin` signups and accounts |

- **Own domains for student sites** are managed by the teacher in the admin ("Dominio propio" box).
  They are stored as host rewrites in `sitios/vercel.json` (written by `sitios/api/_domains.js`); don't edit
  those entries by hand.
- **Each site builds only when its own folder changes.** Every `vercel.json` has an `ignoreCommand` that runs
  `scripts/vercel-ignore.sh` (skip if nothing changed since that project's last successful deployment).
  Keep it in any new site's `vercel.json`; without it every push builds every project and the Hobby plan's
  daily deployment limit runs out.
- **Never force-push `main`** and never rewrite its history (no `git push --force`, no `reset` + push).
  Other sessions' sites live on `main`; a force-push deletes them from production.
  Always `git fetch origin main` and add your commit on top, or merge.
- **Do not mix sites.** Change only the folder you were asked to work on. Do not copy one site
  into another site's folder, and do not route one site's domain through another site's project.

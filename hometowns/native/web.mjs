// Copies the site into www/, which is what goes inside the phone apps. The site stays the only place to change pages.
import { cpSync, rmSync, mkdirSync, readdirSync } from 'node:fs';
const from = new URL('../', import.meta.url), to = new URL('./www/', import.meta.url);
rmSync(to, { recursive: true, force: true }); mkdirSync(to);
const skip = new Set(['native', 'api', 'tools', 'README.md', 'vercel.json', 'sw.js', 'manifest.webmanifest', 'terms.html', 'privacy.html', 'admin.html', 'es', 'fr', 'de', 'it', 'nl', 'pt', 'pt-BR']);
for (const f of readdirSync(from)) if (!skip.has(f) && !f.startsWith('.')) cpSync(new URL(f, from), new URL(f, to), { recursive: true });

// Writes <language>/terms.html and <language>/privacy.html from the English pages and tools/legal/<language>.txt.
// Each line there is one heading or paragraph, in the order of the English page. Run it after changing either.
import fs from 'fs';
const root = new URL('../', import.meta.url), read = f => fs.readFileSync(new URL(f, root), 'utf8');
const mail = '<a href="mailto:contact@shakeapp.today">contact@shakeapp.today</a>', site = '<a href="https://www.shakeapp.today/">shakeapp.today</a>';
for (const file of fs.readdirSync(new URL('tools/legal/', root))) {
  const lang = file.slice(0, -4), words = new Map((await import(new URL(`lang/${lang}.js`, root))).default.trim().split('\n').map(l => l.split(' | ')));
  const [first, privacy] = read(`tools/legal/${file}`).trim().split('\n---\n').map(t => t.split('\n')), [note, ...terms] = first;
  fs.mkdirSync(new URL(lang + '/', root), { recursive: true });
  for (const [page, lines] of [['terms', terms], ['privacy', privacy]]) {
    let n = 0, [head, rest] = read(page + '.html').split('<main>'), [main, foot] = rest.split('</main>');
    main = main.replace(/<(h1|h2|p)>.*?<\/\1>/g, (_, tag) => `<${tag}>${lines[n++]?.replace('{M}', mail).replace('{S}', site)}</${tag}>`);
    if (n !== lines.length) throw new Error(`${file} ${page}: ${lines.length} lines for ${n} places`);
    main = main.replace('</h1>', `</h1>\n<p>${note.replace('{EN}', '/' + page)}</p>`);
    head = head.replace('lang="en"', `lang="${lang === 'pt' ? 'pt-PT' : lang}"`).replace(/<title>.*?<\/title>/, `<title>${lines[0]}: Hoptowns</title>`).replace(/<meta name="description".*?>/, '');
    foot = foot.replace('© 2026 SHAKEapp Inc. All rights reserved. Built by', t => words.get(t)).replace('/terms">Terms', `/${lang}/terms">${words.get('Terms')}`).replace('/privacy">Privacy', `/${lang}/privacy">${words.get('Privacy')}`);
    fs.writeFileSync(new URL(`${lang}/${page}.html`, root), `${head}<main>${main}</main>${foot}`);
  }
}

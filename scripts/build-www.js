// Kopiuje pliki aplikacji do www/ (dla APK) i ściska kod (bez komentarzy, skrócone nazwy) – trudniej go podejrzeć.
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');
const root = path.join(__dirname, '..');
const out = path.join(root, 'www');
const items = ['index.html', 'style.css', 'bigdict.js', 'brain.js', 'memory.js', 'wiki.js', 'model-builds.js', 'server-config.js', 'ads-config.js', 'ads.js', 'knowledge.js', 'talk.js', 'code.js', 'paint.js', 'netphoto.js', 'gamegen.js', 'media.js', 'homework.js', 'words.js', 'app.js', 'llm.js', 'vendor', 'sw.js', 'manifest.webmanifest', 'data', 'icons', 'LICENCJE.txt'];
// gamegen.js: silnik gry trafia do kodu gier użytkownika – zostaje czytelny (bez komentarzy)
const KEEP_NAMES = new Set(['gamegen.js']);
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
for (const it of items) {
  const src = path.join(root, it), dst = path.join(out, it);
  if (it.endsWith('.js')) {
    const code = fs.readFileSync(src, 'utf8');
    const esm = /^\s*(import|export)\s/m.test(code);
    const r = esbuild.transformSync(code, {
      loader: 'js', format: esm ? 'esm' : undefined, target: 'es2020', legalComments: 'none',
      ...(KEEP_NAMES.has(it) ? { minifyWhitespace: false, minifySyntax: false, minifyIdentifiers: false } : { minify: true }),
    });
    fs.writeFileSync(dst, KEEP_NAMES.has(it) ? r.code : r.code);
  } else if (it.endsWith('.css')) {
    fs.writeFileSync(dst, esbuild.transformSync(fs.readFileSync(src, 'utf8'), { loader: 'css', minify: true }).code);
  } else if (it.endsWith('.html')) {
    fs.writeFileSync(dst, fs.readFileSync(src, 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/\n\s+/g, '\n'));
  } else fs.cpSync(src, dst, { recursive: true });
}
fs.rmSync(path.join(out, 'vendor', 'talkinghead', 'src'), { recursive: true, force: true }); // źródła postaci 3D są już w paczce avatar3d.js
console.log('www/ gotowe (kod ściśnięty)');

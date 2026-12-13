// Numer buildu KAŻDEGO modelu DziobSi = ile razy zmieniał się kod tego modelu (historia git + bieżące zmiany).
// Uruchom przed commitem: npm run model-builds  (zapisuje model-builds.js, który czyta aplikacja)
const { execSync } = require('child_process');
const fs = require('fs');
const MODELS = {
  kashi: ['brain.js', 'talk.js', 'bigdict.js'],          // #KashI – gotowe odpowiedzi
  doks: ['llm.js'],                                       // #Doks/P – Mózg AI
  essi: ['llm.js', 'wiki.js', 'memory.js'],               // #EsSi+ – Mózg AI + Wikipedia + pamięć
  dlik: ['paint.js'],                                     // +Dlik/P – rysunek
  tloku: ['paint.js'],                                    // +Tloku/P – realistyczny
  biok: ['netphoto.js', 'paint.js'],                      // +Biok/P – zdjęcia z internetu
  dcode: ['gamegen.js', 'code.js'],                       // @DCodeBsi/C – Code
};
const sh = c => execSync(c, { encoding: 'utf8' }).trim();
const out = {};
for (const [k, files] of Object.entries(MODELS)) {
  const commits = +sh(`git log --oneline -- ${files.join(' ')} | wc -l`);
  const dirty = sh(`git status --porcelain -- ${files.join(' ')}`) ? 1 : 0;
  out[k] = commits + dirty;
}
fs.writeFileSync('model-builds.js', '/* wygenerowane przez scripts/model-builds.js – build każdego modelu */\nwindow.DZIOBSI_MODEL_BUILDS = ' + JSON.stringify(out) + ';\n');
console.log(out);

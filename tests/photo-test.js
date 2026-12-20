// Test: „prawdziwe zdjęcie z internetu” w zakładce Obraz (uruchamiany w GitHub Actions, gdzie jest internet).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(process.env.APP_URL || 'http://localhost:8080/');
  await p.waitForFunction(() => window.Brain && Brain.ready && window.DziobNetPhoto, null, { timeout: 60000 });
  await p.click('[data-tab=paint]');
  let ok = 0;
  for (const [q, size] of [['kot na łące', '1024x1024'], ['dwa psy w górach zimą', '64x64'], ['samochód i dom nad morzem o zachodzie słońca', '1024x1024'], ['dziewczynka z balonem i motylem na łące', '1024x1024'], ['kot na jowiszu', '1024x1024'], ['kot na dachu', '1024x1024']]) {
    await p.fill('#paintPrompt', q); await p.press('#paintPrompt', 'Enter');
    await p.click(`[data-size="${size}"]`); await p.click('[data-real="photo"]');
    await p.waitForFunction(() => document.querySelector('#paintInfo').textContent.startsWith('✅'), null, { timeout: 30000 });
    const found = await p.textContent('#paintFound');
    const dbg = await p.evaluate(() => DziobNetPhoto._debug().splice(0));
    for (const d of dbg) console.log('   sprawdzone:', JSON.stringify(d));
    console.log(`ZDJĘCIE „${q}” ${size}:`, await p.textContent('#paintInfo'), '|', found);
    if (found.startsWith('🌐')) ok++;
    const url = await p.evaluate(() => document.querySelector('#paintCanvas').toDataURL('image/png'));
    require('fs').writeFileSync(`photo-${q.replace(/\W+/g, '_')}.png`, Buffer.from(url.split(',')[1], 'base64'));
  }
  console.log('pobrane zdjęcia:', ok, '/ 6', errs.length ? 'BŁĘDY: ' + errs.join(' | ') : '');
  await b.close();
  if (!ok) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });

// Test: odpowiedzi z wiedzą z Wikipedii i przekleństwa (z serwerem DziobSi albo bez modelu).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(process.env.APP_URL || 'http://localhost:8080/');
  await p.waitForFunction(() => window.Brain && Brain.ready && window.DziobWiki, null, { timeout: 60000 });
  let ok = 0;
  const qs = ['co to jest fotowoltaika?', 'kim był Stanisław Wyspiański?', 'gdzie leży Zakopane?', 'kurwa co to jest akwedukt?']; // spoza bazy wiedzy DziobSi – muszą iść do Wikipedii
  for (const q of qs) {
    const n = await p.$$eval('.msg.bot', l => l.length);
    await p.fill('#input', q); await p.press('#input', 'Enter');
    await p.waitForFunction(n => document.querySelectorAll('.msg.bot').length > n && !document.querySelector('.typing'), n, { timeout: 30000 });
    const ans = await p.evaluate(() => [...document.querySelectorAll('.msg.bot')].pop().innerText.replace(/\n+/g, ' | '));
    console.log(`PYTANIE „${q}” →`, ans);
    if (/Źródło|sprawdził w internecie/.test(ans)) ok++; // bez serwera: tekst z Wikipedii; z serwerem: odpowiedź Mózgu AI na podstawie Wikipedii
  }
  console.log('odpowiedzi z Wikipedii:', ok, '/', qs.length, errs.length ? 'BŁĘDY: ' + errs.join(' | ') : '');
  await b.close();
  if (ok < 3) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });

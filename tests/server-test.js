// Test: aplikacja DziobSi + własny serwer (llama.cpp na „VPS-ie” w GitHub Actions). Mierzy czas odpowiedzi.
const { chromium } = require('playwright');
(async () => {
  const key = require('fs').readFileSync('/etc/dziobsi/api-key', 'utf8').trim();
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  // ustawienia zanim wystartuje aplikacja (jak wbudowany adres serwera)
  await p.addInitScript(([k, u]) => { if (window.top !== window) return; localStorage.setItem('dziobsi:server', JSON.stringify({ url: u, key: k })); localStorage.setItem('dziobsi:chatModel', '"essi"'); }, [key, process.env.SERVER_URL || 'http://127.0.0.1']);
  await p.goto(process.env.APP_URL || 'http://localhost:8099/');
  await p.waitForFunction(() => window.Brain && Brain.ready && window.DziobLLM && DziobLLM.ready, null, { timeout: 60000 });
  // przycisk „Zapisz i sprawdź” w Ustawieniach
  // pierwsze zapytanie do świeżo zainstalowanego serwera bywa bardzo wolne (wczytywanie modelu) – jedna ponowna próba
  const t = await p.evaluate(() => DziobLLM.serverTest()).catch(async e => { console.log('pierwsza próba: ' + e.message + ' – ponawiam'); return p.evaluate(() => DziobLLM.serverTest()); });
  console.log(`SPRAWDZENIE SERWERA: ${(t.ms / 1000).toFixed(1)} s · ${Math.round(t.tps || 0)} tok/s · „${t.text}”`);
  const times = [];
  const qs = ['cześć!', 'Może pogadamy o kotach?', 'lubisz mnie?', 'Ja mam na imie karol', 'jak mam na imię?', 'co to jest fotosynteza?', 'kim był Mikołaj Kopernik?', 'opowiedz mi coś ciekawego', 'kurwa ile ma lat ziemia?', 'Zaproponuj coś'];
  for (const [i, q] of qs.entries()) {
    if (i === 6) { await p.selectOption('#chatModel', 'doks'); console.log('--- model #Doks/P (bez Wikipedii) ---'); }
    const n = await p.$$eval('.msg.bot', l => l.length);
    const s = Date.now();
    await p.fill('#input', q); await p.press('#input', 'Enter');
    await p.waitForFunction(n => document.querySelectorAll('.msg.bot').length > n && !document.querySelector('.typing'), n, { timeout: 120000 });
    const sec = (Date.now() - s) / 1000; times.push(sec);
    const ans = await p.evaluate(() => [...document.querySelectorAll('.msg.bot')].pop().innerText.replace(/Jeśli masz jeszcze[^\n]*\n*/, '').replace(/\n+/g, ' | '));
    console.log(`>> ${q}   (${sec.toFixed(1)} s)\n   ${ans}`);
  }
  const cr = await p.evaluate(() => DziobLLM.info().credits);
  console.log(`KREDYTY po rozmowie: zostało ${cr && cr.left} z ${cr && cr.limit}, odnowią się za ${cr && Math.round(cr.reset_in / 60)} min · plakietka: ${await p.textContent('#creditChip')}`);
  if (!cr || !(cr.left < cr.limit)) errs.push('kredyty się nie zmniejszyły');
  times.sort((a, c) => a - c);
  console.log(`CZAS ODPOWIEDZI: mediana ${times[Math.floor(times.length / 2)].toFixed(1)} s · najdłużej ${times[times.length - 1].toFixed(1)} s`, errs.length ? '| BŁĘDY: ' + errs.join(' | ') : '');
  await b.close();
  if (errs.length) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });

// Test jakości: aplikacja (www) + prawdziwy serwer DziobSi (adres i klucz z server-config.js). Wypisuje pytania i odpowiedzi.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { if (window.top !== window) return; localStorage.setItem('dziobsi:chatModel', '"essi"'); localStorage.setItem('dziobsi:device', 'dtestjakosci' + Date.now().toString(16)); });
  await p.goto(process.env.APP_URL || 'http://localhost:8099/');
  await p.waitForFunction(() => window.Brain && Brain.ready && window.DziobLLM && DziobLLM.ready, null, { timeout: 60000 });
  const qs = (process.env.QS || [
    'cześć', 'jak się masz?', 'co robisz?', 'lubisz mnie?', 'mam na imię Bartek i mam 14 lat', 'ile mam lat?', 'jak mam na imię?',
    'ile to 15 razy 4?', 'co to jest fotosynteza?', 'kim był Józef Piłsudski?', 'gdzie leży Gdańsk?', 'dlaczego niebo jest niebieskie?',
    'mam kotk w domu', 'kupiłem nowy samohud', 'jaki film polecisz?', 'nudzi mi się', 'kurwa mam dość szkoły', 'pomóż mi z matmą',
    'napisz krótki wiersz o jesieni', 'opowiedz dowcip', 'jaka jest stolica Francji?', 'jaki jest twój ulubiony kolor?',
    'co sądzisz o piłce nożnej?', 'czy jutro będzie padać?', 'jak zrobić naleśniki?', 'co słychać?', 'jaka będzie pogoda w weekend?', 'kto cię stworzył?', 'ten film był zajebisty', 'kiedy urodził się Mikołaj Kopernik?', 'mam na imię six seven', 'dzięki, pa!'].join('\n')).split('\n');
  for (const q of qs) {
    const n = await p.$$eval('.msg.bot', l => l.length);
    const s = Date.now();
    // np. „narysuj kota” przełącza na zakładkę Obraz – wracamy do czatu
    if (!(await p.locator('#input').isVisible())) { await p.evaluate(() => { document.querySelectorAll('.modal').forEach(m => { m.hidden = true; }); const t = document.querySelector('[data-tab="chat"]'); if (t) t.click(); }); await p.waitForTimeout(300); }
    await p.fill('#input', q); await p.press('#input', 'Enter');
    await p.waitForFunction(n => document.querySelectorAll('.msg.bot').length > n && !document.querySelector('.typing'), n, { timeout: 160000 }).catch(() => {});
    await p.waitForTimeout(300);
    const ans = await p.evaluate(() => [...document.querySelectorAll('.msg.bot')].pop().innerText.replace(/Jeśli masz jeszcze[^\n]*\n*/, '').replace(/\n+/g, ' | '));
    console.log(`>> ${q}   (${((Date.now() - s) / 1000).toFixed(1)} s)\n   ${ans}`);
  }
  console.log('BŁĘDY:', errs.join(' | ') || 'brak');
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });

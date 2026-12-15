// Zrzuty ekranu do filmu promocyjnego (czarny motyw, prawdziwy serwer DziobSi, zdjęcia z internetu). 1080×1920.
const { chromium } = require('playwright');
const fs = require('fs');
const D = 'shots/'; fs.mkdirSync(D, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, serviceWorkers: 'block' }); const p = await ctx.newPage(); p.setDefaultTimeout(90000);
  const step = async (name, fn) => { try { await fn(); } catch (e) { console.log('POMINIĘTO', name, e.message.split('\n')[0]); } };
  p.on('pageerror', e => console.log('BŁĄD', e.message));
  await p.addInitScript(() => { if (window.top !== window) return; window.SpeechRecognition = window.webkitSpeechRecognition = class { start() {} abort() {} }; });
  const open = async (model = 'essi') => {
    const go = async () => { for (let i = 0; i < 4; i++) { try { await p.goto('http://localhost:8080/?r=' + Date.now()); return; } catch (e) { await p.waitForTimeout(1000); } } };
    await go();
    await p.evaluate(m => { localStorage.clear(); localStorage.setItem('dziobsi:theme', '"dark"'); localStorage.setItem('dziobsi:chatModel', JSON.stringify(m)); }, model);
    await go(); await p.waitForFunction(() => window.Brain && Brain.ready && window.DziobLLM, null, { timeout: 60000 });
    await p.evaluate(() => { const b = document.querySelector('.ai-banner'); if (b) b.hidden = true; });
    await p.waitForTimeout(1500);
  };
  const ask = async q => {
    const n = await p.$$eval('.msg.bot', l => l.length);
    await p.fill('#input', q); await p.click('#btnSend');
    await p.waitForFunction(n => document.querySelectorAll('.msg.bot').length > n && !document.querySelector('.typing'), n, { timeout: 120000 });
    const a = await p.evaluate(() => [...document.querySelectorAll('.msg.bot')].pop().innerText.replace(/\n+/g, ' | '));
    console.log(`>> ${q}\n   ${a}`); await p.waitForTimeout(900);
  };
  await open(); await p.screenshot({ path: D + 's1.png' });
  await ask('Ja mam na imię Karol'); await ask('jak mam na imię?'); await p.screenshot({ path: D + 's2.png' });
  await open(); await ask('kim był Mikołaj Kopernik?'); await p.screenshot({ path: D + 's3.png' });
  await open(); await ask('jak się masz?'); await ask('opowiedz mi coś ciekawego'); await p.screenshot({ path: D + 's3b.png' });
  // obrazy ze zdjęć z internetu (+Biok/P)
  for (const [i, q] of ['kot na łące o zachodzie słońca', 'pies na plaży nad morzem', 'samochód sportowy w mieście nocą'].entries()) {
    await open(); await p.click('.tabbar [data-tab="paint"]'); await p.fill('#paintPrompt', q); await p.press('#paintPrompt', 'Enter');
    await p.click('[data-size="1024x1024"]'); await p.click('[data-real="photo"]');
    await p.waitForFunction(() => /Gotowe|nie udało|Błąd/i.test(document.querySelector('#paintInfo').textContent), null, { timeout: 120000 });
    console.log('OBRAZ', q, '→', await p.textContent('#paintInfo'), '|', (await p.textContent('#paintFound')).slice(0, 300));
    await p.evaluate(() => { document.querySelector('.tabbar').style.display = 'none'; });
    await (await p.$('#paintCanvas')).screenshot({ path: D + `photo${i}.png` });
    fs.writeFileSync(D + `photo${i}.txt`, await p.textContent('#paintFound'));
    if (i === 0) {
      const data = await p.evaluate(() => document.querySelector('#paintCanvas').toDataURL('image/jpeg', 0.9));
      fs.writeFileSync(D + 'wawel.jpg', Buffer.from(data.split(',')[1], 'base64'));
    }
  }
  // zdjęcie w czacie
  await step('zdjęcie', async () => { await open(); await p.setInputFiles('#fileAttach', D + 'wawel.jpg'); await p.waitForSelector('#attPreview img');
  await ask('co jest na tym zdjęciu?'); await p.screenshot({ path: D + 's4.png' }); });
  // gra
  await step('gra', async () => { await open('kashi'); await ask('zrób grę gdzie kot zbiera ryby i unika psów, w nocy');
  await p.screenshot({ path: D + 's5a.png' });
  await p.click('[data-open]'); await p.waitForTimeout(1500);
  const fr = await p.$('iframe#preview'); await fr.scrollIntoViewIfNeeded(); await p.waitForTimeout(2000); await fr.screenshot({ path: D + 'game.png' }); });
  // słownik
  await step('słownik', async () => { await open(); await p.click('.tabbar [data-tab="dict"]'); await p.fill('#dictSearch', 'dziob*'); await p.waitForTimeout(1500); await p.screenshot({ path: D + 's8.png' }); });
  // rozmowa na żywo z postacią
  await step('postać', async () => { await open(); await p.click('#btnLive'); await p.waitForSelector('#liveAvatar canvas', { timeout: 90000 }); await p.waitForTimeout(2000);
  for (let i = 0; i < 3; i++) {
    await p.evaluate(() => { document.querySelector('#liveState').textContent = '🔊 Mówię…'; document.querySelector('#liveHeard').textContent = '„opowiedz coś śmiesznego”'; DziobAvatar3D.speak('Wiesz, czemu ptaki nie używają telefonu? Bo mają dziob-si!', 4000); });
    await p.waitForTimeout(900 + i * 500); await p.screenshot({ path: D + `s7${'abc'[i]}.png` });
  } });
  await b.close();
})();

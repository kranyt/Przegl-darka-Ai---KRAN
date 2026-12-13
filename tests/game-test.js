// Test: tłumacz opisu na grę – każda gra z innego opisu musi się uruchomić i działać (bez błędów).
const { chromium } = require('playwright');
global.window = {}; require('../gamegen.js'); const G = window.DziobGames;
const PROMPTS = [
  'gra gdzie kot zbiera ryby i unika psów, 5 żyć, w nocy',
  'smok lata i strzela ogniem do rycerzy, zbiera złoto, boss to czarodziej',
  'glumpy zbiera blorby i ucieka przed zgrzytami w jaskini',
  'pingwin ślizga się po lodzie, zbiera ryby, uważaj na foki i niedźwiedzie, 2 minuty',
  'dinozaur skacze przez kaktusy i zbiera monety na pustyni',
  'statek kosmiczny strzela do kosmitów, szybko',
  'mysz w labiryncie szuka sera i ucieka przed kotami',
  'stukaj w motyle, nie w pszczoły, 30 sekund',
  'samochód jedzie po drodze i omija ciężarówki, zbiera paliwo, 3 poziomy',
  'rycerz broni zamku przed zombie, strzela strzałami, przetrwaj 90 sekund',
  'kot goni myszy w domu, 20 punktów',
  'ptak macha skrzydłami i przelatuje między kolumnami',
  'zbieraj spadające jabłka koszykiem, nie upuść żadnego, bomby zabierają życie',
  'ninja biegnie po dachach, przeskakuje kolce, zbiera gwiazdki, serca dają życie, 10 poziomów',
  'czołg strzela do robotów w mieście, boss to wielki robot, 50 punktów',
  'jednorożec zbiera tęcze, gwiazdka daje tarczę, chmury gonią go, 4 życia',
  'quiz: stolica Polski = Warszawa; 2+2 = 4; największy ocean = Spokojny',
];
(async () => {
  const b = await chromium.launch();
  let ok = 0;
  for (const q of PROMPTS) {
    const S = G.spec(q), html = G.build(S);
    const p = await b.newPage({ viewport: { width: 390, height: 700 } });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.setContent(html);
    await p.click('#go');
    // „granie”: stuknięcia i ruchy palcem przez 4 s
    for (let i = 0; i < 16; i++) {
      const x = 60 + (i * 97) % 280, y = 200 + (i * 53) % 400;
      if (S.view === 'quiz') { const btn = await p.$('.answers button'); if (btn) await btn.click(); }
      else { await p.mouse.move(195, 500); await p.mouse.down(); await p.mouse.move(x, y, { steps: 3 }); await p.mouse.up(); }
      await p.waitForTimeout(250);
    }
    const g = await p.evaluate(() => ({ state: window.__game.state, score: window.__game.score, objs: window.__game.objs }));
    const good = !errs.length && (g.state === 'play' || g.state === 'over') && (S.view === 'quiz' || g.objs > 0 || g.state === 'over');
    if (good) ok++;
    console.log(`${good ? '✅' : '❌'} [${S.view}] „${q}” → ${S.title} | stan: ${g.state}, wynik: ${g.score}, rzeczy: ${g.objs}${errs.length ? ' | BŁĘDY: ' + errs.join(' | ') : ''}`);
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/game-${PROMPTS.indexOf(q)}.png` });
    await p.close();
  }
  console.log(`działające gry: ${ok} / ${PROMPTS.length}`);
  await b.close();
  if (ok < PROMPTS.length) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });

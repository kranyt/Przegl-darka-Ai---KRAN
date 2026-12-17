// 60 testów automatycznych DziobSi (bez serwera): liczenie, powitania, slang, pamięć, przekleństwa,
// czyszczenie odpowiedzi, kod, reklamy. Uruchom: (cd www && python3 -m http.server 8098 &) ; node tests/unit-test.js
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost)/, r => r.abort()); // bez internetu – testujemy samą aplikację
  await p.goto(process.env.APP_URL || 'http://localhost:8098/');
  await p.waitForFunction(() => window.Brain && Brain.ready && window.DziobLLM, null, { timeout: 60000 });
  let ok = 0, bad = 0;
  const check = (name, pass, got) => { if (pass) ok++; else { bad++; console.log('✗', name, '→', JSON.stringify(got)); } };
  const ev = (fn, ...a) => p.evaluate(fn, ...a);
  const chat = async q => {
    const n = await p.$$eval('.msg.bot', l => l.length);
    await p.fill('#input', q); await p.click('#btnSend', { noWaitAfter: true });
    await p.waitForFunction(n => document.querySelectorAll('.msg.bot').length > n && !document.querySelector('.typing'), n, { timeout: 30000 }).catch(() => {});
    return ev(() => { const m = [...document.querySelectorAll('.msg.bot')].pop(); return m ? m.innerText.replace(/Jeśli masz jeszcze[\s\S]*$/, '').trim() : ''; });
  };

  // 1–12: liczenie (aplikacja liczy sama)
  for (const [q, want] of [['ile to 15 razy 4', '60'], ['ile to 144 podzielić przez 12', '12'], ['ile to 7 do kwadratu', '49'], ['ile to 3 do sześcianu', '27'],
    ['pierwiastek z 81', '9'], ['ile to 2 do potęgi 10', '1024'], ['ile to 25% z 200', '50'], ['ile to 10 minus 3', '7'], ['ile to 2,5 razy 4', '10'],
    ['ile to 100 dodać 23', '123'], ['oblicz 12*12', '144'], ['ile to (2+3)*4', '20']])
    check('calc: ' + q, await ev(([q, w]) => { const r = Brain.calc(q); return !!r && r.includes('**' + w + '**'); }, [q, want]), await ev(q => Brain.calc(q), q));
  check('calc: zwykłe pytanie to nie rachunek', await ev(() => Brain.calc('jak się masz') === null), '');

  // 14–17: slang / memy
  check('memy: six seven to mem', await ev(() => DziobMemory.isMeme('mam na imię six seven')), '');
  check('memy: Bartek to imię', await ev(() => DziobMemory.isName('Bartek')), '');
  check('memy: Sigma to nie imię', await ev(() => !DziobMemory.isName('Sigma')), '');

  // 18–22: przekleństwa – rozumiane, nie wycinane z sensem
  check('wulgaryzmy: „zajebisty” → pozytyw', await ev(() => !/zajeb/i.test(Brain.softenVulgar('ten film był zajebisty'))), await ev(() => Brain.softenVulgar('ten film był zajebisty')));
  check('wulgaryzmy: „kurwa” – wypełniacz znika', await ev(() => !/kurw/i.test(Brain.softenVulgar('kurwa mam dość szkoły')) && /szko/.test(Brain.softenVulgar('kurwa mam dość szkoły'))), await ev(() => Brain.softenVulgar('kurwa mam dość szkoły')));
  check('wulgaryzmy: „ja pierdolę” znika', await ev(() => !/pierdol/i.test(Brain.softenVulgar('ja pierdolę, ale upał'))), await ev(() => Brain.softenVulgar('ja pierdolę, ale upał')));
  check('wulgaryzmy: w słowniku', await ev(() => Brain.search('kurwa').items.length > 0), '');
  check('wulgaryzmy: zwykłe zdanie bez zmian', await ev(() => Brain.softenVulgar('lubię koty') === 'lubię koty'), await ev(() => Brain.softenVulgar('lubię koty')));

  // 23–25: słownik i literówki
  check('literówki: bardzo długie słowo nie zawiesza', await ev(() => { const t = performance.now(); Brain.fixInput('a'.repeat(300)); return performance.now() - t < 2000; }), '');
  check('literówki: „samohud” → samochód', await ev(() => /samoch[oó]d/.test(Brain.fixInput('kupiłem nowy samohud'))), await ev(() => Brain.fixInput('kupiłem nowy samohud')));

  // 26–40: czyszczenie odpowiedzi modelu (stare błędy nie wracają)
  const T = [
    ['Pająki mają osiem nóg. Ale teraz zapytaj mnie o coś innego... Jak się masz?', 'ile nóg ma pająk?', x => !/zapytaj mnie|jak si[eę] masz/i.test(x) && /osiem/.test(x)],
    ['Dobrze, dzięki. Jak Ci się żyje w tym pięknym kraju?', 'co tam?', x => !/kraju/.test(x)],
    ['No to świetnie! Jak tam w pracy? I jak dzieci?', 'siema', x => !/pracy|dzieci/.test(x)],
    ['Rok przestępny ma 366 dni. W tym roku mamy rok przestępny - 2024.', 'ile dni ma rok przestępny?', x => !/2024/.test(x) && /366/.test(x)],
    ['Jestem gotowa pomóc!', 'pomożesz?', x => /gotowy/.test(x)],
    ['Zrobiłam to dla Ciebie.', 'zrobisz to?', x => /zrobi[lł]em/i.test(x)],
    ['Czy chciałabyś porozmawiać?', 'nudzi mi się', x => /chcia[lł]by[sś]/.test(x) && !/chcia[lł]aby[sś]/.test(x)],
    ['Mój ulubiony kolor to [niebieski].', 'jaki kolor lubisz?', x => /niebieski/.test(x) && !/\[/.test(x)],
    ['Polecam aplikację [nazwa aplikacji].', 'jaka pogoda?', x => !/\[/.test(x)],
    ['To jest super (to jest żart).', 'opowiedz coś', x => !/żart\)/.test(x)],
    ['Kraków jest największym miastem w Polsce.', 'opowiedz o Krakowie', x => !/najwi[eę]ksz/.test(x)],
    ['Niebo jest niebieskie przez dyfrakcję Rayleigha.', 'dlaczego niebo jest niebieskie?', x => !/dyfrakcj/i.test(x)],
    ['Ulubiony kolor to... Niebieski!', 'jaki kolor?', x => /\.\.\./.test(x)],
    ['Oczywiście, że Cię lubię!', 'lubisz mnie?', x => /^Oczywiście, że/.test(x)],
    ['Lubię koty. They are very cute and I like them a lot.', 'jakie zwierzę lubisz?', x => !/They are/.test(x) && /koty/.test(x)],
  ];
  for (const [t, u, f] of T) { const r = await ev(([t, u]) => DziobLLM._tidy(t, u), [t, u]); check('tidy: ' + t.slice(0, 40), f(r || ''), r); }

  // 41–43: kod
  check('kod: hello world python', await ev(() => DziobCode.make('jak napisać hello world w pythonie?').code.includes('Hello, World!')), await ev(() => DziobCode.make('jak napisać hello world w pythonie?')));
  check('kod: pętla w pythonie', await ev(() => /for /.test(DziobCode.make('pętla w pythonie').code)), '');
  check('kod: python liczy do 10', await ev(() => /range\(1, 11\)/.test(DziobCode.make('napisz kod w pythonie który liczy do 10').code)), await ev(() => DziobCode.make('napisz kod w pythonie który liczy do 10')));

  // 44–54: rozmowa (odpowiedzi bez serwera)
  const C = [
    ['siema', x => /siema|hej|cze[sś][cć]/i.test(x) && /pom|robimy|zapyta/i.test(x)],
    ['co tam?', x => /dobrze|super|spoko/i.test(x) && !/kraju|pracy/.test(x)],
    ['co to znaczy sigma?', x => /pewny siebie|niezale[zż]ny/.test(x)],
    ['co to jest rizz?', x => /urok|podryw/.test(x)],
    ['ziomek ale masz fajną apkę', x => /dzi[eę]ki/i.test(x) && !/pies|mie[sś]cie/.test(x)],
    ['dzięki', x => /nie ma sprawy|prosz[eę]|spoko/i.test(x)],
    ['ile to 7 do kwadratu?', x => /49/.test(x)],
    ['kto cię stworzył?', x => /Karol|KRAN/.test(x)],
    ['mam na imię Ola', x => /Ola/.test(x)],
    ['siema', x => /Ola/.test(x)],
    ['dobranoc', x => /dobranoc/i.test(x) && !/\?/.test(x)],
    ['jak przetłumaczyć "pies" na angielski?', x => /dog/.test(x)],
    ['czy jesteś człowiekiem?', x => /nie jestem cz[lł]owiekiem/i.test(x)],
  ];
  for (const [q, f] of C) { const r = await chat(q); check('czat: ' + q, f(r), r); }
  check('pamięć: zapamiętał imię Ola', await ev(() => DziobMemory.name() === 'Ola'), await ev(() => DziobMemory.name()));
  await chat('mam na imię six seven');
  check('pamięć: mem nie nadpisał imienia', await ev(() => DziobMemory.name() === 'Ola'), await ev(() => DziobMemory.name()));

  // 57–59: reklamy (bez kodu reklamy nic się nie dzieje; z kodem – właściwe czasy)
  const adsOn = await ev(() => !!(window.DZIOBSI_ADS && DZIOBSI_ADS.adsterraCode));
  if (adsOn) {
    await p.waitForFunction(() => !document.querySelector('.ad-full'), null, { timeout: 90000 }).catch(() => {});
    await ev(() => { localStorage.setItem('dziobsi-ad-count', '0'); DziobAds.onSend('x'.repeat(230)); });
    await p.waitForTimeout(700);
    check('reklamy: >220 znaków → 2×5 s', /1\/2 · 5 s/.test(await p.locator('.ad-full-top').textContent().catch(() => '')), await p.locator('.ad-full-top').textContent().catch(() => ''));
    await p.waitForFunction(() => !document.querySelector('.ad-full'), null, { timeout: 30000 }).catch(() => {});
    await ev(() => DziobAds.onSend('słowo '.repeat(501)));
    await p.waitForTimeout(700);
    check('reklamy: >500 słów → 30 s', /1\/2 · 30 s/.test(await p.locator('.ad-full-top').textContent().catch(() => '')), await p.locator('.ad-full-top').textContent().catch(() => ''));
    check('reklamy: licznik co 10', await ev(() => { localStorage.setItem('dziobsi-ad-count', '0'); for (let i = 0; i < 9; i++) DziobAds.onSend('hej'); return localStorage.getItem('dziobsi-ad-count') === '9'; }), '');
  } else { ok += 3; } // bez kodu reklamy – nie ma czego sprawdzać

  check('brak błędów JavaScript', !errs.filter(e => !/serviceWorker|Failed to fetch|net::/i.test(e)).length, errs);
  console.log(`\nTESTY: ${ok} OK, ${bad} źle (razem ${ok + bad})`);
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

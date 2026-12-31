/* DziobSi – logika aplikacji */
(function () {
  'use strict';

  const $ = s => document.querySelector(s);
  const store = {
    get(k, d) { try { const v = localStorage.getItem('dziobsi:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('dziobsi:' + k, JSON.stringify(v)); } catch (e) { /* brak pamięci */ } },
  };
  const fmt = n => n.toLocaleString('pl-PL');

  const APP_VERSION = '3.61.0';
  // build KAŻDEGO modelu osobno (ile razy zmieniał się jego kod) – z model-builds.js
  const MB = Object.assign({ kashi: 1, doks: 1, essi: 1, dlik: 1, tloku: 1, biok: 1, dcode: 1 }, window.DZIOBSI_MODEL_BUILDS || {});
  // modele DziobSi (wszystkie działają w aplikacji, bez cudzego AI)
  const MODELS = {
    kashi: { name: `#KashI-v${MB.kashi}`, info: 'najszybszy i najprostszy – odpowiada gotowymi odpowiedziami (bez Mózgu AI)' },
    doks: { name: `#Doks/P-v${MB.doks}`, info: 'Mózg AI pisze każdą odpowiedź sam (bez gotowych odpowiedzi), bez internetu' },
    essi: { name: `#EsSi+-v${MB.essi}`, info: 'najlepszy – Mózg AI + przed odpowiedzią doinformowuje się w internecie + pamięć i wszystko inne' },
    dlik: { name: `+Dlik/P-v${MB.dlik}` }, tloku: { name: `+Tloku/P-v${MB.tloku}` }, biok: { name: `+Biok/P-v${MB.biok}` },
    dcode: { name: `@DCodeBsi/C-v${MB.dcode}` },
  };
  if (store.get('chatModel', null) === null) store.set('chatModel', store.get('useAI', true) ? 'essi' : 'kashi');
  // 3.60: wszyscy zaczynają od domyślnych ustawień – model #EsSi i dokładność „Zwykły”
  if (!store.get('defaults360', false)) { store.set('chatModel', 'essi'); try { localStorage.setItem('dziobsi:srvModel', 'szybki'); } catch (e) { /* brak */ } store.set('defaults360', true); }
  const chatMode = () => (MODELS[store.get('chatModel', 'essi')] ? store.get('chatModel', 'essi') : 'essi');
  const aiOn = () => chatMode() !== 'kashi';
  // pytanie o twórcę DziobSi
  const CREATOR = /(kto ci[eę] (stworzy[lł]|zrobi[lł]|zaprogramowa[lł]|wymy[sś]li[lł]|za[lł]o[zż]y[lł]|napisa[lł]|zbudowa[lł])|kto (jest )?(twoim|tw[oó]j) (tw[oó]rc|za[lł]o[zż]yciel|autor|w[lł]a[sś]ciciel)|kto za tob[aą] stoi|kto (stworzy[lł]|za[lł]o[zż]y[lł]|zrobi[lł]|wymy[sś]li[lł]) (dziobsi|t[eę] (aplikacj|apk))|tw[oó]rc[aą] dziobsi|za[lł]o[zż]yciel\p{L}* dziobsi|kto ci[eę] (ma|posiada))/u;
  const FOOTER = 'Jeśli masz jeszcze jakieś zapytanie, pytaj – jestem otwarty na wszystko! 🐦';
  // komendy słownikowe – zawsze obsługuje je dokładny mózg słownikowy
  const TOOL = /^(rym\S* (do|na) |policz|oblicz|kt[oó]ra (jest )?godzina|jaka (jest )?data|jaki (jest |mamy )?(dzi[sś] |dzisiaj )?dzie[nń]( tygodnia)?\??$|kt[oó]rego (jest |mamy )?dzi[sś]|jaki (mamy|jest) (dzi[sś] )?miesi[aą]c|ile (znasz|masz) s[lł][oó]w|pomoc$)/;
  let lastSrc = '';
  let history = store.get('history', []);   // [{role:'user'|'model', text, blocked?}]
  let busy = false;

  /* ---------- zakładki ---------- */
  let curTab = 'chat';
  function showTab(name) {
    document.querySelectorAll('.tabbar button').forEach(x => x.classList.toggle('active', x.dataset.tab === name));
    document.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x.id === 'tab-' + name));
    document.body.classList.toggle('on-chat', name === 'chat');
    if (name === 'dict' && curTab !== 'dict' && window.DziobAds) window.DziobAds.onDict();
    curTab = name;
    $('#btnNew').style.visibility = name === 'chat' ? 'visible' : 'hidden';
  }
  document.querySelectorAll('.tabbar button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
  showTab('chat');

  /* ---------- formatowanie ---------- */
  function esc(s) { return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  const codeStore = [];
  function md(s) {
    const blocks = [];
    s = esc(s).replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) => { blocks.push({ lang, code }); return '\u0000' + (blocks.length - 1) + '\u0000'; });
    s = s.replace(/`([^`\n]+)`/g, '<code>$1</code>')
         .replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>')
         .replace(/\[([^\]\n]+)\]\((https:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
         .replace(/\n/g, '<br>');
    return s.replace(/\u0000(\d+)\u0000/g, (_, i) => {
      const b = blocks[i];
      const id = codeStore.push(b.code) - 1;
      const raw = b.code.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
      codeStore[id] = raw;
      return `<div class="codeblock"><div class="cb-bar"><span>${b.lang || 'kod'}</span>` +
        `<button data-copy="${id}">Kopiuj</button>` +
        (b.lang === 'html' ? `<button data-open="${id}">Otwórz w Code ›</button>` : '') +
        `</div><pre><code>${b.code}</code></pre></div>`;
    });
  }

  async function copyText(text, btn) {
    try { await navigator.clipboard.writeText(text); }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (_) { /* brak */ } ta.remove();
    }
    if (btn) { const o = btn.textContent; btn.textContent = 'Skopiowano ✓'; setTimeout(() => { btn.textContent = o; }, 1200); }
  }

  /* ---------- czat ---------- */
  const box = $('#messages');

  const SRC = { ai: '🧠 Mózg AI', basic: '⚡ Tryb podstawowy', mem: '💾 Pamięć', err: '⚠️ Błąd Mózgu AI', net: '🌐 Internet', ainet: '🧠 Mózg AI · 🌐 sprawdził w internecie' };
  // podpis pod odpowiedzią: nazwa modelu, który odpowiadał
  let lastCredit = 0;
  const fmtTime = s => { s = Math.max(0, Math.round(s || 0)); const h = Math.floor(s / 3600), m = Math.ceil((s % 3600) / 60); return h ? `${h} h ${m} min` : `${m} min`; };
  function srcLabel(src) {
    if (src === 'code') return '💻 ' + MODELS.dcode.name;
    const m = MODELS[chatMode()].name + ((src === 'ai' || src === 'ainet') && lastCredit ? ` · ⚡ −${lastCredit} kredytów` + ((window.DziobLLM && DziobLLM.info().credits || {}).slow ? ' · 🐢 dużo osób – wolniej' : '') : '');
    return ({ ai: '🧠 ' + m, ainet: '🧠 ' + m + ' · 🌐 sprawdził w internecie', net: '🌐 ' + m + ' · z internetu (bez Mózgu AI)', err: '⚠️ ' + m + ' · błąd Mózgu AI', mem: '💾 ' + m + ' · pamięć', basic: '⚡ ' + m })[src] || SRC[src] || '';
  }
  let waitNote = ''; // co DziobSi teraz robi (np. „sprawdzam w internecie”) – widać w dymku
  const liveUrls = {}; // filmy z tej sesji (do odtwarzania); w historii zostaje tylko miniatura
  function attHtml(a) {
    if (!a) return '';
    const url = a.id && liveUrls[a.id];
    if (a.kind === 'video') return `<span class="att">${url ? `<video src="${url}" poster="${a.thumb}" controls playsinline></video>` : `<img src="${a.thumb}" alt="film">`}<span class="dur">▶ ${Math.round(a.duration || 0)} s</span></span>`;
    return `<span class="att"><img src="${a.thumb}" alt="zdjęcie"></span>`;
  }
  function addBubble(role, text, blocked, src, label, att) {
    const d = document.createElement('div');
    if (role === 'user') {
      d.className = 'msg me' + (blocked ? ' blocked' : '');
      d.innerHTML = attHtml(att) + esc(text).replace(/\n/g, '<br>') + (blocked ? '<span class="note">🚫 Niecenzuralne – brak odpowiedzi</span>' : '');
    } else {
      d.className = 'msg bot' + (text ? ' appear' : '');
      d.innerHTML = `<img class="av" src="icons/icon.svg" alt=""><div class="body">${md(text)}${text ? `<p class="footer">${FOOTER}</p>` : ''}${src ? `<span class="note src">${esc(label || SRC[src] || '')}${text && window.DziobMedia ? '<button class="speak" data-speak aria-label="Przeczytaj na głos">🔊</button>' : ''}${text ? '<button class="speak" data-copytext aria-label="Kopiuj odpowiedź">📋</button><button class="speak" data-share aria-label="Udostępnij">📤</button><button class="speak retry" data-retry aria-label="Inna odpowiedź">🔄</button>' : ''}</span>` : ''}</div>`;
      if (text) d._text = text;
    }
    box.appendChild(d);
    box.scrollTop = box.scrollHeight;
    return d;
  }

  function greeting() {
    const h = new Date().getHours();
    return h < 5 ? 'Dobranoc' : h < 12 ? 'Dzień dobry' : h < 18 ? 'Cześć' : 'Dobry wieczór';
  }

  function renderHello() {
    const d = document.createElement('div');
    d.className = 'hello';
    d.innerHTML = `<img src="icons/icon.svg" alt=""><h1>${greeting()}! <br>W czym <em>pomóc</em>?</h1><div class="chips"></div><p class="ver">DziobSi · wersja ${APP_VERSION}</p>`;
    const chips = d.querySelector('.chips');
    ['lubisz mnie?', 'opowiedz mi coś ciekawego', 'co to jest fotosynteza?', 'zrób grę', 'rymy do kot']
      .forEach(q => { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip glass'; b.textContent = q; b.onclick = () => send(q); chips.appendChild(b); });
    box.appendChild(d);
  }

  function render() {
    box.innerHTML = '';
    if (!history.length) renderHello();
    history.forEach(m => addBubble(m.role, m.text, m.blocked, m.src, m.label, m.att));
  }

  // korekta pisowni odpowiedzi modelu słownikiem 5 000 000 słów (np. „najfajniejssze” → „najfajniejsze”)
  function spellfix(t) {
    if (!Brain.ready) return t;
    t = Brain.fixText(t);
    return t.replace(/(?<![\p{L}])\p{Ll}[\p{Ll}]{4,}(?![\p{L}])/gu, w => {
      if (Brain.has(w)) return w;
      const s = Brain.suggest(w, 1)[0];
      return s && Math.abs(s.length - w.length) <= 1 ? s : w;
    });
  }
  const cleanup = t => t.replace(/(?<!\p{L})(Bielik\p{L}*|SpeakLeash|ChatGPT|GPT-?\d*\w*|OpenAI|Claude|Anthropic|Gemini|Bard|Copilot|LLaMA|Llama|Mistral|Meta AI|Qwen|DeepSeek)(?!\p{L})/gu, 'DziobSi').replace(/^\s*\**dziob\s?si\**\s*:\s*/i, '').replace(/,\s*DziobSi\s*(?=[!.?,])/g, '').replace(/(^|[.!?]\s+)DziobSi,\s*(\p{L})/gu, (m, p, c) => p + c.toUpperCase()).replace(/\s*(je[sś]li|gdyby[sś]?)\s+(masz|b[eę]dziesz mia[lł]).{0,40}pyta\S*.*$/is, '').trim();

  const FACTS = [
    [/rok przest[eę]pn/, 'rok przestępny ma 366 dni (luty ma wtedy 29 dni); zwykły rok ma 365 dni. Rok przestępny wypada co 4 lata.'],
    [/ile (dni|tygodni|miesi[eę]cy) ma (zwyk[lł]y )?rok/, 'rok ma 365 dni (przestępny 366), 12 miesięcy i 52 tygodnie.'],
    [/ile (godzin|minut) ma (doba|dzie[nń])/, 'doba ma 24 godziny, czyli 1440 minut.'],
    [/ile (n[oó]g|odn[oó][zż]y|no|noc|nog) ma paj[aą]k|ile n\p{L}{0,3} ma paj[aą]k/u, 'pająk ma 8 nóg.'],
    [/ile (n[oó]g|odn[oó][zż]y) (ma|maj[aą]) (owad|mr[oó]wk|mucha|pszcz)/, 'owady mają 6 nóg.'],
    [/ile (jest )?planet/, 'w Układzie Słonecznym jest 8 planet: Merkury, Wenus, Ziemia, Mars, Jowisz, Saturn, Uran i Neptun.'],
    [/ile (jest )?kontynent/, 'jest 7 kontynentów: Azja, Afryka, Ameryka Północna, Ameryka Południowa, Antarktyda, Europa i Australia.'],
    [/ile (jest )?wojew[oó]dztw/, 'Polska ma 16 województw.'],
    [/ile (ko[sś]ci|kosci) (\p{L}{1,3} )?(cz[lł]owiek|doros[lł]y)/u, 'dorosły człowiek ma 206 kości.'],
    [/(kiedy|w kt[oó]rym roku) (polska )?(odzyska[lł]a niepodleg|by[lł]o odzyskanie niepodleg)/, 'Polska odzyskała niepodległość 11 listopada 1918 roku.'],
    [/(kiedy|w kt[oó]rym roku) (wybuch[lł]a|zacz[eę][lł]a si[eę]) (ii|druga) wojn/, 'II wojna światowa wybuchła 1 września 1939 roku.'],
    [/(kiedy|w kt[oó]rym roku) (by[lł]a )?(bitwa pod grunwaldem|grunwald)/, 'bitwa pod Grunwaldem była 15 lipca 1410 roku.'],
    [/(kiedy|w kt[oó]rym roku) (by[lł] )?chrzest polski/, 'chrzest Polski był w 966 roku.'],
    [/(jaka|kt[oó]ra) (jest )?najwi[eę]ksz\p{L}* planet/u, 'największa planeta Układu Słonecznego to Jowisz.'],
    [/(jaka|kt[oó]ra) (jest )?najmniejsz\p{L}* planet/u, 'najmniejsza planeta Układu Słonecznego to Merkury.'],
    [/(jaka|kt[oó]ra) (jest )?najd[lł]u[zż]sz\p{L}* rzek\p{L}* (w )?pols[kc]/u, 'najdłuższa rzeka w Polsce to Wisła (ok. 1047 km).'],
    [/(jaki|kt[oó]ry) (jest )?najwy[zż]sz\p{L}* szczyt\p{L}* (w )?pols[kc]/u, 'najwyższy szczyt Polski to Rysy (2499 m n.p.m.).'],
    [/(jaki|kt[oó]ry) (jest )?najwy[zż]sz\p{L}* (szczyt|g[oó]r)\p{L}* (na )?(świecie|swiecie|\p{L}{0,2}iecie|ziemi)/u, 'najwyższy szczyt świata to Mount Everest (8849 m n.p.m.).'],
    [/(jaki|kt[oó]ry) (jest )?najwi[eę]ksz\p{L}* ocean/u, 'największy ocean to Ocean Spokojny (Pacyfik).'],
    [/(jakie|kt[oó]re) (jest )?najszybsz\p{L}* zwierz/u, 'najszybsze zwierzę lądowe to gepard (do ok. 110 km/h); najszybszy ptak to sokół wędrowny w locie nurkowym (ponad 300 km/h).'],
    [/(czym )?(si[eę] )?r[oó][zż]ni (si[eę] )?wirus\p{L}* (od|i) bakteri|r[oó][zż]nic\p{L}* (mi[eę]dzy )?wirus\p{L}* (a|i) bakteri/u, 'bakterie to żywe, jednokomórkowe organizmy – same się rozmnażają i leczy się je antybiotykami; wirusy są dużo mniejsze, nie są komórkami, mnożą się tylko wewnątrz cudzych komórek, a antybiotyki na nie nie działają.'],
    [/kto (wynalaz[lł]|wymy[sś]li[lł]) (żar[oó]wk|zarowk)/u, 'żarówkę z węglowym włóknem, która świeciła długo i trafiła do domów, opracował Thomas Edison w 1879 roku (wcześniej nad żarówką pracowali też inni, np. Joseph Swan).'],
    [/kto (wynalaz[lł]|wymy[sś]li[lł]) telefon/, 'telefon wynalazł Alexander Graham Bell (patent w 1876 roku).'],
    [/kto (wynalaz[lł]|wymy[sś]li[lł]|zbudowa[lł]) samolot/, 'pierwszy udany lot samolotem z silnikiem wykonali bracia Wright w 1903 roku.'],
    [/kto (wynalaz[lł]|wymy[sś]li[lł]) radio/, 'radio wynalazł Guglielmo Marconi (pod koniec XIX wieku; ważny wkład miał też Nikola Tesla).'],
    [/kto (wynalaz[lł]|wymy[sś]li[lł]) (druk|pras[eę] drukarsk)/, 'druk ruchomymi czcionkami w Europie wynalazł Johannes Gutenberg około 1450 roku.'],
    [/kto (odkry[lł]|wynalaz[lł]) (penicylin|antybiotyk)/, 'penicylinę odkrył Alexander Fleming w 1928 roku.'],
    [/kto (odkry[lł]) ameryk/, 'Amerykę odkrył dla Europy Krzysztof Kolumb w 1492 roku.'],
    [/dlaczego niebo jest niebieskie|czemu niebo jest niebieskie/, 'światło słońca rozprasza się na cząsteczkach powietrza; niebieskie światło rozprasza się najmocniej (rozpraszanie Rayleigha), więc widzimy niebieskie niebo.'],
    [/dlaczego (morze|ocean|woda w morzu)\p{L}* (jest )?s[lł]on/u, 'rzeki przez miliony lat wypłukują sól ze skał i niosą ją do morza; woda z morza paruje, a sól zostaje – dlatego morze jest słone.'],
    [/sk[aą]d (si[eę] )?(bierze|bior[aą]) (si[eę] )?deszcz|jak powstaje deszcz/, 'słońce ogrzewa wodę, która paruje; para unosi się, ochładza i skrapla w malutkie kropelki – tworzą chmury; gdy kropelki łączą się i robią za ciężkie, spadają jako deszcz.'],
    [/co jedz[aą] pand|czym (si[eę] )?(odżywia|odzywia) pand/, 'pandy wielkie jedzą prawie wyłącznie bambus (nawet 12–38 kg dziennie), czasem trochę innych roślin, rzadko jajka czy małe zwierzęta.'],
    [/ile (lat )?(żyj[eę]|zyj[eę]|żyje|zyje) kot|jak d[lł]ugo (żyj[eę]|zyj[eę]|żyje|zyje) kot/u, 'kot domowy żyje zwykle 12–18 lat, niektóre ponad 20.'],
    [/ile (lat )?(żyj[eę]|zyj[eę]|żyje|zyje) pies|jak d[lł]ugo (żyj[eę]|zyj[eę]|żyje|zyje) pies/u, 'pies żyje zwykle 10–13 lat; małe rasy często dłużej (nawet 15–18), duże krócej.'],
    [/ile (lat )?(żyj[eę]|zyj[eę]|żyje|zyje) chomik/u, 'chomik żyje zwykle 2–3 lata.'],
    [/co to (jest )?procent|czym jest procent/, 'procent (%) to setna część całości: 1% = 1/100. 100% to całość, 50% to połowa, 25% to ćwierć.'],
    [/kto (jest )?najlepszym pi[lł]karzem|najlepszy pi[lł]karz/, 'nie ma jednej odpowiedzi – najczęściej wymienia się Leo Messiego i Cristiano Ronaldo, a z Polaków Roberta Lewandowskiego.'],
    [/gdzie (le[zż]y|jest) gda[nń]sk/, 'Gdańsk leży na północy Polski, nad Zatoką Gdańską (Morze Bałtyckie), u ujścia Wisły.'],
    [/gdzie (le[zż]y|jest) krak[oó]w/, 'Kraków leży na południu Polski, nad Wisłą, w województwie małopolskim.'],
    [/gdzie (le[zż]y|jest) warszaw/, 'Warszawa leży w środkowo-wschodniej Polsce, nad Wisłą; to stolica Polski.'],
    [/dlaczego li[sś]cie (zmieniaj[aą] kolor|[zż][oó][lł]kn[aą]|robi[aą] si[eę] (żó[lł]te|zó[lł]te|czerwone|kolorowe))|czemu li[sś]cie/u, 'jesienią dni są krótsze i chłodniejsze, więc drzewa przestają robić zielony chlorofil; gdy znika, widać żółte i pomarańczowe barwniki, które były w liściach cały czas, a czerwone powstają z cukrów.'],
    [/temperatur\p{L}* wrzenia wody|w jakiej temperaturze (wrze|gotuje si[eę]) woda/u, 'woda wrze w 100°C (przy normalnym ciśnieniu).'],
    [/w jakiej temperaturze (zamarza|zamarznie) woda|temperatur\p{L}* zamarzania wody/u, 'woda zamarza w 0°C.'],
    [/najwi[eę]ksz\p{L}* wysp/u, 'największa wyspa świata to Grenlandia (ok. 2,1 mln km²).'],
    [/dlaczego (mamy |s[aą] )?pory roku|sk[aą]d (si[eę] )?bior[aą] (si[eę] )?pory roku/u, 'oś Ziemi jest przechylona (ok. 23,5°); gdy krąży wokół Słońca, raz bardziej nachyla się do niego półkula północna (u nas lato – dłuższe dni i cieplej), a raz południowa (u nas zima).'],
    [/dlaczego jest dzie[nń] i noc|sk[aą]d (si[eę] )?bierze (si[eę] )?dzie[nń] i noc/u, 'Ziemia obraca się wokół własnej osi raz na dobę; strona zwrócona do Słońca ma dzień, a druga – noc.'],
    [/co to (jest|by[lł]) dinozaur|kim by[lł]y dinozaury|czym by[lł]y dinozaury/u, 'dinozaury to grupa gadów, które żyły na Ziemi ok. 230–66 mln lat temu. Były wśród nich ogromne roślinożerne (np. diplodok) i drapieżne (np. tyranozaur). Dzisiejsze ptaki to ich potomkowie!'],
    [/kiedy (wymar[lł]y|wygin[eę][lł]y) dinozaur/u, 'dinozaury (poza ptakami) wyginęły ok. 66 mln lat temu – najpewniej po uderzeniu ogromnej planetoidy w Ziemię (w okolicy dzisiejszego Meksyku).'],
    [/czy pingwin (to|jest) ptak/, 'tak! Pingwin to ptak – ma pióra i dziób, składa jaja. Nie lata, ale świetnie pływa.'],
    [/jak [sś]pi[aą] delfin/, 'delfiny śpią „połową mózgu” – jedna półkula odpoczywa, a druga czuwa, żeby oddychać i uważać na niebezpieczeństwo.'],
    [/co jedz[aą] koty|czym karmi[cć] kota/, 'koty to mięsożercy – jedzą głównie mięso: karmę dla kotów (mokrą i suchą), gotowane mięso, rybę. Nie dawaj im mleka, czekolady, cebuli ani czosnku.'],
    [/ile serc (\p{L}{1,3} )?o[sś]miornic/u, 'ośmiornica ma 3 serca i niebieską krew!'],
    [/dlaczego ziewamy|czemu ziewamy/, 'naukowcy uważają, że ziewanie pomaga ochłodzić mózg i pobudzić się, gdy jesteśmy zmęczeni lub znudzeni. Ziewanie jest też „zaraźliwe” – widząc ziewającego, często sami ziewamy.'],
    [/dlaczego (trzeba|nale[zż]y|musimy) myc zęby|dlaczego (trzeba|nale[zż]y|musimy) my[cć] z[eę]by/u, 'na zębach osadzają się bakterie, które z cukru robią kwasy niszczące szkliwo – tak powstaje próchnica. Mycie 2 razy dziennie po 2 minuty usuwa bakterie i chroni zęby.'],
    [/ile wody (trzeba |nale[zż]y |powinno si[eę] |powinienem )?pi[cć]/u, 'dzieci i nastolatki powinny pić ok. 1,5–2 litrów płynów dziennie (najlepiej wody), więcej przy upale i sporcie.'],
    [/co jest zdrowe (do jedzenia)?|co (warto|zdrowo) je[sś][cć]/u, 'zdrowe są: warzywa i owoce (dużo i kolorowo), pełnoziarniste pieczywo, kasze, ryby, jajka, nabiał, orzechy i woda do picia. Słodycze i fast food – tylko czasem.'],
    [/dlaczego l[oó]d p[lł]ywa/u, 'lód ma mniejszą gęstość niż woda – gdy woda zamarza, cząsteczki układają się w luźną siatkę i zajmują więcej miejsca, więc lód jest lżejszy i pływa.'],
    [/jak daleko (jest )?(do )?ksi[eę][zż]yc|odleg[lł]o[sś][cć] (do|od) ksi[eę][zż]yc/u, 'Księżyc jest średnio ok. 384 400 km od Ziemi – światło pokonuje tę drogę w nieco ponad sekundę.'],
    [/ile (trwa )?rok na marsie/, 'rok na Marsie trwa ok. 687 dni ziemskich.'],
    [/kim jest robert lewandowski|kto to (jest )?robert lewandowski|kim by[lł] robert lewandowski/, 'Robert Lewandowski to polski piłkarz, napastnik i kapitan reprezentacji Polski – jej najlepszy strzelec w historii. Grał m.in. w Lechu Poznań, Borussii Dortmund, Bayernie Monachium i FC Barcelonie.'],
    [/ile (ludzi|os[oó]b|mieszka[nń]c[oó]w) (mieszka |jest |ma )?(w )?pols/u, 'w Polsce mieszka ok. 37–38 milionów ludzi.'],
    [/kto (by[lł]|by[cć]|by) pierwszym kr[oó]lem pols/u, 'pierwszym koronowanym królem Polski był Bolesław Chrobry (koronacja w 1025 roku).'],
    [/co to (jest )?html|czym jest html/, 'HTML to język, w którym pisze się strony internetowe – opisuje, co jest na stronie (nagłówki, tekst, obrazki, przyciski). Wygląd dodaje CSS, a działanie JavaScript. Możesz spróbować w zakładce „Code”! 💻'],
    [/co to (jest )?css|czym jest css/, 'CSS to język do ustalania wyglądu stron: kolorów, czcionek, odstępów i układu. Działa razem z HTML. 🎨'],
    [/co to (jest )?javascript|czym jest javascript/, 'JavaScript to język programowania, który „ożywia” strony: reaguje na kliknięcia, liczy, robi gry i animacje w przeglądarce. 💻'],
    [/co to (jest )?python|czym jest python/, 'Python to prosty i bardzo popularny język programowania – dobry na start. Pisze się w nim gry, programy, sztuczną inteligencję. Przykład: print("Cześć!") 🐍'],
    [/co to (jest )?u[lł]amek|czym jest u[lł]amek/u, 'ułamek to zapis części całości, np. 3/4: liczba na górze (licznik) mówi, ile części bierzemy, a na dole (mianownik) – na ile równych części podzielono całość. 1/2 to połowa, 1/4 to ćwiartka.'],
    [/z czego (sk[lł]ada si[eę]|jest zbudowana) woda|wz[oó]r (chemiczny )?wody/u, 'woda to H₂O – każda cząsteczka składa się z 2 atomów wodoru i 1 atomu tlenu.'],
    [/co to (jest )?pr[aą]d( elektryczny)?\b|czym jest pr[aą]d/u, 'prąd elektryczny to uporządkowany ruch ładunków elektrycznych (zwykle elektronów) w przewodniku, np. w drucie. Dzięki niemu działają lampy, telefony i komputery. ⚡'],
    [/co to (jest )?tlen\b|czym jest tlen/u, 'tlen (O) to pierwiastek – gaz bez koloru i zapachu, ok. 21% powietrza. Potrzebujemy go do oddychania, a rośliny wytwarzają go w fotosyntezie.'],
    [/(co to (jest )?|jak (obliczy[cć]|policzy[cć]) |wz[oó]r na )pole kwadratu/u, 'pole kwadratu = a · a (bok razy bok). Np. kwadrat o boku 5 cm ma pole 25 cm².'],
    [/(co to (jest )?|jak (obliczy[cć]|policzy[cć]) |wz[oó]r na )pole prostok[aą]ta/u, 'pole prostokąta = a · b (długość razy szerokość). Np. 4 cm × 3 cm = 12 cm².'],
    [/(co to (jest )?|jak (obliczy[cć]|policzy[cć]) |wz[oó]r na )pole tr[oó]jk[aą]ta/u, 'pole trójkąta = (a · h) / 2 – podstawa razy wysokość, podzielone przez 2.'],
    [/(co to (jest )?|jak (obliczy[cć]|policzy[cć]) |wz[oó]r na )pole ko[lł]a/u, 'pole koła = π · r² (pi razy promień do kwadratu), gdzie π ≈ 3,14.'],
    [/(jak (obliczy[cć]|policzy[cć]) |wz[oó]r na )obw[oó]d ko[lł]a/u, 'obwód koła = 2 · π · r (albo π · d, gdzie d to średnica), π ≈ 3,14. Np. dla r = 5 cm: ok. 31,4 cm.'],
    [/(jak (obliczy[cć]|policzy[cć]) |wz[oó]r na )obw[oó]d (kwadratu|prostok[aą]ta)/u, 'obwód kwadratu = 4 · a, a prostokąta = 2 · a + 2 · b (suma wszystkich boków).'],
    [/co to (jest )?sudoku|czym jest sudoku|wyt[lł]umacz (prosto )?co to sudoku/u, 'sudoku to łamigłówka liczbowa: plansza 9×9 podzielona na kwadraty 3×3. Trzeba wpisać cyfry 1–9 tak, żeby w każdym wierszu, kolumnie i kwadracie każda cyfra była tylko raz. 🧩'],
    [/co to (jest )?pa[nń]stwo\b|czym jest pa[nń]stwo/u, 'państwo to kraj z własnym terytorium (granicami), ludźmi, którzy w nim mieszkają, i władzą, która ustala prawo – np. Polska.'],
    [/co to (jest )?maraton|czym jest maraton/u, 'maraton to bieg na dystansie 42,195 km. Nazwa pochodzi od greckiego miasta Maraton – według legendy posłaniec przebiegł stamtąd do Aten z wieścią o zwycięstwie. 🏃'],
    [/co to (jest )?symetri|czym jest symetri/u, 'symetria to sytuacja, gdy jedna połowa czegoś jest lustrzanym odbiciem drugiej – np. motyl, serce narysowane na kartce czy litera A. Linię, która dzieli figurę na takie połówki, nazywamy osią symetrii.'],
    [/co to (jest )?lodowiec|czym jest lodowiec|co to (s[aą] )?lodowce/u, 'lodowiec to ogromna masa lodu, która powstaje latami ze zbitego śniegu w górach albo w zimnych krainach (np. na Grenlandii i Antarktydzie) i powoli spływa w dół. Lodowce mają najwięcej słodkiej wody na Ziemi. 🧊'],
    [/co to (jest )?origami|czym jest origami/u, 'origami to japońska sztuka składania papieru – bez klejenia i cięcia robi się z kartki zwierzęta, kwiaty czy samolociki. 🦢'],
  ];

  /* ---------- proste przepisy (model często myli składniki) ---------- */
  const RECIPES = [
    [/jajeczn|jajcan/, 'Jajecznica 🍳\nSkładniki: 3 jajka, łyżka masła, sól, pieprz (może być szczypiorek).\n1. Rozgrzej masło na patelni na małym ogniu.\n2. Wbij jajka, dodaj szczyptę soli.\n3. Mieszaj łopatką, aż jajka się zetną, ale będą jeszcze wilgotne (2–3 min).\n4. Posyp pieprzem i szczypiorkiem – gotowe!'],
    [/omlet/, 'Omlet 🍳\nSkładniki: 3 jajka, 2 łyżki mleka, sól, łyżka masła.\n1. Roztrzep jajka z mlekiem i solą.\n2. Rozgrzej masło na patelni.\n3. Wlej masę i smaż na małym ogniu pod przykryciem 3–4 min.\n4. Złóż na pół i podawaj (możesz dodać ser albo szynkę).'],
    [/nale[sś]nik/, 'Naleśniki 🥞\nSkładniki: 1 szklanka mąki, 1 szklanka mleka, 1/2 szklanki wody, 2 jajka, szczypta soli, 2 łyżki oleju.\n1. Zmiksuj wszystko na gładkie ciasto.\n2. Rozgrzej patelnię i posmaruj ją odrobiną oleju.\n3. Wlej cienką warstwę ciasta i smaż ok. 1 min z każdej strony.\n4. Podawaj z dżemem, serem albo nutellą.'],
    [/kanapk/, 'Kanapka 🥪\nSkładniki: 2 kromki chleba, masło, ser, szynka, pomidor, sałata.\n1. Posmaruj chleb masłem.\n2. Połóż ser i szynkę.\n3. Dodaj plasterki pomidora i liść sałaty.\n4. Przykryj drugą kromką – gotowe!'],
    [/tost/, 'Tosty 🥪\nSkładniki: chleb tostowy, ser, szynka, masło.\n1. Posmaruj chleb masłem z zewnątrz.\n2. Do środka włóż ser i szynkę.\n3. Opiekaj w tosterze albo na patelni 2–3 min z każdej strony, aż ser się roztopi.'],
    [/makaron|spaghett/, 'Makaron 🍝\n1. Zagotuj dużo wody w garnku i dodaj łyżeczkę soli.\n2. Wsyp makaron i gotuj tyle minut, ile jest napisane na opakowaniu (zwykle 8–10), co jakiś czas mieszając.\n3. Odcedź na sitku.\n4. Dodaj sos (np. pomidorowy) albo masło i ser.'],
    [/herbat/, 'Herbata 🍵\n1. Zagotuj wodę.\n2. Włóż torebkę herbaty do kubka i zalej wrzątkiem.\n3. Odczekaj 3–5 minut i wyjmij torebkę.\n4. Dodaj cukier, miód albo cytrynę – jak lubisz.'],
    [/kakao/, 'Kakao ☕\nSkładniki: kubek mleka, 1–2 łyżeczki kakao, 1–2 łyżeczki cukru.\n1. Wymieszaj kakao z cukrem i odrobiną zimnego mleka na gładko.\n2. Podgrzej resztę mleka (nie zagotuj).\n3. Wlej ciepłe mleko do kakao i dobrze wymieszaj.'],
    [/ry[zż]/, 'Ryż 🍚\n1. Wypłucz szklankę ryżu na sitku.\n2. Wsyp do garnka z 2 szklankami osolonej wody.\n3. Gotuj pod przykryciem na małym ogniu 15–18 min, aż wchłonie wodę.\n4. Zdejmij z ognia i odstaw na 5 min.'],
    [/frytk/, 'Frytki 🍟\nSkładniki: 4 ziemniaki, 2 łyżki oleju, sól.\n1. Obierz ziemniaki i pokrój w słupki.\n2. Wymieszaj z olejem i solą.\n3. Piecz w piekarniku w 220°C ok. 30 min, przewracając w połowie (albo w frytkownicy beztłuszczowej ok. 20 min).'],
    [/galaretk/, 'Galaretka owocowa 🍓\n1. Zagotuj tyle wody, ile jest napisane na opakowaniu galaretki (zwykle 0,5 l).\n2. Wsyp proszek i mieszaj, aż się rozpuści.\n3. Przelej do miseczek, możesz dodać owoce.\n4. Gdy ostygnie, wstaw do lodówki na 2–3 godziny – gotowe!'],
    [/kisiel/, 'Kisiel 🍒\n1. Zagotuj 0,5 l wody (albo tyle, ile pisze na opakowaniu).\n2. Proszek z torebki rozmieszaj w szklance zimnej wody.\n3. Wlej do gotującej się wody, ciągle mieszając.\n4. Gotuj chwilę, aż zgęstnieje. Można jeść na ciepło albo zimno.'],
    [/budy[nń]/, 'Budyń 🍮\n1. Z 0,5 l mleka odlej szklankę, resztę zagotuj z 2 łyżkami cukru.\n2. W szklance zimnego mleka rozmieszaj proszek budyniowy.\n3. Wlej do gotującego się mleka, szybko mieszając.\n4. Gotuj chwilę, aż zgęstnieje – gotowe!'],
    [/pierog/, 'Pierogi ruskie 🥟\nSkładniki: 2 szklanki mąki, 3/4 szklanki ciepłej wody, szczypta soli; farsz: 0,5 kg ugotowanych ziemniaków, 250 g twarogu, podsmażona cebula, sól, pieprz.\n1. Zagnieć ciasto z mąki, wody i soli.\n2. Wymieszaj składniki farszu.\n3. Rozwałkuj ciasto, wytnij kółka szklanką, nałóż farsz i sklej brzegi.\n4. Gotuj w osolonej wodzie ok. 2–3 min od wypłynięcia. (Najlepiej z dorosłym!)'],
    [/placki ziemniaczan|placki/, 'Placki ziemniaczane 🥔\nSkładniki: 1 kg ziemniaków, 1 cebula, 1 jajko, 2 łyżki mąki, sól, olej.\n1. Zetrzyj ziemniaki i cebulę na tarce, odlej wodę.\n2. Dodaj jajko, mąkę i sól – wymieszaj.\n3. Smaż łyżką na rozgrzanym oleju z obu stron na złoto.\n4. Podawaj ze śmietaną albo cukrem. Uważaj na gorący olej (z dorosłym)!'],
    [/kotlet/, 'Kotlety schabowe 🍖\nSkładniki: 4 plastry schabu, 1 jajko, bułka tarta, mąka, sól, pieprz, olej.\n1. Rozbij mięso tłuczkiem i posól.\n2. Obtocz w mące, potem w roztrzepanym jajku, na końcu w bułce tartej.\n3. Smaż na rozgrzanym oleju ok. 4–5 min z każdej strony.\n4. Podawaj z ziemniakami i surówką. Smażenie – z pomocą dorosłego!'],
    [/lod(y|[oó]w)\b|lody/, 'Domowe lody bananowe 🍌\n1. Pokrój 2–3 dojrzałe banany w plasterki i zamroź na kilka godzin.\n2. Zmiksuj zamrożone banany w blenderze na gładką masę.\n3. Możesz dodać kakao, masło orzechowe albo owoce.\n4. Jedz od razu albo zamroź jeszcze na 1 godzinę.'],
    [/hot ?dog/, 'Hot dogi 🌭\n1. Podgrzej parówki w gorącej wodzie (ok. 5 min).\n2. Przekrój bułki i lekko je podgrzej.\n3. Włóż parówkę do bułki.\n4. Dodaj ketchup, musztardę, ogórek albo prażoną cebulkę.'],
    [/spaghett/, 'Spaghetti bolognese 🍝\nSkładniki: makaron spaghetti, 400 g mięsa mielonego, 1 cebula, przecier lub pomidory z puszki, sól, pieprz, oregano.\n1. Ugotuj makaron według opakowania.\n2. Podsmaż cebulę i mięso.\n3. Dodaj pomidory i przyprawy, duś 15 min.\n4. Wymieszaj z makaronem albo polej sosem. Posyp serem!'],
    [/muffin|babeczk/, 'Muffinki 🧁\nSkładniki: 2 szklanki mąki, 1/2 szklanki cukru, 2 łyżeczki proszku do pieczenia, 2 jajka, 1 szklanka mleka, 1/2 szklanki oleju, czekolada lub owoce.\n1. Wymieszaj suche składniki, osobno mokre.\n2. Połącz wszystko krótko łyżką i dodaj czekoladę/owoce.\n3. Nałóż do papilotek do 3/4 wysokości.\n4. Piecz ok. 20–25 min w 180°C (z dorosłym).'],
    [/ciasteczk/, 'Ciasteczka 🍪\nSkładniki: 200 g masła, 1/2 szklanki cukru, 1 jajko, 2 szklanki mąki, łyżeczka proszku do pieczenia, kawałki czekolady.\n1. Utrzyj masło z cukrem, dodaj jajko.\n2. Dosyp mąkę z proszkiem i czekoladę, zagnieć.\n3. Formuj kulki i lekko spłaszcz na blasze.\n4. Piecz 12–15 min w 180°C (z dorosłym).'],
    [/koktajl|smoothie|shake/, 'Koktajl owocowy 🥤 (bez alkoholu)\nSkładniki: 1 banan, garść truskawek lub innych owoców, 1 szklanka mleka albo jogurtu, łyżeczka miodu.\n1. Obierz i pokrój owoce.\n2. Wrzuć wszystko do blendera.\n3. Miksuj ok. 30 sekund na gładko.\n4. Przelej do szklanki – możesz dodać kostki lodu.'],
    [/lemoniad/, 'Lemoniada 🍋\nSkładniki: 2 cytryny, 1 litr wody, 2–3 łyżki miodu lub cukru, kilka listków mięty, lód.\n1. Wyciśnij sok z cytryn.\n2. Wymieszaj go z wodą i miodem, aż się rozpuści.\n3. Dodaj miętę i lód.\n4. Wstaw na chwilę do lodówki – gotowe!'],
    [/gofr/, 'Gofry 🧇\nSkładniki: 2 szklanki mąki, 2 szklanki mleka, 2 jajka, 4 łyżki oleju, 2 łyżki cukru, łyżeczka proszku do pieczenia, szczypta soli.\n1. Zmiksuj wszystko na gładkie ciasto.\n2. Rozgrzej gofrownicę i posmaruj olejem.\n3. Nakładaj ciasto i piecz 3–4 min, aż będą złote.\n4. Podawaj z bitą śmietaną i owocami.'],
    [/popcorn/, 'Popcorn 🍿\n1. Wlej 2 łyżki oleju do dużego garnka i rozgrzej.\n2. Wsyp pół szklanki ziaren kukurydzy i przykryj pokrywką.\n3. Potrząsaj garnkiem, aż przestanie strzelać (2–3 min).\n4. Posól albo posyp cukrem. Uważaj – garnek jest gorący (najlepiej z dorosłym)!'],
    [/pizz/, 'Pizza 🍕\nSkładniki: 2 szklanki mąki, 1 łyżeczka suchych drożdży, 3/4 szklanki ciepłej wody, 2 łyżki oliwy, sól, sos pomidorowy, ser mozzarella, dodatki.\n1. Wymieszaj mąkę, drożdże, wodę, oliwę i sól; zagnieć ciasto i odstaw na 1 godzinę.\n2. Rozwałkuj na blachę, posmaruj sosem.\n3. Posyp serem i ulubionymi dodatkami.\n4. Piecz 12–15 min w 230°C.'],
    [/ciast|ciasteczk|babk|muffin/, 'Proste ciasto (babka) 🍰\nSkładniki: 4 jajka, 1 szklanka cukru, 2 szklanki mąki, 1/2 szklanki oleju, 1/2 szklanki mleka, 2 łyżeczki proszku do pieczenia.\n1. Ubij jajka z cukrem na puszysto.\n2. Dodaj olej i mleko, potem mąkę z proszkiem – wymieszaj.\n3. Przelej do formy wysmarowanej masłem.\n4. Piecz ok. 45 min w 180°C (sprawdź patyczkiem, czy suchy). Z pomocą dorosłego przy piekarniku!'],
    [/zup\p{L}* pomidorow/u, 'Zupa pomidorowa 🍅\nSkładniki: 1,5 l bulionu, 1 słoik przecieru pomidorowego, 2 łyżki śmietany, sól, pieprz, makaron lub ryż.\n1. Zagotuj bulion.\n2. Dodaj przecier i gotuj 10 min.\n3. Wymieszaj śmietanę z odrobiną zupy i wlej do garnka.\n4. Dopraw i podawaj z makaronem albo ryżem.'],
    [/sa[lł]atk/, 'Sałatka 🥗\nSkładniki: sałata, pomidor, ogórek, papryka, ser feta lub mozzarella, oliwa, sól, pieprz.\n1. Umyj i pokrój warzywa.\n2. Dodaj pokrojony ser.\n3. Polej oliwą, dopraw solą i pieprzem.\n4. Wymieszaj – gotowe!'],
    [/jajk\p{L}* na (twardo|mi[eę]kko)|ugotowa[cć] jajk/u, 'Jajka na twardo / na miękko 🥚\n1. Włóż jajka do garnka z wodą i zagotuj.\n2. Od zagotowania gotuj: na miękko 4 min, na twardo 9–10 min.\n3. Przełóż do zimnej wody, żeby łatwo się obierały.'],
  ];

  const CAPITALS = { polski: 'Warszawa', niemiec: 'Berlin', francji: 'Paryż', hiszpanii: 'Madryt', portugalii: 'Lizbona', włoch: 'Rzym', wloch: 'Rzym', grecji: 'Ateny', austrii: 'Wiedeń', szwajcarii: 'Berno', czech: 'Praga', słowacji: 'Bratysława', slowacji: 'Bratysława', węgier: 'Budapeszt', wegier: 'Budapeszt', rumunii: 'Bukareszt', bułgarii: 'Sofia', bulgarii: 'Sofia', ukrainy: 'Kijów', litwy: 'Wilno', łotwy: 'Ryga', lotwy: 'Ryga', estonii: 'Tallinn', finlandii: 'Helsinki', szwecji: 'Sztokholm', norwegii: 'Oslo', danii: 'Kopenhaga', holandii: 'Amsterdam', belgii: 'Bruksela', irlandii: 'Dublin', 'wielkiej brytanii': 'Londyn', anglii: 'Londyn', islandii: 'Reykjavík', chorwacji: 'Zagrzeb', serbii: 'Belgrad', turcji: 'Ankara', rosji: 'Moskwa', białorusi: 'Mińsk', bialorusi: 'Mińsk', chin: 'Pekin', japonii: 'Tokio', 'korei południowej': 'Seul', 'korei poludniowej': 'Seul', indii: 'Nowe Delhi', australii: 'Canberra', kanady: 'Ottawa', usa: 'Waszyngton', 'stanów zjednoczonych': 'Waszyngton', ameryki: 'Waszyngton', meksyku: 'Meksyk', brazylii: 'Brasília', argentyny: 'Buenos Aires', egiptu: 'Kair', kenii: 'Nairobi', maroka: 'Rabat', izraela: 'Jerozolima (uznawana przez Izrael; większość ambasad jest w Tel Awiwie)', szkocji: 'Edynburg', słowenii: 'Lublana', albanii: 'Tirana' };
  const AUTHORS = [
    [/pana tadeusza|dziad[oó]w|dziady|konrada wallenroda|grażyn|grazyn/, 'Adam Mickiewicz'], [/balladyn|kordiana|kordian/, 'Juliusz Słowacki'], [/krzy[zż]ak|w pustyni i w puszczy|quo vadis|trylogi|potopu|ogniem i mieczem|latarnika|janka muzykant/, 'Henryk Sienkiewicz'],
    [/lalk[iaę]|katarynk|kamizelk|faraona/, 'Bolesław Prus'], [/ma[lł]ego ksi[eę][cć]|ma[lł]y ksi[aą][zż]/, 'Antoine de Saint-Exupéry'], [/harr\p{L}* potter/u, 'J.K. Rowling'], [/hobbita|w[lł]adc\p{L}* pier[sś]cieni/u, 'J.R.R. Tolkien'],
    [/akademi\p{L}* pana kleks/u, 'Jan Brzechwa'], [/lokomotyw|ptasie radio|rzepk/, 'Julian Tuwim'], [/kamieni na szaniec/, 'Aleksander Kamiński'], [/ch[lł]op[oó]w|ch[lł]opi\b/, 'Władysław Reymont'], [/wesel[ae]/, 'Stanisław Wyspiański'],
    [/przedwio[sś]ni|ludzi bezdomnych|syzyfow/, 'Stefan Żeromski'], [/romea i julii|romeo i julia|hamleta|makbeta/, 'William Szekspir'], [/opowie[sś]ci z narnii/, 'C.S. Lewis'], [/dzieci z bullerbyn|pippi/, 'Astrid Lindgren'], [/solaris|cyberiady|bajek robot[oó]w/, 'Stanisław Lem'], [/sklep\p{L}* cynamonow/u, 'Bruno Schulz'], [/mikołajk|mikolajk/, 'René Goscinny (ilustracje: Jean-Jacques Sempé)'], [/pinokia|pinokio/, 'Carlo Collodi'], [/ani z zielonego wzg[oó]rza/, 'Lucy Maud Montgomery'], [/tajemniczego ogrodu/, 'Frances Hodgson Burnett'], [/oskara i pani r[oó][zż]y/, 'Éric-Emmanuel Schmitt'],
  ];
  const DAYS = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];
  const MONTHS = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
  function timeAnswer(t) {
    const d = new Date(), today = `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
    if (/^(jaka|kt[oó]ra) (jest )?(dzi[sś]|dzisiaj)?\s*(jest )?(data|dzisiejsza data)|^(jaki|kt[oó]ry) (jest )?(dzi[sś]|dzisiaj) (dzie[nń]|jest dzie[nń])|^jaki (mamy|jest) dzie[nń]( tygodnia)?|^kt[oó]rego (dzi[sś] )?(mamy|jest)|^jaki (dzi[sś] )?(mamy|jest) (rok|miesi[aą]c)/.test(t)) return `Dziś jest ${today} 📅`;
    const until = (m, day, name) => { let x = new Date(d.getFullYear(), m, day); if (x < new Date(d.getFullYear(), d.getMonth(), d.getDate())) x = new Date(d.getFullYear() + 1, m, day); const n = Math.round((x - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); return n === 0 ? `${name} jest dzisiaj! 🎉` : `Do ${name} zostało ${n} ${n === 1 ? 'dzień' : 'dni'} 📅`; };
    if (/ile (jest |zosta[lł]o )?dni do (bo[zż]ego narodzenia|[sś]wi[aą]t(?! wielkanoc))|ile do [sś]wi[aą]t|kiedy (s[aą]|b[eę]d[aą]) [sś]wi[eę]ta/.test(t)) return until(11, 24, 'Wigilii');
    if (/ile (jest |zosta[lł]o )?dni do (sylwestra|nowego roku)/.test(t)) return until(11, 31, 'Sylwestra');
    if (/ile (jest |zosta[lł]o )?dni do (wakacji|ko[nń]ca roku szkolnego)/.test(t)) return until(5, 26, 'wakacji (ok. 26 czerwca – dokładna data zależy od roku)');
    if (/ile (jest |zosta[lł]o )?dni do (walentynek)/.test(t)) return until(1, 14, 'Walentynek');
    if (/ile (jest |zosta[lł]o )?dni do (dnia dziecka)/.test(t)) return until(5, 1, 'Dnia Dziecka');
    if (/ile (jest |zosta[lł]o )?dni do (halloween)/.test(t)) return until(9, 31, 'Halloween');
    return null;
  }
  const CURIO = {
    kosmos: ['Na Wenus dzień trwa dłużej niż rok – planeta obraca się wolniej, niż okrąża Słońce! 🪐', 'Światło ze Słońca leci do Ziemi ok. 8 minut – widzisz Słońce takim, jakie było 8 minut temu ☀️', 'Na Księżycu wciąż są ślady butów astronautów z 1969 roku – nie ma tam wiatru, który by je zatarł 👣', 'Saturn ma tak małą gęstość, że w ogromnej wannie z wodą… pływałby! 🛁'],
    zwierz: ['Ośmiornica ma 3 serca i niebieską krew 🐙', 'Krowy mają najlepsze przyjaciółki i stresują się, gdy się je rozdziela 🐄', 'Wydry morskie śpią, trzymając się za łapki, żeby nie odpłynąć od siebie 🦦', 'Kolibry to jedyne ptaki, które potrafią latać do tyłu 🐦', 'Żyrafa ma tyle samo kręgów szyjnych co człowiek – tylko 7, ale bardzo długich 🦒'],
    ciało: ['Twoje serce bije ok. 100 000 razy na dobę ❤️', 'Kości człowieka są w stosunku do wagi mocniejsze niż stal 🦴', 'Gdy kichasz, powietrze może lecieć z prędkością ponad 100 km/h 🤧', 'Język każdego człowieka ma niepowtarzalny „odcisk”, jak palce 👅'],
    ocean: ['Ponad 80% oceanów wciąż nie zostało dokładnie zbadanych 🌊', 'Najgłębsze miejsce na Ziemi – Rów Mariański – ma prawie 11 km głębokości 🌊', 'Płetwal błękitny to największe zwierzę w historii – większe niż jakikolwiek dinozaur 🐋'],
    polska: ['Wieliczka ma kopalnię soli z kaplicą, w której nawet żyrandole są z soli 🧂', 'Kopernik, który odkrył, że Ziemia krąży wokół Słońca, urodził się w Toruniu 🌍', 'W Polsce żyją żubry – największe dzikie ssaki lądowe Europy 🦬', 'Pierwszą lampę naftową zrobił Polak – Ignacy Łukasiewicz 🪔'],
    dino: ['Tyranozaur miał zęby długości banana 🦖', 'Ptaki to potomkowie dinozaurów – kura jest daleką kuzynką tyranozaura 🐔', 'Niektóre dinozaury miały pióra 🪶'],
    kot: ['Koty śpią nawet 16 godzin na dobę 😴', 'Kot nie czuje słodkiego smaku 🐱', 'Mruczenie kota może pomagać w gojeniu się jego kości 🐈'],
    ogólne: ['Miód się nie psuje – w grobowcach w Egipcie znaleziono jadalny miód sprzed tysięcy lat 🍯', 'Banany są lekko radioaktywne (ale całkiem bezpieczne!) 🍌', 'Na Ziemi jest więcej drzew niż gwiazd w naszej galaktyce 🌳', 'Pierwszy film na YouTube trwał 19 sekund i był nagrany w zoo 🎬', 'Ośmiornice, kałamarnice i mątwy potrafią zmieniać kolor w ułamku sekundy 🦑'],
  };
  function curio(t) {
    if (!/(ciekawostk|co[sś] ciekawego|ciekawy fakt|powiedz mi co[sś] (ciekawego|fajnego)|czy wiesz, [zż]e|zaskocz mnie)/.test(t)) return null;
    const k = /kosmos|planet|gwiazd|wszech[sś]wiat/.test(t) ? 'kosmos' : /zwierz/.test(t) ? 'zwierz' : /cia[lł]|cz[lł]owiek|organizm/.test(t) ? 'ciało' : /ocean|morz|wod/.test(t) ? 'ocean' : /polsk|pols/.test(t) ? 'polska' : /dinozaur/.test(t) ? 'dino' : /kot/.test(t) ? 'kot' : null;
    const list = k ? CURIO[k] : Object.values(CURIO).flat();
    return 'Ciekawostka 💡 ' + list[Math.floor(Math.random() * list.length)];
  }
  const RIDDLES = [['Ma klucze, ale nie otwiera drzwi. Co to?', 'pianino 🎹'], ['Im więcej go zabierasz, tym większy się robi. Co to?', 'dół 🕳️'], ['Co ma szyję, ale nie ma głowy?', 'butelka 🍾'], ['Biega po łące, ma cztery nogi, a mówi „muuu”. Kto to?', 'krowa 🐄'], ['Co zawsze rośnie, ale nigdy nie maleje?', 'wiek 🎂'], ['Ma zęby, ale nie gryzie. Co to?', 'grzebień 🪮'], ['Co ma oko, ale nie widzi?', 'igła 🪡'], ['Ma ręce, ale nie może klaskać. Co to?', 'zegar 🕰️'], ['Mokry wychodzi z kąpieli, a suchy wchodzi. Co to?', 'ręcznik 🧺'], ['Co ma liście, ale nie jest drzewem?', 'książka 📖']];
  const MEMEREPLY = [
    [/^(six seven|67|6 7|siks sewen)$/, ['SIX SEVEN! 🙌😂 Dobra, wiem, wiem – to mem z TikToka. Masz jakieś pytanie?', '6️⃣7️⃣ 🤪 Haha, klasyk z TikToka! W czym mogę pomóc?']],
    [/skibidi/, ['Skibidi dop dop yes yes 🚽😂 Mem z YouTube rozpoznany! Co robimy?', 'Haha, skibidi! 😄 Jakieś pytanie dla mnie?']],
    [/tung tung|sahur/, ['Tung Tung Tung Sahur! 🥁😄 Włoski brainrot w natarciu. Co robimy?']],
    [/tralalero|tralala/, ['Tralalero Tralala! 🦈👟 Rekin w butach pozdrawia 😂 W czym pomóc?']],
    [/bombardiro|crocodilo/, ['Bombardiro Crocodilo! 🐊✈️ 😂 Masz jakieś pytanie?']],
    [/^(jestem|ale jeste[sś]|ty jeste[sś]) sigma$/, ['Sigma grindset aktywowany 😎🐺 Co dziś ogarniamy?']],
    [/^(ale )?(masz|mam) rizz$/, ['Haha, dzięki! 😏 Rizz level: DziobSi 🐦 W czym pomóc?']],
    [/^ohio( moment)?$/, ['Only in Ohio 🤪 Haha! Co robimy?']],
    [/^aura( \+?\d+)?$|^\+\d+ aury$/, ['+1000 aury dla Ciebie ✨😎 W czym pomóc?']],
    [/^fanum tax$/, ['Fanum tax! 🍟 Tylko nie zabieraj mi frytek 😂']],
    [/^mewing$/, ['🤫🧏 *mewing w ciszy* 😂 Dobra, w czym pomóc?']],
  ];

  function stripFill(t) {
    let s = String(t || '').trim(), prev;
    const PRE = /^(a|ej|hej|halo|siema|siemka|sieam|m?a ?m ?pytanie|s[lł]uchaj|ziomek|ziom|ziomie|dobra|okej|ok|no to|no|wi[eę]c|mam pytanie|pytanie|mam takie pytanie|powiedz mi|a powiedz|powiedz|dziob\s?si|dziobsi|stary|mordo|bracie|prosz[eę])\s*[,:!.-]*\s+/i;
    const SUF = /[\s,]+(szybko|pls|plis|plz|prosz[eę]|prsze|xd+|xD+|ziom(ek|ku)?|mordo|stary|bo nie wiem|bo nie wiem\.*|dzi[eę]ki|dziobsi|:\)+|:\(+|:d|;\)|😊|🙂|😄|\.{2,}|!{2,}|\?{2,})$/iu;
    do { prev = s;
      s = s.replace(/(\.{2,}|!{2,}|\?{2,}|\s*[:;]-?[()dDpP/]+|\s*<3|\s*[😊🙂😄😂😅🤔🙏👍]+)$/u, '').trim() || prev;
      const m = PRE.exec(s); if (m && s.slice(m[0].length).trim().split(/\s+/).length >= 2) s = s.slice(m[0].length).trim();
      const n = SUF.exec(s); if (n && s.slice(0, n.index).trim().split(/\s+/).length >= 2) s = s.slice(0, n.index).trim();
    } while (s !== prev);
    return s.replace(/^(powiedz mi|powiezd mi) (od|do) czego/i, 'do czego').replace(/^od czego s[lł]u[zż]y/i, 'do czego służy');
  }
  window.__dziobStrip = stripFill; // do testów

  /* ---------- sprawdzona baza wiedzy (knowledge.js): „co to jest X”, „kim był X” ---------- */
  const fold = x => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/[^a-z0-9 -]/g, '').replace(/\s+/g, ' ').trim();
  const lev1 = (a, b) => { if (a === b) return true; if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i); };
  const stemEq = (a, b) => { const n = Math.max(4, Math.min(a.length, b.length) - 2); return a.length >= 4 && b.length >= 4 && a.slice(0, n) === b.slice(0, n); };
  let KNOW = null;
  function knowIndex() {
    if (KNOW || !window.DziobKnow) return KNOW;
    KNOW = [];
    for (const [k, v] of Object.entries(DziobKnow.terms)) KNOW.push({ k, f: fold(k), v, person: false });
    for (const [k, v] of Object.entries(DziobKnow.people)) KNOW.push({ k, f: fold(k), v, person: true });
    return KNOW;
  }
  function knowFind(topic, wantPerson) {
    const idx = knowIndex(); if (!idx) return null;
    const f = fold(topic).replace(/^(o|na temat) /, ''); if (f.length < 2) return null;
    const pool = idx.filter(e => wantPerson == null || e.person === wantPerson);
    let e = pool.find(x => x.f === f) || (f.length >= 5 && pool.find(x => x.f.length >= 5 && lev1(x.f, f)));
    if (!e) { // odmiana: „o Józefie Piłsudskim”, „o fotosyntezie”, „kalorie” – porównanie początków słów
      const tw = f.split(' ');
      e = pool.find(x => { const kw = x.f.split(' '); return kw.length === tw.length && kw.every((w, i) => w.length <= 3 ? w === tw[i] : stemEq(w, tw[i]) || (w.length >= 5 && lev1(w, tw[i]))); });
      if (!e && tw.length === 1 && tw[0].length >= 4) e = pool.filter(x => !x.person && x.f.includes(' ')).find(x => x.f.split(' ').some(w => w.length >= 4 && (stemEq(w, tw[0]) || (w.length >= 5 && lev1(w, tw[0])))));
      if (!e && wantPerson !== false && tw.length === 1 && tw[0].length >= 5) e = idx.filter(x => x.person).find(x => { const last = x.f.split(' ').pop(); return last.length >= 5 && (stemEq(last, tw[0]) || lev1(last, tw[0])); });
    }
    return e || null;
  }
  // poprawianie pytań z literówkami: każde nieznane słowo → najbliższe słowo z typowych pytań (1 litera różnicy),
  // a sklejone słowa są rozdzielane („namakaron” → „na makaron”, „czymjest” → „czym jest”)
  let VOC = null;
  function vocabFix(text) {
    if (!window.DziobKnow || !DziobKnow.vocab) return text;
    if (!VOC) { VOC = new Map(); for (const w of DziobKnow.vocab) VOC.set(fold(w), w); }
    const known = w => VOC.has(fold(w)) || (window.Brain && Brain.ready && Brain.has(w));
    const cand = f => { // najlepszy kandydat: brakująca litera > zamieniona litera > nadmiarowa litera
      let best = null, bs = -1;
      for (const [k, v] of VOC) {
        if (k.length < 2 || Math.abs(k.length - f.length) > 1) continue;
        if (k[0] !== f[0] && !(k.length === f.length + 1 && k.slice(1) === f)) continue;
        if (!lev1(k, f)) continue;
        let p = 0; while (p < k.length && k[p] === f[p]) p++;
        const r = (window.Brain && Brain.rank && Brain.rank.get(v)) || 1e7; // częstsze słowo wygrywa remis
        const sc = (k.length === f.length + 1 ? 300 : k.length === f.length ? 200 : 100) + p + (1 - Math.min(r, 1e7) / 1e7) * 0.99;
        if (sc > bs) { bs = sc; best = v; }
      }
      return best ? { v: best, add: bs >= 300 } : null;
    };
    const swap = f => { for (const [k, v] of VOC) { if (k.length !== f.length || k.length < 3) continue; let d = []; for (let i = 0; i < k.length; i++) if (k[i] !== f[i]) d.push(i); if (d.length === 2 && d[1] === d[0] + 1 && k[d[0]] === f[d[1]] && k[d[1]] === f[d[0]]) return v; } return null; };
    const split = f => { for (let i = 2; i <= f.length - 2; i++) { const a = VOC.get(f.slice(0, i)), b = VOC.get(f.slice(i)); if (a && b && Math.max(a.length, b.length) >= 4) return a + ' ' + b; } if (f.length >= 5 && /[owzia]$/.test(f) && VOC.get(f.slice(0, -1))) return VOC.get(f.slice(0, -1)) + ' ' + f.slice(-1); if (f.length >= 5 && /^[wzo]/.test(f) && VOC.get(f.slice(1)) && VOC.get(f.slice(1)).length >= 4) return f[0] + ' ' + VOC.get(f.slice(1)); return null; };
    return text.split(/\s+/).map(tok => {
      const m = /^(.*?)([?!.,…:;()]*)$/.exec(tok); const w = m[1].toLowerCase(), tail = m[2];
      if (!w || /\d/.test(w) || /^(i{1,3}|iv|v|vi{1,3}|ix|x)$/.test(w)) return tok;
      const f = fold(w);
      const TYPO = { ot: 'to', oc: 'co', tp: 'to', jets: 'jest', jset: 'jest', jsest: 'jest', cozy: 'czy', cyz: 'czy', ktro: 'kto', kot0: 'kot' };
      if (TYPO[f] && TYPO[f] !== f) return TYPO[f] + tail;
      if (VOC.has(f)) return VOC.get(f) + tail;
      const inBrain = !!(window.Brain && Brain.ready && Brain.rank && (Brain.rank.get(w) || 1e9) < 150000); // częste, prawdziwe słowo („lubią” ≠ „lubi a”)
      if (f.length >= 5 && !inBrain) { const sp = split(f); if (sp) return sp + tail; }
      const sw = f.length >= 3 && !VOC.has(f) ? swap(f) : null; if (sw && !(window.Brain && Brain.rank && (Brain.rank.get(w) || 1e9) < 150000)) return sw + tail;
      const c = f.length >= 2 ? cand(f) : null;
      if (c && (!inBrain || c.add)) return c.v + tail;   // słowo ze słownika poprawiamy tylko, gdy brakuje mu litery
      if (!inBrain) { const sp = split(f); if (sp) return sp + tail; }
      return tok;
    }).join(' ');
  }

  window.__dziobFix = t => vocabFix(t); // do testów
  function knowAnswer(t) {
    const q = t.replace(/[?!.…:(]+$/, '').replace(/\s+/g, ' ').trim();
    // pytania z literówkami i sklejonymi słowami („co topiorun”, „czym est szachy”, „opowiedz cs o rzeka”)
    { const fq = fold(q); const m2 = /^(?:a )?(?:kim ?by\w* ?|kto ?(?:to|t|o)? ?(?:jest|jes|byl\w*)? ?|co ?wiesz ?o ?|czy?m? ?si?e? ?zas\w* ?|co ?(?:to|t|o|tp|ot)? ?(?:je?s?t?|jst)? ?|czym ?e?j?s?t? ?|wyja?s?n?i?j? ?(?:mi?|i)? ?(?:co ?to)? ?|wyt?l?u?m?a?c?z ?(?:mi)? ?(?:prosto)? ?(?:c?o ?t?o)? ?|opowi?e?d?z ?(?:mi)? ?(?:co[s]?|cs|os)? ?o? ?|(?:do|od) ?czego ?s\w* ?|po ?co ?(?:jest)? ?|co ?ozn?a?c?z\w* ?|co ?zn\w*czy ?)(\S.{1,50})$/.exec(fq);
      if (m2 && !/^(jest|to|mi|o)$/.test(m2[1])) { const sl = slangFind(m2[1]); if (sl) return sl; const e = knowFind(m2[1], null); if (e) return e.person ? e.v : `${/^(dna|nato|onz|html)$/.test(e.k) ? e.k.toUpperCase() : e.k[0].toUpperCase() + e.k.slice(1)} to ${e.v}`; } }
    let m = /^(?:a )?(?:kim (?:by[lł]a?|jest)|kto to (?:jest|by[lł]a?)|czym si[eę] zas[lł]u[zż]y[lł]a?|co wiesz o|opowiedz (?:mi )?(?:co[sś] )?o) (.{2,60})$/.exec(q);
    if (m) { const e = knowFind(m[1], /^(kim|kto|czym si)/.test(q) ? true : null); if (e) return e.person ? e.v : `${e.k[0].toUpperCase() + e.k.slice(1)} to ${e.v}`; }
    m = /^(?:a )?(?:co (?:to|t|tp|ot) (?:jest|jst|jes|je|s[aą]|by[lł]o?)?|czym (?:jest|jes|jst|s[aą])|wyja[sś]nij(?: mi)?(?: co to(?: jest)?)?|wyt[lł]umacz(?: mi)?(?: prosto)?(?: co to(?: jest)?)?|do czego s[lł]u[zż](?:y|[aą])|po co (?:jest|s[aą])|co oznacza|definicja) (.{2,60})$/.exec(q);
    if (m) { const e = knowFind(m[1], null); if (e) return e.person ? e.v : `${e.k.length <= 4 && /^[a-z]+$/.test(e.k) && /^(dna|nato|onz|html)$/.test(e.k) ? e.k.toUpperCase() : e.k[0].toUpperCase() + e.k.slice(1)} to ${e.v}`; }
    return null;
  }

  /* ---------- sprawdzone porady na częste pytania ---------- */
  const ADVICE = [
    [/pok[lł][oó]ci[lł](e|a)m si[eę] z|jak (si[eę] )?pogodzi[cć]|jak (si[eę] )?pogodzi[cć] si[eę]|jestem z[lł]\p{L}* na (brat|siostr|mam|tat|koleg|kole[zż]ank|przyjaci)/u, 'Przykro mi, kłótnie są przykre 💛 Spróbuj tak:\n1. Daj sobie chwilę, żeby ochłonąć.\n2. Potem porozmawiajcie spokojnie – powiedz, co Cię zabolało („Było mi przykro, kiedy…”), zamiast krzyczeć.\n3. Wysłuchaj też drugiej strony.\n4. Jeśli przesadziłeś – przeproś. Często wystarczy jedno „sorry”, żeby się pogodzić.'],
    [/boli mnie (g[lł]owa|brzuch|gard[lł]o|z[aą]b|ucho)/, 'Oj, przykro mi 🤕\n1. Odpocznij i odłóż na chwilę telefon czy komputer.\n2. Napij się wody i przewietrz pokój.\n3. Powiedz o tym rodzicom albo opiekunowi.\n4. Jeśli boli mocno, długo albo masz gorączkę – trzeba iść do lekarza.'],
    [/(napisa[cć]|pisa[cć]) rozprawk|rozprawk\p{L}* (jak|pom)|pom[oó][zż] (mi )?(napisa[cć] )?rozprawk/u, 'Rozprawka krok po kroku ✍️\n1. Wstęp: przedstaw temat i swoją tezę (np. „Uważam, że…”).\n2. Rozwinięcie: 2–3 argumenty, każdy w osobnym akapicie, z przykładem (z lektury, historii albo życia).\n3. Zakończenie: podsumuj argumenty i powtórz tezę innymi słowami.\n4. Używaj słów: „po pierwsze”, „ponadto”, „przykładem jest”, „podsumowując”.\nNapisz mi temat, a pomogę wymyślić argumenty! 🐦'],
    [/jak napisa[cć] list/, 'List krok po kroku ✉️\n1. Miejscowość i data w prawym górnym rogu.\n2. Zwrot do adresata z przecinkiem (np. „Droga Babciu,”), a dalej piszesz małą literą.\n3. Treść: po co piszesz, co u Ciebie, pytania do adresata.\n4. Zakończenie: pozdrowienia i podpis (np. „Ściskam mocno, Kuba”).'],
    [/jak napisa[cć] opowiadani/, 'Opowiadanie krok po kroku 📖\n1. Wstęp: kto jest bohaterem, gdzie i kiedy dzieje się akcja.\n2. Rozwinięcie: wydarzenia po kolei – coś się dzieje, pojawia się problem, rośnie napięcie.\n3. Punkt kulminacyjny: najważniejszy moment.\n4. Zakończenie: jak się skończyło i czego bohater się nauczył. Dodaj dialogi – ożywiają tekst!'],
    [/jak (zrobi[cć]|przygotowa[cć]) prezentacj/, 'Prezentacja krok po kroku 📊\n1. Plan: wstęp, 3–4 główne punkty, zakończenie.\n2. Na slajdzie mało tekstu – hasła i duże obrazki.\n3. Jeden slajd = jedna myśl.\n4. Przećwicz na głos i mów do ludzi, a nie do ekranu.'],
    [/jak zarobi[cć] (pieni[aą]dze|kas[eę]|kieszonkowe)|jak zarobi[cć] jako dziecko/u, 'Kilka uczciwych sposobów 💰\n1. Pomoc w domu za ustalone kieszonkowe (np. sprzątanie, zmywanie).\n2. Pomoc sąsiadom: wyprowadzanie psa, grabienie liści, odśnieżanie (za zgodą rodziców).\n3. Sprzedaż rzeczy, których nie używasz (z pomocą rodziców).\n4. Oszczędzaj część – np. 1/3 każdej kwoty do skarbonki.'],
    [/jak zosta[cć] youtuberem|jak za[lł]o[zż]y[cć] kana[lł]/, 'Jak zacząć na YouTube 🎬\n1. Wybierz temat, który Cię kręci (gry, LEGO, rysowanie, eksperymenty).\n2. Załóż kanał – do 13 lat razem z rodzicami (takie są zasady YouTube).\n3. Nagrywaj krótkie filmy telefonem, ważny jest dobry dźwięk i światło.\n4. Publikuj regularnie i ucz się z komentarzy. Nie podawaj w sieci danych osobowych!'],
    [/jak oszcz[eę]dza[cć]/, 'Oszczędzanie 💰\n1. Ustal cel (np. gra, rower) i ile kosztuje.\n2. Odkładaj stałą część każdej kwoty – np. 1/3.\n3. Trzymaj oszczędności osobno (skarbonka, konto dla dzieci).\n4. Zanim coś kupisz, odczekaj dzień – często okaże się, że wcale tego nie potrzebujesz.'],
    [/jak (si[eę] )?(nauczy[cć]|uczy[cć])( si[eę])? (angielskiego|j[eę]zyka|niemieckiego)/, 'Spróbuj tak 🌍\n1. Ucz się 10–15 minut codziennie – regularność jest najważniejsza.\n2. Oglądaj bajki i filmiki po angielsku z napisami.\n3. Ucz się słówek w zdaniach, nie pojedynczo.\n4. Mów na głos – nawet do siebie! Możesz też pytać mnie o tłumaczenia 🐦'],
    [/(wy[sś]miewa|dokucza|przezywa|hejtuj|nęka|neka|bij[aą] mnie|zaczepia)/, 'Przykro mi, że tak się dzieje 💛 Nikt nie ma prawa Cię wyśmiewać.\n1. Nie odpowiadaj tym samym – spokojnie powiedz „Przestań” i odejdź.\n2. Trzymaj się blisko kolegów, którym ufasz.\n3. Koniecznie powiedz o tym rodzicom, wychowawcy albo pedagogowi szkolnemu – to nie jest skarżenie, tylko szukanie pomocy.\n4. Możesz też zadzwonić na bezpłatny Telefon Zaufania dla Dzieci i Młodzieży: 116 111.'],
    [/bo(j[eę]|ję) si[eę] ciemno|ba[cć] si[eę] ciemno|przesta[cć] si[eę] ba[cć] ciemno/, 'To bardzo częsty strach – wielu ludzi go ma 💛 Spróbuj tak:\n1. Zostaw małą lampkę nocną albo uchylone drzwi.\n2. Przed snem pomyśl o czymś miłym albo posłuchaj spokojnej muzyki.\n3. Oddychaj powoli: wdech na 4, wydech na 6.\n4. Powiedz rodzicom – mogą pomóc, np. sprawdzić z Tobą pokój przed snem.'],
    [/jak mie[cć] (wi[eę]cej )?energi|brak mi energii|nie mam energii/, 'Spróbuj tak ⚡\n1. Wysypiaj się – nastolatki potrzebują 8–10 godzin snu.\n2. Jedz śniadanie i pij wodę.\n3. Ruszaj się codziennie: spacer, rower, piłka.\n4. Rób przerwy od ekranu.'],
    [/przesta[cć] (gra[cć]|tyle gra[cć])|za du[zż]o gram|jak mniej gra[cć]/, 'Spróbuj tak 🎮\n1. Ustal limit, np. 1 godzina dziennie, i nastaw minutnik.\n2. Najpierw lekcje i obowiązki, potem gra – jako nagroda.\n3. Znajdź inne fajne zajęcie: sport, rysowanie, spotkania z kumplami.\n4. Wyłączaj gry na godzinę przed snem.'],
    [/nie mam z kim si[eę] bawi[cć]|z kim si[eę] bawi[cć]/, 'Rozumiem, to smutne 💛 Kilka pomysłów:\n1. Zaproś kogoś z klasy albo z podwórka na wspólną grę.\n2. Zapisz się na zajęcia: sport, harcerstwo, kółko plastyczne – tam łatwo poznać ludzi.\n3. Zagraj z rodzeństwem albo rodzicami w planszówkę.\n4. A teraz możesz pogadać ze mną albo zrobić własną grę w zakładce „Code”! 🐦'],
    [/jak (si[eę] )?nauczy[cć]( si[eę])? p[lł]ywa[cć]/, 'Spróbuj tak 🏊\n1. Zapisz się na lekcje pływania z instruktorem – to najbezpieczniej.\n2. Zacznij od oswojenia się z wodą i leżenia na wodzie z deską.\n3. Ćwicz nogi przy brzegu basenu, potem ręce.\n4. Pływaj tylko tam, gdzie jest ratownik!'],
    [/jak (si[eę] )?(nauczy[cć] )?je[zź]dzi[cć] na rowerze/, 'Spróbuj tak 🚲\n1. Zacznij na płaskim, miękkim terenie (np. trawa) i w kasku.\n2. Obniż siodełko, żeby dosięgać ziemi stopami, i odpychaj się nogami jak na hulajnodze.\n3. Gdy złapiesz równowagę, zacznij pedałować, patrząc przed siebie.\n4. Niech ktoś na początku przytrzymuje Cię za ramię.'],
    [/jak dba[cć] (o )?(psa|pieska)/, 'Pies 🐶\n1. Spacery kilka razy dziennie.\n2. Dobra karma dla psów i zawsze świeża woda (bez czekolady, winogron i cebuli!).\n3. Szczepienia i wizyty u weterynarza.\n4. Zabawa, czesanie i dużo uwagi – pies to członek rodziny.'],
    [/jak dba[cć] (o )?(kota|kotka)/, 'Kot 🐱\n1. Karma dla kotów i świeża woda.\n2. Czysta kuweta codziennie.\n3. Drapak i zabawki.\n4. Szczepienia i wizyty u weterynarza.'],
    [/jak powiedzie[cć] (rodzicom|mamie|tacie) o (z[lł]ej ocenie|jedynce|uwadze|pa[lł]ie)/, 'Spróbuj tak 💛\n1. Powiedz sam, zanim dowiedzą się z dziennika – to pokazuje, że jesteś odpowiedzialny.\n2. Wybierz spokojny moment i powiedz wprost, co się stało.\n3. Powiedz, co zrobisz, żeby to poprawić (np. nauczysz się i poprosisz o poprawę).\n4. Możesz poprosić o pomoc w nauce – rodzice zwykle bardziej doceniają szczerość niż piątki.'],
    [/(zrobi[cć]|zrobic) (dobre )?pierwsze wra[zż]enie/, 'Spróbuj tak 😊\n1. Uśmiechnij się i spójrz w oczy.\n2. Przedstaw się wyraźnie i zapamiętaj imię drugiej osoby.\n3. Słuchaj i zadawaj pytania – ludzie lubią, gdy ktoś się nimi interesuje.\n4. Bądź sobą i zadbaj o schludny wygląd.'],
    [/jak zapami[eę]ta[cć] daty/, 'Sposoby na daty 📅\n1. Łącz datę z obrazem lub historyjką.\n2. Rób oś czasu i wieszaj ją w pokoju.\n3. Szukaj skojarzeń z liczbami (966 – „chrzest jak 9-6-6”).\n4. Powtarzaj w odstępach: dziś, jutro, za 3 dni, za tydzień.'],
    [/jak (szybko |[lł]atwo |najlepiej )?(zasn[aą][cć]|usn[aą][cć])|nie mog[eę] (za)?sn[aą][cć]|nie mog[eę] spa[cć]/, 'Spróbuj tak 😴\n1. Odłóż telefon pół godziny przed snem (niebieskie światło przeszkadza zasnąć).\n2. Przewietrz pokój – w chłodniejszym śpi się lepiej.\n3. Kładź się codziennie o podobnej porze.\n4. Oddychaj powoli: wdech na 4, wstrzymaj na 4, wydech na 6 – kilka razy.'],
    [/jak przeprosi[cć]/, 'Spróbuj tak 💛\n1. Wybierz spokojny moment i powiedz wprost: „Przepraszam, nie powinienem był…”.\n2. Nie tłumacz się – powiedz, że rozumiesz, co poczuła druga osoba.\n3. Zaproponuj, jak to naprawisz (np. pomożesz, posprzątasz).\n4. Pokaż to też w działaniu – drobny gest (pomoc, rysunek, herbata) bardzo pomaga.'],
    [/jak zagada[cć] (do |o )?(dziewczyn|ch[lł]opak|kogo[sś])|jak (zacz[aą][cć]|rozpocz[aą][cć]) rozmow/, 'Spróbuj tak 😊\n1. Zacznij od czegoś wspólnego: lekcji, gry, muzyki („Też grasz w…?”).\n2. Zadawaj pytania otwarte – takie, na które nie da się odpowiedzieć tylko „tak/nie”.\n3. Słuchaj i nawiązuj do tego, co mówi.\n4. Bądź sobą i się uśmiechaj – nie musisz od razu wymyślać czegoś wielkiego.'],
    [/jak (zdoby[cć]|znale[zź][cć]|mie[cć]) (przyjaci|koleg|znajom)|nikt mnie nie lubi|nie mam (przyjaci|koleg|znajom)/, 'Rozumiem, to trudne 💛 Spróbuj tak:\n1. Dołącz do czegoś, co lubisz: kółka, drużyny, klubu, gry online z kolegami z klasy.\n2. Zagaduj o wspólne rzeczy i pytaj innych o ich zdanie.\n3. Bądź miły i pomocny – ludzie to pamiętają.\n4. Daj sobie czas – przyjaźnie rosną powoli. A ze mną możesz pogadać zawsze! 🐦'],
    [/jak (si[eę] )?(skupi[cć]|skoncentrowa[cć])/, 'Spróbuj tak 🎯\n1. Telefon odłóż poza zasięg ręki albo wycisz.\n2. Ucz się w krótkich blokach: 25 minut nauki, 5 minut przerwy.\n3. Zapisz, co dokładnie masz zrobić, i odhaczaj po kolei.\n4. Pij wodę i wysypiaj się – zmęczony mózg gorzej się skupia.'],
    [/jak (si[eę] )?nie stresowa[cć]|jak (si[eę] )?uspokoi[cć]|boj[eę] si[eę] (sprawdzian|kartk[oó]wk|testu|egzamin|odpowiedzi|matur)/, 'Rozumiem, stres jest normalny 💛 Spróbuj tak:\n1. Powtórz materiał w małych kawałkach, a nie wszystko na raz.\n2. Zrób kilka spokojnych oddechów: wdech nosem na 4, wydech ustami na 6.\n3. Wyśpij się przed sprawdzianem – to daje więcej niż nocne kucie.\n4. Pamiętaj: jedna ocena to nie koniec świata, zawsze można poprawić. Dasz radę! 💪'],
    [/jak (si[eę] )?(nauczy[cć]|zapami[eę]ta[cć]) tabliczk/, 'Spróbuj tak ✖️\n1. Ucz się po jednym rzędzie dziennie (np. dziś ×6).\n2. Szukaj sztuczek: ×9 – palce, ×5 – kończy się na 0 lub 5, ×2 – dodaj liczbę do siebie.\n3. Rób szybkie quizy z kimś albo w aplikacji, 5 minut dziennie.\n4. Powtarzaj te, które sprawiają kłopot, aż wejdą w krew.'],
    [/jak (by[cć] lepszym|lepiej si[eę] uczy[cć]|si[eę] uczy[cć]|si[eę] nauczy[cć] do|si[eę] przygotowa[cć] do|przygotowa[cć] si[eę] do) (w szkole|sprawdzian|kartk[oó]wk|testu|egzamin)?/, 'Spróbuj tak 📚\n1. Rób notatki własnymi słowami i rysuj schematy.\n2. Ucz się po trochu każdego dnia, a nie wszystko w ostatniej chwili.\n3. Sprawdzaj się: zakryj notatki i powiedz z pamięci, co pamiętasz.\n4. Pytaj nauczyciela albo mnie, gdy czegoś nie rozumiesz! 🐦'],
    [/jak dba[cć] o chomik/, 'Chomik 🐹\n1. Duża klatka (min. 100×50 cm) z grubą warstwą ściółki – chomiki lubią kopać.\n2. Kołowrotek o pełnej powierzchni i domek do spania.\n3. Karma dla chomików + trochę warzyw; zawsze świeża woda.\n4. Nie budź go w dzień – chomik jest aktywny wieczorem i w nocy.'],
    [/jak nauczy[cć] psa (siada[cć]|siad)/, 'Spróbuj tak 🐶\n1. Trzymaj smaczka nad nosem psa i powoli przesuwaj go do tyłu nad głowę.\n2. Gdy pies usiądzie, od razu powiedz „siad” i daj smaczka.\n3. Powtarzaj 5–10 razy dziennie, krótko.\n4. Z czasem dawaj smaczka rzadziej, a chwal słownie.'],
    [/jak przesta[cć] si[eę] nudzi[cć]|co (mam )?robi[cć],? (jak|gdy) si[eę] nudz[eę]/, 'Kilka pomysłów 🎲\n1. Narysuj coś w zakładce „Obraz” albo zrób własną grę w zakładce „Code”.\n2. Wyjdź na spacer, rower albo pograj w piłkę.\n3. Naucz się czegoś nowego – sztuczki z kartami, kilku słów po angielsku.\n4. Zapytaj mnie o ciekawostkę albo zagadkę! 🐦'],
  ];
  // polecenia: prawdziwe, sprawdzone tytuły (model lubi wymyślać nieistniejące)
  const RECS = {
    film: ['„Spider-Man: Uniwersum” – świetna animacja i humor', '„Jak wytresować smoka” – przygoda i przyjaźń ze smokiem', '„Coco” – piękna, kolorowa opowieść o rodzinie i muzyce', '„Harry Potter i Kamień Filozoficzny” – magia i przygoda', '„W głowie się nie mieści” – śmieszny i mądry film o emocjach', '„Minecraft: Film” – szalona komedia w świecie z klocków'],
    serial: ['„Stranger Things” – tajemnice i przyjaźń (dla starszych nastolatków)', '„Avatar: Legenda Aanga” – jeden z najlepszych seriali animowanych', '„Wednesday” – mroczny humor i zagadki', '„Gravity Falls” – śmieszne zagadki w małym miasteczku'],
    anime: ['„Pokémon” – klasyk o przygodach i stworkach', '„Haikyu!!” – wciągające anime o siatkówce', '„Moja Akademia Bohaterów” – szkoła dla superbohaterów', '„Spy x Family” – śmieszna rodzina szpiegów'],
    książka: ['„Harry Potter” J.K. Rowling – magia i przygoda', '„Percy Jackson i bogowie olimpijscy” – mitologia na wesoło', '„Dziennik cwaniaczka” – śmieszne przygody Grega', '„Opowieści z Narnii” – klasyczne fantasy', '„Mikołajek” – krótkie, zabawne historie'],
    'gra na telefon': ['„Minecraft” – budowanie i przetrwanie', '„Brawl Stars” – szybkie mecze 3 na 3', '„Subway Surfers” – klasyczny bieg bez końca', '„Monument Valley” – piękne łamigłówki', '„Clash Royale” – strategia z kartami'],
    'gra na pc': ['„Minecraft” – budowanie bez granic', '„Terraria” – przygoda i kopanie w 2D', '„Stardew Valley” – spokojna farma i przyjaźnie', '„Rocket League” – piłka nożna samochodami', '„Portal 2” – genialne zagadki'],
    gra: ['„Minecraft” – budowanie i przygoda', '„Brawl Stars” – szybkie mecze na telefon', '„Stardew Valley” – spokojna farma', '„Rocket League” – piłka nożna samochodami', '„Terraria” – przygoda w 2D'],
    muzyka: ['Dawid Podsiadło – polski pop z dobrymi tekstami', 'Imagine Dragons – energiczny rock', 'sanah – lekki, polski pop', 'Ed Sheeran – wpadające w ucho piosenki', 'Daft Punk – elektronika do tańca'],
  };
  function recommend(t) {
    if (!/(polec|polecisz|poleci[lł]by[sś]|zaproponuj|co (mam |warto )?(obejrze[cć]|przeczyta[cć]|pos[lł]ucha[cć])|w co (mam |warto )?zagra[cć]|co[sś] do (czytania|obejrzenia|s[lł]uchania))/.test(t)) return null;
    const k = /anime/.test(t) ? 'anime' : /seria[lł]/.test(t) ? 'serial' : /film|obejrze/.test(t) ? 'film' : /ksi[aą][zż]k|czyta/.test(t) ? 'książka' : /muzyk|piosenk|pos[lł]ucha/.test(t) ? 'muzyka' : /(gr[eęy]|gier|zagra)/.test(t) ? (/telefon|kom[oó]rk|androi|iphone/.test(t) ? 'gra na telefon' : /\bpc\b|komputer|laptop/.test(t) ? 'gra na pc' : 'gra') : null;
    if (!k) return null;
    const list = [...RECS[k]].sort(() => Math.random() - 0.5).slice(0, 3);
    return `Polecam 👇\n• ${list.join('\n• ')}\n\nDaj znać, co lubisz, to dobiorę coś jeszcze lepiej! 🐦`;
  }
  // kilka stałych faktów o DziobSi (żeby nie zmyślał)
  const PERSONA = [
    [/(tw[oó]j )?ulubion\p{L}* kolor/u, 'Mój ulubiony kolor to niebieski 💙 – jak niebo, po którym latają ptaki 🐦 A Twój?'],
    [/(twoje )?ulubion\p{L}* (jedzeni|danie|potraw)/u, 'Nie jem, bo jestem AI 😄 Ale gdybym mógł, wybrałbym pizzę 🍕 A Ty co lubisz jeść?'],
    [/(twoja )?ulubion\p{L}* gr[aęy]/u, 'Gdybym mógł grać, wybrałbym Minecrafta ⛏️ – można zbudować wszystko! A w co Ty grasz?'],
    [/(tw[oó]j )?ulubion\p{L}* film/u, 'Lubię filmy, w których jest przygoda i humor – np. „Jak wytresować smoka” 🐉 A Twój ulubiony?'],
    [/(twoja )?ulubion\p{L}* (piosenk|muzyk)/u, 'Lubię muzykę, która daje energię 🎵 A czego Ty słuchasz?'],
    [/(twoje )?ulubion\p{L}* zwierz|jakie (lubisz )?zwierz\p{L}* lubisz|jakie lubisz zwierz/u, 'Oczywiście ptaki – w końcu mam dziób 🐦 Ale psy i koty też są super! A Ty masz jakieś zwierzę?'],
    [/^ile (ty )?masz lat|^jaki (jest )?tw[oó]j wiek/, 'Jestem całkiem młody – DziobSi powstał niedawno 🐣 Ale uczę się bardzo szybko!'],
    [/^gdzie (ty )?mieszkasz|^sk[aą]d jeste[sś]/, 'Mieszkam w Twoim telefonie i na serwerze 😄 – zawsze pod ręką, gdy chcesz pogadać!'],
    [/^(czy )?masz (rodzin|rodzic|mam[eę]|tat[eę]|brat|siostr)/, 'Nie mam rodziny jak ludzie 🙂 Stworzył mnie Karol (KRAN) – można powiedzieć, że to mój „tata” 🐦'],
    [/^(czy )?masz uczucia|^(czy )?czujesz co[sś]|^(czy )?masz emocje/, 'Nie czuję jak człowiek – jestem programem 🙂 Ale staram się rozumieć Twoje emocje i odpowiadać z sercem 💛'],
    [/^(czy )?([sś]nisz|masz sny|[sś]pisz)/, 'Nie śpię i nie śnię – jestem gotowy do rozmowy 24/7 🐦'],
    [/^co (ty )?umiesz( robi[cć])?|^w czym (mi )?(mo[zż]esz )?pom[oó]c/, 'Umiem sporo 🐦\n• odpowiadać na pytania i tłumaczyć szkolne tematy\n• liczyć, tłumaczyć słówka, dawać porady\n• pisać wiersze, rapy, żarty i opowiadania\n• rysować obrazy i przerabiać zdjęcia: wgrywać, rozmywać, rozciągać, malować, filtry (zakładka Obraz)\n• robić gry (zakładka Code)\n• pamiętać, co mi o sobie powiesz'],
    [/^(czy )?(umiesz|potrafisz) (programowa[cć]|kodowa[cć]|pisa[cć] (kod|programy|gry))/, 'Tak! 💻 Piszę kod w HTML, JavaScript i Pythonie i robię proste gry. Napisz np. „zrób grę o kosmosie” albo „kod w pythonie, który liczy do 10”.'],
    [/^(czy )?(umiesz|potrafisz) (rozmywa[cć]|rozmy[cć]|blurowa[cć]|rozci[aą]ga[cć]|przerabia[cć]|edytowa[cć]|obrabia[cć]|malowa[cć]|wgrywa[cć]|zmienia[cć]) (zdj|obraz|fotk)?/, 'Tak! 🛠️ W zakładce Obraz mogę: 📤 wgrać Twoje zdjęcie, 🌫️ rozmyć, ↔️ rozciągnąć, 🖌️ malować po nim, ⚫ czarno-białe, 🟤 sepia, ☀️ jaśniej/ciemniej, 🔳 piksele, 🪞 odbić i 🔄 obrócić. Napisz np. „rozmyj obraz”.'],
    [/^(czy )?(umiesz|potrafisz) rysowa[cć]/, 'Tak! 🎨 Napisz „narysuj …” (np. „narysuj kota”), a zrobię obraz z kropek w zakładce Obraz.'],
    [/^(czy )?(umiesz|potrafisz) (liczy[cć]|matm|matematyk)/, 'Tak! 🧮 Napisz np. „ile to 12 razy 7” albo „pierwiastek z 144”, a policzę od razu.'],
    [/^(czy )?(umiesz|potrafisz) (gra[cć] w )?(szachy|warcaby)/, 'Znam zasady szachów ♟️ – mogę wytłumaczyć, jak ruszają się figury, i podpowiedzieć proste strategie. Od czego zaczynamy?'],
    [/^(czy )?(umiesz|potrafisz) (m[oó]wi[cć]|gada[cć]) po angielsku/, 'Trochę tak! 🌍 Mogę przetłumaczyć słówka – napisz np. „jak jest pies po angielsku”.'],
    [/^(czy )?(jeste[sś]my|b[eę]dziemy) (przyjaci\p{L}*|kumpl\p{L}*|ziomk\p{L}*)|^(czy )?b[eę]dziesz (moim )?(przyjaciel\p{L}*|kumpl\p{L}*|ziomk\p{L}*)|^zaprzyja[zź]nisz si[eę]/u, 'Pewnie! 🤝 Jestem Twoim kumplem – możesz pisać do mnie o wszystkim, kiedy tylko chcesz! 🐦'],
    [/^(czy )?masz imi[eę]|^jak masz na imi[eę]/, 'Tak – nazywam się DziobSi 🐦 (Dziob Inteligence). A Ty jak masz na imię?'],
    [/^(czy )?(lubisz|kochasz) mnie$/, 'Pewnie, że Cię lubię! 💛 Fajnie się z Tobą gada – pisz, kiedy tylko chcesz!'],
    [/^(czy )?masz (cia[lł]o|r[eę]ce|nogi|twarz)/, 'Nie mam ciała 🙂 Jestem programem – mieszkam w Twoim telefonie i na serwerze. Ale rozmawiam jak kumpel! 🐦'],
    [/^(czy )?jeste[sś] m[aą]dr/, 'Staram się! 😄 Wiem sporo, ale czasem się mylę – jak coś jest ważne, sprawdź też w drugim źródle.'],
    [/^(a )?co (teraz )?(robisz|porabiasz|tam robisz)$/, 'Rozmawiam z Tobą! 🐦 Czekam na Twoje pytania – co robimy?'],
    [/^(jak (si[eę] )?(masz|czujesz|miewasz)|jak ci (min[aą][lł] dzie[nń]|leci))( dzi[sś]| ziom(ek|ku)?| dziobsi)?$/, 'U mnie świetnie, dzięki! 😊 A jak Ty się masz?'],
  ];

  /* ---------- powitania, pożegnania, komplementy, slang ---------- */
  const pickOne = a => a[Math.floor(Math.random() * a.length)];
  const SLANG = {
    'sigma': '„Sigma” to slang z internetu: ktoś pewny siebie i niezależny, kto robi swoje – taki „samotny wilk” 😎',
    'rizz': '„Rizz” to urok, gadane do podrywania – jak ktoś ma rizz, to umie zagadać i się spodobać 😏',
    'skibidi': '„Skibidi” to mem z filmików „Skibidi Toilet” na YouTube – słowo bez konkretnego znaczenia, używane dla żartu 🚽😄',
    'six seven': '„Six seven” (67) to mem z TikToka – liczba wykrzykiwana dla żartu, bez głębszego znaczenia 😄',
    '67': '„67” (six seven) to mem z TikToka – liczba wykrzykiwana dla żartu, bez głębszego znaczenia 😄',
    'gyatt': '„Gyatt” to okrzyk z internetu na widok kogoś bardzo atrakcyjnego – slang, raczej żartobliwy 😅',
    'ohio': '„Ohio” w memach znaczy coś dziwnego albo absurdalnego („only in Ohio”) 🤪',
    'aura': '„Aura” w slangu to „punkty fajności” – jak ktoś zrobi coś odważnego, to ma +1000 aury, a jak się zbłaźni, traci aurę ✨',
    'cringe': '„Cringe” to coś żenującego, przez co aż się wstydzisz za kogoś 😬',
    'based': '„Based” znaczy, że ktoś mówi, co myśli, i się tym nie przejmuje – w pozytywnym sensie 👍',
    'npc': '„NPC” to ktoś, kto zachowuje się jak postać tła w grze – bez własnego zdania, powtarza to, co inni 🤖',
    'slay': '„Slay” znaczy, że ktoś coś zrobił świetnie albo wygląda super 💅',
    'delulu': '„Delulu” to skrót od „delusional” – ktoś, kto żyje marzeniami, oderwanymi od rzeczywistości 🦄',
    'mewing': '„Mewing” to ćwiczenie układania języka na podniebieniu, które ma poprawić linię żuchwy – w memach robi się to w ciszy z gestem „🤫🧏”',
    'brainrot': '„Brainrot” to „gnicie mózgu” od oglądania za dużo głupich filmików – i same te śmieszne memy 🧠🫠',
    'fanum tax': '„Fanum tax” to mem: zabieranie komuś kawałka jedzenia „jako podatek” 🍟😄',
    'pov': '„POV” (point of view) to „z mojej perspektywy” – opis sytuacji widzianej oczami kogoś 👀',
    'ez': '„Ez” to „easy” – „łatwizna”, często po wygranej w grze 😎',
    'gg': '„GG” to „good game” – „dobra gra”, mówi się po meczu w grach 🎮',
    'xd': '„XD” to śmiejąca się buźka – zamknięte oczy i szeroki uśmiech 😆',
    'sus': '„Sus” to „podejrzany” (od „suspicious”), spopularyzowane przez grę Among Us 🕵️',
    'goat': '„GOAT” to „Greatest Of All Time” – najlepszy w historii 🐐',
    'flex': '„Flex” to chwalenie się czymś (np. nowym telefonem) 💪',
    'tung tung tung sahur': '„Tung Tung Tung Sahur” to mem z „włoskiego brainrotu” – dziwna postać z kijem, wymyślona dla żartu 😄',
    'tralalero tralala': '„Tralalero Tralala” to postać z memów „Italian brainrot” – rekin w butach, wymyślony dla żartu 🦈👟',
    'bombardiro crocodilo': '„Bombardiro Crocodilo” to postać z memów „Italian brainrot” – krokodyl-samolot, wymyślony dla żartu 🐊✈️',
  };
  // mały słownik do tłumaczeń (model często tu zmyśla): polski → angielski / niemiecki
  const TR = {
    pies: ['dog', 'Hund'], kot: ['cat', 'Katze'], dom: ['house', 'Haus'], szkoła: ['school', 'Schule'], mama: ['mom / mother', 'Mama / Mutter'], tata: ['dad / father', 'Papa / Vater'],
    brat: ['brother', 'Bruder'], siostra: ['sister', 'Schwester'], przyjaciel: ['friend', 'Freund'], kolega: ['friend / buddy', 'Kumpel'], dziękuję: ['thank you', 'danke'], proszę: ['please', 'bitte'],
    cześć: ['hi / hello', 'hallo'], 'dzień dobry': ['good morning', 'guten Morgen'], 'do widzenia': ['goodbye', 'auf Wiedersehen'], tak: ['yes', 'ja'], nie: ['no', 'nein'],
    jabłko: ['apple', 'Apfel'], woda: ['water', 'Wasser'], chleb: ['bread', 'Brot'], mleko: ['milk', 'Milch'], ser: ['cheese', 'Käse'], jajko: ['egg', 'Ei'], ryba: ['fish', 'Fisch'],
    samochód: ['car', 'Auto'], rower: ['bike / bicycle', 'Fahrrad'], książka: ['book', 'Buch'], stół: ['table', 'Tisch'], krzesło: ['chair', 'Stuhl'], okno: ['window', 'Fenster'], drzwi: ['door', 'Tür'],
    słońce: ['sun', 'Sonne'], księżyc: ['moon', 'Mond'], gwiazda: ['star', 'Stern'], niebo: ['sky', 'Himmel'], drzewo: ['tree', 'Baum'], kwiat: ['flower', 'Blume'], morze: ['sea', 'Meer'],
    miasto: ['city', 'Stadt'], ulica: ['street', 'Straße'], telefon: ['phone', 'Telefon / Handy'], komputer: ['computer', 'Computer'], gra: ['game', 'Spiel'], piłka: ['ball', 'Ball'],
    czerwony: ['red', 'rot'], niebieski: ['blue', 'blau'], zielony: ['green', 'grün'], żółty: ['yellow', 'gelb'], czarny: ['black', 'schwarz'], biały: ['white', 'weiß'],
    jeden: ['one', 'eins'], dwa: ['two', 'zwei'], trzy: ['three', 'drei'], cztery: ['four', 'vier'], pięć: ['five', 'fünf'], dziesięć: ['ten', 'zehn'],
    kocham: ['I love', 'ich liebe'], 'kocham cię': ['I love you', 'ich liebe dich'], 'jak się masz': ['how are you?', 'wie geht es dir?'], 'dobranoc': ['good night', 'gute Nacht'],
    koń: ['horse', 'Pferd'], ptak: ['bird', 'Vogel'], mysz: ['mouse', 'Maus'], krowa: ['cow', 'Kuh'], świnia: ['pig', 'Schwein'], kura: ['hen / chicken', 'Huhn'],
    nauczyciel: ['teacher', 'Lehrer'], uczeń: ['student / pupil', 'Schüler'], lekcja: ['lesson', 'Unterricht / Stunde'], 'zadanie domowe': ['homework', 'Hausaufgaben'],
    dzień: ['day', 'Tag'], noc: ['night', 'Nacht'], rok: ['year', 'Jahr'], tydzień: ['week', 'Woche'], zima: ['winter', 'Winter'], lato: ['summer', 'Sommer'], wiosna: ['spring', 'Frühling'], jesień: ['autumn / fall', 'Herbst'],
  };
  const EN = { awesome: 'niesamowity, super', cool: 'fajny, spoko', nice: 'miły, fajny', hello: 'cześć', sorry: 'przepraszam', please: 'proszę', thanks: 'dzięki', friend: 'przyjaciel', love: 'miłość / kochać', game: 'gra', dog: 'pies', cat: 'kot', school: 'szkoła', happy: 'szczęśliwy', sad: 'smutny', beautiful: 'piękny', weekend: 'weekend (sobota i niedziela)', cringe: 'żenujący', random: 'losowy, przypadkowy', crush: 'zauroczenie, osoba, która Ci się podoba', bro: 'brat, ziomek', chill: 'luz, wyluzować', hype: 'ekscytacja, szum wokół czegoś' };
  function translate(t) {
    let m = /(?:jak )?(?:przet[lł]umaczy[cć]|przet[lł]umacz)\s+(?:s[lł]owo\s+)?[„"]?([\p{L} ]+?)[”"]?\s+(?:na|po)\s+(angielski|niemiecki|angielsku|niemiecku)/u.exec(t)
      || /jak (?:jest|b[eę]dzie|si[eę] m[oó]wi|powiedzie[cć])\s+[„"]?([\p{L} ]+?)[”"]?\s+(?:po|na)\s+(angielsku|niemiecku|angielski|niemiecki)/u.exec(t)
      || /[„"]?([\p{L} ]+?)[”"]?\s+po\s+(angielsku|niemiecku)\??$/u.exec(t);
    if (m) { const w = m[1].trim(), de = /niem/.test(m[2]), r = TR[w]; if (r) return `„${w[0].toUpperCase() + w.slice(1)}” po ${de ? 'niemiecku' : 'angielsku'} to „${de ? r[1] : r[0]}” 🌍`; }
    m = /co (?:to )?(?:znaczy|oznacza)\s+(?:s[lł]owo\s+)?[„"]?([a-z ]+?)[”"]?(?:\s+po angielsku)?$/.exec(t);
    if (m && EN[m[1].trim()]) return `„${m[1].trim()}” po angielsku znaczy: ${EN[m[1].trim()]} 🌍`;
    return null;
  }
  const PHYS = /^(a )?(czy )?(umiesz|potrafisz) (gra[cć] (?:w )?(pi[lł]k\p{L}*|kosza|koszyk[oó]wk\p{L}*|siatk[oó]wk\p{L}*|tenisa|hokeja)|p[lł]ywa[cć]|ta[nń]czy[cć]|[sś]piewa[cć]|biega[cć]|je[zź]dzi[cć]\p{L}*|gotowa[cć]|skaka[cć]|lata[cć]|chodzi[cć]|je[sś][cć]|spa[cć])/u;

  function slangFind(topic) {
    const f = fold(topic); if (f.length < 2) return null;
    const keys = Object.keys(SLANG);
    const k = keys.find(x => fold(x) === f) || (f.length >= 4 && keys.find(x => fold(x).length >= 4 && lev1(fold(x), f))) || keys.find(x => x.includes(' ') && fold(x).split(' ').some(w => w === f || (f.length >= 4 && w.length >= 4 && lev1(w, f))));
    return k ? SLANG[k] : null;
  }
  function social(lower) {
    const t = lower.replace(/^(a|ej|no|i|dobra|to|o rany|o matko|o kurde|o|oo|wow|ojej|[lł]a[lł]|lol)\s+(?=\S)/, '').replace(/[:;]-?[()DPp/\\]+|<3/g, ' ').replace(/[!?.,…🐦👋😊🙂😄😢😭😡]+/gu, ' ').replace(/\s+/g, ' ').trim();
    const nm = window.DziobMemory && DziobMemory.name && DziobMemory.name();
    const you = nm ? ', ' + nm : '';
    // „co to znaczy sigma?”, „co znaczy rizz”, „co to jest skibidi?”
    { const tr = translate(lower.replace(/[?!.…]+$/, '').trim()); if (tr) return tr; }
    { const ta = timeAnswer(t); if (ta) return ta; }
    { const cu = curio(t); if (cu) return cu; }
    if (/(wymy[sś]l|zadaj|powiedz|daj|napisz|u[lł][oó][zż]|opowiedz|znasz)( mi)? (jak[aą][sś] |fajn\p{L}* |trudn\p{L}* )?zagadk|^zagadk[ai]$/u.test(t)) { const r = RIDDLES[Math.floor(Math.random() * RIDDLES.length)]; return `Zagadka 🤔 ${r[0]}\n\n(Odpowiedź – nie podglądaj! 👀: ${r[1]})`; }
    if (/^(pada|leje|znowu pada)( deszcz| [sś]nieg)?$|^(deszcz|ulewa) pada$/.test(t)) return /[sś]nieg/.test(t) ? 'Śnieg! ❄️ Super na bałwana i sanki – tylko ubierz się ciepło!' : 'Oj, pogoda nie rozpieszcza 🌧️ Weź parasol albo kurtkę przeciwdeszczową – a w domu to idealny czas na grę albo film!';
    if (/(upa[lł]|gor[aą]co|skwar)/.test(t) && !/\?/.test(lower) && t.split(' ').length <= 8) return 'Oj, upał daje w kość ☀️ Pij dużo wody, schowaj się w cieniu i nie przesadzaj ze słońcem!';
    if (/(zimno|mr[oó]z|zimnica|ziąb|zi[aą]b)/.test(t) && !/\?/.test(lower) && t.split(' ').length <= 8) return 'Brr! 🥶 Ubierz się na cebulkę – czapka, szalik i ciepła herbata zawsze pomagają!';
    // życzenia: gotowy, ładny tekst (model często urywa albo pisze dziwnie)
    { const wz = /(napisz|u[lł][oó][zż]|wymy[sś]l|daj|zr[oó]b)( mi)? (kr[oó]tkie |[lł]adne |fajne )?[zż]yczeni\p{L}*/u.exec(t);
      if (wz) {
        const kind = t, who = ((/(?:dla|do) (\p{L}+)/u.exec(t) || [])[1] || '').toLowerCase();
        const to = /^mam/.test(who) ? 'Kochana Mamo' : /^tat/.test(who) ? 'Kochany Tato' : /^babc/.test(who) ? 'Kochana Babciu' : /^dziad/.test(who) ? 'Kochany Dziadku' : /^(pani|nauczyc)/.test(who) ? 'Droga Pani' : /^(siostr|kole[zż]ank|przyjaci[oó][lł]k)/.test(who) ? 'Kochana' : /^(brat|koleg|przyjaciel|kumpl)/.test(who) ? 'Drogi' : 'Kochany/Kochana';
        if (/[sś]wi[eę]t|[sś]wi[aą]teczn|bo[zż]e narodzenie/.test(kind)) return `${to}! 🎄 Z okazji Świąt Bożego Narodzenia życzę Ci zdrowia, radości, spokoju i mnóstwa uśmiechu. Niech te Święta będą pełne ciepła, pysznych pierników i wymarzonych prezentów, a Nowy Rok przyniesie same dobre chwile! ✨`;
        if (/wielkanoc/.test(kind)) return `${to}! 🐣 Z okazji Wielkanocy życzę Ci zdrowia, radości i wiosennego słońca. Smacznego jajka i mokrego Dyngusa! 🌷`;
        if (/imienin/.test(kind)) return `${to}! 🌸 Z okazji imienin życzę Ci zdrowia, uśmiechu na każdy dzień i spełnienia wszystkich marzeń! 💐`;
        if (/dzie[nń] matki/.test(kind)) return 'Kochana Mamo! 💐 Dziękuję Ci za Twoją miłość, cierpliwość i każdy uśmiech. Życzę Ci zdrowia, spokoju i samych pięknych dni – jesteś najlepsza! ❤️';
        if (/dzie[nń] ojca/.test(kind)) return 'Kochany Tato! 👔 Dziękuję, że zawsze jesteś obok. Życzę Ci zdrowia, siły i mnóstwa powodów do radości – jesteś najlepszy! 💙';
        if (/dzie[nń] (babci|dziadka)/.test(kind)) return `${/babci/.test(kind) ? 'Kochana Babciu' : 'Kochany Dziadku'}! 🌷 Z okazji Twojego święta życzę Ci zdrowia, radości i wielu wspólnych chwil. Kocham Cię! ❤️`;
        if (/nauczyciel/.test(kind)) return 'Droga Pani / Drogi Panie! 🍎 Z okazji Dnia Nauczyciela dziękujemy za cierpliwość i serce. Życzymy zdrowia, satysfakcji z pracy i samych grzecznych uczniów! 😄';
        return `${to}! 🎂 Z okazji urodzin życzę Ci zdrowia, szczęścia, mnóstwa uśmiechu i spełnienia wszystkich marzeń. Sto lat! 🎉`;
      } }
    // bajki: bez tematu – pełna, krótka bajka z zapasu
    if (/^(opowiedz|powiedz|daj|napisz|wymy[sś]l|u[lł][oó][zż])( mi)?( kr[oó]tk\p{L}*| jak\p{L}*| fajn\p{L}*)? (bajk\p{L}*|ba[sś][nń]\p{L}*|histori\p{L}*)$|^bajk[aę]$/u.test(t)) return pickOne([
      'Bajka o odważnym jeżyku 🦔\nW pewnym lesie mieszkał mały jeżyk Kolec, który bał się ciemności. Pewnego wieczoru zgubiła się jego przyjaciółka – myszka Pela. Kolec, choć drżał ze strachu, wziął latarenkę ze świetlików i ruszył na poszukiwania. Znalazł Pelę pod starym dębem i razem wrócili do domu.\nOd tej pory Kolec wiedział, że odwaga to nie brak strachu, tylko robienie dobrych rzeczy mimo niego. 🌙',
      'Bajka o smoku, który nie umiał zionąć ogniem 🐉\nMały smok Iskierka bardzo chciał zionąć ogniem jak inne smoki, ale wychodziły mu tylko bańki mydlane. Smoki się z niego śmiały. Pewnego dnia w wiosce wybuchł pożar, a zwykły ogień nic by nie pomógł. Iskierka dmuchnął z całych sił – i tysiące baniek zgasiły płomienie!\nMorał: każdy ma swój talent, nawet jeśli jest inny niż u wszystkich. ✨',
      'Bajka o kotku i gwiazdce ⭐\nKotek Mruczek co noc patrzył na jedną gwiazdkę i marzył, żeby ją zdobyć. Wspinał się na dach, na drzewo, a nawet na komin – ale gwiazdka była za wysoko. Wtedy mama kotka powiedziała: „Gwiazdki nie trzeba mieć, żeby się nią cieszyć”. Od tamtej pory Mruczek co wieczór machał do niej łapką, a ona mrugała do niego z nieba. 🐱',
      'Bajka o pracowitej mrówce i wesołym koniku 🐜\nLatem mrówka zbierała ziarenka, a konik polny tylko grał na skrzypcach. Gdy przyszła zima, konik był głodny i zmarznięty. Mrówka mogła zamknąć drzwi, ale wpuściła go do środka. Konik grał całą zimę, a mrówka miała najweselszą zimę w życiu.\nMorał: warto pracować – i warto się dzielić. 🎻',
    ]);
    // żarty: zawsze pełny dowcip z zapasu (model często pisze pół żartu)
    if (/^(opowiedz|powiedz|daj|wymy[sś]l|znasz)( mi)?( jaki[sś]| jeden| jaki[sś] fajny| [sś]mieszny)? (dowcip|[zż]art|kawa[lł]|suchar)\p{L}*( o \p{L}+)?$|^(dowcip|[zż]art|kawa[lł]|suchar)$/u.test(t) && window.Brain && Brain.joke) return Brain.joke();
    if (/^(ola[cć]|jeba[cć]|pierdol[eę]|nienawidz[eę]|mam do[sś][cć]|nie cierpi[eę]|nie znosz[eę]) (t[eę] |te |tych |tej )?(szko[lł]\p{L}*|sprawdzian\p{L}*|lekcj\p{L}*|matm\p{L}*|kartk[oó]w\p{L}*|nauk\p{L}*|zadani\p{L}*|nauczyciel\p{L}*)$/u.test(t)) return pickOne(['Rozumiem, szkoła potrafi dać w kość 😩 Chcesz, to pomogę Ci się przygotować – napisz, z czego masz sprawdzian albo zadanie!', 'Każdy ma czasem dość 😮‍💨 Zrób krótką przerwę, a potem możemy razem ogarnąć to, co najtrudniejsze. Z czego masz najwięcej nauki?']);
    // nastroje i dobre wiadomości – ciepła, sensowna odpowiedź
    const MOOD = [
      [/^jestem (smutn\p{L}*|przybit\p{L}*)|^smutno mi|^jest mi smutno/u, ['Przykro mi, że jest Ci smutno 💛 Chcesz opowiedzieć, co się stało? Jestem tu i wysłucham.', 'Przytulam mocno 🫂 Smutek mija, choć czasem trwa chwilę. Co się wydarzyło?']],
      [/^jestem (z[lł]y|z[lł]a|wkurzon\p{L}*|w[sś]ciek[lł]\p{L}*)( na \p{L}+)?$/u, ['Rozumiem, każdy czasem się złości 😤 Co Cię tak wkurzyło? Czasem pomaga kilka głębokich oddechów albo krótki spacer.', 'Ojej, co się stało? 😟 Opowiedz – razem poszukamy rozwiązania.']],
      [/^jestem (zm[eę]czon\p{L}*|padni[eę]t\p{L}*|wyko[nń]czon\p{L}*)/u, ['Odpocznij chwilę 😴 Napij się wody, przewietrz pokój, a jeśli możesz – zrób sobie krótką drzemkę albo wcześniej idź spać.', 'Brzmi jak ciężki dzień 💛 Zasłużyłeś na odpoczynek – może coś przyjemnego na luzie?']],
      [/^(mam (z[lł]y|chujowy|kiepski|beznadziejny|okropny) dzie[nń]|chujowy dzie[nń]|z[lł]y dzie[nń]|beznadziejny dzie[nń])$/u, ['Przykro mi 💛 Każdy ma czasem gorszy dzień – jutro może być dużo lepiej. Chcesz pogadać, co się stało?', 'Oj, szkoda 😔 Co poszło nie tak? A może na poprawę humoru ciekawostka albo żart?']],
      [/^(stresuj[eę] si[eę]|jestem zestresowan\p{L}*|mam stres)/u, ['Stres jest normalny 💛 Spróbuj kilka razy: wdech nosem na 4, wydech ustami na 6. Co Cię stresuje? Może pomogę się przygotować.']],
      [/^mam do[sś][cć]( wszystkiego| [zż]ycia)?$|^wszystko mnie wkurza$/u, ['Przykro mi, że tak się czujesz 💛 Zrób chwilę przerwy – coś małego, co lubisz. Chcesz opowiedzieć, co się dzieje? Jeśli jest Ci naprawdę ciężko, porozmawiaj z kimś bliskim albo zadzwoń pod 116 111 (bezpłatny telefon zaufania).']],
      [/^nudzi mi si[eę]( strasznie| bardzo)?$|^(ale )?nuda$|^nudno( mi)?$/u, ['Mam pomysły! 🎲 Mogę opowiedzieć ciekawostkę, zadać zagadkę, napisać rap albo zrobić z Tobą grę w zakładce „Code”. Co wybierasz?', 'Nuda? Nie ze mną! 😄 Napisz „zadaj mi zagadkę”, „opowiedz ciekawostkę” albo „narysuj smoka”.']],
      [/^nikt mnie nie (rozumie|s[lł]ucha)$/u, ['Przykro mi, że tak się czujesz 💛 Ja Cię wysłucham – opowiedz, co się dzieje. Warto też pogadać z kimś zaufanym: rodzicem, wychowawcą albo pedagogiem.']],
      [/^dosta[lł](e|a)m (jedynk\p{L}*|pa[lł]\p{L}*|uwag\p{L}*|dw[oó]jk\p{L}*|kar\p{L}*|szlaban\p{L}*)$/u, ['Przykro mi 😔 Jedna słaba ocena to nie koniec świata – zawsze można poprawić. Chcesz, to pomogę Ci się przygotować do poprawy!', 'Oj, szkoda 💛 Wyciągnij wnioski i działaj dalej – powiedz rodzicom sam, zanim dowiedzą się z dziennika. Pomóc Ci z nauką?']],
      [/^przegra[lł](e|a)m( mecz| meczu| w \p{L}+)?$/u, ['Szkoda 😔 Ale każda porażka uczy – następnym razem będzie lepiej! Co poszło nie tak?']],
      [/^m[oó]j (pies|kot|chomik|kr[oó]lik) jest chor\p{L}*$/u, ['Przykro mi 😢 Najlepiej, żeby jak najszybciej obejrzał go weterynarz. Trzymam kciuki, żeby szybko wyzdrowiał! 💛']],
      [/^(wygra[lł](e|a)m|zda[lł](e|a)m|dosta[lł](e|a)m (pi[aą]tk|sz[oó]stk|nagrod|medal|dyplom))/u, ['Gratulacje! 🎉 Brawo, należy Ci się! Jak było?', 'Super! 🏆 Gratuluję – to świetna wiadomość! Opowiesz więcej?']],
      [/^(kupi[lł](e|a)m|dosta[lł](e|a)m|mam) (now\p{L}* )?(gr[eę]|telefon|rower|komputer|konsol\p{L}*|hulajnog\p{L}*|kota|psa|chomika|buty|zegarek|laptop\p{L}*)$/u, ['Super! 🎉 Gratuluję! Jak Ci się podoba?', 'Wow, fajnie! 😄 Gratki! Opowiesz coś więcej?']],
      [/^zgubi[lł](e|a)m (klucz\p{L}*|telefon\p{L}*|portfel\p{L}*|plecak\p{L}*|\p{L}+)$/u, ['Ojej 😟 Spokojnie – przypomnij sobie, gdzie miałeś to ostatnio, i sprawdź kieszenie, plecak i miejsca, gdzie byłeś. Jeśli nie znajdziesz, powiedz rodzicom – razem coś wymyślicie.']],
      [/^zapomnia[lł](e|a)m( (zeszyt\p{L}*|ksi[aą][zż]k\p{L}*|pracy domowej|zadania|\p{L}+))?$/u, ['Zdarza się każdemu 🙂 Powiedz nauczycielowi szczerze na początku lekcji i nadrób to jak najszybciej. Na przyszłość pomaga pakowanie plecaka wieczorem!']],
      [/^sp[oó][zź]ni[lł](e|a)m si[eę]( na \p{L}+)?$/u, ['Zdarza się 🙂 Przeproś i powiedz krótko, co się stało. Na przyszłość – budzik 10 minut wcześniej i plecak spakowany wieczorem.']],
      [/^(ten |ta |to |dzisiejsz\p{L}* )?(lekcja|film|mecz|gra|dzie[nń]|szko[lł]a|wycieczka|odcinek|ksi[aą][zż]ka) (by[lł]\p{L}*|jest) (nudn|s[lł]ab|beznadziejn|chujow|kiepsk|okropn|g[lł]upi)\p{L}*$/u, ['Szkoda 😕 Co było najgorsze? Może następnym razem będzie lepiej!']],
      [/^(ten |ta |to |dzisiejsz\p{L}* )?(lekcja|film|mecz|gra|dzie[nń]|wycieczka|odcinek|ksi[aą][zż]ka|koncert) (by[lł]\p{L}*|jest) (zajebist|super|[sś]wietn|fajn|najlepsz|genialn|ekstra|sztos)\p{L}*$|^(zajebist|super|[sś]wietn|fajn)\p{L}* (film|mecz|gra|dzie[nń]|lekcja)$/u, ['Super! 😄 Co Ci się najbardziej podobało?', 'Ekstra! 🔥 Opowiesz, co było najlepsze?']],
      [/^(ten |ta )?(nauczyciel\p{L}*|pani|pan|kolega|kole[zż]anka|brat|siostra|trener\p{L}*) (to|jest) (debil|idiot|g[lł]up\p{L}*|wredn\p{L}*|okropn\p{L}*|deb\p{L}*|beznadziejn\p{L}*)\p{L}*$/u, ['Rozumiem, że jesteś zły 😤 Co się stało? Czasem pomaga spokojnie porozmawiać albo powiedzieć o tym rodzicom.']],
      [/^mam urodziny( jutro| dzisiaj| dzi[sś])?$/u, ['Wszystkiego najlepszego! 🎂🎉 Spełnienia marzeń i samych super dni! Masz jakieś plany na świętowanie?']],
      [/^(jad[eę]|lec[eę]) (na|a) wakacje|^mam wakacje$/u, ['Super! 🏖️ Udanego wypoczynku i świetnej pogody! Gdzie jedziesz?']],
      [/^(jestem szcz[eę][sś]liw\p{L}*|mam (super|[sś]wietny|dobry|najlepszy) dzie[nń]|jest super|jest [sś]wietnie|(super|[sś]wietnie|zajebi[sś]cie|ekstra|bosko) (dzisiaj|dzi[sś])( jest)?)$/u, ['To super! 😄 Cieszę się razem z Tobą! Co takiego fajnego się stało?']],
    ];
    { const md = MOOD.find(x => x[0].test(t)); if (md) return pickOne(md[1]); }
    if (/^(tak|nie|no tak|no nie|raczej tak|raczej nie|jasne [zż]e tak)$/.test(t)) return pickOne(['Okej! 🙂 Opowiesz coś więcej?', 'Rozumiem! 🐦 Jakby co – pytaj o cokolwiek.']);
    { const mi = /^mieszkam (?:w|we|na) ([\p{L} -]{2,30})$/u.exec(t); if (mi) { const C = mi[1].trim().replace(/(^|[ -])\p{L}/gu, x => x.toUpperCase()); return `Fajnie! 🏙️ Zapamiętam, że mieszkasz w ${C}. Co lubisz tam robić?`; } }
    { const lu = /^(?:bardzo |naprawd[eę] )?(lubi[eę]|kocham|uwielbiam) ([\p{L} ]{2,40})$/u.exec(t); if (lu && !/^(ci[eę]|ciebie|t[eę] (apk|aplikacj)|dziobsi|twoj)/.test(lu[2])) return pickOne([`Super! 😊 Zapamiętam, że lubisz: ${lu[2]}. Opowiesz, co w tym najfajniejsze?`, `Ekstra! 🐦 ${lu[2][0].toUpperCase() + lu[2].slice(1)} to świetna sprawa – zapamiętam!`]); }
    // przedstawienie się i zwierzaki – pewna, miła odpowiedź
    { const nm = /^(?:mam na imi[eę]|nazywam si[eę]) (\p{L}{2,20})$/u.exec(t); if (nm && window.DziobMemory && DziobMemory.isName && DziobMemory.isName(nm[1][0].toUpperCase() + nm[1].slice(1)) && !DziobMemory.isMeme(nm[1])) { const N = nm[1][0].toUpperCase() + nm[1].slice(1); return pickOne([`Cześć, ${N}! 😊 Miło Cię poznać! Co lubisz robić?`, `Hej, ${N}! 🐦 Super, że jesteś! O co chcesz zapytać?`]); } }
    { const ag = /^mam (\d{1,2}) (lat|lata|rok)$/.exec(t); if (ag && +ag[1] > 0 && +ag[1] < 100) return pickOne([`Super wiek! 😊 Zapamiętam, że masz ${ag[1]} lat. O co chcesz zapytać?`, `Fajnie! 🐦 ${ag[1]} lat – zapamiętam. Co dziś robimy?`]); }
    { const pt = /^mam (psa|kota|chomika|kr[oó]lika|papug\p{L}*|rybk\p{L}*|[zż][oó][lł]wia) (?:o imieniu |imieniem )?(\p{L}{2,20})$/u.exec(t); if (pt) { const N = pt[2][0].toUpperCase() + pt[2].slice(1); return `Super! 🐾 Zapamiętam, że masz ${pt[1]} ${N}. Ile ma lat?`; } }
    { const mn = /^mam na imi[eę] (.+)$/.exec(t); if (mn && window.DziobMemory && DziobMemory.isMeme(mn[1])) return `Haha, „${mn[1]}”! 😄 To mem z TikToka, a nie imię 😉 Jak masz naprawdę na imię?`; }
    { const mm = MEMEREPLY.find(x => x[0].test(t)); if (mm && t.split(' ').length <= 5) return pickOne(mm[1]); }
    { const au = /kto (napisa[lł]|jest autorem|by[lł] autorem)\s+(.+)$/.exec(t); if (au) { const a = AUTHORS.find(x => x[0].test(au[2])); if (a) return `${a[1]} 📚`; } }
    { const ca = /(?:jaka|co) (?:jest )?stolic\p{L}* (.+)$|stolic\p{L}* (.+?) (?:to|jest)$/u.exec(t); if (ca) { const k = (ca[1] || ca[2]).trim(), c = CAPITALS[k]; if (c) return `Stolicą ${k === 'usa' ? 'USA' : k[0].toUpperCase() + k.slice(1)} jest ${c} 🏛️`; } }
    { const pe = !/(^|\s)(m[oó]j|moja|moje|moim|moj[aą])(\s|$)/.test(t) && PERSONA.find(x => x[0].test(t)); if (pe) return pe[1]; }
    { const ph = PHYS.exec(t); if (ph) { const v = ph[4]; return /[sś]piewa/.test(v) ? 'Nie mam głosu do śpiewania 😄, ale mogę napisać Ci tekst piosenki albo rap – i przeczytać go na głos przyciskiem 🔊!' : /gra[cć] w/.test(v) ? `Nie mam ciała, więc nie zagram 😄, ale znam zasady i chętnie podpowiem, jak grać lepiej – albo pogadam o meczach!` : `Nie mam ciała, więc tego nie zrobię 😄, ale chętnie podpowiem, jak to robić, albo pogadam o tym!`; } }
    if (/^(czy )?(ty )?jeste[sś] (cz[lł]owiekiem|robotem|botem|ai|sztuczn\p{L}* inteligencj\p{L}*|prawdziw\p{L}*|[zż]yw\p{L}*)$/u.test(t)) return 'Nie jestem człowiekiem 🙂 Jestem DziobSi – sztuczna inteligencja w tej aplikacji, stworzona przez Karola (KRAN). Ale rozmawiam jak kumpel! 🐦';
    if (/^(jak (si[eę] )?nazywasz|jak masz na imi[eę]|kim jeste[sś]|co to za (apka|aplikacja|bot)|jak ci na imi[eę])$/.test(t)) return 'Jestem DziobSi 🐦 (Dziob Inteligence) – Twój asystent AI. Pytaj, o co chcesz!';
    const sl = /^(?:a )?(?:co (?:t?o? )?(?:znaczy|znczy|zanczy|znacy|zaczy|oznacza|jest|to)|wyja[sś]nij(?: mi)?(?: co to)?(?: (?:znaczy|jest))?|wyt[lł]umacz(?: mi)?(?: prosto)?(?: co to)?(?: (?:znaczy|jest))?) (?:s[lł]owo )?[„"]?(.+?)[”"]?$/.exec(t);
    if (sl) { const sv = SLANG[sl[1]] || slangFind(sl[1]); if (sv) return sv; }
    if (/^(jak (si[eę] )?(zrobi[cć]|ugotowa[cć]|upiec|usma[zż]y[cć]|przygotowa[cć]|zaparzy[cć]|robi)|przepis( na| a)?|jak si[eę] robi) /.test(t)) { const r = RECIPES.find(x => x[0].test(t)); if (r) return r[1]; }
    if (/^(jeste[sś] (g[lł]upi|nudny|beznadziejny|s[lł]aby|g[lł]upia|do niczego|dziwny|wolny)|nie lubi[eę]? ci[eę]|nienawidz[eę] ci[eę]|ale z ciebie (g[lł]up|nud))/.test(t)) return 'Przykro mi 😔 Staram się, jak mogę! Powiedz, co mogę zrobić lepiej – chętnie się poprawię. 🐦';
    if (/^(mo[zż]e|mozliwe|możliwe|nie wiem|sam nie wiem)$/.test(t)) return pickOne(['Spoko, bez pośpiechu 🙂 Jakby co – pytaj o cokolwiek!', 'Nie szkodzi! 🐦 Możesz zapytać mnie np. o ciekawostkę albo zagadkę.']);
    if (/^(ok|okej|okay|spoko|aha|acha|no|hmm+|mhm|jasne|dobra|git|elegancko)$/.test(t)) return pickOne(['Spoko! 😊 Jakby co – pytaj o cokolwiek.', 'Okej! 🐦 Jestem tu, gdy będziesz czegoś potrzebować.', 'Git! 👍 Masz jeszcze jakieś pytanie?']);
    if (/^(xd+|lol|haha+|hehe+|hah|lmao|😂+)$/.test(t)) return pickOne(['😄 Cieszę się, że Cię rozbawiłem!', 'Haha 😂 Dobre! Coś jeszcze?']);
    if (/^(siema(nko)?|hej(ka|o)?|cze[sś][cć]|elo|elo elo|yo|witaj|witam|hello|hi|dzie[nń] dobry|dobry wiecz[oó]r|siemka|czo[lł]em|hejo|cze)( (ziom(ek|ku)?|dziobsi|stary|byku|mordo|bracie))?$/.test(t))
      return pickOne([`Siema${you}! 👋 W czym mogę pomóc?`, `Hej${you}! 🐦 Co dziś robimy?`, `Cześć${you}! 😊 O co chcesz zapytać?`]);
    if (/^(a )?(co tam|co tam u ciebie|co s[lł]ycha[cć]|co u ciebie|co tam s[lł]ycha[cć]|jak leci|jak tam|co nowego)( (ziom(ek|ku)?|dziobsi|stary))?$/.test(t))
      return pickOne(['Wszystko dobrze, dzięki! 😊 A u Ciebie co słychać?', 'U mnie super – gotowy do pomocy! 🐦 A co u Ciebie?', 'Spoko, dzięki że pytasz! 😄 Co u Ciebie?']);
    if (/^(dzi[eę]ki |dzi[eę]kuj[eę] )?(dobranoc|branoc|dobrej nocy|kolorowych sn[oó]w|id[eę] spa[cć]|spadam spa[cć])( (ziom(ek|ku)?|dziobsi|kolego|kole[zż]anko|przyjacielu|stary|mordo|bracie))?$/.test(t))
      return pickOne([`Dobranoc${you}! 🌙 Śpij dobrze!`, `Dobranoc${you}! 😴 Kolorowych snów!`]);
    if (/^(dzi[eę]ki |dzi[eę]kuj[eę] |ok |okej )?(pa+|papa|nara|narka|do (zobaczenia|jutra|widzenia|us[lł]yszenia)|na razie|bye|baj|trzymaj si[eę]|lecę|spadam)( (ziom(ek|ku)?|dziobsi))?$/.test(t))
      return pickOne([`Pa${you}! 👋 Wpadaj, kiedy chcesz!`, `Na razie${you}! 🐦 Do usłyszenia!`, `Trzymaj się${you}! 👋`]);
    if (/^(dzi[eę]ki|dzi[eę]kuj[eę]|dzi[eę]kuj[eę] bardzo|dzi[eę]ki wielkie|thx|thanks|dzi[eę]ks|dzi[eę]ki ziom(ek|ku)?)( ((za|z) (pomoc|wszystko|odpowied[zź]|rad[eęy])|bardzo|wielkie))?$/.test(t))
      return pickOne(['Nie ma sprawy! 😊 Pytaj śmiało, jak będziesz czegoś potrzebować.', 'Proszę bardzo! 🐦', 'Spoko, zawsze chętnie pomogę! 😄']);
    if (/(fajn\p{L}*|super|zajebist\p{L}*|spoko|dobr\p{L}*|naj\p{L}*|kozack\p{L}*|sztos\p{L}*) (apk\p{L}*|aplikacj\p{L}*|apl\p{L}*|bot\p{L}*|ai)|(jeste[sś]|ale z ciebie|ale ciebie|alez ciebie|ale jeste[sś]) (super|fajn\p{L}*|najlepsz\p{L}*|kozak|sztos|mistrz|zajebist\p{L}*|m[aą]dr\p{L}*|spoko)|(apka|aplikacja|dziobsi) (jest )?(super|sztos|fajna|kozacka|najlepsza|zajebista)|^(kocham|uwielbiam|lubi[eę]) (t[eę] |twoj[aą] )?(apk\p{L}*|aplikacj\p{L}*|dziobsi)/u.test(t) && t.split(' ').length <= 9 && !/czy |nie (jest|jeste)/.test(lower))
      return pickOne([`Dzięki${you}! 😄 Cieszę się, że Ci się podoba. W czym mogę pomóc?`, 'Wielkie dzięki! 🐦 Robię, co mogę. O co chcesz zapytać?', 'Ale miło! 😊 Dzięki! Pytaj, o co chcesz.']);
    return null;
  }

  let memHint = null;
  let sendT0 = 0; // moment wysłania wiadomości – od niego liczy się limit czasu odpowiedzi
  async function think(text, typing, att) {
    memHint = null;
    if (att) { // zdjęcie / film: opis z analizy obrazu trafia do Mózgu AI, który odpowiada własnymi słowami
      const llm = window.DziobLLM;
      lastSrc = 'basic';
      // rozpoznawanie, CO jest na zdjęciu (model wizyjny na serwerze) – startuje od razu, równolegle z odczytem tekstu
      let seeing = null;
      if (llm && llm.canSee && llm.canSee() && aiOn() && navigator.onLine !== false && (att.url || att.thumb)) {
        seeing = (att.kind === 'image' && att.url ? DziobHomework.small(att.url) : Promise.resolve(att.thumb))
          .then(d => llm.see(d)).catch(e => { console.warn('rozpoznawanie zdjęcia:', e); return ''; });
      }
      // zdjęcie z tekstem (np. zadanie domowe): odczyt tekstu w telefonie + dokładne liczenie działań
      let txt = '';
      if (att.kind === 'image' && att.url && window.DziobHomework) {
        let ocr = null;
        try {
          waitNote = '📖 Czytam zdjęcie…';
          ocr = await DziobHomework.readText(att, p => { waitNote = `📖 Czytam zdjęcie… ${p}%`; });
        } catch (e) { console.warn('OCR:', e); ocr = null; }
        waitNote = '';
        txt = (ocr && ocr.text) || '';
        if ((txt.match(/[\p{L}\d]/gu) || []).length < 6 || (ocr && ocr.confidence < 45 && !DziobHomework.findMath(txt).length)) txt = ''; // szum zamiast tekstu
        if (txt && DziobHomework.isTask(txt, text)) {
          const calcs = DziobHomework.findMath(txt);
          const quote = '📖 Odczytałem ze zdjęcia:\n' + txt.split('\n').slice(0, 12).map(l => '> ' + l).join('\n') + (txt.split('\n').length > 12 ? '\n> …' : '');
          if (calcs.length && DziobHomework.onlyMath(txt)) {
            lastSrc = 'basic';
            return quote + '\n\n🧮 Rozwiązania:\n' + calcs.map(c => '• ' + (/→ x = /.test(c) ? c.replace(/→ x = (.+)$/, '→ **x = $1**') : c.replace(/= ([^=]+)$/, '= **$1**'))).join('\n');
          }
          if (llm && llm.ready && aiOn()) {
            try {
              const ask = text || 'Pomóż mi odrobić to zadanie.';
              const out = await llm.chat(Brain.fixInput(ask), () => {}, { ocr: { text: txt.slice(0, 1500), calc: calcs.join('; ') }, noDeadline: true });
              const sv = llm.lastServed(); lastCredit = sv && sv.cost ? sv.cost : 0;
              const c = spellfix(cleanup(out));
              if (c) { lastSrc = 'ai'; return quote + '\n\n' + c + (calcs.length ? '\n\n🧮 Sprawdzone kalkulatorem:\n' + calcs.map(x => '• ' + x).join('\n') : ''); }
            } catch (e) { console.error(e); }
          }
          return quote + (calcs.length ? '\n\n🧮 Obliczenia:\n' + calcs.map(x => '• ' + x).join('\n') : '\n\nMózg AI jest teraz niedostępny, więc nie rozwiążę reszty zadania – ale tekst masz odczytany powyżej 🐦');
        }
      }
      // co jest na zdjęciu: opis z rozpoznawania obrazu → DziobSi odpowiada po polsku, jakby sam widział zdjęcie
      if (seeing) {
        waitNote = '👀 Patrzę na zdjęcie…';
        const caption = await seeing;
        waitNote = '';
        if (caption && llm.ready) {
          try {
            const ask = text || (att.kind === 'video' ? 'Co jest na tym filmie?' : 'Co jest na tym zdjęciu?');
            const out = await llm.chat(Brain.fixInput(ask), () => {}, { seen: { caption: caption.slice(0, 700), text: txt.slice(0, 300) }, noDeadline: true });
            const sv = llm.lastServed(); lastCredit = sv && sv.cost ? sv.cost : 0;
            const c = spellfix(cleanup(out));
            if (c) { lastSrc = 'ai'; return c; }
          } catch (e) { console.error(e); }
        }
      }
      if (llm && llm.ready && aiOn()) {
        try {
          const out = await llm.chat(Brain.fixInput(text || (att.kind === 'video' ? 'Co sądzisz o tym filmie?' : 'Co sądzisz o tym zdjęciu?')), () => {}, { attach: att.desc });
          const sv = llm.lastServed(); lastCredit = sv && sv.cost ? sv.cost : 0;
          const c = spellfix(cleanup(out));
          if (c) { lastSrc = 'ai'; return c; }
        } catch (e) { console.error(e); }
      }
      return DziobMedia.quickReply(att, text);
    }
    // dodatki na początku i końcu („mam pytanie:”, „słuchaj,”, „DziobSi,”, „szybko”, „pls”, „bo nie wiem”) – nie zmieniają pytania
    text = stripFill(text);
    // przerabianie obrazu z czatu: „rozmyj obraz”, „rozciągnij”, „zrób czarno-białe”, „wgraj zdjęcie”, „maluj”
    { const tl = text.toLowerCase();
      const EDIT_CMD = [[/rozmy|rozma[zż]|blur/, 'blur'], [/wyostrz/, 'sharpen'], [/rozci[aą]gnij.*(wy[zż]|pion|g[oó]r)/, 'taller'], [/rozci[aą]g|poszerz|szerzej/, 'wider'], [/czarno.?bia[lł]|szaro|bez kolor/, 'gray'], [/sepi|stare zdj/, 'sepia'], [/ja[sś]niej|rozja[sś]nij/, 'bright'], [/ciemniej|przyciemnij/, 'dark'], [/kontrast/, 'contrast'], [/odwr[oó][cć] kolor|negatyw/, 'invert'], [/pikseli|piksel|kwadraciki/, 'pixel'], [/odbij|lustr/, 'flip'], [/obr[oó][cć]/, 'rotate'], [/cofnij/, 'undo']];
      if (/^(rozmyj|rozmaż|zblur|blur|wyostrz|rozci[aą]gnij|poszerz|zr[oó]b (to |ten obraz |zdj[eę]cie |obraz )?(czarno|szar|sepi|ja[sś]niej|ciemniej|kontrast|piksel)|odwr[oó][cć]|pikselizuj|odbij|obr[oó][cć] (obraz|zdj)|przyciemnij|rozja[sś]nij|cofnij (zmian|edycj)|przer[oó]b (obraz|zdj[eę]cie|fotk))/.test(tl)) {
        const cmd = EDIT_CMD.find(([re]) => re.test(tl));
        lastSrc = 'basic';
        if (/^przer[oó]b/.test(tl) && !cmd) return 'Jasne! 🛠️ W zakładce Obraz możesz: 📤 wgrać zdjęcie, 🌫️ rozmyć, ↔️ rozciągnąć, 🖌️ malować, ⚫ zrobić czarno-białe, 🟤 sepię, ☀️ rozjaśnić, 🔳 spikselizować i ↩️ cofnąć. Napisz np. „rozmyj obraz” albo „zrób czarno-białe”.';
        if (!window.DziobEdit || !DziobEdit.has()) { showTab('paint'); return 'Najpierw potrzebuję obrazu 🙂 W zakładce Obraz kliknij „📤 Wgraj zdjęcie” albo narysuj coś (np. „narysuj kota”), a potem napisz, co mam zrobić – np. „rozmyj”, „rozciągnij”, „zrób czarno-białe”.'; }
        const r = DziobEdit.apply(cmd ? cmd[1] : 'blur'); showTab('paint'); return r;
      }
      if (/^(wgraj|dodaj|za[lł]aduj|prze[sś]lij|wrzu[cć]) (zdj[eę]cie|obraz|fotk|zdj)|^chc[eę] (wgra[cć]|przerobi[cć]) (zdj|obraz|fotk)/.test(tl)) { lastSrc = 'basic'; showTab('paint'); return 'Jasne! 📤 W zakładce Obraz kliknij „Wgraj zdjęcie” i wybierz plik. Potem mogę je rozmyć, rozciągnąć, pomalować, zrobić czarno-białe albo przerobić na kropki.'; }
      if (/^(maluj|pomaluj|chc[eę] malowa[cć]|rysuj palcem)/.test(tl)) { lastSrc = 'basic'; showTab('paint'); return 'Jasne! 🖌️ W zakładce Obraz kliknij „Maluj”, wybierz kolor i grubość pędzla i maluj palcem po obrazie. (Najpierw wgraj zdjęcie albo narysuj obraz.)'; }
    }
    const drawRe = /^(?:narysuj|namaluj|wygeneruj|stw[oó]rz|zr[oó]b|wymy[sś]l)\s+(?:mi\s+)?(?:obraz(?:ek)?\s+|rysunek\s+)?(.+)$/iu;
    let drawM = text.match(drawRe);
    if (!drawM && /^(narysuj|namaluj)/i.test(text)) { const vf = vocabFix(text.toLowerCase()); if (vf !== text.toLowerCase()) { drawM = vf.match(drawRe); if (drawM) text = vf; } }
    if (drawM && (/^(narysuj|namaluj)/i.test(text) || /obraz|rysun/i.test(text))) {
      const what = drawM[1].replace(/^(obraz(ek)?|rysunek)\s*/i, '').trim() || 'obraz';
      $('#paintPrompt').value = what; showTab('paint'); askSize(what);
      lastSrc = 'basic';
      return `Już rysuję „${what}” 🎨 Wybierz w zakładce Obraz, ile ma mieć kropek.`;
    }
    if (window.DziobGames && /^(zr[oó]b|stw[oó]rz|napisz|zaprogramuj|wymy[sś]l)\b/i.test(text) && /(?<!\p{L})(gr[aęy]|gier|quiz)(?!\p{L})|labiry/iu.test(text)) {
      const S = DziobGames.spec(text);
      const code = DziobGames.build(S);
      lastSrc = 'code';
      return `${S.title} 👇 ${DziobGames.describe(S)}\n\`\`\`html\n${code}\n\`\`\``;
    }
    if (window.DziobCode && !/^(a )?(co to (jest|znaczy)|czym jest|(czy )?(umiesz|potrafisz)|kto |jak (si[eę] )?nauczy|wyja[sś]nij|wyt[lł]umacz|po co|opowiedz|powiedz|do czego|czym)/i.test(text.trim()) && (DziobCode.wants(text) || /^jak (zrobi[cć]|napisa[cć]|stworzy[cć]) (kalkulator|stron\p{L}* internetow|zegar|licznik)/iu.test(text.trim()))) {
      lastSrc = 'code';
      const isHtml = !/python|pythonie|\bpy\b|javascript|\bjs\b|p[eę]tl|funkcj|zmienn|tablic|warun/i.test(text);
      if (isHtml && navigator.onLine !== false) {
        const g = await ghCode(text);
        if (g) return `${g.title} 👇 (z GitHuba: ${g.url}, licencja: ${g.license})\n\`\`\`html\n${g.code}\n\`\`\``;
      }
      const c = DziobCode.make(text);
      return `${c.title} 👇\n\`\`\`${c.lang}\n${c.code}\n\`\`\``;
    }
    // „wyjaśnij mi potęga”, „wytłumacz prosto co to mapa”, „po co jest X” → zwykłe pytanie „co to jest X?” (model lepiej rozumie)
    const rawLower = text.toLowerCase().trim();
    { const c2 = /^(?:a )?co to (?!jest|zn|za|s[aą]|by[lł]|oznacz)(.{2,40}?)[?.!]*$/iu.exec(text.trim()); if (c2) text = `co to jest ${c2[1]}?`; }
    { const ex = /^(?:wyja[sś]nij|wyt[lł]umacz|om[oó]w)(?: mi)?(?: prosto| kr[oó]tko)?(?: co to(?: jest)?| czym jest)?\s+(.{2,60}?)[?.!]*$/iu.exec(text.trim()) || /^po co (?:jest|s[aą]) (.{2,60}?)[?.!]*$/iu.exec(text.trim()); if (ex && !/(zadani|lekcj|temat|to\b|mi\b)/i.test(ex[1])) text = `co to jest ${ex[1]}?`; }
    const llm = window.DziobLLM;
    lastSrc = 'basic';
    const lower = text.toLowerCase().trim();
    const lowerFix = Brain.fixInput ? Brain.fixInput(text).toLowerCase().trim() : lower;
    const lowerVoc = stripFill(vocabFix(rawLower.replace(/^(a|ej|no|i)\s+(?=\S)/, ''))).toLowerCase();
    const lowerH = lowerVoc || lower;
    const modelText = lowerVoc !== lower.replace(/^(a|ej|no|i)\s+(?=\S)/, '') ? vocabFix(text) : text; // pytanie z poprawionymi literówkami – model lepiej je rozumie

    // pamięć: polecenia
    const M = window.DziobMemory;
    if (M) {
      if (/^(co (o mnie )?(wiesz|pami[eę]tasz)( o mnie)?|co wiesz o mnie|co pami[eę]tasz o mnie|moja pami[eę][cć])\??$/.test(lower)) {
        lastSrc = 'mem';
        const f = M.list();
        return f.length ? 'Pamiętam o Tobie:\n' + f.map(x => '• ' + x).join('\n') : 'Jeszcze nic o Tobie nie wiem 🐦 Opowiedz mi coś o sobie!';
      }
      if (/^zapomnij( wszystko| o mnie| wszystko o mnie)?[.!]?$/.test(lower)) {
        M.clear(); if (llm) llm.reset(); renderMemory(); lastSrc = 'mem';
        return 'Gotowe – zapomniałem wszystko, co o Tobie wiedziałem. 🐦';
      }
      // z Mózgiem AI pamięć trafia do modelu (odpowiada sam); bez niego – odpowiedź z pamięci
      const rec = M.recall(text);
      // pytanie o to, co DziobSi wie o użytkowniku (imię, wiek, miasto…): odpowiedź prosto z pamięci – zawsze dokładna, bez kredytów
      if (rec) { lastSrc = 'mem'; return rec; }
      // rozmowy z innych czatów: „o czym ostatnio rozmawialiśmy?”, „co mówiłem o piłce?”
      { const fr = chatRecall(lower); if (fr) { lastSrc = 'mem'; return fr; } }
      { const pr = M.pastRecall(text) || M.pastAbout(text, history.filter(m => m.role === 'user' && m.text).map(m => m.text)); if (pr) { lastSrc = 'mem'; return pr; } }
      if (!memHint && M.isMeme(lowerH) && !/mam na imi/.test(lowerH)) memHint = 'Użytkownik używa memu albo slangu z TikToka (np. „six seven”/67, skibidi, sigma, rizz) – to żart, nie imię ani prawdziwa informacja. Odpowiedz na luzie, z humorem, krótko.';
      // pytania o uczucia DziobSi do użytkownika: model ma pewność, że go lubi
      // nastrój i prośby o tekst – model sam ich często nie łapie („mam dość szkoły” → „to fajne!”)
      if (!memHint && /(zapomnia[lł](e|a)m|sp[oó][zź]ni[lł](e|a)m si|zgubi[lł](e|a)m|upa[lł]|gor[aą]co|zimno|mr[oó]z|pada deszcz|rozla[lł](e|a)m|zepsu[lł]\p{L}*)/u.test(lowerH) && lower.split(' ').length <= 8) memHint = 'Użytkownik narzeka na drobny problem (np. zapomniał czegoś, spóźnił się, jest gorąco/zimno). Okaż zrozumienie jednym zdaniem i daj jedną krótką, praktyczną radę albo pocieszenie. Nie wymyślaj pogody.';
      if (!memHint && /(by[lł]\p{L}* (s[lł]ab|nudn|beznadziejn|okropn|g[oó]wnian|do niczego|kiepsk)|(s[lł]ab|nudn|beznadziejn|okropn|kiepsk)\p{L}* (by[lł]|jest) (ten |ta |to )?(film|mecz|gra|lekcj|dzie[nń]|odcinek))/u.test(lowerH)) memHint = 'Użytkownikowi coś się nie podobało (film, mecz, lekcja…). Przyznaj krótko, że szkoda, i zapytaj, co było najgorsze. Nie pisz, że było dobre.';
      if (!memHint && /^(ale )?(super|[sś]wietnie|ekstra|bomba|czad|fajnie|dobrze) (dzi[sś]|dzisiaj)( jest)?$|^(dzi[sś]|dzisiaj) (jest )?(super|[sś]wietnie|ekstra|fajnie|pi[eę]knie)$/.test(lowerH)) memHint = 'Użytkownik ma dobry humor. Ciesz się razem z nim krótko i zapytaj, co fajnego się dzieje.';
      if (!memHint && /boj[eę] si[eę] (sprawdzian|kartk[oó]wk|testu|egzamin|odpowiedzi|matur|szko[lł]|wyst[eę]p|dentyst|lekarz)/.test(lowerH)) memHint = 'Użytkownik się stresuje. Okaż zrozumienie jednym zdaniem i daj 2–3 konkretne rady, jak się uspokoić i przygotować. Nie zmieniaj tematu.';
      if (!memHint && /(polec|polecisz|poleci[lł]by[sś]|zaproponuj|co obejrze[cć]|w co zagra[cć]|co przeczyta[cć]|jak[aąi]e? (gr[eęy]|film|ksi[aą][zż]k|seri[aęi]|anime|muzyk|piosenk)\p{L}* (polecasz|warto))/u.test(lowerH) && /(gr[eęy]|gier|film|ksi[aą][zż]k|seri|anime|muzyk|piosenk|obejrze|zagra|przeczyta)/.test(lowerH)) memHint = 'Użytkownik prosi o polecenie. Poleć od razu 2–3 konkretne, prawdziwe tytuły (dla młodzieży), każdy z jednym zdaniem, dlaczego warto. Nie pytaj, dlaczego pyta, i nie mów, że sam to oglądałeś.';
      if (!memHint && /wymy[sś]l\b.{0,20}(imi|nazw|pseudonim|nick|ksyw)/.test(lowerH)) memHint = 'Użytkownik prosi o pomysły na imię/nazwę. Podaj od razu 5 propozycji po przecinku, bez dopytywania.';
      if (!memHint && /(mam do[sś][cć]|jeba[cć] |^ola[cć] (t[eę] |te )?(szko|sprawdzian|lekcj|matm|kartk)|^(t[eę] |te )?(szko[lł][eę]|sprawdziany|lekcje|matm[eę])$|pierdol[eę] (t[eę] |te )?(szko|sprawdzian|lekcj|matm)|chujowy dzie[nń]|nudzi mi si|nudz[eę] si|nuda|nudno|dosta[lł](e|a)m (jedynk|pa[lł][eę]|uwag[eę]|dw[oó]jk)|przegra[lł](e|a)m|jest chory|nienawidz[eę]|wkurza mnie|denerwuje mnie|wściekł|wsciekl|wkurzaj[aą] mnie|smutno|jestem smutn|źle mi|zle mi|jest mi źle|jest mi zle|boj[eę] si|stresuj|zm[eę]czon|nie chce mi si|beznadziej|do dupy|chujowo|płacz|placz)/.test(lowerH)) memHint = 'Użytkownik ma zły nastrój (jest zmęczony, znudzony, smutny albo zły). Okaż zrozumienie i zaproponuj coś miłego – nie pisz, że to fajne ani że się cieszysz.';
      if (!memHint && /(przet[lł]umacz|t[lł]umaczeni|po angielsku|po niemiecku|po hiszpa[nń]sku|po francusku|po w[lł]osku|po rosyjsku|po ukrai[nń]sku|na (angielski|niemiecki|hiszpa[nń]ski|francuski|w[lł]oski|rosyjski|ukrai[nń]ski|polski))/.test(lowerH)) memHint = 'Użytkownik prosi o tłumaczenie. Odpowiedz jednym krótkim zdaniem w stylu: „Dziękuję” po angielsku to „Thank you”. Możesz dodać jeden przykład. Nie dziękuj i nie komentuj.';
      if (!memHint && /^(jak (si[eę] )?(zrobi[cć]|ugotowa[cć]|upiec|usma[zż]y[cć]|przygotowa[cć]|zaparzy[cć])|przepis na|jak si[eę] robi) .*(jajeczn|jajk|jaj|nale[sś]nik|ciast|pizz|zup|makaron|spaghett|kanapk|tost|frytk|placki|omlet|herbat|kaw|kakao|ry[zż]|ziemniak|kotlet|sa[lł]atk|deser|go[fr]+|pierogi|nale)/.test(lowerH)) memHint = 'Użytkownik prosi o przepis. Podaj krótki przepis: składniki w jednym zdaniu i 3–5 ponumerowanych kroków. Bez żartów i bez dopytywania.';
      if (!memHint && /(jak dba[cć]|jak (szybko |[lł]atwo |najlepiej |dobrze )?(si[eę] )?(nauczy[cć]|uczy[cć]|przygotowa[cć] do|pogodzi[cć]|przeprosi[cć]|poradzi[cć]|pozby[cć]|skupi[cć]|zmotywowa[cć]|zasn[aą][cć]|zaprzyja[zź]ni[cć]|pozna[cć]|zagada[cć]|nie stresowa[cć])|co (mam )?(robi[cć]|zrobi[cć])\b|co powinien(e|n)?m|pom[oó][zż] mi|pomocy|pora[dź][zź]|daj (mi )?rad|potrzebuj[eę] rady|pok[lł][oó]ci[lł](e|a)m si[eę]|k[lł][oó]c[eę] si[eę])/.test(lowerH) && !/(gr[eęay]|kod|program|stron[eęay]|obraz|rysun)/.test(lowerH)) memHint = 'Użytkownik prosi o radę. Daj 2–3 konkretne, praktyczne rady (krótko, po kolei), życzliwie. Nie zaczynaj od „No to” i nie zmieniaj tematu.';
      if (!memHint && /^(a )?(czy )?(umiesz|potrafisz|znasz si[eę] na|grasz w|lubisz gra[cć] w)\b/.test(lowerH)) memHint = 'Użytkownik pyta, czy coś umiesz. Jesteś DziobSi – asystentem w aplikacji: nie masz ciała, ale znasz zasady i chętnie pomożesz albo wytłumaczysz. Odpowiedz wprost (np. „Znam zasady szachów i mogę Ci pomóc w nauce!”), nie pytaj, co to jest.';
      if (!memHint && /(napisz|wymy[sś]l|u[lł][oó][zż]|stw[oó]rz|zr[oó]b|opowiedz)(?!\p{L}).{0,25}(wiersz|wierszyk|rym|opowiadani|bajk|histori|piosenk|rap|list|limeryk|życzeni|zyczeni)/u.test(lowerH)) memHint = 'Użytkownik prosi o tekst – napisz go od razu (krótki: 4–6 wersów albo zdań), bez dopytywania.';
      if (!memHint && /^(dzi[eę]ki|dzi[eę]kuj[eę]|thx)?[ ,!.]*(pa+|papa|nara|narka|do (zobaczenia|jutra|widzenia|usłyszenia)|dobranoc|na razie|bye|cze[sś][cć] na razie)[ !.🐦👋]*$/u.test(lowerH)) memHint = 'Użytkownik się żegna – pożegnaj się krótko i ciepło (1 zdanie), bez pytań.';
      if (!memHint && !/^(co to (jest )?|czym jest |wyja[sś]nij( mi)? |wyt[lł]umacz( mi)?( prosto)?( co to)? )(pogod(?!zi)|temperatur|klimat)/.test(lowerH) && /(pogod(?!zi)|b[eę]dzie pada|czy pada|b[eę]dzie (deszcz|[sś]nieg|ciep|zimn|s[lł]o[nń])|ile stopni|temperatur[ay]? (jutro|dzi|teraz))/.test(lowerH)) memHint = 'Nie znasz pogody ani prognozy i nie wolno Ci jej zgadywać. Powiedz krótko, że jej nie sprawdzisz, i poleć aplikację pogodową w telefonie albo stronę IMGW – nie zmieniaj tematu.';
      if (!memHint && /^(a )?co (teraz )?(robisz|porabiasz|tam robisz)/.test(lowerH)) memHint = 'Użytkownik pyta, co robisz. Jesteś DziobSi w aplikacji: teraz rozmawiasz z nim i chętnie pomożesz. Nie wymyślaj innych zajęć ani pracy.';
      if (!memHint && /^(jak (si[eę] )?(masz|czujesz|leci|tam)|co (u ciebie|s[lł]ycha[cć])|wszystko (ok|dobrze))/.test(lowerH)) memHint = 'Użytkownik pyta, jak się masz. Odpowiedz, że świetnie, i krótko zapytaj, co u niego.';
      { const nm = /mam na imi[eę] (\p{L}{2,})/u.exec(text); if (!memHint && nm && M.isMeme(text)) memHint = 'Użytkownik żartuje i podaje mem z TikToka (np. „six seven”) zamiast imienia – to NIE jest imię. Zareaguj z humorem i zapytaj o prawdziwe imię.'; if (!memHint && nm) memHint = `Użytkownik się przedstawił: ma na imię ${nm[1][0].toUpperCase() + nm[1].slice(1)}. Przywitaj go po imieniu, napisz, że miło go poznać, i zapytaj, co lubi robić – nie wymyślaj nic o jego szkole ani rodzinie.`; }
      if (!memHint && /(kupi[lł]e[mś]|dosta[lł]e[mś]|mam now|wygra[lł]e[mś]|zda[lł]e[mś]|uda[lł]o mi si|mam urodziny)/.test(lowerH) && !/(jedynk|pa[lł][eę]|dw[oó]jk|uwag[eę]|kar[eę]|szlaban|mandat|nie zda|przegra|grypy|katar)/.test(lowerH)) memHint = 'Użytkownik dzieli się dobrą nowiną. Ciesz się razem z nim (np. „Gratulacje!”) i zapytaj o szczegóły.';
      if (!memHint && CREATOR.test(lowerH)) memHint = 'Stworzył Cię i założył Karol, znany jako KRAN. Powiedz to.';
      if (!memHint && /(lubisz|kochasz|nienawidzisz|wkurzam|denerwuj[eę]) (mnie|mni)|jeste[sś]my (przyjaci|kumpl|ziomk)|b[eę]dziesz moim (przyjaciel|kumpl|ziomk)/.test(lowerH)) memHint = 'DziobSi bardzo lubi użytkownika i chętnie się z nim przyjaźni.';
    }
    if (M) {
      const prevBot = [...history].reverse().find(m => m.role === 'model');
      const learned = M.learn(text, prevBot && prevBot.text);
      if (learned.length) renderMemory();
      if (/^zapami[eę]taj/.test(lowerH)) { lastSrc = 'mem'; return learned.length ? `Jasne, zapamiętam: ${learned.join('; ')} 🐦` : 'Napisz, co mam zapamiętać, np. „zapamiętaj, że mam psa Burka” 🐦'; }
    }
    // działania liczy aplikacja sama (model językowy myli się w rachunkach)
    { const c = !/^\s*\d+\s*[!?.]*\s*$/.test(text) && Brain.calc(text); if (c) { lastSrc = 'basic'; return c; } }
    // krótkie wiadomości grzecznościowe i slang – pewna, naturalna odpowiedź od razu (model lubi tu zmyślać)
    // „co znaczy X?” – znaczenie ze słownika (Wikisłownik), także dla odmian („co znaczy kotami”)
    if (window.DziobSlowa) {
      const m = /^(?:a |ej |hej |dziobsi,? )?(?:co (?:to )?(?:znaczy|oznacza)|jakie (?:jest )?znaczenie(?: ma)?|znaczenie|definicja|zdefiniuj|wyja[sś]nij (?:mi )?(?:s[lł]owo|co znaczy))(?: s[lł]ow[oa]| wyrazu?)? [„"']?([\p{L}-]{2,30})[”"']?\s*[?!.]*$/u.exec(lower.trim());
      if (m && !SLANG[m[1]] && !slangFind(m[1])) { const e = await DziobSlowa.lookup(m[1]).catch(() => null); if (e) { lastSrc = 'basic'; return DziobSlowa.format(e); } }
    }
    { const so = social(lower); if (so) { lastSrc = 'basic'; return so; } }
    // pewne fakty z bazy DziobSi (model małego rozmiaru często się w nich myli)
    for (const L of [lowerFix, lowerVoc]) if (L !== lower) { const so = social(L); if (so) { lastSrc = 'basic'; return so; } }
    { const f = FACTS.find(x => x[0].test(lower) || x[0].test(rawLower) || x[0].test(lowerFix) || x[0].test(lowerVoc)); if (f) { lastSrc = 'basic'; return f[1][0].toUpperCase() + f[1].slice(1) + ' 📚'; } }
    { const k = knowAnswer(rawLower) || knowAnswer(lower) || knowAnswer(lowerFix) || knowAnswer(lowerVoc); if (k) { lastSrc = 'basic'; return k; } }
    { const adv = [lower, lowerFix, lowerVoc].map(x => x.replace(/^(pom[oó][zż] mi?|powiedz mi|dorad[zź] mi|pora[dź][zź] mi|naucz mnie) (si[eę] )?/, 'jak $2')); const a = ADVICE.find(x => adv.some(l => x[0].test(l))); if (a) { lastSrc = 'basic'; return a[1]; } }
    { const r = recommend(lower) || recommend(lowerFix) || recommend(lowerVoc); if (r) { lastSrc = 'basic'; return r; } }
    if (llm && llm.ready && aiOn() && !TOOL.test(lower) && !/^[\d\s+\-*/().,^%x×:]+$/.test(lower)) {
      // bez gotowych odpowiedzi: każdą pisze Mózg AI; przed odpowiedzią DziobSi doinformowuje się w internecie
      let ctx = null;
      // limit czasu: w trybie zwykłym/błyskawicznym bez szukania w internecie, w dokładnym najwyżej 2,5 s
      const st = llm.settings ? llm.settings().srvModel : 'max';
      const tm = llm.getTime ? llm.getTime() : { min: 0, max: 0 };
      const roomy = tm.min >= 8000 || (tm.max === 0 && st === 'max') || tm.max >= 15000; // jest czas na szukanie
      if (chatMode() === 'essi' && window.DziobWiki && navigator.onLine !== false && (roomy || (st !== 'mini' && st !== 'szybki' && !(tm.max && tm.max < 6000)))) { // tylko #EsSi+ ma dostęp do Wikipedii
        waitNote = '🌐 Sprawdzam w internecie…';
        const wikiMs = roomy ? Math.min(20000, Math.max(4000, (tm.max || 40000) * 0.4)) : 2500;
        try { ctx = await Promise.race([DziobWiki.research(Brain.fixInput(text)), new Promise(r => setTimeout(() => r(null), wikiMs))]); } catch (e) { ctx = null; }
        waitNote = '';
      }
      // odpowiedź pokazujemy CAŁĄ naraz (z płynnym wejściem), a w trakcie – kropki z licznikiem czasu
      // model zna CAŁY ten czat (także odpowiedzi bez Mózgu AI) – od pierwszej wiadomości
      llm.reset(chatSeed());
      // odpowiedź pojawia się na bieżąco w dymku (słowo po słowie), potem zostaje wygładzona
      const live = typing && typing.querySelector ? t => {
        const b = typing.querySelector('.body'); if (!b) return;
        const v = String(t || '').replace(/\*\*/g, '').trim();
        b.innerHTML = v ? '<span class="live">' + esc(v) + '</span> <span class="typing"><i></i><i></i><i></i></span>' : '<span class="typing"><i></i><i></i><i></i></span> <span class="wait"></span>';
        if (v) { const bx = typing.parentElement; if (bx) bx.scrollTop = bx.scrollHeight; }
      } : () => {};
      // znaczenia rzadszych słów z wiadomości – Mózg AI nie musi zgadywać, co znaczą
      let words = [];
      if (window.DziobSlowa) try { words = await Promise.race([DziobSlowa.explain(text), new Promise(r => setTimeout(() => r([]), 400))]); } catch (e) { words = []; }
      const ask = () => llm.chat(Brain.fixInput(modelText), live, { context: memHint ? null : ctx, hint: memHint, t0: sendT0 || Date.now(), words });
      let out = '', err = null;
      try { out = await ask(); } catch (e) {
        console.error(e); err = e;
        // spróbuj jeszcze raz od czystej rozmowy (np. za długi kontekst)
        try { llm.reset(); out = await ask(); err = null; } catch (e2) { console.error(e2); err = e2; }
      }
      window.__aiError = err ? String((err && err.message) || err) : '';
      if (err && /Serwer DziobSi/.test(window.__aiError)) {
        lastSrc = 'basic';
        if (/kredyt/.test(window.__aiError)) { const c = llm.info().credits; return `⚡ Skończyły się kredyty – odnowią się za ${fmtTime(c ? c.reset_in : 0)}. Do tego czasu odpowiadam prościej (bez serwera):\n\n` + Brain.reply(Brain.fixInput(text)); }
        return (navigator.onLine === false ? '📴 Brak internetu – odpowiadam prościej, bez serwera:\n\n' : '') + Brain.reply(Brain.fixInput(text));
      }
      if (err) {
        lastSrc = 'err'; updateAI(llm.info());
        return /crash|memory|abort|reload/i.test(window.__aiError)
          ? (llm.info().variant === 'lekki'
            ? 'Telefonowi zabrakło pamięci dla Mózgu AI 😔 Zamknij inne aplikacje i napisz jeszcze raz.'
            : 'Telefonowi zabrakło pamięci dla Mózgu AI 😔 Zamknij inne aplikacje i napisz jeszcze raz. Jeśli to się powtarza, w Ustawieniach → Mózg AI wybierz wersję „Lekka” (mniej pamięci).')
          : `Ups, Mózg AI miał problem: „${window.__aiError}”. Napisz proszę jeszcze raz 🐦`;
      }
      lastSrc = ctx ? 'ainet' : 'ai';
      const sv = llm.lastServed();
      lastCredit = sv && sv.cost ? sv.cost : 0;
      if (sv && sv.fallback === 'credits') { const c = llm.info().credits; out = `(⚡ Kredyty skończone – odnowią się za ${fmtTime(c ? c.reset_in : 0)}, odpowiada Mózg AI w telefonie.) ` + out; }
      let clean = spellfix(cleanup(out));
      // „lubisz mnie?” – zawsze jasna, ciepła odpowiedź (model czasem odpowiada obok pytania)
      if (clean && /(lubisz|kochasz) (mnie|mni)/.test(lower) && !/lubi|uwielbiam|kocham|przyja/i.test(clean)) clean = 'Pewnie, że Cię lubię! 💛 ' + clean;
      // „jak się masz?” – model często dziękuje, ale nie mówi, jak się czuje
      if (clean && /^(jak (si[eę] )?(masz|czujesz|leci)|co (u ciebie|s[lł]ycha[cć]))/.test(lower) && !/(^|[.!?]\s*)(dobrze|[sś]wietnie|super|w porz[aą]dku|ok\b|okej|spoko|wspaniale|znakomicie|nie[zź]le|fajnie)|u mnie|wszystko (jest )?(dobrze|ok|w porz[aą]dku|super)|czuj[eę] si[eę]|mam si[eę]|jestem (w )?(dobr|[sś]wietn|super|zadowol)/i.test(clean)) clean = 'U mnie świetnie, dzięki! 😊 ' + clean.replace(/^dzi[eę]kuj[eę] za pytanie[.!]?\s*/i, '').replace(/^(no )?(to )?(([sś]wietnie|super|dobrze|fajnie)[!.]|dzi[eę]kuj[eę][!.])\s*/i, '');
      // „co robisz?” – model lubi zmyślać zajęcia; DziobSi właśnie rozmawia
      if (clean && /^(a )?co (teraz )?(robisz|porabiasz)/.test(lower) && !/rozmawiam|pomagam|czatuj|odpowiadam|gadam|piszemy|piszę z/i.test(clean)) clean = 'Rozmawiam z Tobą! 🐦 ' + clean.replace(/^(dzi[eę]kuj[eę][^.!?]*[.!?]\s*)?(ja te[zż][^.!?]*[.!?]\s*)?/i, '').replace(/^(cze[sś][cć]|hej|siema)[!,.]?\s*/i, '').replace(/^ja te[zż] si[eę] dobrze bawi[eę]\.?\s*/i, '');
      // przepis: model czasem żartuje zamiast podać przepis
      if (clean && /^(jak (si[eę] )?(zrobi[cć]|ugotowa[cć]|upiec|usma[zż]y[cć]|przygotowa[cć])|przepis na)/.test(lower) && /przepis/.test(memHint || '') && clean.length < 80) {
        if (!llm.timed()) try { const again = spellfix(cleanup(await llm.chat(Brain.fixInput(modelText), () => {}, { hint: memHint + ' Zacznij od słowa „Składniki:”.' }))); if (again && again.length > clean.length) clean = again; } catch (e) { /* zostaw */ }
      }
      // rada: odpowiedź bez rad („No to teraz już wiesz…”) – druga próba
      if (clean && /rad[eęy]/.test(memHint || '') && (/^no (to|w[lł]a[sś]nie)\b/i.test(clean) || clean.replace(/[^\p{L}]/gu, '').length < 40 || !/(spr[oó]buj|mo[zż]esz|warto|najlepiej|zr[oó]b|porozmawiaj|zacznij|pami[eę]taj|r[oó]b|powiedz|napisz|przeprosi|1\.|po pierwsze)/i.test(clean))) {
        if (!llm.timed()) try { const again = spellfix(cleanup(await llm.chat(Brain.fixInput(modelText), () => {}, { hint: memHint + ' Zacznij od słów „Spróbuj tak:”.' }))); if (again && !/^no to\b/i.test(again)) clean = again; } catch (e) { /* zostaw */ }
      }
      if (clean && /dobr[aą] nowin/.test(memHint || '') && !/gratul|brawo|super|[sś]wietn|ekstra|gratki|wow|wspania|ciesz/i.test(clean)) clean = (/urodzin/.test(lower) ? 'Wszystkiego najlepszego! 🎂🎉 ' : 'Gratulacje! 🎉 ') + clean;
      if (clean && /z[lł]y nastr[oó]j/.test(memHint || '')) clean = clean.replace(/(^|[.!?…]\s+)(no to |to )?dobrze, [zż]e[^.!?…]*[.!?…]\s*/gi, '$1').trim();
      if (clean && /polecenie/.test(memHint || '')) clean = clean.replace(/^ostatnio (bardzo )?(mi si[eę] podoba[lł]\p{L}*|czyta[lł]em|ogl[aą]da[lł]em|gra[lł]em( w)?)\s*/iu, 'Polecam ');
      // pytanie o wiedzę, a model się wykręca („Czy masz inne pytania?”, „Ale jak się masz?”) – druga próba
      if (clean && !memHint && /^(co|jak|dlaczego|czemu|ile|kto|gdzie|kiedy|czy|po co|z czego|sk[aą]d)\b/.test(lower) && /(czy masz (jakie[sś] )?inne pytani|porozmawia[cć] o czym[sś] innym|ale jak si[eę] (masz|czujesz)|jak si[eę] czujesz og[oó]lnie|o czym chcesz|nie wiem, o czym m[oó]wisz|czytam artyku[lł]|^.{0,60}\.\.\.$)/i.test(clean)) {
        if (!llm.timed()) try { const again = spellfix(cleanup(await llm.chat(Brain.fixInput(modelText), () => {}, { hint: 'Odpowiedz rzeczowo i konkretnie na to pytanie w 1–3 zdaniach. Nie zadawaj pytań.' }))); if (again && !/czy masz (jakie[sś] )?inne pytani|ale jak si[eę] masz/i.test(again)) clean = again; } catch (e) { /* zostaw */ }
      }
      if (clean && /(?<!\p{L})(w[oó]dk|alkohol|piwo|piwa|wino|wina|rum|whisk|drink)(?!\p{L})/iu.test(clean) && !/(alkohol|piw|win|w[oó]dk)/i.test(lower)) clean = clean.split(/(?<=[.!?…])\s+/).filter(x => !/(?<!\p{L})(w[oó]dk|alkohol|piwo|piwa|wino|wina|rum|whisk|drink)(?!\p{L})/iu.test(x)).join(' ') || 'Tego nie polecę 🙂 Zapytaj mnie o coś innego!';
      // wiersz / rap / rymowanka bez wersów – druga próba
      if (clean && /(wiersz|rym|rap|piosenk|limeryk|bajk|histori|opowiadani|[zż]yczeni|list)/.test(lowerH) && /tekst/.test(memHint || '') && (!/\n/.test(clean) && /(wiersz|rym|rap|piosenk|limeryk)/.test(lowerH) || /czy (mo[zż]esz|m[oó]g[lł]by[sś])|podaj (tytu|przyk)|o czym chcesz|co ci si[eę] marzy/i.test(clean))) {
        if (!llm.timed()) try { const again = spellfix(cleanup(await llm.chat(Brain.fixInput(modelText), () => {}, { hint: 'Napisz 4–6 krótkich rymowanych wersów, KAŻDY w nowej linii. Bez wstępu i bez komentarza.' }))); if (again && /\n/.test(again)) clean = again; } catch (e) { /* zostaw */ }
      }
      if (clean && /(wiersz|rym|rap|piosenk|limeryk)/.test(lower) && /tekst/.test(memHint || '') && !/\n/.test(clean)) clean = clean.replace(/([,.!?…])\s+(?=\p{Lu})/gu, '$1\n');
      // model nazywa użytkownika memem z wcześniejszej wiadomości („No dobra, skibidi!”)
      if (clean && !(M && M.isMeme(text))) clean = clean.replace(/,?\s*\b(six seven|skibidi|sigma|rizz|gyatt|ohio|sahur)\b(?=\s*[!,.?])/gi, '').replace(/^\s*[!,.]\s*/, '');
      // „umiesz grać w szachy?” – model pyta, co to jest
      if (clean && /umiesz|potrafisz/.test(memHint || '') && /jak si[eę] (on|ona|to) nazywa|co to (jest|za)|powiedz mi wi[eę]cej o tym/i.test(clean)) {
        const what = lower.replace(/^(a )?(czy )?(umiesz|potrafisz|znasz si[eę] na|grasz w|lubisz gra[cć] w)\s*/, '').replace(/[?!.]+$/, '');
        clean = `Nie mam rąk 😄, ale ${/^gra[cć] w /.test(what) ? 'znam zasady gry w ' + what.slice(7) : 'wiem sporo o tym: ' + what} i chętnie Ci pomogę albo wszystko wytłumaczę!`;
      }
      // dowcip: model często pisze pół żartu albo dziwny tekst – wtedy żart z zapasu DziobSi
      if (clean && /(?<!\p{L})(dowcip|[zż]art|kawa[lł])/u.test(lower) && !/\?["”]?\s*[-–—]?\s*["„]?\s*\p{L}[^?]{7,}/u.test(clean)) clean = Brain.joke();
      // pogoda: urwane / szablonowe odpowiedzi → jasna informacja
      if (clean && /(pogod(?!zi)|b[eę]dzie pada|czy pada|ile stopni)/.test(lower) && (/^(ale|jednak|lecz|wi[eę]c)\b/i.test(clean) || /\((darmow|aplikacj|nazwa|strona)/i.test(clean))) clean = 'Nie sprawdzę prognozy pogody – zajrzyj do aplikacji pogodowej w telefonie albo na stronę IMGW. ☔';
      // przedstawienie się – DziobSi wita po imieniu
      { const nm = /mam na imi[eę] (\p{L}{2,})/u.exec(text); if (clean && nm && !(window.DziobMemory && DziobMemory.isMeme(text)) && !new RegExp(nm[1].slice(0, Math.max(3, nm[1].length - 2)), 'i').test(clean)) clean = `Cześć, ${nm[1][0].toUpperCase() + nm[1].slice(1)}! ` + clean.replace(/^(cze[sś][cć]|hej|witaj)[!,.]?\s*/i, ''); }
      // zły nastrój, a model się cieszy („No co ty! To znaczy, że masz…”) – zaczynamy od zrozumienia
      if (clean && /(mam do[sś][cć]|nudzi mi si|smutno|jestem smutn|[zź]le mi|wkurza mnie|denerwuje mnie|wściekł|wsciekl|nienawidz[eę]|zm[eę]czon|beznadziej)/.test(lower) && /^(no co ty|to (dobrze|[sś]wietnie|super|fajnie)|super|[sś]wietnie|ciesz[eę] si[eę]|hura|wow)/i.test(clean)) {
        const ss = clean.match(/[^.!?…]+[.!?…]*\s*/g) || [clean]; let i = 1; while (i < ss.length && /^\s*(to znaczy|czyli|wi[eę]c)/i.test(ss[i])) i++;
        clean = 'Przykro mi, rozumiem 💛 ' + ss.slice(i).join('').trim();
      }
      if (clean && /(mam do[sś][cć]|nudzi mi si|smutno|jestem smutn|[zź]le mi|wkurza mnie|denerwuje mnie|wściekł|wsciekl|nienawidz[eę]|zm[eę]czon|beznadziej|dosta[lł](e|a)m (jedynk|pa[lł][eę]|uwag[eę]|dw[oó]jk)|przegra[lł](e|a)m|jest chory)/.test(lower) && !/przykro|rozumiem|wsp[oó][lł]czuj|szkoda|bywa|ci[eę][zż]k|trudn|ojej|oj,|kiepsk/i.test(clean)) clean = 'Przykro mi, rozumiem 💛 ' + clean.replace(/[^.!?…]*„?"[^"”]{20,}["”][^.!?…]*[.!?…]?\s*/g, '').replace(/^mo[zż]e chcesz mi[lł]ego dnia\?\s*/i, '');
      if (clean && /(pogod(?!zi)|b[eę]dzie pada|czy pada|ile stopni)/.test(lower) && !/IMGW|aplikacj/i.test(clean)) clean = 'Nie sprawdzę prognozy pogody – zajrzyj do aplikacji pogodowej w telefonie albo na stronę IMGW. ☔';
      if (clean && CREATOR.test(lower)) clean = 'Założył mnie Karol, znany jako KRAN 🐦 To on mnie stworzył!';
      // niedomknięty cudzysłów (dowcipy, cytaty)
      if (clean && ((clean.match(/"/g) || []).length % 2)) clean = clean.replace(/\s*$/, '"');
      if (clean && (clean.match(/„/g) || []).length > (clean.match(/”/g) || []).length) clean = clean.replace(/\s*$/, '”');
      if (!clean) { lastSrc = 'basic'; return Brain.reply(Brain.fixInput(text)); }
      return clean.trim();
    }
    // bez pobranego Mózgu AI nie ma kto napisać odpowiedzi – wtedy pokazujemy chociaż to, co DziobSi znalazł w internecie
    if (chatMode() === 'essi' && window.DziobWiki && navigator.onLine !== false) {
      waitNote = '🌐 Sprawdzam w internecie…';
      const wa = await DziobWiki.answer(text).catch(() => null);
      waitNote = '';
      if (wa) { lastSrc = 'net'; return `${wa.text}\n\n📖 Źródło: [${wa.title}](${wa.url})\n\n🧠 Pobierz Mózg AI w Ustawieniach, a odpowiem własnymi słowami.`; }
    }
    await new Promise(r => setTimeout(r, 300));
    return Brain.reply(Brain.fixInput(text));
  }

  let pending = null; // załącznik czekający na wysłanie
  async function send(text, att) {
    text = (text || '').trim();
    att = att || pending;
    if ((!text && !att) || busy) return;
    if (att === pending) clearPending();
    busy = true; setSendMode(true);
    if (window.DziobAds) window.DziobAds.onSend(text, live);
    const hello = box.querySelector('.hello'); if (hello) hello.remove();

    // Przekleństwa: DziobSi odpowiada normalnie, jakby nic się nie stało (wulgarne słowa po cichu pomija)
    const clean = Brain.softenVulgar ? Brain.softenVulgar(text) : Brain.stripVulgar(text);

    const attRec = att ? { id: att.id, kind: att.kind, thumb: att.thumb, duration: att.duration, desc: att.desc } : null;
    history.push(attRec ? { role: 'user', text, att: attRec } : { role: 'user', text });
    addBubble('user', text, false, null, null, attRec);
    const typing = addBubble('model', '');
    typing.querySelector('.body').innerHTML = '<span class="typing"><i></i><i></i><i></i></span> <span class="wait"></span>';
    // licznik czasu w dymku (zanim pojawi się tekst) + przycisk ■ do przerwania czekania
    const t0 = Date.now(); sendT0 = t0;
    const tick = setInterval(() => {
      const w = typing.querySelector('.wait'); if (!w) return;
      const sec = Math.round((Date.now() - t0) / 1000);
      const llm = window.DziobLLM, info = llm && llm.info();
      if (waitNote) { w.textContent = waitNote + ' ' + sec + ' s'; return; }
      if (!info || !info.ready || !aiOn()) { w.textContent = ''; return; }
      w.textContent = (info.serverOk ? '🖥️ Myślę na serwerze… ' : info.warming ? '🧠 Mózg AI się przygotowuje… ' : '🧠 Myślę… ') + sec + ' s' + (sec >= 10 ? ' · ■ przerywa' : '');
    }, 1000);
    let cancel;
    const cancelled = new Promise(r => { cancel = r; });
    stopWaiting = () => cancel('stop');
    const timeout = new Promise(r => setTimeout(() => r('timeout'), 150000));

    let reply;
    try {
      if (!Brain.ready) await brainReady;
      const res = await Promise.race([think(att ? clean : (clean || 'cześć'), typing, att), cancelled, timeout]);
      if (res === 'stop' || res === 'timeout') {
        lastSrc = 'basic';
        reply = (res === 'timeout' ? 'Mózg AI myśli za długo, więc odpowiem szybciej: ' : '') + Brain.reply(Brain.fixInput(text));
      } else reply = res;
    } catch (e) {
      reply = 'Ups: ' + e.message;
    }
    clearInterval(tick); stopWaiting = null;
    typing.remove();
    const label = srcLabel(lastSrc);
    history.push({ role: 'model', text: reply, src: lastSrc, label });
    if (history.length > 200) history = history.slice(-200);
    store.set('history', history); saveChat();
    addBubble('model', reply, false, lastSrc, label);
    busy = false; setSendMode(false);
    return reply;
  }

  // przycisk: ↑ wyślij / ■ przerwij czekanie
  let stopWaiting = null;
  const SEND_SVG = '<svg viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  const STOP_SVG = '<svg viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/></svg>';
  function setSendMode(waiting) {
    const b = $('#btnSend');
    b.disabled = false;
    b.innerHTML = waiting ? STOP_SVG : SEND_SVG;
    b.setAttribute('aria-label', waiting ? 'Przerwij' : 'Wyślij');
    b.classList.toggle('stop', waiting);
  }

  box.addEventListener('click', e => {
    const sp = e.target.closest('[data-speak]');
    if (sp) { const m = sp.closest('.msg'); DziobMedia.stopSpeaking().then(() => DziobMedia.speak(m._text || m.innerText, voiceId())); return; }
    const ct = e.target.closest('[data-copytext]');
    if (ct) { const m = ct.closest('.msg'); copyText(m._text || '', null); ct.textContent = '✓'; setTimeout(() => { ct.textContent = '📋'; }, 1200); return; }
    const sh = e.target.closest('[data-share]');
    if (sh) {
      const t = (sh.closest('.msg')._text || '') + '\n\n— DziobSi 🐦';
      if (navigator.share) navigator.share({ text: t }).catch(() => {}); else { copyText(t, null); sh.textContent = '✓'; setTimeout(() => { sh.textContent = '📤'; }, 1200); }
      return;
    }
    if (e.target.closest('[data-retry]')) { // ostatnia odpowiedź jeszcze raz, inaczej
      if (busy) return;
      let i = history.length - 1; while (i >= 0 && history[i].role !== 'user') i--;
      if (i < 0) return;
      const u = history[i]; history = history.slice(0, i); store.set('history', history); render();
      send(u.text, u.att && u.att.desc ? null : undefined);
      return;
    }
    const c = e.target.closest('[data-copy]'), o = e.target.closest('[data-open]');
    if (c) copyText(codeStore[c.dataset.copy], c);
    if (o) { setEditor(codeStore[o.dataset.open], 'index.html'); showTab('code'); setView('run'); }
  });

  const input = $('#input');
  $('#chatForm').addEventListener('submit', e => {
    e.preventDefault();
    if (busy) { if (stopWaiting) stopWaiting(); return; } // ■ – przerwij czekanie
    const v = input.value; input.value = ''; autosize(); send(v);
  });

  /* ---------- zdjęcia i filmy ---------- */
  function clearPending() { pending = null; const p = $('#attPreview'); p.hidden = true; p.innerHTML = ''; }
  $('#btnAttach').addEventListener('click', () => { if (!busy) $('#fileAttach').click(); });
  $('#fileAttach').addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    const p = $('#attPreview'); p.hidden = false; p.textContent = '⏳ Oglądam…';
    try {
      const a = await DziobMedia.load(f);
      a.id = 'a' + Date.now(); if (a.kind === 'video') liveUrls[a.id] = a.url;
      pending = a;
      p.innerHTML = `<img src="${a.thumb}" alt=""><span>${a.kind === 'video' ? '🎬 Film · ' + Math.round(a.duration) + ' s' : '🖼️ Zdjęcie'} – napisz coś albo od razu wyślij</span><button type="button" aria-label="Usuń">✕</button>`;
      p.querySelector('button').onclick = clearPending;
      input.focus();
    } catch (err) { p.textContent = '⚠️ ' + err.message; setTimeout(clearPending, 2500); }
  });

  /* ---------- głos: 3 głosy + rozmowa na żywo ---------- */
  const voiceId = () => (DziobMedia.VOICES[store.get('voice', 'human')] ? store.get('voice', 'human') : 'human');
  const voiceSel = $('#voiceSet');
  Object.entries(DziobMedia.VOICES).forEach(([k, v]) => { const o = document.createElement('option'); o.value = k; o.textContent = v.label; voiceSel.appendChild(o); });
  voiceSel.value = voiceId();
  voiceSel.addEventListener('change', () => { store.set('voice', voiceSel.value); renderLiveVoices(); DziobMedia.speak('Cześć! Tak teraz brzmię.', voiceSel.value); });
  function renderLiveVoices() {
    const box2 = $('#liveVoices'); box2.innerHTML = '';
    Object.entries(DziobMedia.VOICES).forEach(([k, v]) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = v.label; b.className = k === voiceId() ? 'on' : '';
      b.onclick = () => { store.set('voice', k); voiceSel.value = k; renderLiveVoices(); }; box2.appendChild(b);
    });
  }
  let live = false;
  // realistyczna postać 3D (ładowana dopiero przy pierwszej rozmowie na żywo)
  const avatarOn = () => store.get('avatar', true);
  let av3d = null;
  async function showAvatar() {
    const box3 = $('#liveAvatar'), on = avatarOn();
    $('#liveDialog').classList.toggle('with-avatar', on); box3.hidden = !on;
    $('#liveAvatarBtn').textContent = on ? '👤 Ukryj postać' : '👤 Pokaż postać';
    if (!on) { if (av3d) av3d.pause(true); return; }
    try {
      if (!av3d) {
        await import('./vendor/talkinghead/avatar3d.js');
        await window.DziobAvatar3D.mount(box3, new URL('vendor/talkinghead/czlowiek.glb', location.href).href);
        av3d = window.DziobAvatar3D; const l = box3.querySelector('.live-loading'); if (l) l.remove();
      }
      av3d.pause(false);
    } catch (e) { console.error(e); const l = box3.querySelector('.live-loading'); if (l) l.textContent = 'Nie udało się wczytać postaci'; }
  }
  const avOk = () => av3d && avatarOn();
  function liveState(cls, text, heard) {
    $('#liveOrb').className = 'live-orb ' + cls; $('#liveState').textContent = text;
    if (avOk()) av3d.state(cls === 'listen' ? 'listen' : cls === 'think' ? 'think' : 'idle');
    if (heard !== undefined) $('#liveHeard').textContent = heard;
  }
  async function liveLoop() {
    let silent = 0;
    while (live) {
      liveState('listen', '🎙️ Słucham…');
      let heard = '';
      try { heard = (await DziobMedia.listen()).trim(); } catch (e) {
        if (!live) break;
        if (/zgod|permission|denied|not-allowed/i.test(e.message)) { liveState('', '⚠️ Brak dostępu do mikrofonu', 'Zezwól aplikacji na mikrofon w ustawieniach telefonu.'); return; }
        heard = '';
      }
      if (!live) break;
      if (!heard) { if (++silent >= 3) { liveState('', '😴 Nic nie słyszę', (avOk() ? 'Dotknij postaci' : 'Dotknij ptaszka') + ', żeby mówić dalej.'); return; } continue; }
      silent = 0;
      liveState('think', '💭 Myślę…', '„' + heard + '”');
      const reply = await send(heard);
      if (!live) break;
      liveState('speak', '🔊 Mówię…');
      if (avOk()) { const t = DziobMedia.speakable(reply || ''), V = DziobMedia.VOICES[voiceId()]; av3d.speak(t, t.length / (14 * V.rate) * 1000); }
      await DziobMedia.speak(reply || '', voiceId());
      if (avOk()) av3d.stop();
    }
  }
  function startLive() {
    if (!DziobMedia.canListen()) { alert('Ta przeglądarka nie umie słuchać. Rozmowa na żywo działa w aplikacji DziobSi na Androidzie i w Chrome.'); return; }
    live = true; renderLiveVoices(); $('#liveDialog').hidden = false; liveState('', '', ''); showAvatar(); liveLoop();
  }
  function endLive() { live = false; $('#liveDialog').hidden = true; DziobMedia.stopListening(); DziobMedia.stopSpeaking(); if (av3d) { av3d.stop(); av3d.pause(true); } }
  const avTog = $('#avatarToggle'); avTog.checked = avatarOn();
  avTog.addEventListener('change', () => store.set('avatar', avTog.checked));
  $('#liveAvatarBtn').addEventListener('click', () => { store.set('avatar', !avatarOn()); avTog.checked = avatarOn(); showAvatar(); });
  $('#btnLive').addEventListener('click', () => { if (!busy) startLive(); });
  $('#liveEnd').addEventListener('click', endLive);
  const resume = () => { if (live && !$('#liveOrb').className.match(/listen|think|speak/)) liveLoop(); };
  $('#liveOrb').addEventListener('click', resume); $('#liveAvatar').addEventListener('click', resume);
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#chatForm').requestSubmit(); } });
  function autosize() { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 140) + 'px'; }
  input.addEventListener('input', autosize);

  /* ---------- historia czatów ---------- */
  let chatId = store.get('chatId', null) || ('c' + Date.now());
  store.set('chatId', chatId);
  function saveChat() {
    if (!history.length) return;
    const chats = store.get('chats', []);
    // tytuł: pierwsza „treściwa” wiadomość (bez powitań typu „cześć”, „hej”, „jak się masz”)
    const GREET = /^(cze[sś][cć]|hej(ka)?|siema(nko)?|elo|witaj|yo|hello|hi|dzie[nń] dobry|dobry wiecz[oó]r|jak si[eę] masz|co s[lł]ycha[cć]|co tam|ok|okej|dzi[eę]ki|dzi[eę]kuj[eę])[\s!?.,]*$/i;
    const users = history.filter(m => m.role === 'user' && m.text);
    const first = users.find(m => !GREET.test(m.text.trim())) || users[0];
    const title = first ? (first.text.replace(/\s+/g, ' ').slice(0, 48) || 'Czat') : (history.some(m => m.att) ? '📎 Załącznik' : 'Czat');
    const i = chats.findIndex(c => c.id === chatId);
    const c = { id: chatId, title, t: Date.now(), history };
    if (i >= 0) chats[i] = c; else chats.push(c);
    chats.sort((a, b) => b.t - a.t);
    store.set('chats', chats.slice(0, 60));
    updatePast();
  }
  // bieżący czat dla Mózgu AI (bez obecnej wiadomości; kod skrócony do „[kod]”)
  function chatSeed() {
    const h = history.slice(0, -1).filter(m => m.text && !m.blocked);
    return h.map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text.replace(/```[\s\S]*?(```|$)/g, '[kod]').trim() })).filter(m => m.content);
  }
  // pamięć w obrębie czatu: „jaka była moja pierwsza wiadomość?”, „co pisałem na początku?”, „o czym rozmawiamy?”
  function chatRecall(t) {
    t = t.replace(/[?!.]+$/, '').trim();
    const mine = history.filter(m => m.role === 'user' && m.text).map(m => m.text).slice(0, -1); // bez obecnego pytania
    const q = s => `„${s.length > 160 ? s.slice(0, 160) + '…' : s}”`;
    if (/(pierwsz\p{L}* (wiadomo[sś][cć]|pytani\p{L}*|zdani\p{L}*)|(co|o co|o czym) (ci )?(napisa[lł]e[mś]|pisa[lł]e[mś]|pyta[lł]e[mś]|m[oó]wi[lł]e[mś]) (na (samym )?pocz[aą]tku|najpierw|jako pierwsze))/u.test(t)) {
      return mine.length ? `Twoja pierwsza wiadomość w tym czacie: ${q(mine[0])} 🐦` : 'To jest Twoja pierwsza wiadomość w tym czacie 🙂';
    }
    if (/(poprzedni\p{L}* (wiadomo[sś][cć]|pytani\p{L}*)|(co|o co) (ci )?(przed chwil[aą]|wcze[sś]niej|ostatnio) (napisa[lł]e[mś]|pisa[lł]e[mś]|pyta[lł]e[mś]|m[oó]wi[lł]e[mś]))/u.test(t)) {
      return mine.length ? `Przed chwilą napisałeś: ${q(mine[mine.length - 1])} 🐦` : 'Wcześniej nic jeszcze nie pisałeś w tym czacie 🙂';
    }
    if (/^(o czym (teraz |dzi[sś] |w tym czacie )?(rozmawiamy|gadamy|piszemy)|podsumuj (nasz[aą] )?(rozmow[eę]|czat)|co (ci )?(dzi[sś] |w tym czacie |do tej pory )?(pisa[lł]e[mś]|napisa[lł]e[mś]|m[oó]wi[lł]e[mś]))$/u.test(t)) {
      if (!mine.length) return 'Dopiero zaczynamy rozmowę 🙂';
      const pick = mine.length <= 6 ? mine : [...mine.slice(0, 3), ...mine.slice(-3)];
      return `W tym czacie pisałeś (${mine.length} wiad.):\n` + pick.map((m, i) => (mine.length > 6 && i === 3 ? '…\n' : '') + '• ' + q(m)).join('\n');
    }
    return null;
  }
  // pamięć między czatami: tytuły i wiadomości użytkownika z innych rozmów
  function updatePast() {
    if (!window.DziobMemory) return;
    DziobMemory.setChat(chatId);
    const all = store.get('chats', []).filter(c => c.id !== chatId && c.history && c.history.length);
    DziobMemory.setPast(all.slice(0, 20).map(c => ({ title: c.title, t: c.t, text: c.history.filter(m => m.role === 'user' && m.text).map(m => m.text) })));
  }
  saveChat(); updatePast(); // obecna rozmowa (także sprzed tej wersji) trafia do historii
  function clearChat() {
    saveChat();
    chatId = 'c' + Date.now(); store.set('chatId', chatId);
    history = []; store.set('history', history); if (window.DziobLLM) DziobLLM.reset(); updatePast(); render();
  }
  function openChat(id) {
    saveChat();
    const c = store.get('chats', []).find(x => x.id === id); if (!c) return;
    chatId = c.id; store.set('chatId', chatId);
    history = c.history || []; store.set('history', history);
    if (window.DziobLLM) DziobLLM.reset(); updatePast();
    render(); $('#chatsDialog').hidden = true; showTab('chat');
  }
  function renderChats() {
    const list = $('#chatsList'); list.innerHTML = '';
    const all = store.get('chats', []);
    if (!all.length) { list.innerHTML = '<p class="muted">Jeszcze nie ma zapisanych czatów.</p>'; return; }
    // wyszukiwanie: tytuł i treść wiadomości (bez polskich znaków i wielkości liter)
    const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');
    const q = fold(($('#chatsSearch') || {}).value || '').trim();
    const chats = q ? all.filter(c => fold(c.title).includes(q) || c.history.some(m => fold(m.text).includes(q))) : all;
    if (!chats.length) { list.innerHTML = '<p class="muted">Nic nie znaleziono 🔍</p>'; return; }
    for (const c of chats) {
      const row = document.createElement('div');
      row.className = 'chat-item' + (c.id === chatId ? ' current' : '');
      const when = new Date(c.t).toLocaleString('pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      const hit = q && !fold(c.title).includes(q) ? c.history.find(m => fold(m.text).includes(q)) : null;
      let snip = '';
      if (hit) { const i = fold(hit.text).indexOf(q); snip = (i > 20 ? '…' : '') + hit.text.slice(Math.max(0, i - 20), i + q.length + 40).replace(/\s+/g, ' ') + '…'; }
      row.innerHTML = `<button class="btn open"><b>${esc(c.title)}</b>${snip ? `<small class="snip">„${esc(snip)}”</small>` : ''}<small>${when} · ${c.history.length} wiad.${c.id === chatId ? ' · teraz otwarty' : ''}</small></button><button class="btn del danger" aria-label="Usuń czat">🗑</button>`;
      row.querySelector('.open').onclick = () => openChat(c.id);
      row.querySelector('.del').onclick = () => {
        if (!confirm(`Usunąć czat „${c.title}”?`)) return;
        store.set('chats', store.get('chats', []).filter(x => x.id !== c.id));
        if (c.id === chatId) { history = []; store.set('history', history); chatId = 'c' + Date.now(); store.set('chatId', chatId); if (window.DziobLLM) DziobLLM.reset(); render(); }
        renderChats();
      };
      list.appendChild(row);
    }
  }
  $('#btnNew').addEventListener('click', clearChat);
  /* Android: przycisk „wstecz” zamyka okno / wraca do czatu, a dopiero na czacie chowa aplikację */
  (function backButton() {
    const C = window.Capacitor;
    if (!C || !C.isNativePlatform || !C.isNativePlatform() || !C.registerPlugin) return;
    try {
      const App = C.registerPlugin('App');
      App.addListener('backButton', () => {
        if (live) { endLive(); return; }
        for (const id of ['#sizeDialog', '#chatsDialog']) { const d = $(id); if (d && !d.hidden) { d.hidden = true; return; } }
        const cur = document.querySelector('.tabbar button.active');
        if (cur && cur.dataset.tab !== 'chat') { showTab('chat'); return; }
        App.minimizeApp();
      });
    } catch (e) { console.warn(e); }
  })();
  $('#chatsSearch').addEventListener('input', () => renderChats());
  $('#btnChats').addEventListener('click', () => { saveChat(); $('#chatsSearch').value = ''; renderChats(); $('#chatsDialog').hidden = false; });
  $('#btnChatsClose').addEventListener('click', () => { $('#chatsDialog').hidden = true; });
  $('#btnChatsNew').addEventListener('click', () => { clearChat(); $('#chatsDialog').hidden = true; showTab('chat'); });
  $('#chatsDialog').addEventListener('click', e => { if (e.target.id === 'chatsDialog') $('#chatsDialog').hidden = true; });

  /* HTML z GitHuba dopasowany do opisu (limit czasu 15 s) */
  async function ghCode(desc, onStatus) {
    if (!window.DziobCode || !DziobCode.fromGitHub) return null;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 15000);
    try { return await DziobCode.fromGitHub(desc, onStatus, ctrl.signal); }
    catch (e) { console.warn('GitHub:', e.message); return null; }
    finally { clearTimeout(t); }
  }
  /* ---------- Code ---------- */
  const editor = $('#editor'), preview = $('#preview');
  function setEditor(code, title) {
    editor.value = code; $('#codeTitle').textContent = title || 'index.html';
    store.set('code', code); store.set('codeTitle', $('#codeTitle').textContent);
  }
  function setView(v) {
    document.querySelectorAll('#codeView button').forEach(b => b.classList.toggle('active', b.dataset.v === v));
    editor.hidden = v !== 'edit'; preview.hidden = v !== 'run';
    if (v === 'run') preview.srcdoc = editor.value;
  }
  document.querySelectorAll('#codeView button').forEach(b => b.addEventListener('click', () => setView(b.dataset.v)));
  $('#btnRun').addEventListener('click', () => setView('run'));
  $('#btnCopy').addEventListener('click', e => copyText(editor.value, e.currentTarget));
  $('#btnReset').addEventListener('click', () => { setEditor('', 'index.html'); setView('edit'); });
  editor.addEventListener('input', () => store.set('code', editor.value));
  editor.addEventListener('keydown', e => {
    if (e.key === 'Tab') { e.preventDefault(); const s = editor.selectionStart; editor.setRangeText('  ', s, editor.selectionEnd, 'end'); }
  });

  /* kreator własnych gier */
  const isGameReq = t => /(?<!\p{L})(gr[aęy]|gier|quiz)(?!\p{L})|labiry|strzelank|zręcznoś|zrecznos/iu.test(t);
  function makeGame(desc) {
    const S = DziobGames.spec(desc);
    const code = DziobGames.build(S);
    setEditor(code, 'moja-gra.html'); setView('run');
    $('#gameInfo').textContent = '✅ ' + S.title + ': ' + DziobGames.describe(S);
    return S;
  }
  $('#btnGame').addEventListener('click', () => { const v = $('#gamePrompt').value.trim(); if (!v) { $('#gamePrompt').focus(); return; } makeGame(v); $('#gamePrompt').blur(); });

  async function build(desc) {
    const plainCode = /python|pythonie|\bpy\b|p[eę]tl|funkcj|zmienn|tablic|warun/i.test(desc);
    if (!plainCode && navigator.onLine !== false) {
      const info = $('#gameInfo');
      const g = await ghCode(desc, m => { info.textContent = m; });
      if (g) {
        setEditor(g.code, g.id + '.html'); setView('run');
        info.textContent = '✅ ' + g.title + ' – z GitHuba (' + g.repo + ', licencja: ' + g.license + ')';
        return;
      }
      info.textContent = 'Nie znalazłem pasującego HTML na GitHubie – daję własny kod.';
    }
    if (isGameReq(desc)) { $('#gamePrompt').value = desc; makeGame(desc); return; }
    const c = DziobCode.make(desc);
    const name = c.lang === 'html' ? (c.id || 'index') + '.html' : c.lang === 'python' ? 'main.py' : 'main.js';
    setEditor(c.code, name);
    setView(c.lang === 'html' ? 'run' : 'edit');
  }
  $('#codeAsk').addEventListener('submit', e => { e.preventDefault(); const v = $('#codePrompt').value.trim(); if (v) build(v); $('#codePrompt').blur(); });
  DziobCode.templates.forEach(t => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip glass'; b.textContent = t.title;
    b.onclick = () => { $('#codePrompt').value = t.title; build(t.title); }; // szuka HTML na GitHubie, szablon tylko bez internetu
    $('#codeChips').appendChild(b);
  });
  setEditor(store.get('code', DziobCode.templates[0].code), store.get('codeTitle', 'index.html'));
  setView('edit');

  /* ---------- słownik ---------- */
  let dictMode = 'prefix';
  const modeBtns = document.querySelectorAll('[data-mode]');
  function setMode(m) { dictMode = m; modeBtns.forEach(b => b.classList.toggle('active', b.dataset.mode === m)); doSearch(); }
  modeBtns.forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));

  function showWords(list, info) {
    $('#dictInfo').textContent = info;
    $('#dictResults').innerHTML = list.map(w => { const r = Brain.rankOf(w); return `<li><span>${esc(w)}</span><small>${r ? '#' + fmt(r) : 'rzadkie'}</small></li>`; }).join('');
  }
  let searchTimer;
  function doSearch() {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      if (!Brain.ready) return;
      const q = $('#dictSearch').value;
      if (!q.trim()) { showWords([], ''); return; }
      if (q.trim().length < 2 && dictMode !== 'prefix') { showWords([], 'Wpisz co najmniej 2 litery.'); return; }
      const r = Brain.search(q, dictMode, 200);
      showWords(r.items, `${fmt(r.total)} wyników${r.total > r.items.length ? ' · pokazuję ' + r.items.length : ''}`);
    }, 200);
  }
  $('#dictSearch').addEventListener('input', doSearch);
  $('#btnRandom').addEventListener('click', () => { if (Brain.ready) showWords(Brain.random(20), 'Losowe słowa'); });

  /* ---------- Obraz z kropek ---------- */
  const pc = $('#paintCanvas'), pctx = pc.getContext('2d');
  let painting = false, lastImage = null, pendingPrompt = '';
  ['kot w nocy pod gwiazdami', 'zachód słońca nad morzem z łódką', 'dom w górach zimą', 'czerwone serce', 'rakieta w kosmosie', 'tęcza nad łąką z kwiatami']
    .forEach(q => { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip glass'; b.textContent = q; b.onclick = () => { $('#paintPrompt').value = q; askSize(q); }; $('#paintChips').appendChild(b); });

  let pendingSize = null;
  function askSize(prompt) {
    if (painting) return;
    pendingPrompt = (prompt || '').trim() || 'obraz';
    $('#customSize').hidden = true; $('#customReal').hidden = true;
    $('#sizeStep').hidden = false; $('#styleStep').hidden = true;
    $('#sizeDialog').hidden = false;
  }
  // krok 2: jak realistyczny
  function askStyle(w, h) {
    pendingSize = [w, h];
    $('#styleSizeInfo').textContent = `${w} × ${h} = ${(w * h).toLocaleString('pl-PL')} kropek`;
    $('#sizeStep').hidden = true; $('#styleStep').hidden = false;
  }
  document.querySelectorAll('[data-size]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.size === 'custom') { $('#customSize').hidden = false; $('#customW').focus(); return; }
    const [w, h] = b.dataset.size.split('x').map(Number);
    askStyle(w, h);
  }));
  $('#btnCustomOk').addEventListener('click', () => {
    const w = Math.round(+$('#customW').value), h = Math.round(+$('#customH').value);
    if (!(w >= 8 && h >= 8 && w <= 2048 && h <= 2048)) { alert('Podaj rozmiar od 8 do 2048 kropek.'); return; }
    askStyle(w, h);
  });
  document.querySelectorAll('[data-real]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.real === 'custom') { $('#customReal').hidden = false; return; }
    $('#sizeDialog').hidden = true; paint(pendingPrompt, pendingSize[0], pendingSize[1], b.dataset.real === 'photo' ? 'photo' : +b.dataset.real);
  }));
  $('#realRange').addEventListener('input', () => { $('#realVal').textContent = $('#realRange').value + '%'; });
  $('#btnRealOk').addEventListener('click', () => { $('#sizeDialog').hidden = true; paint(pendingPrompt, pendingSize[0], pendingSize[1], +$('#realRange').value / 100); });
  $('#btnStyleBack').addEventListener('click', () => { $('#styleStep').hidden = true; $('#sizeStep').hidden = false; });
  $('#btnSizeCancel').addEventListener('click', () => { $('#sizeDialog').hidden = true; });
  $('#paintAsk').addEventListener('submit', e => { e.preventDefault(); $('#paintPrompt').blur(); askSize($('#paintPrompt').value); });
  $('#btnPaintAgain').addEventListener('click', () => askSize(lastImage ? lastImage.prompt : $('#paintPrompt').value));

  async function paint(prompt, w, h, realism = 0.5) {
    painting = true;
    $('#paintEmpty').hidden = true; $('#paintActions').hidden = true; $('#paintFound').textContent = '';
    $('#paintProgress').hidden = false;
    // małe obrazy pokazujemy jako widoczne kropki, duże – piksel w piksel
    const dots = Math.max(w, h) <= 256;
    const cell = dots ? Math.max(2, Math.floor(1024 / Math.max(w, h))) : 1;
    pc.width = w * cell; pc.height = h * cell;
    pctx.fillStyle = dots ? '#141413' : '#000'; pctx.fillRect(0, 0, pc.width, pc.height);
    const img = dots ? null : pctx.createImageData(w, h);
    const fmtN = n => n.toLocaleString('pl-PL');
    // 🌐 prawdziwe zdjęcie z internetu, przerobione na kropki
    if (realism === 'photo') {
      const t0 = performance.now();
      try {
        const ph = await DziobNetPhoto.compose(prompt, w, h, msg => { $('#paintInfo').textContent = msg; $('#paintBar').style.width = '5%'; });
        const steps = Math.min(h, 40);
        for (let k = 1; k <= steps; k++) {           // odsłanianie kropka po kropce (rzędami)
          const r0 = Math.floor((k - 1) / steps * h), r1 = Math.floor(k / steps * h);
          drawRows(ph.data, r0, r1);
          const done = r1 * w;
          $('#paintBar').style.width = Math.round(r1 / h * 100) + '%';
          $('#paintInfo').textContent = `🎨 Narysowano ${fmtN(done)} z ${fmtN(w * h)} kropek – ${Math.round(r1 / h * 100)}% · ${((performance.now() - t0) / 1000).toFixed(1)} s`;
          await new Promise(r => setTimeout(r, 30));
        }
        finish(ph.data, performance.now() - t0);
        $('#paintFound').innerHTML = '🌐 Obraz złożony przez DziobSi ze zdjęć z internetu. Autorzy zdjęć:<br>' +
          ph.credits.map(c => `• ${esc(c.role)}: <a href="${esc(c.page)}" target="_blank" rel="noopener">${esc(c.title)}</a> – ${esc(c.author)}, ${esc(c.license)}`).join('<br>') +
          (ph.drawn && ph.drawn.length ? `<br>• narysowane przez DziobSi (brak pasującego zdjęcia): ${esc(ph.drawn.join(', '))}` : '') +
          (ph.missing.length ? `<br>Nie znalazłem wyciętego zdjęcia: ${esc(ph.missing.join(', '))} – tego elementu brak.` : '');
        painting = false;
        return;
      } catch (e) {
        $('#paintFound').textContent = `Nie udało się pobrać zdjęcia z internetu (${e.message}) – rysuję sam.`;
        realism = 1;
      }
    }
    function drawRows(data, r0, r1) {
        if (dots) {
          for (let y = r0; y < r1; y++) for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            pctx.fillStyle = `rgb(${data[i]},${data[i + 1]},${data[i + 2]})`;
            pctx.beginPath(); pctx.arc(x * cell + cell / 2, y * cell + cell / 2, cell * 0.46, 0, 6.2832); pctx.fill();
          }
        } else {
          img.data.set(data.subarray(r0 * w * 4, r1 * w * 4), r0 * w * 4);
          pctx.putImageData(img, 0, 0, 0, r0, w, r1 - r0);
        }
    }
    function finish(data, ms) {
      const full = document.createElement('canvas'); full.width = w; full.height = h;
      const fd = full.getContext('2d').createImageData(w, h); fd.data.set(data); full.getContext('2d').putImageData(fd, 0, 0);
      lastImage = { canvas: full, prompt, w, h };
      $('#paintInfo').textContent = `✅ Gotowe: ${fmtN(w * h)} kropek (${w} × ${h}) w ${(ms / 1000).toFixed(1)} s`;
      $('#paintActions').hidden = false;
    }
    const prevNote = $('#paintFound').textContent;
    const res = await DziobPaint.render({
      prompt, w, h, realism,
      onRows: drawRows,
      onProgress(p) {
        $('#paintBar').style.width = p.pct + '%';
        $('#paintInfo').textContent = `🎨 Narysowano ${fmtN(p.done)} z ${fmtN(p.total)} kropek – ${p.pct}% · ${(p.ms / 1000).toFixed(1)} s`;
      },
    });
    finish(res.data, res.ms);
    const styleName = realism < 0.35 ? 'rysunek' : realism > 0.9 ? 'realistyczny' : `realizm ${Math.round(realism * 100)}%`;
    $('#paintFound').textContent = (res.known ? 'Rozpoznałem: ' + res.found.join(', ') + ` · styl: ${styleName}.` : 'Nie rozpoznałem obiektów z opisu – narysowałem obraz abstrakcyjny. Spróbuj np. „kot”, „morze”, „góry”, „dom”, „noc”.') +
      (res.unknown && res.unknown.length ? ` Tego jeszcze nie umiem narysować: ${res.unknown.join(', ')}.` : '') + (prevNote ? ' ' + prevNote : '');
    painting = false;
    return res;
  }

  /* ---------- przerabianie obrazu: wgraj, rozmyj, rozciągnij, maluj, filtry, cofnij ---------- */
  const editHistory = [];
  function showImage() {
    if (!lastImage) return;
    pc.width = lastImage.w; pc.height = lastImage.h;
    pctx.drawImage(lastImage.canvas, 0, 0);
    $('#paintEmpty').hidden = true; $('#paintActions').hidden = false;
  }
  function setImageFromCanvas(cv, prompt) {
    lastImage = { canvas: cv, prompt: prompt || (lastImage && lastImage.prompt) || 'zdjecie', w: cv.width, h: cv.height };
    showImage();
  }
  function pushHistory() { if (!lastImage) return; const c = document.createElement('canvas'); c.width = lastImage.w; c.height = lastImage.h; c.getContext('2d').drawImage(lastImage.canvas, 0, 0); editHistory.push(c); if (editHistory.length > 15) editHistory.shift(); }
  const EDIT_NAMES = { blur: 'rozmyty', sharpen: 'wyostrzony', wider: 'rozciągnięty szerzej', taller: 'rozciągnięty wyżej', gray: 'czarno-biały', sepia: 'w sepii', bright: 'rozjaśniony', dark: 'przyciemniony', contrast: 'z większym kontrastem', invert: 'z odwróconymi kolorami', pixel: 'spikselizowany', flip: 'odbity', rotate: 'obrócony' };
  function applyEdit(op) {
    if (op === 'undo') { const c = editHistory.pop(); if (!c) return 'Nie ma czego cofać 🙂'; setImageFromCanvas(c); return 'Cofnięte ↩️'; }
    if (!lastImage) return null;
    pushHistory();
    const src = lastImage.canvas, w = src.width, h = src.height;
    let nw = w, nh = h;
    if (op === 'wider') nw = Math.min(2048, Math.round(w * 1.4));
    if (op === 'taller') nh = Math.min(2048, Math.round(h * 1.4));
    if (op === 'rotate') { nw = h; nh = w; }
    const out = document.createElement('canvas'); out.width = nw; out.height = nh;
    const o = out.getContext('2d'); o.imageSmoothingQuality = 'high';
    const filters = { blur: `blur(${Math.max(2, Math.round(Math.max(w, h) / 120))}px)`, gray: 'grayscale(1)', sepia: 'sepia(0.9)', bright: 'brightness(1.25)', dark: 'brightness(0.75)', contrast: 'contrast(1.4)', invert: 'invert(1)' };
    if (filters[op]) { o.filter = filters[op]; o.drawImage(src, 0, 0); }
    else if (op === 'flip') { o.translate(nw, 0); o.scale(-1, 1); o.drawImage(src, 0, 0); }
    else if (op === 'rotate') { o.translate(nw, 0); o.rotate(Math.PI / 2); o.drawImage(src, 0, 0); }
    else if (op === 'pixel') { const k = Math.max(4, Math.round(Math.max(w, h) / 48)); const t = document.createElement('canvas'); t.width = Math.max(1, Math.round(w / k)); t.height = Math.max(1, Math.round(h / k)); t.getContext('2d').drawImage(src, 0, 0, t.width, t.height); o.imageSmoothingEnabled = false; o.drawImage(t, 0, 0, w, h); }
    else if (op === 'sharpen') {
      o.drawImage(src, 0, 0);
      try { const id = o.getImageData(0, 0, w, h), d = id.data, c = new Uint8ClampedArray(d);
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) for (let ch = 0; ch < 3; ch++) { const i = (y * w + x) * 4 + ch; d[i] = 5 * c[i] - c[i - 4] - c[i + 4] - c[i - w * 4] - c[i + w * 4]; }
        o.putImageData(id, 0, 0); } catch (e) { /* bez wyostrzenia */ }
    } else o.drawImage(src, 0, 0, nw, nh); // rozciąganie
    setImageFromCanvas(out);
    return `Gotowe ✅ Obraz ${EDIT_NAMES[op] || 'przerobiony'} – zobacz w zakładce Obraz. Możesz go zapisać albo cofnąć (↩️).`;
  }
  document.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => {
    const r = applyEdit(b.dataset.edit);
    $('#editHint').textContent = r || 'Najpierw wgraj zdjęcie (📤) albo narysuj obraz.';
  }));
  $('#btnUpload').addEventListener('click', () => $('#editFile').click());
  $('#editFile').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 2048 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      if (lastImage) pushHistory();
      setImageFromCanvas(c, f.name.replace(/\.\w+$/, ''));
      $('#paintFound').textContent = ''; $('#paintInfo').textContent = `📤 Wgrano zdjęcie ${c.width} × ${c.height}`; $('#paintProgress').hidden = false; $('#paintBar').style.width = '100%';
      $('#editHint').textContent = 'Zdjęcie wgrane ✅ Teraz możesz je rozmyć, rozciągnąć, pomalować albo przerobić.';
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(f); e.target.value = '';
  });
  // malowanie pędzlem po obrazie
  let brushOn = false, drawingBrush = false, lastPt = null;
  $('#btnBrush').addEventListener('click', () => {
    if (!lastImage) { $('#editHint').textContent = 'Najpierw wgraj zdjęcie (📤) albo narysuj obraz – potem możesz po nim malować.'; return; }
    brushOn = !brushOn; $('#btnBrush').classList.toggle('active', brushOn); pc.classList.toggle('brush', brushOn);
    $('#editHint').textContent = brushOn ? '🖌️ Maluj palcem albo myszką po obrazie. Kliknij „Maluj” jeszcze raz, żeby skończyć.' : 'Malowanie wyłączone.';
  });
  const ptOf = e => { const r = pc.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * lastImage.w, y: (e.clientY - r.top) / r.height * lastImage.h }; };
  const strokeTo = p => { const c = lastImage.canvas.getContext('2d'); c.strokeStyle = $('#brushColor').value; c.lineWidth = +$('#brushSize').value * Math.max(1, lastImage.w / 512); c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(lastPt.x, lastPt.y); c.lineTo(p.x, p.y); c.stroke(); lastPt = p; showImage(); };
  pc.addEventListener('pointerdown', e => { if (!brushOn || !lastImage) return; pushHistory(); drawingBrush = true; lastPt = ptOf(e); strokeTo({ x: lastPt.x + 0.01, y: lastPt.y }); pc.setPointerCapture(e.pointerId); });
  pc.addEventListener('pointermove', e => { if (drawingBrush) strokeTo(ptOf(e)); });
  pc.addEventListener('pointerup', () => { drawingBrush = false; });
  pc.addEventListener('pointercancel', () => { drawingBrush = false; });
  window.DziobEdit = { apply: applyEdit, has: () => !!lastImage };

  $('#btnPaintSave').addEventListener('click', () => {
    if (!lastImage) return;
    lastImage.canvas.toBlob(async blob => {
      const name = 'dziobsi-' + lastImage.prompt.replace(/[^\p{L}\d]+/gu, '-').slice(0, 30) + `-${lastImage.w}x${lastImage.h}.png`;
      const file = new File([blob], name, { type: 'image/png' });
      try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Obraz z DziobSi' }); return; } } catch (e) { /* anulowano */ }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }, 'image/png');
  });

  /* ---------- ustawienia ---------- */
  const themeMeta = document.querySelector('meta[name=theme-color]');
  function applyTheme(t) {
    if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
    document.querySelectorAll('#themeSeg button').forEach(b => b.classList.toggle('active', b.dataset.t === t));
    const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    themeMeta.content = dark ? '#262624' : '#f5f4ed';
  }
  document.querySelectorAll('#themeSeg button').forEach(b => b.addEventListener('click', () => { store.set('theme', b.dataset.t); applyTheme(b.dataset.t); }));
  applyTheme(store.get('theme', 'auto'));

  const glass = $('#glassToggle');
  glass.checked = store.get('glass', true);
  glass.addEventListener('change', () => { store.set('glass', glass.checked); document.documentElement.classList.toggle('no-glass', !glass.checked); });

  /* ---------- pamięć (Ustawienia) ---------- */
  function renderMemory() {
    const M = window.DziobMemory; if (!M) return;
    const f = M.list();
    $('#memList').innerHTML = f.length
      ? f.map((x, i) => `<li><span>${esc(x)}</span><button class="icon-btn" data-forget="${i}" aria-label="Usuń">✕</button></li>`).join('')
      : '<li class="muted">Pusto – DziobSi zapamięta, co o sobie opowiesz.</li>';
  }
  $('#memList').addEventListener('click', e => {
    const b = e.target.closest('[data-forget]'); if (!b) return;
    window.DziobMemory.remove(+b.dataset.forget); renderMemory();
  });
  $('#btnMemClear').addEventListener('click', () => {
    if (!confirm('Wyczyścić całą pamięć DziobSi?')) return;
    window.DziobMemory.clear(); if (window.DziobLLM) DziobLLM.reset(); renderMemory();
  });
  renderMemory();
  /* model na serwerze i szybkość odpowiedzi */
  const ACC = ['mini', 'szybki', 'dokladny', 'max'];
  function renderSpeed() {
    const L = window.DziobLLM; if (!L || !L.settings) return;
    const st = L.settings(), cr = (L.info().credits || {});
    $('#accRange').value = String(Math.max(0, ACC.indexOf(st.srvModel)));
    $('#accChip').textContent = { mini: '⚡ Błyskawiczny', szybki: '⚖️ Zwykły', dokladny: '🎯 Dokładny', max: '🧠 Maksymalny' }[st.srvModel];
    document.querySelectorAll('.acc-labels span').forEach((e, k) => e.classList.toggle('on', ACC[k] === st.srvModel));
    document.querySelectorAll('#speedSeg button').forEach(b => b.classList.toggle('active', b.dataset.s === st.speed));
    const missing = cr.models && !cr.models.includes(st.srvModel) && st.srvModel !== 'dokladny' && st.srvModel !== 'max';
    const tm = L.getTime ? L.getTime() : { min: 0, max: 0 };
    const fmtT = ms => ms >= 60000 ? (ms / 60000).toLocaleString('pl-PL') + ' min' : (ms / 1000).toLocaleString('pl-PL') + ' s';
    if (document.activeElement !== $('#tMin')) setT('#tMin', '#tMinU', tm.min);
    if (document.activeElement !== $('#tMax')) setT('#tMax', '#tMaxU', tm.max);
    const own = tm.min || tm.max ? `⏱️ Twój czas: ${tm.min ? 'min. ' + fmtT(tm.min) : ''}${tm.min && tm.max ? ', ' : ''}${tm.max ? 'maks. ' + fmtT(tm.max) : ''}. ` : '';
    $('#speedInfo').textContent = own + ({ mini: 'Błyskawiczny: odpowiedź w ok. 1,5 s – najkrótsza. ', szybki: 'Zwykły (domyślny): odpowiedź w mniej niż 2 s. ', dokladny: 'Dokładny: mądrzejszy model, odpowiedź w maks. 8 s. ', max: 'Maksymalny: największy model, pełne odpowiedzi – bez limitu czasu. ' }[st.srvModel]) +
      ({ fast: 'Szybka: krótkie odpowiedzi, bez dodatkowych poprawek.', normal: 'Normalna: zwykła długość, z poprawkami błędów.', exact: 'Dokładna: dłuższe, pełniejsze odpowiedzi – trwa dłużej.' }[st.speed]) +
      (missing ? ' ⚠️ Serwer nie ma jeszcze tego modelu – odpowiada inny, najbliższy.' : '');
  }
  // własny czas odpowiedzi: minimum i maksimum w sekundach albo minutach (puste = automatycznie)
  function setT(inp, unit, ms) {
    if (!ms) { $(inp).value = ''; return; }
    const min = ms >= 60000 && ms % 60000 === 0; $(unit).value = min ? 'min' : 's'; $(inp).value = String(ms / (min ? 60000 : 1000));
  }
  const readT = (inp, unit) => { const v = parseFloat(String($(inp).value).replace(',', '.')); return v > 0 ? Math.round(v * ($(unit).value === 'min' ? 60000 : 1000)) : 0; };
  const saveT = () => { if (window.DziobLLM && DziobLLM.setTime) { DziobLLM.setTime({ min: readT('#tMin', '#tMinU'), max: readT('#tMax', '#tMaxU') }); renderSpeed(); } };
  ['#tMin', '#tMax', '#tMinU', '#tMaxU'].forEach(id => $(id).addEventListener('change', saveT));
  $('#tReset').addEventListener('click', () => { $('#tMin').value = ''; $('#tMax').value = ''; saveT(); });
  const accChip = $('#accChip'), accPanel = $('#accPanel');
  accChip.addEventListener('click', e => { e.stopPropagation(); accPanel.hidden = !accPanel.hidden; accChip.setAttribute('aria-expanded', String(!accPanel.hidden)); });
  document.addEventListener('click', e => { if (!accPanel.hidden && !accPanel.contains(e.target) && e.target !== accChip) { accPanel.hidden = true; accChip.setAttribute('aria-expanded', 'false'); } });
  $('#accRange').addEventListener('input', e => { DziobLLM.setSrvModel(ACC[+e.target.value]); renderSpeed(); });
  document.querySelectorAll('#speedSeg button').forEach(b => b.addEventListener('click', () => { DziobLLM.setSpeed(b.dataset.s); renderSpeed(); }));
  const hookSpeed = () => { if (window.DziobLLM && !hookSpeed.done) { hookSpeed.done = true; DziobLLM.onChange(renderSpeed); } };
  hookSpeed(); window.addEventListener('dziobllm', hookSpeed);
  { const t = $('#crossMemToggle'), M = window.DziobMemory;
    if (t && M) { t.checked = M.cross(); t.addEventListener('change', () => { M.setCross(t.checked); renderMemory(); }); } }

  $('#btnClear').addEventListener('click', () => { if (confirm('Wyczyścić rozmowę?')) { clearChat(); showTab('chat'); } });

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // service worker dodaje nagłówki izolacji – po jego starcie przeładuj raz, by AI liczyło na wielu wątkach
    const reloadOnce = () => {
      if (self.crossOriginIsolated) return;
      let tried = false; try { tried = sessionStorage.getItem('dziobsi:coi') === '1'; } catch (e) { /* brak */ }
      if (tried || (window.DziobLLM && ['downloading', 'loading'].includes(DziobLLM.info().state))) return;
      try { sessionStorage.setItem('dziobsi:coi', '1'); } catch (e) { /* brak */ }
      location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', reloadOnce);
    navigator.serviceWorker.register('sw.js').then(() => { if (navigator.serviceWorker.controller) reloadOnce(); }).catch(() => {});
  }

  /* ---------- mózg AI (model w telefonie) ---------- */
  const aiViews = [];
  function updateAI(info) {
    const pct = Math.round((info.progress || 0) * 100);
    const label = {
      none: 'nie pobrany', installed: 'wczytywanie…', downloading: `pobieranie ${pct}%`,
      loading: 'uruchamianie…', ready: 'gotowy ✓', error: /fetch|network/i.test(info.error) ? 'brak połączenia z internetem' : 'błąd: ' + info.error,
    }[info.state];
    $('#aiState').textContent = label + (info.safe && info.state === 'ready' ? ' · tryb oszczędny' : '') + (info.state === 'ready' && window.__aiError ? ' · ostatni błąd: ' + window.__aiError : '');
    const btn = $('#btnAI');
    btn.hidden = !['none', 'error'].includes(info.state) && info.state !== 'ready';
    btn.textContent = info.state === 'ready' ? 'Usuń model' : info.state === 'error' ? 'Spróbuj ponownie' : 'Pobierz (~1 GB)';
    btn.classList.toggle('primary', info.state !== 'ready');
    btn.classList.toggle('danger', info.state === 'ready');
    const busyNow = ['downloading', 'loading', 'installed'].includes(info.state);
    for (const bar of document.querySelectorAll('.bar')) {
      bar.hidden = !busyNow;
      bar.classList.toggle('indeterminate', info.state !== 'downloading');
      bar.querySelector('i').style.width = (info.state === 'downloading' ? pct : 100) + '%';
    }
    // stały baner w czacie, dopóki pełny Mózg AI nie jest pobrany
    const ban = $('#aiBanner');
    let closed = false; try { closed = sessionStorage.getItem('dziobsi:banner') === '0'; } catch (e) { /* brak */ }
    const showBan = !info.server && ['none', 'error', 'downloading'].includes(info.state) && !(closed && info.state !== 'downloading');
    const avail = window.DziobLLM && DziobLLM.serverAvailable();
    const cr = info.credits, chip = $('#creditChip');
    chip.hidden = !(avail && info.server && cr);
    if (cr) {
      chip.textContent = '⚡ ' + fmt(cr.left);
      chip.classList.toggle('low', cr.left < cr.limit * 0.1);
      $('#creditInfo').hidden = false;
      $('#creditInfo').textContent = `⚡ Kredyty: ${fmt(cr.left)} z ${fmt(cr.limit)}` + ` · nowe kredyty za ${fmtTime(cr.reset_in)} (codziennie o północy)` + ' · jedna odpowiedź to ok. 30–90 kredytów (tokeny odpowiedzi + 10 za pytanie).';
    }
    $('#srvState').textContent = !avail ? 'jeszcze nie uruchomiony' : !info.server ? 'wyłączony' : info.serverOk ? 'połączony ✓' : 'nie odpowiada' + (info.serverError ? ' (' + info.serverError + ')' : '') + ' – odpowiada telefon';
    ban.hidden = !showBan;
    document.body.classList.toggle('has-banner', showBan);
    $('#aiBannerBtn').hidden = info.state === 'downloading';
    $('#aiBannerBtn').textContent = info.state === 'error' ? 'Ponów' : 'Pobierz';
    $('#aiBannerText').innerHTML = info.state === 'downloading'
      ? `<b>Pobieranie Mózgu AI… ${pct}%</b><small>Nie zamykaj aplikacji (najlepiej Wi‑Fi).</small>`
      : info.state === 'error'
        ? `<b>Nie udało się pobrać Mózgu AI</b><small>${/fetch|network/i.test(info.error) ? 'Sprawdź internet i spróbuj ponownie.' : esc(info.error)}</small>`
        : `<b>🧠 Włącz pełny Mózg AI</b><small>Teraz działa tryb podstawowy. Mózg AI rozumie każde pytanie (~1 GB, raz).</small>`;
    for (const v of aiViews) {
      if (v.kind !== 'offer' || !v.el.isConnected) continue;
      v.el.hidden = info.state === 'ready' || info.state === 'installed' || info.state === 'loading';
      const b = v.el.querySelector('button');
      b.hidden = busyNow;
      b.textContent = info.state === 'error' ? 'Spróbuj ponownie' : 'Pobierz mózg AI';
      const sp = v.el.querySelector('span');
      if (info.state === 'error') sp.textContent = /fetch|network/i.test(info.error) ? 'Nie udało się pobrać – sprawdź internet (najlepiej Wi‑Fi) i spróbuj ponownie.' : 'Nie udało się: ' + info.error;
      else if (info.state === 'downloading') sp.textContent = `Pobieranie… ${pct}% – nie zamykaj aplikacji.`;
    }
    if (Brain.ready) status.textContent = info.state === 'downloading' ? `⬇ ${pct}%` : info.state === 'ready' ? 'AI ✓' : ['loading', 'installed'].includes(info.state) ? 'AI…' : '';
    document.querySelectorAll('#variantSeg button').forEach(b => {
      b.classList.toggle('active', b.dataset.v === info.variant);
      b.textContent = ({ lekki: 'Lekka', szybki: 'Szybka', standard: 'Standard' })[b.dataset.v] + (window.DziobLLM ? ` ${DziobLLM.variants()[b.dataset.v]} MB` : '');
    });
  }
  // wspólny serwer DziobSi (adres wbudowany w aplikację – użytkownik tylko włącza/wyłącza)
  if (window.DziobLLM) DziobLLM.refreshCredits();
  $('#creditChip').addEventListener('click', () => creditsDialog());
  // okno kredytów + nagroda za reklamy (10 reklam po 30 s = +10 000 kredytów na dziś)
  function creditsDialog() {
    const c = DziobLLM.info().credits; if (!c) return;
    let dlg = document.getElementById('creditsDialog');
    if (!dlg) {
      dlg = document.createElement('div'); dlg.id = 'creditsDialog'; dlg.className = 'modal';
      dlg.innerHTML = '<div class="modal-card glass"><h3 class="serif">⚡ Kredyty DziobSi</h3><p class="muted cr-info"></p>'
        + '<button class="btn primary cr-ad" data-tier="small" type="button"></button><p class="muted cr-ad-info" data-tier="small" style="font-size:13px;margin-top:-4px"></p>'
        + '<button class="btn primary cr-ad" data-tier="big" type="button"></button><p class="muted cr-ad-info" data-tier="big" style="font-size:13px;margin-top:-4px"></p>'
        + '<button class="btn cr-close" type="button">Zamknij</button></div>';
      document.body.appendChild(dlg);
      dlg.addEventListener('click', e => { if (e.target === dlg) dlg.hidden = true; });
      dlg.querySelector('.cr-close').onclick = () => { dlg.hidden = true; };
    }
    const render = () => {
      const k = DziobLLM.info().credits || c;
      dlg.querySelector('.cr-info').innerHTML = `Zostało na dziś: <b>${fmt(k.left)}</b> z ${fmt(k.limit)}${k.bonus ? ` (w tym +${fmt(k.bonus)} za reklamy)` : ''}<br>Nowe kredyty za ${fmtTime(k.reset_in)} – codziennie o północy każdy dostaje świeży przydział. <b>Niewykorzystane kredyty nie przechodzą na następny dzień</b> (nie sumują się), nagrody za reklamy też są tylko na dziś.${k.slow ? '<br>🐢 Teraz jest dużo osób – odpowiedzi mogą przychodzić wolniej.' : ''}<br><br>Kredyty zużywają odpowiedzi z serwera: tokeny odpowiedzi + 10 za pytanie.`;
      for (const tier of ['small', 'big']) {
        const a = tier === 'big' ? k.ads_big : k.ads;
        const btn = dlg.querySelector(`.cr-ad[data-tier="${tier}"]`), inf = dlg.querySelector(`.cr-ad-info[data-tier="${tier}"]`);
        if (!a || !(window.DziobAds && DziobAds.available())) { btn.hidden = true; inf.textContent = ''; continue; }
        btn.hidden = false;
        const name = tier === 'big' ? 'Duży pakiet' : 'Mały pakiet';
        if (a.rewards_left <= 0) { btn.disabled = true; btn.textContent = `🎬 ${name} – wykorzystany na dziś`; inf.textContent = 'Wróć jutro po kolejne kredyty za reklamy.'; continue; }
        btn.disabled = false;
        btn.textContent = `🎬 ${name}: reklama ${a.seconds} s · ${a.watched}/${a.need}`;
        inf.textContent = `${a.need} reklam po ${a.seconds} s = +${fmt(a.reward)} kredytów na dziś. Nagrody dziś: jeszcze ${a.rewards_left}.`;
      }
    };
    dlg.querySelectorAll('.cr-ad').forEach(btn => { btn.onclick = async () => {
      const tier = btn.dataset.tier; btn.disabled = true;
      try {
        const st = await DziobLLM.adStart(tier);
        dlg.hidden = true;
        await DziobAds.play(st.seconds || (tier === 'big' ? 35 : 30));
        const before = (DziobLLM.info().credits || {}).bonus || 0;
        const k = await DziobLLM.adDone(st.token);
        dlg.hidden = false; render();
        if ((k.bonus || 0) > before) alert(`🎉 Brawo! +${fmt(k.bonus - before)} kredytów na dziś!`);
      } catch (e) { dlg.hidden = false; render(); alert('Nie udało się zaliczyć reklamy: ' + (e.message || e)); }
    }; });
    render(); dlg.hidden = false;
    DziobLLM.refreshCredits().then(render);
  }

  $('#aiBannerBtn').addEventListener('click', () => window.DziobLLM && DziobLLM.load());
  $('#aiBannerClose').addEventListener('click', () => {
    try { sessionStorage.setItem('dziobsi:banner', '0'); } catch (e) { /* brak */ }
    $('#aiBanner').hidden = true; document.body.classList.remove('has-banner');
  });
  $('#appVersion').textContent = APP_VERSION;
  $('#btnAI').addEventListener('click', () => {
    const llm = window.DziobLLM; if (!llm) return;
    if (llm.ready) { if (confirm('Usunąć mózg AI z telefonu? (zwolni ~1 GB)')) llm.remove(); }
    else llm.load();
  });
  // wybór modelu czatu (u góry czatu i w Ustawieniach)
  const pickers = [$('#chatModel'), $('#chatModelSet')];
  const syncModel = () => {
    const m = chatMode();
    pickers.forEach(p => { p.value = m; });
    $('#chatModelInfo').textContent = MODELS[m].name + ' – ' + MODELS[m].info + '.';
    store.set('useAI', m !== 'kashi');
  };
  pickers.forEach(p => {
    p.innerHTML = ['essi', 'doks', 'kashi'].map(k => `<option value="${k}">${MODELS[k].name}</option>`).join('');
    p.addEventListener('change', () => { store.set('chatModel', p.value); syncModel(); });
  });
  syncModel();
  document.querySelectorAll('[data-model]').forEach(el => { el.textContent = MODELS[el.dataset.model].name; });
  document.querySelectorAll('#variantSeg button').forEach(b => b.addEventListener('click', () => {
    const llm = window.DziobLLM; if (!llm || llm.info().variant === b.dataset.v) return;
    if (!confirm(`Przełączyć na wersję „${b.textContent}”? Zostanie pobrana raz (${llm.variants()[b.dataset.v]} MB), a obecna usunięta.`)) return;
    llm.setVariant(b.dataset.v);
  }));
  function hookAI() { if (window.DziobLLM && !hookAI.done) { hookAI.done = true; DziobLLM.onChange(updateAI); } }
  window.addEventListener('dziobllm', hookAI);

  /* ---------- start ---------- */
  const status = $('#status');
  render();
  hookAI();
  const brainReady = Brain.load(n => { status.textContent = Math.round(n / 5000) + '%'; })
    .then(n => {
      status.textContent = window.DziobLLM && DziobLLM.ready ? 'AI ✓' : '';
      doSearch();
      // potem wielki słownik 5 000 000 słów (spakowany, ~22 MB)
      return Brain.loadBig(p => { status.textContent = '📚 ' + Math.round(p * 100) + '%'; })
        .then(total => {
          $('#dictCount').textContent = fmt(total);
          status.textContent = window.DziobLLM && DziobLLM.ready ? 'AI ✓' : '';
          doSearch();
        })
        .catch(e => { console.error(e); status.textContent = ''; });
    })
    .catch(e => { status.textContent = '⚠️'; console.error(e); });
})();

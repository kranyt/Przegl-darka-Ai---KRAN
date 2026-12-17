/* DziobSi – własny mózg ze słownikiem 5 000 000 słów
   (500 000 najczęstszych z rankingiem w pamięci + pełne 5 mln w spakowanym BigDict). */
(function () {
  'use strict';

  const ALPHABET = 'aąbcćdeęfghijklłmnńoóprsśtuwyzźżqvx';
  const VOWELS = /[aąeęioóuy]+/g;

  /* ---------- filtr wulgaryzmów ---------- */
  const BAD_CONTAINS = ['kurw', 'chuj', 'pierdol', 'pierdal', 'pierdziel', 'pizd', 'skurw', 'fuck', 'shit', 'jeb', 'nigger', 'nigga', 'motherf', 'cocksuck'];
  const BAD_STARTS = ['huj', 'cipa', 'cipy', 'cipk', 'cipą', 'cipie', 'cipo', 'ciota', 'cioto', 'cioty', 'dziwk', 'fiut', 'cwel', 'kutas', 'bitch', 'asshole', 'cunt', 'faggot', 'whore', 'dickhead', 'wanker'];
  const BAD_EXACT = new Set(['dupa', 'dupy', 'dupie', 'dupę', 'dupe', 'dupą', 'dupek', 'dupka', 'dupku', 'dupki', 'gówno', 'gowno', 'gówna', 'gowna',
    'gównie', 'gównem', 'sraj', 'srać', 'sracz', 'ruchać', 'ruchał', 'ruchała', 'ruchaj', 'ruchanie',
    'dick', 'dicks', 'cock', 'cocks', 'pussy', 'slut', 'sluts', 'twat', 'wank', 'tits', 'fag', 'fags']);
  const LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's', '!': 'i' };
  const FOLD = { 'ą': 'a', 'ć': 'c', 'ę': 'e', 'ń': 'n', 'ó': 'o', 'ś': 's', 'ź': 'z', 'ż': 'z' };

  function badWord(w) {
    return BAD_EXACT.has(w) || BAD_STARTS.some(s => w.startsWith(s)) || BAD_CONTAINS.some(s => w.includes(s));
  }
  // usuń wulgarne słowa z wiadomości (reszta zostaje)
  function stripVulgar(text) {
    return String(text).split(/(\s+)/).filter(tok => !/\S/.test(tok) || !isVulgar(tok)).join('').replace(/\s{2,}/g, ' ').trim();
  }
  function isVulgar(text) {
    const tokens = String(text).toLowerCase().split(/\s+/);
    for (let t of tokens) {
      t = t.replace(/[0-9@$!]/g, c => LEET[c] || c).replace(/[^a-ząćęłńóśźż]/g, '');   // k.u.r.w.a, k*u*r*w*a, 4 -> a
      if (!t) continue;
      const squeezed = t.replace(/(.)\1+/g, '$1');                                       // kuuurwaaa -> kurwa
      const folded = squeezed.replace(/[ąćęńóśźż]/g, c => FOLD[c]);
      const foldedU = squeezed.replace(/ó/g, 'u').replace(/[ąćęńśźż]/g, c => FOLD[c]); // kórwa, chój
      if ([t, squeezed, folded, foldedU].some(badWord)) return true;
    }
    return false;
  }

  /* ---------- przekleństwa i mocny slang: DziobSi je zna i rozumie (nie poprawia „kurwa” na „kurna”) ----------
     słowo -> znaczenie ('' = wtrącenie bez treści, np. „kurwa”, „ja pierdolę”) */
  const SWEAR = {
    kurwa: '', kurwy: '', kurde: '', kurna: '', cholera: '', cholerka: '', japierdole: '', japierdolę: '', kurwamać: '', jprdl: '', kurła: '',
    pierdolę: '', pierdole: '', jebać: 'olać', jebac: 'olać', jebie: 'obchodzi', huj: '', chuj: '', chuja: 'nic', chujem: '', chuju: '',
    zajebisty: 'świetny', zajebista: 'świetna', zajebiste: 'świetne', zajebistego: 'świetnego', zajebistej: 'świetnej', zajebistą: 'świetną', zajebistych: 'świetnych', zajebistym: 'świetnym', zajebiście: 'świetnie', zajebiscie: 'świetnie', zajebioza: 'super sprawa',
    chujowy: 'beznadziejny', chujowa: 'beznadziejna', chujowe: 'beznadziejne', chujowo: 'beznadziejnie', chujowego: 'beznadziejnego', chujowej: 'beznadziejnej', chujnia: 'beznadzieja', chujni: 'beznadziei',
    gówno: 'bzdura', gówna: 'bzdury', gówniany: 'kiepski', gówniana: 'kiepska', gówniane: 'kiepskie', gowno: 'bzdura',
    wkurwia: 'denerwuje', wkurwiają: 'denerwują', wkurwiać: 'denerwować', wkurwiam: 'denerwuję', wkurwiasz: 'denerwujesz', wkurwiony: 'wściekły', wkurwiona: 'wściekła', wkurwieni: 'wściekli', wkurwiające: 'denerwujące', wkurwiający: 'denerwujący', wkurwiła: 'zdenerwowała', wkurwił: 'zdenerwował', wkurw: 'złość',
    pojebany: 'szalony', pojebana: 'szalona', pojebane: 'szalone', pojebało: 'odbiło', pojeb: 'wariat', popierdolony: 'szalony', popierdolona: 'szalona', popierdolone: 'szalone',
    zjebany: 'zepsuty', zjebana: 'zepsuta', zjebane: 'zepsute', zjebałem: 'zepsułem', zjebał: 'zepsuł', zjebała: 'zepsuła', zjeb: 'głupek',
    spierdolić: 'zepsuć', spierdoliłem: 'zepsułem', spierdolił: 'zepsuł', spierdoliła: 'zepsuła', spierdolone: 'zepsute', spierdolony: 'zepsuty', spierdalaj: 'odczep się', wypierdalaj: 'odczep się', spadaj: 'odczep się', odpierdol: 'odczep', odpierdalać: 'wygłupiać się', odpierdala: 'wygłupia się',
    rozpierdolić: 'rozwalić', rozpierdolił: 'rozwalił', rozpierdol: 'bałagan', napierdala: 'mocno wali', napierdalać: 'walić', przypierdolić: 'walnąć', pierdolnął: 'walnął', pierdolnięty: 'stuknięty', pierdolić: 'gadać bzdury', pierdolisz: 'gadasz bzdury', pierdoli: 'gada bzdury', pierdolenie: 'gadanie',
    jebnąć: 'walnąć', jebnął: 'walnął', jebło: 'walnęło', jebany: 'cholerny', jebana: 'cholerna', jebane: 'cholerne', przejebane: 'kiepsko', przejebałem: 'przegrałem', zajebać: 'ukraść', zajebał: 'ukradł',
    dupa: 'tyłek', dupy: 'tyłka', dupie: 'tyłku', dupę: 'tyłek', dupek: 'głupek', dupku: 'głupku', skurwysyn: 'drań', skurwiel: 'drań', skurwysynu: 'draniu', sukinsyn: 'drań',
    pizda: 'beksa', pizdo: 'beksa', cipa: 'mięczak', ciota: 'mięczak', cwel: 'frajer', frajer: 'frajer', kutas: '', fiut: '', dziwka: '', szmata: 'szmata', suka: 'jędza', debil: 'głupek', idiota: 'głupek', kretyn: 'głupek', głupek: 'głupek', zjebie: 'głupku',
    sraka: 'kłopot', srać: 'olać', sram: 'olewam', wysrać: 'olać', zesrać: 'przestraszyć', ruchać: '', bzykać: '',
  };
  // wyrażenia z przekleństwami (najpierw całe zwroty)
  const SWEAR_PHRASES = [
    [/(?<![\p{L}])w chuj(?![\p{L}])/giu, 'bardzo'], [/(?<![\p{L}])od chuja(?![\p{L}])/giu, 'bardzo dużo'], [/(?<![\p{L}])chuj wie(?![\p{L}])/giu, 'nie wiadomo'], [/(?<![\p{L}])chuj z tym(?![\p{L}])/giu, 'nieważne'], [/(?<![\p{L}])mam to w dupie(?![\p{L}])/giu, 'nie obchodzi mnie to'],
    [/(?<![\p{L}])ja pierdol[eę](?![\p{L}])/giu, ''], [/(?<![\p{L}])kurwa ma[cć](?![\p{L}])/giu, ''], [/(?<![\p{L}])o kurwa(?![\p{L}])/giu, 'o rany'], [/(?<![\p{L}])ni chuja(?![\p{L}])/giu, 'wcale'], [/(?<![\p{L}])jeba[cć] to(?![\p{L}])/giu, 'olać to'], [/(?<![\p{L}])mam przejebane(?![\p{L}])/giu, 'mam kłopoty'],
    [/(?<![\p{L}])odpierdol si[eę](?![\p{L}])/giu, 'odczep się'], [/(?<![\p{L}])spierdalaj(?![\p{L}])/giu, 'odczep się'], [/(?<![\p{L}])do dupy(?![\p{L}])/giu, 'kiepsko'], [/(?<![\p{L}])po chuj(?![\p{L}])/giu, 'po co'], [/(?<![\p{L}])na chuj(?![\p{L}])/giu, 'po co'], [/(?<![\p{L}])co do chuja(?![\p{L}])/giu, 'co do licha'],
  ];
  // wiadomość z przekleństwami -> ta sama treść normalnymi słowami (żeby DziobSi zrozumiał, o co chodzi)
  function softenVulgar(text) {
    let t = String(text);
    for (const [re, rep] of SWEAR_PHRASES) t = t.replace(re, rep);
    t = t.replace(/[\p{L}]+/gu, w => {
      const low = w.toLowerCase().replace(/(.)\1{2,}/g, '$1');
      if (!Object.prototype.hasOwnProperty.call(SWEAR, low)) return isVulgar(low) ? '' : w;
      const r = SWEAR[low];
      return r && /^\p{Lu}/u.test(w) ? r[0].toUpperCase() + r.slice(1) : r;
    });
    return t.replace(/\s*,\s*,/g, ',').replace(/^[\s,!.]+/, '').replace(/\s+([,.!?])/g, '$1').replace(/\s{2,}/g, ' ').trim();
  }
  // słowniczek: co znaczą przekleństwa z wiadomości (podpowiedź dla Mózgu AI)
  function swearGloss(text) {
    const out = new Set();
    for (const w of String(text).toLowerCase().match(/\p{L}+/gu) || []) if (Object.prototype.hasOwnProperty.call(SWEAR, w) && SWEAR[w]) out.add(`„${w}” = ${SWEAR[w]}`);
    return [...out].slice(0, 4).join(', ');
  }

  /* ---------- analiza słowa ---------- */
  const PREFIXES = ['współ', 'przeciw', 'anty', 'super', 'mega', 'ultra', 'przed', 'prze', 'przy', 'naj', 'nad', 'pod', 'roz', 'bez', 'nie',
    'wy', 'za', 'na', 'po', 'od', 'do', 'ob', 'pra', 'wz', 'ws', 'u', 's', 'z', 'w', 'o'];
  const SUFFIX_RULES = [
    [/ość$/, 'rzeczownik (cecha)'],
    [/(anie|enie|cie)$/, 'rzeczownik (czynność)'],
    [/(acja|izm|logia|grafia|ista|istka|ometr|ika)$/, 'rzeczownik'],
    [/(ować|ywać|iwać|ać|eć|ić|yć|ąć|ść|źć)$/, 'czasownik'],
    [/(łem|łam|łeś|łaś|liśmy|łyśmy|liście|li|ły|ło|ła|ł)$/, 'czasownik (czas przeszły)'],
    [/(iejszy|ejszy|szy)$/, 'przymiotnik (stopień wyższy)'],
    [/(owy|owa|owe|ny|na|ne|ski|ska|skie|cki|cka|ckie|czny|czna|liwy|liwa|isty|asty)$/, 'przymiotnik'],
    [/(eczek|eczka|uszek|uszka|eńko|ątko|iczek|yczek|ek|ka|ko)$/, 'rzeczownik (zdrobnienie)'],
    [/(arz|acz|nik|ciel|ec|ak)$/, 'rzeczownik (osoba lub rzecz)'],
    [/(nie|wie)$/, 'przysłówek'],
  ];

  const Brain = {
    words: [],          // słowa wg częstości (indeks 0 = najczęstsze)
    rank: new Map(),    // słowo -> pozycja (1..500000)
    sorted: null,       // słowa alfabetycznie (do szybkiego szukania rdzeni)
    ready: false,
    isVulgar,
    stripVulgar,
    softenVulgar,
    swearGloss,
    swearWords: Object.keys(SWEAR),

    async load(onProgress) {
      const res = await fetch('data/slowa.txt');
      if (!res.ok) throw new Error('Nie udało się wczytać słownika (' + res.status + ')');
      const text = await res.text();
      const words = text.split('\n').filter(Boolean);
      const rank = new Map();
      const CHUNK = 50000;
      for (let i = 0; i < words.length; i++) {
        rank.set(words[i], i + 1);
        if (i % CHUNK === 0) {
          onProgress && onProgress(i);
          await new Promise(r => setTimeout(r, 0)); // nie blokuj UI
        }
      }
      // przekleństwa i slang też są w słowniku (żeby ich nie „poprawiać” na inne słowa)
      let extra = 20000; for (const w of Object.keys(SWEAR)) if (!rank.has(w)) { words.push(w); rank.set(w, extra++); }
      this.words = words;
      this.rank = rank;
      this.ready = true;
      onProgress && onProgress(words.length);
      return words.length;
    },

    big() { const b = (typeof window !== 'undefined' ? window : globalThis).BigDict; return b && b.ready ? b : null; },
    /* liczba wszystkich znanych słów (5 000 000 po wczytaniu wielkiego słownika) */
    total() { const b = this.big(); return b ? b.count : this.words.length; },
    _has(w) { if (this.rank.has(w)) return true; const b = this.big(); return !!(b && b.has(w)); },
    has(w) { return this._has(norm(w)); },
    async loadBig(onProgress) {
      const b = (typeof window !== 'undefined' ? window : globalThis).BigDict;
      if (!b) return 0;
      return b.load('data/slownik.bin', onProgress);
    },
    rankOf(w) { return this.rank.get(norm(w)) || 0; },

    /* wyniki z 5 mln: najpierw popularne (wg rankingu), potem rzadkie alfabetycznie */
    search(q, mode, limit = 100) {
      const r = this._search(q, mode, this.big() ? 5000 : limit);
      // przekleństwa i slang (nie ma ich w wielkim słowniku) – też się wyszukują
      { const nq = norm(q); if (nq) { const re = /[*?]/.test(nq) ? new RegExp('^' + nq.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$') : null;
        const ok = w => re ? re.test(w) : mode === 'suffix' ? w.endsWith(nq) : mode === 'contains' ? w.includes(nq) : w.startsWith(nq);
        const add = Object.keys(SWEAR).filter(w => ok(w) && !r.items.includes(w)); if (add.length) { r.items = [...add, ...r.items]; r.total += add.length; } } }
      if (!this.big()) return r;
      const R = w => this.rank.get(w) || 1e9;
      r.items = r.items.map((w, i) => [w, R(w), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).slice(0, limit).map(x => x[0]);
      return r;
    },

    _search(q, mode, limit = 100) {
      q = norm(q);
      if (!q) return { total: 0, items: [] };
      const big = this.big();
      if (q.includes('*') || q.includes('?')) {
        const re = new RegExp('^' + q.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
        if (big) return big.pattern(re, q.split(/[*?]/)[0], limit);
        return this._filter(w => re.test(w), limit);
      }
      if (big) return mode === 'suffix' || mode === 'contains' ? big.scan(mode, q, limit) : big.prefix(q, limit);
      if (mode === 'suffix') return this._filter(w => w.endsWith(q), limit);
      if (mode === 'contains') return this._filter(w => w.includes(q), limit);
      return this._filter(w => w.startsWith(q), limit);
    },

    _filter(fn, limit) {
      const items = [];
      let total = 0;
      for (const w of this.words) {
        if (fn(w)) { total++; if (items.length < limit) items.push(w); }
      }
      return { total, items };
    },

    /* słowa zaczynające się od prefiksu – przez wyszukiwanie binarne */
    withPrefix(p, limit = 6) {
      if (!this.sorted) this.sorted = this.words.slice().sort();
      const a = this.sorted;
      let lo = 0, hi = a.length;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (a[mid] < p) lo = mid + 1; else hi = mid; }
      const out = [];
      for (let i = lo; i < a.length && a[i].startsWith(p); i++) out.push(a[i]);
      return out.sort((x, y) => this.rank.get(x) - this.rank.get(y)).slice(0, limit);
    },

    random(n = 1) {
      const out = [];
      for (let i = 0; i < n; i++) out.push(this.words[Math.floor(Math.random() * this.words.length)]);
      return out;
    },

    rhymes(w, limit = 15) {
      w = norm(w);
      const end = w.slice(-Math.min(3, Math.max(2, w.length - 1)));
      return this._filter(x => x !== w && x.endsWith(end) && x.length > 2, limit).items;
    },

    /* „cos” → „coś”, „gadac” → „gadać”: wariant z polskimi znakami, jeśli jest dużo popularniejszy */
    fixDiacritics(w) {
      const lw = w.toLowerCase();
      if (/[ąćęłńóśźż]/.test(lw) || lw.length < 2 || lw.length > 20) return w;
      if (/^(ze|za|zle|sa|co|czy|to|ta|te|ty|na|o|a|i|w|z|u|lez|moze|tez|juz)$/.test(lw) && !/^(zle|sa|lez|moze|tez|juz)$/.test(lw)) return w; // „ze” ≠ „że”, „to” ≠ „tó”
      const MAP = { a: 'aą', c: 'cć', e: 'eę', l: 'lł', n: 'nń', o: 'oó', s: 'sś', z: 'zźż' };
      let vars = [''];
      for (const ch of lw) {
        const opts = MAP[ch] || ch;
        const next = [];
        for (const v of vars) for (const o of opts) next.push(v + o);
        vars = next;
        if (vars.length > 4096) return w;
      }
      const own = this.rank.get(lw) || 1e9;
      let best = null, br = own;
      for (const v of vars) { const r = this.rank.get(v); if (r && r < br) { best = v; br = r; } }
      if (!best || best === lw || br * 5 > own) return w;
      return w[0] === w[0].toUpperCase() && w[0] !== w[0].toLowerCase() ? best[0].toUpperCase() + best.slice(1) : best;
    },
    fixText(t) { return this.ready ? t.replace(/\p{L}+/gu, x => this.fixDiacritics(x)) : t; },
    /* nieznane słowo → najpodobniejsze znane (literówki: „kotk” → „kotek”, „samohód” → „samochód”) */
    nearest(w) {
      const lw = w.toLowerCase();
      if (lw.length < 3 || lw.length > 30) return w; // bardzo długi ciąg liter (np. „aaaa…”) – nie szukamy, bo zawiesza aplikację
      const own = this.rank.get(lw) || 1e9;
      if (own < 150000) return w; // znane słowo (także slang: „matmą”, „elo”, „spoko”) – zostaw
      const big = this.big(), inBig = !!(big && big.has(lw));
      // błędy ortograficzne (u/ó, h/ch, rz/ż, ą/om…) – poprawiamy zawsze, gdy wyjdzie znane słowo
      const phon = x => x.replace(/ch/g, 'h').replace(/ó/g, 'u').replace(/rz/g, 'ż').replace(/om$/, 'ą').replace(/em$/, 'ę');
      const pick = (cands, max, ok) => { let best = null, br = max; for (const c of cands) { const r = this.rank.get(c); if (r && r < br && (!ok || ok(c))) { br = r; best = c; } } return best; };
      const e1 = this.edits1(lw), pw = phon(lw), samePhon = c => phon(c) === pw;
      let best = pick(e1, 100000, samePhon);
      if (!best) {
        if (own !== 1e9) best = pick(e1, own / 200);                   // rzadkie słowo, a obok dużo popularniejsze („twuj” → „twój”)
        else if (inBig) best = lw.length <= 4                           // jest w wielkim słowniku: tylko oczywiste literówki
          ? (/[^aeiouyąęó]$/.test(lw) && pick([...e1].filter(c => c.length === lw.length && c.slice(0, -1) === lw.slice(0, -1)), 5000)) || pick([...e1].filter(c => c.length === lw.length + 1), 5000) // krótkie: końcówka („kotk” → „kota”) albo brakująca litera
          : pick(e1, 5000);
        else best = pick(e1, lw.length <= 4 ? 20000 : 400000);         // nieznane słowo
      }
      if (!best && !inBig && lw.length >= 5) { const e2 = new Set(); for (const x of e1) for (const y of this.edits1(x)) e2.add(y); best = pick(e2, 100000, samePhon); }
      if (!best) return w;
      return w[0] !== lw[0] ? best[0].toUpperCase() + best.slice(1) : best;
    },
    edits1(w) {
      const out = new Set();
      for (let i = 0; i <= w.length; i++) {
        const a = w.slice(0, i), b = w.slice(i);
        if (b) out.add(a + b.slice(1));
        if (b.length > 1) out.add(a + b[1] + b[0] + b.slice(2));
        for (const c of ALPHABET) { if (b) out.add(a + c + b.slice(1)); out.add(a + c + b); }
      }
      out.delete(w); return out;
    },
    /* wiadomość użytkownika: polskie znaki + nieznane słowa zamienione na najpodobniejsze */
    fixInput(t) {
      if (!this.ready) return t;
      t = this.fixText(t);
      return t.replace(/(?<![\p{L}@#])\p{L}{3,}(?![\p{L}])/gu, x => /^\p{Lu}/u.test(x) && x !== x.toUpperCase() && t.indexOf(x) > 0 ? x : this.nearest(x));
    },

    suggest(w, limit = 5) {
      w = norm(w);
      const found = new Set();
      for (let i = 0; i <= w.length; i++) {
        const a = w.slice(0, i), b = w.slice(i);
        if (b) found.add(a + b.slice(1));                                   // usunięcie
        if (b.length > 1) found.add(a + b[1] + b[0] + b.slice(2));          // zamiana
        for (const c of ALPHABET) {
          if (b) found.add(a + c + b.slice(1));                             // podmiana
          found.add(a + c + b);                                             // wstawienie
        }
      }
      found.delete(w);
      const R = x => this.rank.get(x) || 1e9;
      return [...found].filter(x => this._has(x))
        .sort((x, y) => R(x) - R(y))
        .slice(0, limit);
    },

    /* Krótka analiza słowa – zawsze coś powie, nigdy „nie znam” */
    analyze(word, detailed) {
      const w = norm(word);
      const r = this.rankOf(w);
      const known = !!r || this._has(w);
      const rule = SUFFIX_RULES.find(([re]) => re.test(w));
      let pos = rule ? rule[1] : '';
      let parts = '';

      for (const p of PREFIXES) {
        if (w.startsWith(p) && w.length - p.length >= 3 && this.rank.has(w.slice(p.length))) {
          parts = p === 'nie' ? `zaprzeczenie „${w.slice(3)}”` : `${p}- + ${w.slice(p.length)}`;
          break;
        }
      }
      if (!parts && !known) {
        for (let i = 3; i <= w.length - 3 && !parts; i++) {
          const a = w.slice(0, i), b = w.slice(i);
          const ra = this.rank.get(a), rb = this.rank.get(b);
          if (ra && rb && ra < 150000 && rb < 150000) parts = `${a} + ${b}`;
          else if (/[oi]/.test(w[i]) && i + 4 <= w.length && this.rank.has(w.slice(i + 1)) && this.rank.get(w.slice(i + 1)) < 150000 && this.withPrefix(a, 1).length) {
            parts = `${a}-${w[i]}-${w.slice(i + 1)}`; pos = 'słowo złożone';
          }
        }
      }

      let family = [];
      for (let len = w.length - 1; len >= 3 && len >= Math.min(4, w.length - 1); len--) {
        const f = this.withPrefix(w.slice(0, len), 5).filter(x => x !== w);
        if (f.length >= 2) { family = f.slice(0, 3); break; }
      }

      const typo = !known && !parts ? this.suggest(w, 1)[0] : null;
      let out = `**${w}**`;
      if (typo) out += ` – pewnie chodzi o **${typo}**.`;
      else if (pos || parts) out += ` – ${pos || 'słowo'}${parts ? ': ' + parts : ''}.`;
      else if (/[qvx]|th|sh|ee|oo|ph/.test(w)) out += ' – wyraz obcy albo nazwa własna.';
      else out += ` – ${known ? 'słowo' : 'rzadkie słowo, może nazwa własna'}.`;
      if (family.length && !typo) out += ` Podobne: ${family.join(', ')}.`;
      if (detailed) {
        const syl = (w.match(VOWELS) || []).length;
        out += ` (${pl(w.length, 'litera', 'litery', 'liter')}, ${pl(syl, 'sylaba', 'sylaby', 'sylab')}${r ? ', #' + r.toLocaleString('pl-PL') : known ? ', rzadkie – ze słownika 5 mln' : ''})`;
      }
      return out;
    },

    /* liczenie słowami: „ile to 15 razy 4”, „policz 120 podzielić przez 8”, „2 do potęgi 10”, „pierwiastek z 81”, „20% z 150” */
    calc(text) {
      let t = norm(text).replace(/[?!=]+$/g, '').trim();
      const m = t.match(/^(?:a\s+)?(?:ile\s+(?:to\s+|jest\s+|wynosi\s+|b[eę]dzie\s+)?|policz\s+(?:mi\s+)?|oblicz\s+(?:mi\s+)?|wylicz\s+|podaj wynik\s+)?(.+)$/);
      if (!m) return null;
      let e = ' ' + m[1] + ' ';
      e = e.replace(/(\d+(?:[.,]\d+)?)\s*%\s*z\s*(\d+(?:[.,]\d+)?)/g, '($1/100*$2)')
        .replace(/pierwiastek\s+(?:kwadratowy\s+)?z\s*(\d+(?:[.,]\d+)?)/g, 'Math.sqrt($1)')
        .replace(/(\d+(?:[.,]\d+)?)\s*(?:do\s+)?(?:kwadratu|²)/g, '($1**2)')
        .replace(/(\d+(?:[.,]\d+)?)\s*(?:do\s+)?(?:sze[sś]cianu|³)/g, '($1**3)')
        .replace(/pierwiastek\s+sze[sś]cienny\s+z\s*(\d+(?:[.,]\d+)?)/g, 'Math.cbrt($1)')
        .replace(/\s(?:razy|pomno[żz]one przez|pomno[żz]y[cć] przez|x|×)\s/g, ' * ')
        .replace(/\s(?:plus|dodać|doda[cć]|i)\s/g, ' + ')
        .replace(/\s(?:minus|odjąć|odj[aą][cć]|mniej)\s/g, ' - ')
        .replace(/\s(?:podzieli[cć] przez|podzielone przez|dzielone przez|dzielone na|przez|:)\s/g, ' / ')
        .replace(/\s(?:do pot[eę]gi|do)\s/g, ' ** ').replace(/\^/g, '**').replace(/(\d),(\d)/g, '$1.$2').replace(/\s+/g, ' ').trim();
      if (!/\d/.test(e) || !/[-+*/]|Math/.test(e) || !/^(?:[\d\s+\-*/().]|Math\.sqrt|Math\.cbrt)+$/.test(e)) return null;
      try {
        const v = Function('"use strict";return (' + e + ')')();
        if (typeof v !== 'number' || !isFinite(v)) return null;
        const r = Math.round(v * 1e10) / 1e10;
        const shown = m[1].replace(/\s+/g, ' ').trim();
        return `${shown} = **${r.toLocaleString('pl-PL', { maximumFractionDigits: 10 })}** 🧮`;
      } catch (err) { return null; }
    },

    /* ---------- odpowiedzi (krótkie) ---------- */
    reply(msg) {
      const raw = msg.trim();
      const t = norm(raw).replace(/[?!.]+$/g, '');
      const fmt = n => n.toLocaleString('pl-PL');
      let m;

      if (/^(cze[sś][cć]|hej|siema|elo|witaj|dzie[nń] dobry|dobry wiecz[oó]r|hejka|yo)(?=$|[\s,!])/.test(t))
        return pick(['Cześć! 🐦 W czym pomóc?', 'Hej! Co dziś robimy?', 'Siema! 🐦']);

      if (/^(pomoc|help|co umiesz|co potrafisz)/.test(t)) return HELP;

      if (/(kim|czym) jeste[sś]|jak si[eę] nazywasz|twoje imi[eę]|jak (ty )?masz na imi[eę]/.test(t))
        return 'Jestem **DziobSi** – Dziob Inteligence, Twój ptasi asystent AI 🐦';

      if (/ile (znasz )?s[lł][oó]w|ile masz s[lł][oó]w/.test(t)) return `${fmt(this.total())} słów! 📚`;
      if (/jak si[eę] masz|co u ciebie|co tam/.test(t)) return 'Świetnie, dzięki! A u Ciebie?';
      if (/co robisz/.test(t)) return 'Czekam na Twoje pytanie 🐦';
      if (/(dzi[eę]kuj[eę]|dzi[eę]ki|thx)/.test(t)) return 'Proszę! 🐦';
      if (/^(ok|okej|spoko|dobrze|super|fajnie|git|xd|haha)\b/.test(t)) return pick(['👍', 'Spoko! 🐦', 'Super!']);
      if (/(?<!\p{L})(opowiedz )?(dowcip|żart|zart|kawa[lł])/u.test(t)) return joke();

      if (/(kt[oó]ra (jest )?godzina|jaka godzina)/.test(t))
        return `${new Date().toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })} 🕐`;
      if (/(jaki (jest |mamy )?(dzi[sś] |dzisiaj )?dzie[nń]|jaka (jest )?data|kt[oó]rego (jest |mamy )?dzi[sś]|jaki (mamy|jest) (dzi[sś] )?miesi[aą]c)/.test(t))
        return new Date().toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ' 📅';

      if (window.Talk) { const d = window.Talk.define(t); if (d) return d; }

      if ((m = t.match(/rym(?:y|u)? (?:do|na) (\S+)/))) {
        const r = this.rhymes(m[1], 8);
        return r.length ? `Rymy do „${m[1]}”: ${r.join(', ')} 🎵` : 'Trudny rym! Spróbuj innego słowa.';
      }

      if ((m = t.match(/(?:policz|oblicz|ile to|ile jest)\s*(.+)/)) || /^[\d\s+\-*/().,^%x×:]+$/.test(t)) {
        const expr = (m ? m[1] : t).replace(/×|x/g, '*').replace(/:/g, '/').replace(/,/g, '.').replace(/\^/g, '**');
        if (/^[\d\s+\-*/().%]+$/.test(expr) && /\d/.test(expr)) {
          try {
            const v = Function('"use strict";return (' + expr + ')')();
            if (typeof v === 'number' && isFinite(v)) return `To jest **${fmt(Math.round(v * 1e10) / 1e10)}** 🧮`;
          } catch (e) { /* nie wyrażenie */ }
        }
      }

      if (window.Talk) { const ans = window.Talk.answer(raw, this); if (ans) return ans; }

      // zwykła rozmowa (bez mózgu AI): reaguj na temat wiadomości
      for (const [re, answers] of TOPICS) if (re.test(t)) return pick(answers);
      const aiMissing = !(window.DziobLLM && window.DziobLLM.ready);
      if (/\?\s*$/.test(raw) || /^(jak|co|kto|gdzie|kiedy|dlaczego|czemu|ile|czy|jaki|jaka|jakie|kt[oó]r)/.test(t)) {
        return aiMissing
          ? 'Na takie pytania odpowiada pełny Mózg AI 🧠 Pobierz go raz w Ustawieniach (~1 GB) – potem zrozumiem każde pytanie, także bez internetu.'
          : pick(['Hmm, nie jestem tego pewien 🤔 Możesz zapytać inaczej?', 'Dobre pytanie! Opowiedz mi więcej, to spróbuję pomóc 🐦']);
      }
      // jedno słowo: reakcja na to słowo (a nie ogólnik)
      const one = t.match(/^\p{L}{3,}$/u);
      if (one) {
        const w = t;
        return pick([`„${w}” – co chcesz o tym wiedzieć? 🐦`, `${w.charAt(0).toUpperCase() + w.slice(1)}? Opowiedz, o co chodzi 🐦`]);
      }
      return pick(['Opowiedz mi więcej! 🐦', 'Ciekawe! I co było dalej?', 'Brzmi ciekawie! Mów dalej 🐦', 'Rozumiem! A co dalej? 🐦']);
    },
  };

  function norm(s) { return String(s || '').trim().toLowerCase().replace(/^["„”'«»]+|["„”'«»,.;:!?]+$/g, ''); }

  // odmiana: pl(3,'słowo','słowa','słów') -> '3 słowa'
  function pl(n, one, few, many) {
    const d = n % 10, dd = n % 100;
    const f = n === 1 ? one : (d >= 2 && d <= 4 && (dd < 12 || dd > 14) ? few : many);
    return n.toLocaleString('pl-PL') + ' ' + f;
  }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  const JOKES = [
    'Dlaczego DziobSi nigdy się nie gubi? Bo zawsze wskazuje dziobem właściwy kierunek! 🐦',
    'Co mówi ptak, który zna 5 000 000 słów? Nic – bo nie może się zdecydować, którego użyć! 😄',
    'Jaki jest ulubiony przedmiot DziobSi w szkole? Ćwir-matematyka! 🧮',
    'Dlaczego wróbel nie korzysta z internetu? Bo woli ćwierkać na żywo! 🐦',
    'Przychodzi baba do lekarza, a lekarz też baba. 😄',
    'Co robi informatyk na plaży? Surfuje. 🏄',
    'Dlaczego komputer poszedł do lekarza? Bo złapał wirusa! 🤒',
    'Jak nazywa się ryba, która gra na pianinie? Pianinka. 🐟',
    'Co mówi zero do ósemki? Fajny pasek! 0️⃣',
    'Dlaczego matematyk nie lubi lasu? Bo tam za dużo pierwiastków! 🌲',
    'Jasiu, czemu się spóźniłeś? – Bo tabliczka mówiła: „Szkoła – zwolnij”! 🏫',
    'Jak się nazywa ślimak bez skorupy? Bezdomny. 🐌',
    'Co robi pszczoła w siłowni? Bzzzicepsy! 🐝',
    'Dlaczego krowa nie gra w piłkę? Bo ciągle muczy, a nie strzela. 🐄',
    'Jak smok gasi urodzinowe świeczki? Bardzo ostrożnie! 🐉',
  ];
  let lastJoke = -1;
  const joke = () => { let i; do { i = Math.floor(Math.random() * JOKES.length); } while (i === lastJoke && JOKES.length > 1); lastJoke = i; return JOKES[i]; };


  const HELP = `**W czym pomogę:**
• po prostu ze mną pogadaj 🐦
• zadaj dowolne pytanie (pełny Mózg AI – Ustawienia)
• rymy do …
• policz 2+2
• napisz kod … / zrób grę
• opowiedz dowcip`;

  // tematy rozmowy dla trybu podstawowego
  const TOPICS = [
    [/szko[lł]|lekcj|nauczyciel|klas[aeięy]|sprawdzian|kartk[oó]wk/, ['Szkoła potrafi zmęczyć! 📚 Jaki przedmiot lubisz najbardziej?', 'Jak tam w szkole? Coś ciekawego się dziś wydarzyło?']],
    [/\bgr[aęy]\b|gram |gra[lł]|minecraft|fortnite|roblox|konsol|playstation|xbox/, ['Lubisz grać? 🎮 W co grasz najczęściej?', 'Gry są super! Napisz „zrób grę o …”, a zbuduję Ci własną 🎮']],
    [/\bpies|psa\b|psem|piesek|kot\b|kota\b|kotek|zwierz/, ['Uwielbiam zwierzaki! 🐾 Jak się nazywa?', 'Zwierzęta są najlepsze! Masz jakieś w domu?']],
    [/jedzeni|jem\b|zjad|obiad|[sś]niadani|kolacj|pizz|głodn|glodn/, ['Mniam! 😋 Co najbardziej lubisz jeść?', 'Smacznego! 🍽️ Sam gotowałeś?']],
    [/pogod|deszcz|śnieg|snieg|słońc|slonc|zimno|ciepło|cieplo/, ['Pogoda potrafi zaskoczyć! ☀️🌧️ Lubisz taką aurę?', 'Mam nadzieję, że jest przyjemnie! Wolisz słońce czy deszcz?']],
    [/film|serial|netflix|bajk|kino/, ['Oglądanie to świetny relaks! 🎬 Co ostatnio widziałeś?', 'Lubię dobre historie! Jaki jest Twój ulubiony film?']],
    [/muzyk|piosenk|śpiew|spiew|słucham|slucham|rap|rock/, ['Muzyka poprawia humor! 🎶 Czego słuchasz?', 'Ja lubię ćwierkanie o poranku 🐦 A Ty jaką muzykę?']],
    [/pi[lł]k|sport|trening|biega|rower|basen|p[lł]ywa/, ['Ruch to zdrowie! 💪 Często trenujesz?', 'Super! Jaki sport lubisz najbardziej?']],
    [/mam[aey]\b|tat[aey]\b|brat|siostr|rodzin|babci|dziadk/, ['Rodzina jest ważna 💛 Opowiesz mi coś o nich?', 'Fajnie! Spędzacie razem czas?']],
    [/prac[aęy]|szef|biur/, ['Praca bywa męcząca – pamiętaj o przerwach ☕', 'Jak Ci dziś minęła praca?']],
  ];

  Brain.joke = joke;
  window.Brain = Brain;
})();

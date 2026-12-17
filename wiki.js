/* DziobSi – wiedza z internetu: polska Wikipedia (encyklopedia, nie AI; darmowa, bez klucza). */
(function () {
  'use strict';

  const API = 'https://pl.wikipedia.org/w/api.php';

  // Czy to pytanie o wiedzę (a nie o DziobSi czy samopoczucie)? Zwraca temat do wyszukania albo null.
  // rozmowa, opinia, prośba o pomysł – na to DziobSi odpowiada sam, bez szukania w internecie
  const NOUN_SZ = /^(kosz|mysz|grosz|kapelusz|listonosz|gulasz|afisz|tusz|marsz|plusz|klawisz|kalosz|arkusz|pasz|wąsz|brzusz|kapsz|dmuchawiec)$/;
  // wtrącenia na początku („kurwa ile…”, „ej, kto…”) nie zmieniają pytania
  const strip = t => t.replace(/^((kurwa|kurde|ja pierdolę|ja pierdole|cholera|ej|eh|no|a|hej|weź|słuchaj|dobra|ok|okej)[\s,!.]+)+/i, '');
  function chatty(low) {
    if (/(^|\s)(ty|ciebie|cię|cie|tobie|tobą|twoj\p{L}*|twój|dziobsi|mnie|mi|ja|mój|moja|moje|moim|mam|jestem|lubię|lubisz|kochasz|nas|my|wy|wam|was)(\s|$)/u.test(low)) return true;
    if (/^(jak się masz|co słychać|co u|co robisz|ok|okej|dobrze|cześć|hej|siema|elo|witaj|dzięki|dziękuję|zaproponuj|wymyśl|opowiedz (mi )?(coś|żart|bajkę|historię|dowcip)|powiedz (mi )?(coś|żart)|pogadajmy|pogadamy|zagrajmy|pomóż|poradź|co (sądzisz|myślisz)|nudzi)/.test(low)) return true;
    // czasownik w 2. osobie (masz, robisz, wiesz, myślisz, umiesz…) = pytanie do DziobSi, nie o świat
    return (low.match(/\p{L}+/gu) || []).some(w => w.length > 3 && /(asz|esz|isz|ysz|cie)$/.test(w) && !NOUN_SZ.test(w) && !/^(wiesz|znasz)$/.test(w));
  }

  function topicOf(text) {
    const t = strip(text.trim().replace(/[?!.…]+$/, '').trim());
    const low = t.toLowerCase();
    if (chatty(low)) return null;
    if (/(^|\s)(ty|ciebie|cię|cie|tobie|tobą|twoj\p{L}*|twój|dziobsi|mnie|mi|ja|mój|moja|moje)(\s|$)/u.test(low)) return null;
    if (/^(jak się masz|co słychać|co u ciebie|co robisz|ok|dobrze|cześć|hej)/.test(low)) return null;
    const pats = [
      /^(?:a\s+)?(?:co to (?:jest|są|był[aoy]?|znaczy)|czym (?:jest|są|był[aoy]?)|co oznacza|definicja)\s+(.{2,80})$/iu,
      /^(?:a\s+)?(?:kim (?:jest|był[aoy]?|są|byli)|kto to (?:jest|był[aoy]?))\s+(.{2,80})$/iu,
      /^(?:a\s+)?(?:gdzie (?:leży|leżą|jest|są|znajduje się|znajdują się|mieszka))\s+(.{2,80})$/iu,
      /^(?:opowiedz(?: mi)?|powiedz(?: mi)?|co wiesz|napisz(?: mi)?|wyjaśnij(?: mi)?|wytłumacz(?: mi)?)\s+(?:coś\s+)?(?:o|czym jest|co to)\s+(.{2,80})$/iu,
      /^(?:kto (?:wynalazł|odkrył|napisał|namalował|zbudował|założył|wymyślił|stworzył|skomponował|zagrał))\s+(.{2,80})$/iu,
      /^(?:kiedy (?:był[aoy]?|urodził[aoy]?|zmarł[aoy]?|powstał[aoy]?|wybuchł[aoy]?|odbył[aoy]? się)|w którym roku|jak (?:daleko|wysok\p{L}+|duż\p{L}+) jest|ile (?:lat ma|ma lat|mieszkańców|wynosi|waży|kosztuje))\s+(.{2,80})$/iu,
    ];
    for (const re of pats) { const m = t.match(re); if (m) return { topic: m[1].trim(), full: t }; }
    return null;
  }

  // Szersze: czy warto się doinformować? (każde pytanie o świat, także bez typowego początku)
  function wantsInfo(text) {
    // tylko wyraźne pytania encyklopedyczne (co to jest…, kim był…, gdzie leży…, w którym roku…);
    // resztę – rozmowę, opinie, proste pytania, liczenie – DziobSi ogarnia sam, bez Wikipedii
    const q = topicOf(text);
    if (!q) return null;
    if ((q.topic.match(/\p{L}{2,}/gu) || []).length > 6) return null; // długie zdanie to nie hasło z encyklopedii
    return { ...q, loose: true };
  }

  async function get(url, signal) {
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error('Wikipedia: ' + res.status);
    return res.json();
  }

  // Odpowiedź: 2–3 pierwsze zdania hasła + źródło
  async function answer(text, timeoutMs = 7000, nSent = 2) {
    const q = typeof text === 'string' ? topicOf(text) : text;
    if (!q) return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const direct = /^(?:kiedy|w którym roku|ile|jak|dlaczego|z czego|jaka jest|jaki jest|jakie są|który|która)\s/i.test(q.full);
      // szukane całym pytaniem: hasło musi dotyczyć tego, o co pytano (np. nie film „Ziemia obiecana” dla „ile lat ma ziemia”)
      const stem = w => w.toLowerCase().slice(0, Math.max(4, w.length - 3));
      const fits = t => { const tw = (t.replace(/\([^)]*\)/g, '').match(/\p{L}{4,}/gu) || []).map(stem); return tw.length > 0 && tw.every(x => q.full.toLowerCase().includes(x)); };
      const findTitle = async (s, strict) => {
        const d = await get(`${API}?action=query&format=json&origin=*&list=search&srlimit=5&srsearch=${encodeURIComponent(s)}`, ctrl.signal);
        const hits = ((d.query && d.query.search) || []).map(h => h.title);
        if (strict) return hits.find(fits) || null;
        // hasła-pułapki: film, miasto, album… o tej samej nazwie (np. „Symetria” – film, „Edison” – miasto)
        const BAD = /\((film|serial|album|singel|piosenka|miasto|wie[sś]|gmina|miejscowo[sś][cć]|powie[sś][cć]|gra komputerowa|zesp[oó][lł]|ujednoznacznienie|stacja|statek|okr[eę]t)[^)]*\)/i;
        const tw = (s.toLowerCase().match(/\p{L}{3,}/gu) || []).map(stem);
        const all = h => tw.length > 0 && tw.every(w => h.toLowerCase().includes(w));
        const wantsMedia = /film|serial|album|piosenk|miasto|miejscowo/i.test(q.full);
        return hits.find(h => all(h) && (wantsMedia || !BAD.test(h))) || hits.find(h => wantsMedia || !BAD.test(h)) || hits[0] || null;
      };
      // najpierw sam temat (np. „fotosynteza”), a dla „kiedy/ile/jak…” – całe pytanie
      let title = await findTitle(direct ? q.full : q.topic, direct || q.loose);
      if (!title && direct) title = await findTitle(q.topic, true);
      if (!title) return null;
      const d = await get(`${API}?action=query&format=json&origin=*&prop=extracts&exintro=1&explaintext=1&exsentences=6&redirects=1&titles=${encodeURIComponent(title)}`, ctrl.signal);
      const page = Object.values((d.query && d.query.pages) || {})[0];
      let ext = page && page.extract ? page.extract.replace(/\[[a-z0-9 ]{1,6}\]/gi, '').replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').trim() : '';
      if (!ext || /może odnosić się do|może oznaczać:|ujednoznacznienie/i.test(ext)) return null;
      if (!/film|serial|album|piosenk|miasto|miejscowo|wie[sś]/i.test(q.full) && /^[^.]{0,120}\b(dramat filmowy|film (fabularny|animowany|z \d{4})|serial telewizyjny|album studyjny|miejscowo[sś][cć] w|miasto w hrabstwie|wie[sś] w)/i.test(ext)) return null;
      // usuń obcojęzyczne nazwy („łac. …, niem. …”) i dziel na zdania, nie tnąc na skrótach (ur., m.in., r.)
      ext = ext.replace(/,?\s*(?:łac|niem|ang|gr|fr|ros|wł|hiszp|cz|ukr|lit|biał|słow|węg|jid|hebr|arab|port|niderl|szw|dun|norw|fiń|jap|chiń|kor|tur|stgr|stpol)\.\s[^,–—]*[^,–—\s](?=\s*[,–—])/g, '').replace(/\s+,/g, ',').replace(/,\s*([–—])/g, ' $1');
      const ABBR = /(?:^|\s)(?:ur|zm|ok|tzw|np|m\.in|r|w|św|im|gen|płk|ks|dr|prof|tj|ang|łac|niem|wg|ul|pl|al|tys|mln|mld|nr|godz|min|km|cm|kg|pn|pd|wsch|zach|p\.n\.e|n\.e|[A-ZŁŚŻŹ])\.$/i;
      const sentences = []; let cur = '';
      for (const part of ext.split(/(?<=[.!?])\s+/)) { cur += (cur ? ' ' : '') + part; if (!ABBR.test(cur)) { sentences.push(cur); cur = ''; } }
      if (cur) sentences.push(cur);
      // zdania, które naprawdę odpowiadają na pytanie (a nie losowy kawałek hasła):
      // pierwsze (definicja) + te z najwięcej słów z pytania i pasujące do jego rodzaju (kiedy → rok, gdzie → położenie, ile → liczba)
      const qw = (q.full.toLowerCase().match(/\p{L}{4,}/gu) || []).map(stem).filter(w => !/^(jaki|jaka|jakie|kiedy|gdzie|który|któr|dlacz|czemu|ile|jest|był|była|było|znaczy|oznacz)/.test(w));
      const low = q.full.toLowerCase();
      const kind = /^(kiedy|w którym roku)/.test(low) ? /\b(1\d{3}|20\d{2})\b|wiek/ : /^gdzie/.test(low) ? /(położon|leży|znajduj|w województwie|nad |przy |w pobliżu|na terenie|stolic)/ : /^(ile|jak (daleko|wysok|duż))/.test(low) ? /\d/ : /^(dlaczego|czemu|po co|jak działa)/.test(low) ? /(ponieważ|dlatego|dzięki|powod|wynik|sprawia|przez to)/ : null;
      const score = x => { const xl = x.toLowerCase(); return qw.filter(w => xl.includes(w)).length + (kind && kind.test(xl) ? 2 : 0) - (x.length > 260 ? 1 : 0); };
      const pick = new Set([0]);
      sentences.map((x, i) => ({ i, sc: i ? score(x) : -1 })).filter(o => o.i && o.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, nSent - 1).forEach(o => pick.add(o.i));
      if (pick.size < Math.min(2, nSent) && sentences.length > 1) pick.add(1);
      ext = [...pick].sort((a, b) => a - b).map(i => sentences[i]).join(' ').trim();
      return { text: ext, title: page.title, url: 'https://pl.wikipedia.org/wiki/' + encodeURIComponent(page.title.replace(/ /g, '_')).replace(/\(/g, '%28').replace(/\)/g, '%29') };
    } catch (e) {
      return null;
    } finally { clearTimeout(timer); }
  }

  // Doinformowanie się przed odpowiedzią: kilka faktów z encyklopedii, które Mózg AI przerobi na własną odpowiedź
  async function research(text, timeoutMs = 6000) {
    const q = wantsInfo(text);
    if (!q) return null;
    const r = await answer(q, timeoutMs, 3);
    return r ? { facts: r.text.slice(0, 450), title: r.title, url: r.url } : null;
  }

  window.DziobWiki = { answer, research, topicOf, wantsInfo };
})();

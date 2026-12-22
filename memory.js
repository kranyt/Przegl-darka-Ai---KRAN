/* DziobSi – pamięć: fakty o użytkowniku zapamiętywane z rozmowy (zostają po zamknięciu aplikacji). */
(function () {
  'use strict';
  let Mem_isMeme;

  const KEY = 'dziobsi:memory';
  const NAME_KEY = 'dziobsi:talk:name'; // wspólne z talk.js
  const MAX = 30;
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  const save = f => { try { localStorage.setItem(KEY, JSON.stringify(f)); } catch (e) { /* brak */ } };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const clean = s => s.replace(/[.!?…]+$/, '').replace(/\s+/g, ' ').trim();
  // „lubię moją mamę” -> „lubi swoją mamę”
  const third = s => s.replace(/\b(mój|moja|moje|mojego|mojej|moim|moją|moich)\b/g, m => ({ mój: 'swój', moja: 'swoja', moje: 'swoje', mojego: 'swojego', mojej: 'swojej', moim: 'swoim', moją: 'swoją', moich: 'swoich' }[m]));
  const NOT_NAMES = /^(tu|tutaj|tam|zmęczon\p{L}*|głodn\p{L}*|smutn\p{L}*|szczęśliw\p{L}*|chor\p{L}*|w|we|na|z|ze|od|do|po|nie|już|juz|teraz|sam|sama|tak|ok)$/iu;

  // memy i slang z TikToka – to nie są imiona („mam na imię six seven”)
  const MEMES = /^(six|seven|sigma|skibidi|rizz|rizzler|gyatt|ohio|aura|mewing|npc|cringe|sus|slay|bruh|bro|lol|xd|noob|chad|fanum|tax|delulu|based|goat|pog|kek|yeet|amogus|sheesh|tung|sahur|bombardiro|crocodilo|tralalero|tralala|brainrot|grimace|livvy|bussin|cap|nocap|ratio|w|l|alpha|beta|bot|admin|user|test|nikt|nic|ziomek|ziom|typ|mordo|byku|essa|kox|giga|mega|chill|vibe|vibes|pro|gamer|one|two|three|four|five|eight|nine|ten|zero|jeden|dwa|trzy|cztery|pięć|sześć|siedem|osiem|dziewięć|dziesięć|hej|siema|elo|yo|haha|hahaha|xddd)$/iu;
  const isName = (w, after) => !NOT_NAMES.test(w) && !MEMES.test(w) && !/^\d/.test(w) && !(after && MEMES.test(after));
  Mem_isMeme = t => /(six[\s-]*seven|\b67\b|sze[sś][cć] siedem|skibidi|sigma|rizz|gyatt|ohio|mewing|fanum|tung tung|tralalero|bombardiro|brainrot)/i.test(t);

  let all = load(); // [{k:'name'|'like:...', t:'tekst', ts, c: id czatu}]
  // pamięć między czatami (ustawienie): wyłączona = każdy czat pamięta tylko to, co usłyszał w nim samym
  const CROSS_KEY = 'dziobsi:memory:cross';
  let cross = (() => { try { return localStorage.getItem(CROSS_KEY) !== '0'; } catch (e) { return true; } })();
  let chat = null;
  // przy pamięci między czatami ta sama rzecz (np. imię) z kilku czatów – wygrywa najnowsza
  const vis = () => {
    if (!cross) return all.filter(f => f.c === chat);
    const by = new Map();
    for (const f of all) { const o = by.get(f.k); if (!o || (f.ts || 0) >= (o.ts || 0)) by.set(f.k, f); }
    return all.filter(f => by.get(f.k) === f);
  };

  const Mem = {
    cross() { return cross; },
    setCross(on) { cross = !!on; try { localStorage.setItem(CROSS_KEY, on ? '1' : '0'); } catch (e) { /* brak */ } },
    setChat(id) { chat = id; },
    list() { return vis().map(f => f.t); },
    name() { const f = vis().find(x => x.k === 'name'); if (f) return f.v; if (!cross) return null; try { return JSON.parse(localStorage.getItem(NAME_KEY)); } catch (e) { return null; } },

    set(k, t, v) {
      const i = all.findIndex(f => f.k === k && (cross || f.c === chat));
      const item = { k, t, v, ts: Date.now(), c: chat };
      if (i >= 0) { if (all[i].t === t) return false; all[i] = item; } else all.push(item);
      if (all.length > MAX * 3) all = all.slice(-MAX * 3);
      save(all);
      if (k === 'name') { try { localStorage.setItem(NAME_KEY, JSON.stringify(v)); } catch (e) { /* brak */ } }
      return true;
    },
    remove(i) { const f = vis()[i]; all = all.filter(x => x !== f); save(all); },
    clear() { all = []; save(all); try { localStorage.removeItem(NAME_KEY); } catch (e) { /* brak */ } },

    /* Wyciąga fakty z wiadomości. prevBot = poprzednia odpowiedź DziobSi (np. pytanie o imię). Zwraca listę nowych faktów. */
    learn(text, prevBot) {
      const added = [];
      const add = (k, t, v) => { if (this.set(k, t, v)) added.push(t); };
      const raw = text.trim();
      const low = raw.toLowerCase();
      let m;

      // imię
      if ((m = raw.match(/(?:mam na imi[eę]|nazywam si[eę]|mów mi|mow mi|jestem)\s+([A-ZŁŚŻŹĆŃÓ]\p{L}{1,20})(?:[\s-]+(\p{L}+))?/u)) ||
          (m = low.match(/(?:mam na imi[eę]|nazywam si[eę]|mów mi|mow mi)\s+(\p{L}{2,20})(?:[\s-]+(\p{L}+))?/u))) {
        if (isName(m[1], m[2])) add('name', `Ma na imię ${cap(m[1])}`, cap(m[1]));
      } else if (prevBot && /(jak (masz na imi[eę]|si[eę] nazywasz)|twoje imi[eę]|imi[eę]\?)/i.test(prevBot) &&
                 (m = raw.match(/^(\p{L}{2,20})[.!]?$/u)) && isName(m[1])) {
        add('name', `Ma na imię ${cap(m[1])}`, cap(m[1]));
      }
      // wiek, miejsce
      if ((m = raw.match(/mam (\d{1,3}) (?:lat|lata|rok)/i)) && +m[1] > 0 && +m[1] <= 120) add('age', `Ma ${m[1]} lat`, m[1]);
      if ((m = raw.match(/mieszkam (?:w|we|na) ([\p{L} -]{2,30}?)(?:[.,!?]|$| i | a )/iu))) add('city', `Mieszka w ${cap(clean(m[1]))}`, m[1]);
      if ((m = low.match(/chodz[eę] do (\d+\.? ?klasy|szko[lł]y [\p{L} ]{2,25}|przedszkola|liceum|technikum)/u))) add('school', `Chodzi do ${clean(m[1])}`, m[1]);
      // upodobania
      if ((m = raw.match(/(?:^|[\s,])nie lubi[eę] ([^.,!?]{2,40})/iu))) add('dislike:' + clean(m[1]).toLowerCase(), `Nie lubi: ${third(clean(m[1]))}`);
      else if ((m = raw.match(/(?:^|[\s,])(?:bardzo |naprawd[eę] )?(lubi[eę]|kocham|uwielbiam) ([^.,!?]{2,40})/iu)) && !/^(ci[eę]|ciebie|was|dziobsi|t[eę] (apk|aplikacj)|apk|aplikacj|twoj)/iu.test(m[2])) {
        const v = m[1].toLowerCase();
        add('like:' + clean(m[2]).toLowerCase(), `${v.startsWith('lubi') ? 'Lubi' : v === 'kocham' ? 'Kocha' : 'Uwielbia'}: ${third(clean(m[2]))}`);
      }
      if ((m = raw.match(/(?:m[oó]j|moja|moje) ulubion\p{L}* (\p{L}+) to ([^.,!?]{2,30})/iu))) add('fav:' + m[1].toLowerCase(), `Ulubion${/a$/i.test(m[1]) ? 'a' : /e$/i.test(m[1]) ? 'e' : 'y'} ${m[1].toLowerCase()}: ${clean(m[2])}`);
      // zwierzęta i rodzina
      if ((m = raw.match(/mam (psa|kota|chomika|kr[oó]lika|rybki|papug[eę]|[zż][oó][lł]wia|śwink[eę] morsk[aą]|brata|siostr[eę]|dw[oó]ch braci|dwie siostry)(?:,?\s+(?:o imieniu|imieniem|kt[oó]r\p{L}+ (?:ma na imi[eę]|nazywa si[eę]))\s+(\p{L}+)|\s+([A-ZŁŚŻŹĆŃÓ]\p{L}+))?/iu))) {
        const who = m[1].toLowerCase(), nm = m[2] ? cap(m[2]) : m[3];
        add('has:' + who, nm ? (m[2] ? `Ma ${who} o imieniu ${nm}` : `Ma ${who}: ${nm}`) : `Ma ${who}`);
      }
      if ((m = raw.match(/(?:^|[\s,])interesuj[eę] si[eę] ([^.,!?]{2,40})/iu))) add('like:' + clean(m[1]).toLowerCase(), `Interesuje się: ${third(clean(m[1]))}`);
      if ((m = raw.match(/(?:^|[\s,])(?:cz[eę]sto |du[zż]o )?gram w ([^.,!?]{2,30})/iu)) && !/^(to|t[eę]|co)\b/i.test(m[1])) add('play:' + clean(m[1]).toLowerCase(), `Gra w ${clean(m[1])}`);
      if ((m = raw.match(/(m[oó]j|moja) (pies|kot|chomik|kr[oó]lik|papuga|brat|siostra|przyjaciel|przyjaci[oó][lł]ka|kumpel|dziewczyna|ch[lł]opak) (?:ma na imi[eę]|nazywa si[eę]) (\p{L}{2,20})/iu)) && isName(m[3])) { const acc = { pies: 'psa', kot: 'kota', chomik: 'chomika', królik: 'królika', krolik: 'królika', papuga: 'papugę', brat: 'brata', siostra: 'siostrę', przyjaciel: 'przyjaciela', przyjaciółka: 'przyjaciółkę', przyjacolka: 'przyjaciółkę', kumpel: 'kumpla', dziewczyna: 'dziewczynę', chłopak: 'chłopaka', chlopak: 'chłopaka' }[m[2].toLowerCase()] || m[2].toLowerCase(); add('has:' + acc, `Ma ${acc} o imieniu ${cap(m[3])}`); }
      // jawna prośba
      if (!added.length && (m = raw.match(/^zapami[eę]taj(?:\s*[,:]?\s*(?:[zż]e|to))?[,:]?\s+(.{3,100})$/iu))) add('note:' + clean(m[1]).toLowerCase(), `Prosił(a), by zapamiętać: „${clean(m[1])}”`);
      return added;
    },

    /* pytania o zapamiętane rzeczy – odpowiedź prosto z pamięci (zawsze poprawna) */
    recall(text) {
      const t = text.toLowerCase().replace(/[?!.]+$/, '').trim();
      const facts = vis();
      const get = k => facts.find(f => f.k === k);
      const has = p => facts.find(f => f.k.startsWith(p));
      if (/^(a )?jak (ja )?(mam na imi[eę]|si[eę] nazywam)|^pami[eę]tasz (jak mam na imi[eę]|moje imi[eę])/.test(t)) {
        const n = this.name(); return n ? `Masz na imię ${n}! 🐦` : 'Jeszcze mi nie powiedziałeś 🙂 Jak masz na imię?';
      }
      if (/^(a )?ile (ja )?mam lat/.test(t)) { const f = get('age'); return f ? `Masz ${f.v} lat 🎂` : 'Nie mówiłeś mi jeszcze, ile masz lat 🙂'; }
      if (/^(a )?gdzie (ja )?mieszkam/.test(t)) { const f = get('city'); return f ? f.t.replace('Mieszka', 'Mieszkasz') + ' 🏠' : 'Nie wiem jeszcze, gdzie mieszkasz 🙂'; }
      if (/jak (ma na imi[eę]|si[eę] nazywa) m[oó]j (pies|kot|chomik|kr[oó]lik|brat)|jak (ma na imi[eę]|si[eę] nazywa) moja (siostra|papuga|świnka)/.test(t)) {
        const sp = (t.match(/m[oó]j (pies|kot|chomik|kr[oó]lik|brat)|moja (siostra|papuga|świnka)/) || [])[0] || '';
        const acc = { pies: 'psa', kot: 'kota', chomik: 'chomika', królik: 'królika', krolik: 'królika', brat: 'brata', siostra: 'siostr', papuga: 'papug', świnka: 'śwink' }[sp.split(' ')[1]] || '';
        const f = facts.find(x => /o imieniu|: /.test(x.t) && x.k.startsWith('has:' + acc)) || facts.find(x => /o imieniu|: /.test(x.t) && x.k.startsWith('has:'));
        return f ? f.t.replace(/^Ma /, 'Masz ') + ' 🐾' : 'Jeszcze mi nie mówiłeś, jak ma na imię 🙂 Powiesz?';
      }
      if (/^(a )?(co (ja )?(lubi[eę]|lubi[eę] robi[cć]|lubi[eę] je[sś][cć]|kocham|uwielbiam)|w co (ja )?(lubi[eę] )?gram|czym (ja )?si[eę] interesuj[eę]|co wiesz o moich (zainteresowaniach|hobby))$/.test(t)) {
        const l = facts.filter(f => /^(like|play|fav):/.test(f.k)).map(f => f.t.replace(/^Lubi: /, '').replace(/^Gra w /, 'granie w ').replace(/^Interesuje się: /, '').replace(/^Kocha: |^Uwielbia: /, ''));
        return l.length ? `Lubisz: ${l.join(', ')} 😊` : 'Jeszcze mi nie mówiłeś, co lubisz 🙂 Opowiesz?';
      }
      return null;
    },

    isMeme(t) { return Mem_isMeme(t); },
    isName(w, after) { return isName(w, after); },
    /* rozmowy z innych czatów: [{title, t, text}] – ustawia aplikacja */
    past: [],
    setPast(list) { this.past = list || []; },
    pastRecall(text) {
      const t = text.toLowerCase().replace(/[?!.]+$/, '').trim();
      if (!/(o czym (my )?(ostatnio |wcze[sś]niej |wczoraj |ostatnim razem |poprzednio )?(rozmawiali[sś]my|gadali[sś]my|pisali[sś]my|m[oó]wili[sś]my)|pami[eę]tasz,? (nasz[aą] |poprzedni[aą] |ostatni[aą] |wcze[sś]niejsz[aą] )?(rozmow|czat)|co (ci )?(m[oó]wi[lł]e[mś]|pisa[lł]e[mś]) (wcze[sś]niej|ostatnio|wczoraj|w innym czacie))/.test(t)) return null;
      if (!cross) return 'Pamięć między czatami jest wyłączona 🔒 Pamiętam tylko tę rozmowę. Możesz ją włączyć w Ustawieniach → Pamięć między czatami.';
      if (!this.past.length) return 'To nasza pierwsza rozmowa – jeszcze nie mamy wspólnych wspomnień 🐦';
      const ago = ms => { const d = Math.round((Date.now() - ms) / 864e5); return d <= 0 ? 'dziś' : d === 1 ? 'wczoraj' : `${d} dni temu`; };
      return 'Pamiętam nasze wcześniejsze rozmowy 🐦\n' + this.past.slice(0, 5).map(c => `• ${c.title} (${ago(c.t)})`).join('\n') + '\nO czym chcesz pogadać dalej?';
    },
    /* fragment wcześniejszych rozmów pasujący do pytania („co mówiłem o piłce?”) */
    pastAbout(text, current = []) {
      const m = /(?:co (?:ci )?(?:m[oó]wi[lł]e[mś]|pisa[lł]e[mś]|opowiada[lł]e[mś])|pami[eę]tasz,? co (?:m[oó]wi[lł]e[mś]|pisa[lł]e[mś])) (?:o|na temat) (\p{L}{3,})/iu.exec(text);
      if (!m) return null;
      const ASK = /(co (ci )?(m[oó]wi[lł]e[mś]|pisa[lł]e[mś]|opowiada[lł]e[mś])|pami[eę]tasz)/i;
      const stem = m[1].toLowerCase().slice(0, Math.max(3, Math.min(m[1].length - 3, 5)));
      for (const c of [{ text: current }, ...(cross ? this.past : [])]) { const hit = (c.text || []).find(x => !ASK.test(x) && x.toLowerCase().includes(stem)); if (hit) return `Pamiętam! Pisałeś: „${hit.slice(0, 140)}” 🐦`; }
      return 'Nie pamiętam, żebyś mi o tym pisał 🤔 Opowiesz?';
    },
    /* tekst do instrukcji modelu */
    prompt() {
      const facts = vis();
      if (!facts.length) return '';
      return 'Co pamiętasz o użytkowniku (używaj naturalnie, nie wyliczaj tego bez potrzeby): ' + facts.map(f => f.t).join('; ') + '.';
    },
  };

  window.DziobMemory = Mem;
})();

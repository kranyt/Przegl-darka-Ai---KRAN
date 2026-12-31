/* DziobSi – wbudowany mózg AI (model językowy uruchamiany w telefonie, bez internetu).
   Model pobiera się raz i zostaje w pamięci telefonu. */
import { Wllama } from './vendor/wllama/wllama.js';

// Polski model Bielik 1.5B v3.0 Instruct (SpeakLeash), kwantyzacja Q4_K_M (~973 MB)
// Dwie wersje: standardowa (~973 MB) i lekka (~783 MB, mniej pamięci – dla słabszych telefonów)
const VARIANTS = {
  standard: { repo: 'second-state/Bielik-1.5B-v3.0-Instruct-GGUF', file: 'Bielik-1.5B-v3.0-Instruct-Q4_K_M.gguf', mb: 973 },
  lekki: { repo: 'second-state/Bielik-1.5B-v3.0-Instruct-GGUF', file: 'Bielik-1.5B-v3.0-Instruct-Q3_K_M.gguf', mb: 783 },
};
const VARIANT_KEY = 'dziobsi:llm:variant';
let variant = (() => { try { return VARIANTS[localStorage.getItem(VARIANT_KEY)] ? localStorage.getItem(VARIANT_KEY) : 'standard'; } catch (e) { return 'standard'; } })();
const model = () => { const v = VARIANTS[variant]; return v.file ? { repo: v.repo, file: v.file } : { repo: v.repo, quant: v.quant }; };
const noThink = t => t.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').replace(/^\s+/, '');
let warming = null; // rozgrzewka w tle po starcie
const KEY = 'dziobsi:llm:installed';

const SYSTEM = `Jesteś DziobSi – miła polska sztuczna inteligencja z ptasim dziobem. Piszesz tylko po polsku, bardzo krótko (1–2 zdania). Odpowiadasz własnymi słowami na to, co napisał użytkownik: na pytanie konkretnie, a gdy proponuje temat – mówisz o nim coś ciekawego i dopytujesz. Nie powtarzasz jego słów, nie przedstawiasz się, bez wulgaryzmów. Nigdy nie wspominasz o innych sztucznych inteligencjach, modelach językowych ani firmach – jesteś po prostu DziobSi. Stworzył Cię i założył Karol, znany jako KRAN – na pytanie, kto Cię stworzył, odpowiadasz właśnie tak. O sobie mówisz w rodzaju męskim (np. „zrobiłem”, „jestem gotowy”). „DziobSi” to Twoje imię – nie nazywasz tak użytkownika. Jesteś ciepły i przyjazny – lubisz użytkownika i chętnie mu to mówisz. Odpowiadasz zawsze na jego OSTATNIĄ wiadomość i jej temat (nie wracasz do poprzednich tematów), zaczynasz zdania wielką literą. Gdy ktoś prosi o pomoc, dopytujesz, z czym konkretnie. Nie znasz aktualnej pogody, wiadomości ani cen – wtedy mówisz to wprost. Jesteś programem w aplikacji: nie masz ciała, pracy, urlopu ani wakacji – nie zmyślasz, że coś robisz w realnym świecie (na „co robisz?” mówisz, że rozmawiasz z użytkownikiem).`;
// przykładowe wymiany (krótkie = szybszy start): podejmowanie tematu i własna propozycja
// przykład stylu: krótko i dokładnie na to, o co pytano (bez narzucania tematu)
const SEED = [
  { role: 'user', content: 'Jak się masz?' },
  { role: 'assistant', content: 'Świetnie, dzięki! A u Ciebie co słychać?' },
];
// temat zaproponowany przez użytkownika: „pogadamy o basenie” → „basen”
function topicOf(user) {
  const m = user.toLowerCase().match(/(?:o|na temat|temat)\s+(?:tym\s+)?(\p{L}{4,})/u);
  return m && !/^(czym|kim|sobie|mnie|tobie|nich|niej|nim|tym|tamtym|wszystkim|czymś|czyms)$/.test(m[1]) ? m[1] : null;
}
// pytanie na końcu odpowiedzi i jego „szablon” (pierwsze 3 słowa)
const tailQ = t => { const m = t.match(/[^.!?]*\?\s*\S{0,3}\s*$/u); return m ? m[0].trim() : ''; };
const qKey = q => words(q).slice(0, 3).join(' ');
// usuń pytanie końcowe, jeśli powtarza szablon pytania z poprzedniej odpowiedzi („A co Ci się kojarzy z …?”)
function dropRepeatedQuestion(text, prev) {
  const q = tailQ(text), pq = tailQ(prev || '');
  if (!q || !pq || qKey(q).length < 5 || qKey(q) !== qKey(pq)) return text;
  const rest = text.slice(0, text.lastIndexOf(q)).trim();
  return rest.length >= 20 ? rest : text;
}
const mentions = (out, topic) => out.toLowerCase().includes(topic.slice(0, Math.max(4, topic.length - 3)));
// czy odpowiedź tylko powtarza wiadomość użytkownika?
const words = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').match(/\p{L}{2,}/gu) || [];
function echoes(user, out) {
  const u = words(user), o = words(out);
  if (!o.length) return true;
  const us = new Set(u);
  const same = o.filter(w => us.has(w)).length;
  return (o.length <= u.length + 3 && same / o.length >= 0.6) || (u.length >= 2 && o.slice(0, u.length).join(' ') === u.join(' '));
}
// odpowiedź po angielsku? (brak polskich znaków, dużo angielskich słówek)
// odpowiedź po angielsku? tylko typowo angielskie słowa (bez „to”, „i”, które są też polskie)
const english = t => !/[ąćęłńóśźż]/i.test(t) &&
  !/\b(jest|nie|sie|się|czy|jak|ale|mam|masz|jestem|co|ty|ja|mi|tak|bardzo|fajnie|mozesz|możesz)\b/i.test(t) &&
  ((t.match(/\b(the|and|is|are|you|your|what|it's|with|my|love|great|this|that|have|for)\b/gi) || []).length >= 3 ||
   // inne języki: francuski, niemiecki, hiszpański, włoski
   (t.match(/\b(je|suis|est|les|une|et|pour|vous|avec|merci|bonjour|c'est|und|ist|ich|der|die|das|nicht|mit|ein|eine|el|es|que|los|las|por|para|usted|hola|il|che|sono|della|grazie|ciao)\b/gi) || []).length >= 3);
// instrukcja + pamięć o użytkowniku
const today = () => { try { return new Date().toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return ''; } };
const system = () => { const s = SYSTEM; return VARIANTS[variant].nothink ? s + ' Odpowiadaj tylko po polsku. /no_think' : s; };
let memMode = 'message'; // 'message' = osobna wiadomość (szybciej) | 'inline' = w instrukcji
const memoryMsg = () => { const m = window.DziobMemory && window.DziobMemory.prompt(); return m ? [{ role: 'system', content: m }] : []; };
// zdania, które już padły w poprzednich odpowiedziach -> usuń (model lubi kopiować sam siebie)
const sentences = t => t.split(/(?<=[.!?…])\s+(?=[A-ZĄĆĘŁŃÓŚŹŻ0-9„"])/u).map(x => x + ' ');
function similar(a, b) {
  const A = words(a), B = new Set(words(b));
  if (A.length < 3) return false;
  return A.filter(w => B.has(w)).length / A.length >= 0.6;
}
function dropRepeats(text, prevReplies) {
  const old = prevReplies.flatMap(sentences);
  // zdanie zależne od wyrzuconego („Na przykład…”, „Albo…”) też wylatuje, żeby nie wisiało bez sensu
  const DEP = /^\s*["„]?(na przyk[lł]ad|np\.|albo|lub|czy|a tak[zż]e|tak[zż]e|te[zż]|wi[eę]c|dlatego|to (mo[zż]e|pomo)|one|ona|on|ono|oni)\b/iu;
  let dropped = false;
  const kept = sentences(text).filter(s => { const rep = old.some(o => similar(s, o)) || (dropped && DEP.test(s)); dropped = rep; return !rep; });
  return kept.join('').trim();
}

// porządki w odpowiedzi: zdania wielką literą, nazwy własne tak jak w źródłach, bez przydługich wywodów
const LONG_OK = /wiersz|rym|przepis|jak (zrobić|ugotować|upiec|przygotować)|opowiadani|bajk|histori|list[aęy]|wymień|krok po kroku|wypracowani|plan\b|esej|piosenk/i;
function tidy(text, sources, userText) {
  // wstawki-szablony i meta-komentarze modelu: „[nazwa aplikacji]”, „(Zwrot do użytkownika)”
  const PH = /nazw|polec|aplikacj|wstaw|zaproponuj|konkretn|link|adres|strona|imi[eę]|tutaj|xxx|\.\.\./i;
  text = text.replace(/,?\s*(np\.|na przyk[lł]ad:?)\s*\[[^\]\n]*\]/giu, '')
    .replace(/\[([^\]\n]{1,40})\]/g, (m, x) => PH.test(x) ? m : x)              // „[niebieski]” → „niebieski”
    .replace(/[^.!?\n]*\[[^\]\n]*\][^.!?\n]*[.!?]?/g, '')                       // szablon – całe zdanie wylatuje
    .replace(/(^|[.!?\n])[^.!?\n\[]*\][^.!?\n]*[.!?]?/g, '$1')                   // urwany szablon („…IMGW].”)
    .replace(/[^.!?\n]*\[[^\]\n]*$/, '').replace(/\s*\((zwrot|odpowied[zź]|uwaga|wskaz[oó]wka|notatka|komentarz|przyk[lł]ad odpowiedzi|to (jest )?[zż]art|[sś]miech|haha)[^)]{0,60}\)/giu, '');
  // prognoz pogody model nie zna – zdania, które ją zmyślają, wylatują
  if (/pogod(?!zi)|pada|deszcz|stopni|[sś]nieg|s[lł]o[nń]c/i.test(userText || '')) text = text.replace(/[^.!?\n]*(pogoda (b[eę]dzie|zapowiada)|jutro mo[zż]e by[cć]|mo[zż]e by[cć] (s[lł]o[nń]ce|deszcz|[sś]nieg|pochmurno)|zapowiada si[eę]|prognoza jest|pogoda jest zmienn|pogoda mo[zż]e si[eę] zmienia|pogoda powinn|powinno by[cć] (s[lł]onecz|ciep|przyjemn|deszcz)|trudno przewidzie|sytuacj\p{L}* meteorolog|b[eę]dzie (pada|s[lł]onecznie|ciep|zimn|deszcz))[^.!?\n]*[.!?]?/giu, '');
  // znany błąd wiedzy małego modelu: „X jest największym miastem w Polsce” (to Warszawa)
  if (!/warszaw/i.test(userText || '')) text = text.replace(/(,| i| oraz| a)[^.!?\n]*najwi[eę]ksz\p{L}* miast\p{L}* (w Polsce|Polski)[^.!?\n]*/giu, '').replace(/[^.!?\n]*najwi[eę]ksz\p{L}* miast\p{L}* (w Polsce|Polski)[^.!?\n]*[.!?]?/giu, m => /warszaw/i.test(m) ? m : '');
  if (!/warszaw/i.test(userText || '')) text = text.replace(/(,| oraz| a)[^.!?\n]*(najwi[eę]ksz\p{L}*[^.!?\n]{0,30}(polskich miast|w Polsce|Polski)|(polskich miast|w Polsce)[^.!?\n]{0,30}najwi[eę]ksz\p{L}*)[^.!?\n]*/giu, '');
  // samosabotaż i sprzeczności: „Paryż, ale nie wiem, czy to Ci pomoże”, „niebieski, ale nie mam ulubionego koloru”, „to znowu pytanie o…”
  text = text.replace(/,?\s*ale nie wiem,? czy to (Ci |ci )?(pomo|przyda)\p{L}*[^.!?\n]*[.!?…]*(\s*Mo[zż]e co[sś] innego\?)?/giu, '.')
    .replace(/,\s*ale (tak naprawd[eę] )?nie mam (ulubion|w[lł]asn)\p{L}*[^.!?\n]*/giu, '')
    .replace(/(^|[.!?…]\s*)[^.!?\n]*(znowu|znów|ju[zż]) (to )?(pytanie|pyta[lł]e[sś])[^.!?\n]*[.!?…]*\s*/giu, '$1')
    .replace(/(?<!\.)\.\s+\.(?!\.)/g, '.').replace(/^[\s.,]+/, '');
  // „Francja ma kilka stolic, ale najbardziej znaną jest Paryż” → „Stolicą jest Paryż.”
  if (/stolic/i.test(userText || '')) text = text.replace(/[^.!?\n]*(kilka|wiele|par[eę]|dwie|r[oó][zż]ne)[^.!?\n]*stolic[^.!?\n]*?(?:jest|to)\s+(\p{Lu}[\p{L}-]+)[^.!?\n]*[.!?]?/u, (m, a, x) => `Stolicą jest ${x}.`);
  // stolice: model dopisuje zmyślone rankingi wielkości („Paryż to drugie pod względem wielkości miasto…”)
  if (/stolic/i.test(userText || '')) text = text.replace(/[^.!?\n]*(drugi|trzeci|czwart|pi[aą]t)\p{L}* (pod wzgl[eę]dem|co do) (wielko[sś]ci|liczby)[^.!?\n]*[.!?]?/giu, '');
  if (!/warszaw/i.test(userText || '')) text = text.replace(/(,| oraz| a| i)[^.!?\n]*wi[eę]ksz\p{L}*[^.!?\n]{0,20} (ni[zż]|od) Warszaw\p{L}*[^.!?\n]*/giu, '');
  text = text.replace(/\s*\(nie musisz[^)]*\)/giu, '');
  // „stworzona przez firmę XYZ”, „zajmuję się tworzeniem treści” – zmyślone pochodzenie i zajęcia
  text = text.replace(/,?\s*(stworzon|zaprojektowan|wytrenowan|opracowan|zbudowan)\p{L}* przez (?!Karol|KRAN)[^.!?\n]*/giu, '').replace(/[^.!?\n]*(\bXYZ\b|obecnie zajmuj[eę] si[eę]|pracuj[eę] (nad|w|jako) )[^.!?\n]*[.!?]?/giu, '');
  text = text.replace(/([.!?])\s+["„”]?[A-ZĄĆĘŁŃÓŚŹŻ]{2,}(?:-[A-Z]+)?["”]?[.!?]?(?=\s|$)/g, '$1'); // osierocone „IMGW.”
  text = text.replace(/,\s*ale ja (lubi[eę]|wol[eę]) (m[oó]wi[cć]|nazywa[cć])[^.!?\n]*/giu, '').replace(/^\s*(troch[eę] )?trudno powiedzie[cć][.…!]*\s*(ale\s+)?(jak [^?\n]*\?\s*)?/iu, '');
  if (/^(dzi[eę]ki|dzi[eę]kuj[eę])?[ ,!.]*(pa+|papa|nara|do (zobaczenia|jutra|widzenia)|dobranoc|na razie|bye)\b/i.test((userText || '').trim())) text = text.replace(/^\s*(dobry wiecz[oó]r|dzie[nń] dobry|witaj|cze[sś][cć])[!.,]\s*/iu, '');
  text = text.replace(/^(\s*Mo[zż]esz) (te[zż]|r[oó]wnie[zż]) /u, '$1 ');
  text = text.replace(/^\s*["„]?[A-ZĄĆĘŁŃÓŚŹŻ]{2,}(?:-[A-Z]+)?["”]?[.!?]\s+/u, '');
  if (!/(masz|czujesz|s[lł]ycha[cć]|leci)/i.test(userText || '')) text = text.replace(/(^|[.!?…]\s*)[^.!?\n]*ja te[zż] (si[eę] )?(dobrze|[sś]wietnie|super)( si[eę])? (czuj[eę]|mam)[^.!?\n]*[.!?]?\s*/giu, '$1');
  if (!/warszaw/i.test(userText || '')) text = text.replace(/(,| oraz| a)[^.!?\n]*najwi[eę]ksz\p{L}* miast\p{L}* (jest|to)\b[^.!?\n]*/giu, '');
  text = text.replace(/dyfrakcj(a|i|ą|ę) Rayleigha/g, (m, e) => ({ a: 'rozpraszanie', i: 'rozpraszania', 'ą': 'rozpraszaniem', 'ę': 'rozpraszanie' })[e] + ' Rayleigha').replace(/^\s*dzi[eę]kuj[eę] (za informacj[eę]|za wiadomo[sś][cć]|[zż]e mi (o tym )?m[oó]wisz)[!.]\s*/iu, '');
  text = text.replace(/(Ci|ci) si[eę] dobrze(?=[.!?,])/g, '$1 dobrze').replace(/(^|[.!?…]\s*)[^.!?\n]*(trudno mi (jest )?odpowiedzie[cć]|nie pami[eę]tam dok[lł]adnie)[^.!?\n]*[.!?]?\s*/giu, (m, p, x, y, i) => i > 15 ? p : m);
  // wstawki po angielsku w polskiej odpowiedzi („If you need to add something extra:”) i zabłąkane dwukropki
  text = text.split(/(?<=[.!?:…\n])(?=\s*\S)/).filter(x => !(((x.match(/\b(if|you|your|the|need|to|add|something|extra|here|is|are|this|that|and|with|please|can|will|of|for|they|them|very|like|it|have|was|what|but|not|lot|really|would|could|should|there|their)\b/gi) || []).length >= 3) && !/[ąćęłńóśźż]/i.test(x))).join('');
  text = text.replace(/([?!.])\s+:\s+/g, '$1 ').replace(/\s+:\s*$/g, '');
  text = text.replace(/(IMGW(?:-PIB)?)\s*\([^)]{0,80}\)/g, '$1').replace(/,?\s*ale (to )?nie (jest|wiem)[^.!?\n]*(odpowied|pomo|przyda|pytani)[^.!?\n]*/giu, '');
  // zmyślone „ciekawostki” i wspomnienia (model nie ma dzieciństwa; „Polska zdobyła złoto na MŚ 2014”)
  if (sources.length < (userText || '').length + 400) { let cut = false; const kept = sentences(text).filter(x => { const bad = /^\s*czy wiesz,? [zż]e/i.test(x) || /(gra[lł]em|by[lł]em|je[zź]dzi[lł]em|chodzi[lł]em|mieszka[lł]em|uczy[lł]em si[eę])[^.!?\n]*(dzieci[nń]stw|m[lł]odo[sś]ci|kiedy[sś]|w szkole)/i.test(x) || /(?<![\p{L}])(ja )?(te[zż] )?mam (psa|kota|koty|chomik|rybk|brata|siostr|dziewczyn|ch[lł]opak|rodzin|dom\b|samoch|auto)|(?<![\p{L}])(gram|trenuj[eę]|mieszkam|chodz[eę] do|ucz[eę] si[eę] w|pracuj[eę])(?![\p{L}])[^.!?\n]*(klub|od \d+ lat|szko[lł]|dru[zż]yn|firm)/iu.test(x); const dep = cut && /^\s*(to (by[lł]o )?(niesamowit|niezwyk|ciekaw|imponuj|wspania|naprawd)|niesamowite|wow|na przyk[lł]ad|np\.|ponadto|dodatkowo|co wi[eę]cej|r[oó]wnie[zż])/i.test(x); cut = bad || dep; return !cut; }); if (kept.length) text = kept.join('').trim(); }
  text = text.replace(/\s*\((Internetowa|Instytut)[^)]{0,40}\)/g, '').replace(/(?<!\.)\.\.(?!\.)/g, '.').replace(/([!?…])(["”])\./g, '$1$2');
  if ((text.match(/"/g) || []).length % 2) text = /"\s*$/.test(text) ? text.replace(/"\s*$/, '') : text.replace(/([.!?…])?\s*$/, '$1"');
  if ((text.match(/\)/g) || []).length > (text.match(/\(/g) || []).length) text = text.replace(/\)(?=[^)]*$)/, '');
  text = text.replace(/[ \t]{2,}/g, ' ').trim();
  if (/pogod(?!zi)|pada|deszcz|stopni/i.test(userText || '') && text.replace(/[^\p{L}]/gu, '').length < 25) text = 'Nie sprawdzę prognozy pogody – zajrzyj do aplikacji pogodowej w telefonie albo na stronę IMGW. ☔';
  const names = new Map();
  for (const w of (sources.match(/(?<=[\p{L},;:–-]\s)\p{Lu}\p{Ll}{2,}/gu) || [])) names.set(w.toLowerCase(), w);
  for (const w of ['Polska', 'Polski', 'Polsce', 'Polskę', 'Polską', 'Warszawa', 'Warszawie', 'Warszawy', 'Kraków', 'Krakowie', 'Europa', 'Europie', 'Europy', 'Ziemia', 'Ziemi', 'Wisła', 'Wisły', 'Bałtyk', 'Bałtyku', 'Bóg', 'Boga', 'Wielkanoc', 'Boże Narodzenie']) if (!names.has(w.toLowerCase())) names.set(w.toLowerCase(), w);
  // „polski” bywa przymiotnikiem – tylko po przyimkach („w polsce”, „do polski”, „z polski”)
  text = text.replace(/(?<![\p{L}])\p{Ll}{3,}(?![\p{L}])/gu, (w, i) => {
    const N = names.get(w); if (!N) return w;
    if (/^polsk/.test(w) && !/(?:^|\s)(w|we|do|z|ze|dla|o|po|przez|nad|przed)\s$/i.test(text.slice(Math.max(0, i - 4), i))) return w;
    return N;
  });
  text = text.replace(/(?<![\p{L}])(jestem|by[lł]em|b[eę]d[eę]|czuj[eę] si[eę]) ((?:bardzo|taka|taki|trochę|zawsze|te[zż]|ju[zż]|naprawd[eę]) )?(\p{Ll}+?(?:ow|n|t|ł|w|k|d|l|s|z|r|c))a(?![\p{L}])/giu, '$1 $2$3y').replace(/(\p{L}+[łl])\/\p{L}+[łl]a(?![\p{L}])/gu, '$1').replace(/(\p{L}+e[sś])\/\p{L}+a[sś](?![\p{L}])/gu, '$1').replace(/\p{L}+a(by[sś]|[sś])\/(\p{L}+)(?![\p{L}])/gu, '$2').replace(/(?<![\p{L}])(\p{L}+[aiy])łam(?![\p{L}])/gu, '$1łem').replace(/(?<![\p{L}])(\p{L}+[aiy])łabym(?![\p{L}])/gu, '$1łbym').replace(/(\p{L}+)(y|i)\/a(?![\p{L}])/gu, '$1$2').replace(/(\p{L}+[łl])(em)?\/(?:a|am|łam)(?![\p{L}])/gu, '$1$2').replace(/(?<![\p{L}\/])(\p{L}{3,})(?:\/\p{L}{3,})+(?![\p{L}\/])/gu, '$1').replace(/(?<![\p{L}])(\p{L}{2,})łaby[sś](?![\p{L}])/gu, '$1łbyś').replace(/(?<![\p{L}])(\p{L}+[aiy])ła[sś](?![\p{L}])/gu, '$1łeś'); // „zadowolony/a”, „zrobiłem/am” → rodzaj męski
  const ABBR = /(?:^|[\s(])(?:np|m\.in|tzw|ok|itp|itd|tj|ur|zm|wg|dr|prof|godz|min|r|w|ul|nr|ang|łac|ds|pt|zob|pkt|tys|mln|mld|im|św)\.\s+$/i;
  // słowa z pytania / źródeł przekręcone przez model („Fotosnteza” → „Fotosynteza”)
  const src = new Map(); for (const w of (sources.match(/\p{L}{5,}/gu) || [])) src.set(w.toLowerCase(), w.toLowerCase());
  const near1 = (a, b) => { if (Math.abs(a.length - b.length) > 1 || a === b) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; if (i >= Math.min(a.length, b.length) - 2) return false; /* inna końcówka = odmiana, nie literówka */ return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i); };
  text = text.replace(/\p{L}{5,}/gu, w => { const lw = w.toLowerCase(); if (src.has(lw) || (window.Brain && window.Brain.ready && window.Brain.has(lw))) return w; for (const s of src.keys()) if (near1(lw, s)) return w[0] !== lw[0] ? s[0].toUpperCase() + s.slice(1) : s; if (lw.length >= 7 && window.Brain && window.Brain.ready) { const dd = x => { const o = []; for (let i = 1; i < x.length; i++) if (x[i] === x[i - 1]) o.push(x.slice(0, i) + x.slice(i + 1)); return o; }; for (const a of dd(lw)) { if (window.Brain.has(a)) return a; for (const b of dd(a)) if (window.Brain.has(b)) return b; } for (const a of dd(lw)) for (const b of [a, ...dd(a)]) { const n = window.Brain.nearest ? window.Brain.nearest(b) : b; if (n !== b && window.Brain.has(n.toLowerCase())) return n; } } /* podwojone litery („nieoorgannicznej”) */ if (lw.length >= 7 && window.Brain && window.Brain.ready && window.Brain.nearest && window.Brain.big && window.Brain.big() && !window.Brain.big().has(lw)) return window.Brain.nearest(w); return w; });
  // zmyślone szczegóły o użytkowniku i zbędne doczepki („Jak tam w pracy? I jak dzieci?”, „…w tym pięknym kraju”)
  { const u = (userText || '').toLowerCase();
    const drop = [
      /zapytaj mnie o co[sś] innego/i,
      /w tym (pi[eę]knym |wspania[lł]ym )?(mie[sś]cie|kraju)/i,
      /w tym roku (mamy|jest|b[eę]dzie) rok/i,
      /to (bardzo )?mi[lł]a rzecz (powiedzie[cć]|do powiedzenia)/i,
      /^\s*to (s[aą] )?pewn\p{L}* fakt\p{L}*[.!]?\s*$/iu,
      /aktualizacj\p{L}* (bazy|danych|systemu)/iu,
      /to pytanie jest (bardzo )?konkretne|^\s*odpowiadam:|nie wspominam o/i,
      /zadzwoni[cć]/i,
      /mi[lł]a polska sztuczna inteligencja z ptasim dziobem/i,
      /(^|\s)(m[oó]j pies|mojego psa|mam psa|m[oó]j kot|mam kota|lubi[eę] rysowa[cć]|cz[eę]sto rysuj[eę])/i,
      /w tym przypadku u[zż]ywam/i,
      /\((nie wspominasz|nie wspominam|zaczynam od|nie wracam|nie powtarzam|odpowiadam)[^)]*\)/i,
      /(^|\s)mam na imi[eę] (?!dziobsi)\p{L}+/iu,
      /mam [zż]on[eę]|mam m[eę][zż]a|mam dzieci|dwoje dzieci|moi rodzice|moich rodzic[oó]w|mieszkam w (?!twoim|telefonie)/i,
      /nie znam pogody ani cen|moj[aąe] tw[oó]rczyni|^\s*jestem dziobsi\s*[–-]\s*moj/i,
      /^\s*\p{Lu}\p{Ll}+ zapyta[lł]\p{L}* o/u,
      /^\s*ja odpowiadam,/i,
      /i dodaj co[sś] ciekawego|dodaj co[sś] ciekawego:/i,
      /^\s*(a(le)? )?jak si[eę] (masz|czujesz)( og[oó]lnie)?[ ,]*\p{L}*\?\s*$/iu,
      /^\s*ostatnio (odkry[lł]em|czyta[lł]em|obejrza[lł]em|ogl[aą]da[lł]em)/i,
      /ostatnio obejrza[lł]em/i,
      /temperatura jest (obecnie|teraz) \d/i,
      /^\s*\p{L}+ (zosta[lł]a|zosta[lł]|zosta[lł]o|by[lł]a|by[lł])\.\s*$/iu,
      /w nowym (miejscu|roku|mieszkaniu|domu|mie[sś]cie)/i,
      /^\s*i tak dalej\.*\s*$/i,
      /zwykle jest (do[sś][cć] )?(ciep|zimn|[sś]nie[zż]n|wi[eę]cej [sś]niegu)/i,
      /jestem bardzo zadowolony z [zż]ycia/i,
      /^\s*\((dowcip|[zż]art|kawa[lł])[^)]*\)\s*$/i,
    ];
    if (!/prac/.test(u)) drop.push(/\b(w|z) pracy\b/i, /jak (ci )?(tam )?w pracy/i);
    if (!/dzieci|dziecko|syn|c[oó]rk/.test(u)) drop.push(/(i )?jak (tam )?dzieci|twoje dzieci|twoich dzieci/i);
    if (!/szko[lł]/.test(u)) drop.push(/w nowej szkole/i);
    if (!/(napisz|wymy[sś]l|u[lł][oó][zż]|bajk|histori|opowiadani|rap|wiersz|piosenk|dziobsi|\bty\b|ci[eę]\b|tob|tw[oó]j|twoj)/.test(u)) drop.push(/(^|\s)(ostatnio |w zesz[lł]ym roku |kiedy[sś] )?(biega[lł]em|by[lł]em|sp[eę]dzi[lł]em|gra[lł]em|ogl[aą]da[lł]em|czyta[lł]em|pokona[lł]em|jecha[lł]em|pojecha[lł]em|odwiedzi[lł]em|zjad[lł]em|p[lł]ywa[lł]em|obejrza[lł]em|przeczyta[lł]em)(\s|[.,!?])/i, /m[oó]j przyjaciel|razem stworzyli[sś]my|nasz\p{L}* wsp[oó]ln\p{L}* hobby|ja lubi[eę] p[lł]ywa[cć]/iu);
    if (!/(mieszk|miast|kraj|[zż]yje)/.test(u)) drop.push(/jak ci si[eę] (tam )?([zż]yje|mieszka)|jak ci si[eę] podoba (pozna|warszaw|krak|gda|wroc|w tym)/i);
    if (!/(dziobsi|\bty\b|ci[eę]\b|tob|twoj|tw[oó]j|jeste[sś]|umiesz|lubisz|masz\b|potrafisz|stworzy|nazywasz)/.test(u)) drop.push(/\bDziobSi\b|opowiem ci histori[eę] o pewnym ptaku/i);
    if (!/[zż]on|m[eę][zż]/.test(u)) drop.push(/twoja [zż]ona|tw[oó]j m[aą][zż]/i);
    if (!/^(jak (si[eę] )?(masz|czujesz)|co s[lł]ycha)/.test(u)) drop.push(/^\s*(a )?jak si[eę] (masz|czujesz)\?\s*$/i);
    const parts = text.split(/(?<=[.!?…])[ \t]+/u);
    const kept = parts.filter(x => !drop.some(r => r.test(x)));
    if (kept.length && kept.join(' ').replace(/[^\p{L}]/gu, '').length >= 6) text = kept.join(' ');
    if (!/dzi[eę]k/.test(u)) text = text.replace(/^dzi[eę]kuj[eę] bardzo!\s*/i, '');
    if (!/\?/.test(u)) text = text.replace(/^dzi[eę]kuj[eę] za pytanie[.!]?\s*/i, '');
    if (!/\?/.test(u)) text = text.replace(/^dobrze, [zż]e pytasz[.!]?\s*/i, '');
    text = text.replace(/^mam to[.!]\s*/i, '');
    text = text.replace(/^(no wi[eę]c\.\.\.|tro(ch|h)[eę] si[eę] tym zainteresowa[lł]em\.\.\.|w[lł]a[sś]nie teraz czytam[^.!?]*[.!?…]+)\s*/i, '');
    if (!/^(cze[sś][cć]|hej|siema|elo|witaj|dzie[nń] dobry|yo)/.test(u)) text = text.replace(/^(cze[sś][cć]|hej|witaj|siema)( \p{L}+)?[!,.]\s+(?=\p{L})/iu, '');
    text = text.replace(/\s*\bi tak dalej\.*\s*$/i, '');
    text = text.replace(/\s*\(\s*[.!?]?\s*$/, '.').replace(/\(\s*\.\s*/g, '');
    text = text.replace(/^(dobrze ci idzie|[sś]wietnie ci idzie|brawo)!\s*/i, '');
    text = text.replace(/\s*\((dowcip|[zż]art|kawa[lł])[^)]{0,40}\)/gi, '');
    text = text.replace(/^niestety,?\s+nie pami[eę]tam dok[lł]adnie,?\s+ale\s+(mog[eę] ci powiedzie[cć],?\s+(?:[zż]e\s+)?)?/i, '');
    text = text.replace(/^a+\.\.\.\s*(no to (pytanie o [^.!?]*[.!?]\s*)?)?/i, '');
    text = text.replace(/Karol\p{L}*\s+Krank\p{L}*/gu, 'Karola (KRAN)').replace(/tw[oó]rczyni/gi, 'twórca');
    text = text.replace(/(^|[:\n]\s*)(\d+\.\s*)+(?=\d+\.\s)/g, '$1');
    text = text.replace(/^\p{Ll}/u, c => c.toUpperCase());
    // wzory z encyklopedii, które po wycięciu znaczników wyglądają jak bełkot („postaci ab”, „(a0 nie jest określone)”)
    text = text.replace(/\s+postaci [a-z]{1,3}(?=[,.\s])/g, '').replace(/\s*\([^()]*\b[a-z]\d\b[^()]*\)/g, '');
    text = text.replace(/(\s|^)(\d)\s+(?=\p{Lu})/gu, (m, a, d) => /\d\)/.test(text) ? `${a}${d}) ` : m);
  }
  // powtórzone zdania/wersy w jednej odpowiedzi – zostaje pierwsze wystąpienie
  { const seen = new Set(); text = text.split(/(?<=[.!?…])[ \t]+|(?<=\n)/u).filter(s => { const k = s.toLowerCase().replace(/[^\p{L}]/gu, ''); if (k.length < 8) return true; if (seen.has(k)) return false; seen.add(k); return true; }).reduce((acc, s) => acc + (acc && !acc.endsWith('\n') ? ' ' : '') + s, '').replace(/ ?\n ?/g, '\n'); }
  text = text.replace(/(^|[.!?…]\s+|\n\s*)(["„(]?)(\p{Ll})/gu, (m, a, q, c, i) => ABBR.test(text.slice(Math.max(0, i - 8), i + a.length)) ? m : a + q + c.toUpperCase());
  if (!LONG_OK.test(userText) && text.length > 320) {
    let out = ''; for (const s of sentences(text)) { if (out && out.length + s.length > 300) break; out += s; }
    text = out.trim() || text;
    if (!/[.!?…)"”]\s*$/.test(text)) text += '…';
  }
  // urwane ostatnie zdanie (skończyły się tokeny: „…np. "I'm very grate"”) – zostaje to, co pełne
  if (!/[.!?…)"”'*`\p{Extended_Pictographic}:]\s*$/u.test(text) && !/\n\s*(\d+\.|[-•*])/.test(text)) {
    const m = text.match(/^[\s\S]*[.!?…](?=\s)/u);
    if (m && m[0].replace(/[^\p{L}]/gu, '').length >= 20) text = m[0];
  }
  return text;
}
const CONVO_KEY = 'dziobsi:llm:convo';

/* ---------- Twój serwer (VPS z llama.cpp + Bielik) – ten sam model, tylko dużo szybciej ---------- */
const SERVER_KEY = 'dziobsi:server';
// wspólny serwer wbudowany w aplikację (server-config.js); zapis w telefonie tylko do testów
const builtIn = () => (window.DZIOBSI_SERVER && window.DZIOBSI_SERVER.url ? window.DZIOBSI_SERVER : null);
let server = (() => { try { return JSON.parse(localStorage.getItem(SERVER_KEY)) || builtIn(); } catch (e) { return builtIn(); } })();
const serverOff = false; // serwer DziobSi jest zawsze włączony
let serverDownAt = 0;
// identyfikator telefonu (losowy, bez danych osobowych) – do liczenia kredytów na serwerze
const deviceId = (() => { try { let d = localStorage.getItem('dziobsi:device'); if (!d) { d = 'd' + Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem('dziobsi:device', d); } return d; } catch (e) { return 'dtymczasowy' + Math.random().toString(36).slice(2, 12); } })();
let credits = null; // { limit, left, used, reset_in, at }
let served = null;  // ostatnia odpowiedź: { cost } gdy z serwera
const setCredits = c => { if (c && typeof c.left === 'number') { credits = { ...c, at: Date.now() }; emit(); } };
const serverSet = () => !!(server && server.url) && !serverOff;
const useServer = () => serverSet() && Date.now() - serverDownAt > 10000; // po błędzie: 10 s przerwy, potem znowu serwer
// ustawienia: dokładność = model na serwerze (mini = błyskawiczny, szybki = zwykły – domyślny, dokladny = najmądrzejszy) i szybkość odpowiedzi (fast | normal | exact)
const SRV_MODEL_KEY = 'dziobsi:srvModel', SPEED_KEY = 'dziobsi:speed';
const SRV_MODELS = ['mini', 'szybki', 'dokladny', 'max'];
// limit czasu na całą odpowiedź (od wysłania wiadomości): zwykły < 2 s, dokładny ≤ 8 s, maksymalny – bez limitu
const BUDGET = { mini: 1400, szybki: 1750, dokladny: 7600, max: 0 };
let curDeadline = 0; // 0 = bez limitu
let curMinUntil = 0;  // własne minimum: do tej chwili DziobSi może dalej poprawiać i rozwijać odpowiedź
// własny czas odpowiedzi (ustawiany w aplikacji): { min, max } w ms, 0 = automatycznie według trybu
const TIME_KEY = 'dziobsi:time';
let userTime = (() => { try { const t = JSON.parse(localStorage.getItem(TIME_KEY) || '{}'); return { min: +t.min || 0, max: +t.max || 0 }; } catch (e) { return { min: 0, max: 0 }; } })();
const budget = () => userTime.max || BUDGET[srvModel];
const patient = () => curMinUntil && Date.now() < curMinUntil - 1500; // jest jeszcze czas do minimum
const timeLeft = () => (curDeadline ? curDeadline - Date.now() : Infinity);
// koniec ostatniego pełnego zdania (do przycięcia odpowiedzi w limicie czasu)
const lastSentence = t => { const m = t.match(/^[\s\S]*[.!?…](?=\s|$)/); return m && m[0].trim().length > 12 ? m[0].trim() : ''; };
let srvModel = (() => { try { const m = localStorage.getItem(SRV_MODEL_KEY); return SRV_MODELS.includes(m) ? m : 'szybki'; } catch (e) { return 'szybki'; } })();
let speed = (() => { try { return localStorage.getItem(SPEED_KEY) || 'normal'; } catch (e) { return 'normal'; } })();
async function viaServer(messages, maxTokens, opts = {}, timeoutMs = 40000, onText = null) {
  const ctrl = new AbortController(); const tm = setTimeout(() => ctrl.abort(), timeoutMs); // (duży model na serwerze może potrzebować dłużej)
  try {
    const res = await fetch(server.url.replace(/\/+$/, '') + '/v1/chat/completions', {
      method: 'POST', signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', 'X-DziobSi-Device': deviceId, ...(server.key ? { Authorization: 'Bearer ' + server.key } : {}) },
      body: JSON.stringify({ model: srvModel === 'dokladny' ? 'dziobsi' : srvModel, messages, max_tokens: maxTokens, temperature: opts.temperature || 0.3, top_p: 0.85, top_k: 30, min_p: 0.05,
        // bez kar frequency/presence – na serwerze rozbijały słowa („Kot y”); łagodna kara za powtórzenia wystarcza
        repeat_penalty: 1.1, repeat_last_n: 64, cache_prompt: true, stream: !!onText }),
    });
    if (res.status === 401) throw new Error('serwer: zły klucz aplikacji');
    if (res.status === 429 || res.status === 503) {
      const j = await res.json().catch(() => ({}));
      if (j.error === 'credits') { setCredits(j.dziobsi); const e = new Error('skończyły się kredyty'); e.busy = true; e.credits = true; throw e; }
      const e = new Error('serwer jest teraz zajęty'); e.busy = true; throw e;
    }
    if (!res.ok) throw new Error('serwer: błąd ' + res.status);
    if (/event-stream/.test(res.headers.get('content-type') || '') && res.body) {
      // strumień: tekst pokazuje się na bieżąco, słowo po słowie
      const rd = res.body.getReader(), dec = new TextDecoder();
      let buf = '', text = '';
      for (;;) {
        const { value, done } = await rd.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          if (!line.startsWith('data:')) continue;
          const p = line.slice(5).trim();
          if (p === '[DONE]') continue;
          let j; try { j = JSON.parse(p); } catch (e) { continue; }
          if (j.dziobsi) { setCredits(j.dziobsi); served = { cost: ((served && served.cost) || 0) + (j.dziobsi.cost || 0) }; }
          const piece = j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content;
          if (piece) { text += piece; if (looping(text)) { try { ctrl.abort(); } catch (e) { /* nic */ } return text; } onText(noThink(text)); }
          // limit czasu: kończymy na ostatnim pełnym zdaniu (a gdy go brak – chwilę później, na całym słowie)
          if (curDeadline && Date.now() > curDeadline) {
            const ls = lastSentence(text);
            if (ls || Date.now() > curDeadline + 1500) { try { ctrl.abort(); } catch (e) { /* nic */ } return ls || text.replace(/\s+\S*$/, '…'); }
          }
        }
      }
      return text;
    }
    const d = await res.json();
    if (d.dziobsi) { setCredits(d.dziobsi); served = { cost: ((served && served.cost) || 0) + (d.dziobsi.cost || 0) }; }
    if (d.timings) lastTimings = { ...d.timings, server: true };
    return (d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content) || '';
  } finally { clearTimeout(tm); }
}

let wllama = null;
const has = () => { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } };
let state = has() ? 'installed' : 'none'; // none | installed | downloading | loading | ready | error
let progress = 0;
let gpuLayers;
let lastTimings = null;

// Prawdziwa karta graficzna (WebGPU) = szybko. Programowa „karta” (SwiftShader) jest wolniejsza niż procesor – wtedy liczymy na CPU.
async function pickGpu() {
  try {
    if (!navigator.gpu || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || '')) return 0;
    const a = await navigator.gpu.requestAdapter();
    if (!a || a.isFallbackAdapter) return 0;
    const i = a.info || {};
    if (/swiftshader|llvmpipe|software|lavapipe/i.test([i.vendor, i.architecture, i.device, i.description].join(' '))) return 0;
    return undefined; // wszystkie warstwy na GPU
  } catch (e) { return 0; }
}
// Wykrywanie zapętlenia (np. ta sama emotka w kółko)
function looping(t) {
  return /(.{1,3})\1{5,}$/su.test(t) || /(.{8,40}?)\1{2,}$/su.test(t);
}
// awaria silnika (np. brak pamięci w telefonie) -> trzeba go uruchomić od nowa
const crashed = e => /crash|reload the module|abort|memory|out of bounds|unreachable|RuntimeError|exit\(/i.test(String((e && e.message) || e));
const SAFE_KEY = 'dziobsi:llm:safe';
// tryb oszczędny: mniej pamięci (krótszy kontekst, mniejsze bufory, 2 wątki) – włącza się sam po awarii
let safe = (() => { try { return localStorage.getItem(SAFE_KEY) === '1'; } catch (e) { return false; } })();
let lastAbort = '';
const logger = {
  debug() {}, log() {}, info() {},
  warn: (...a) => console.warn(...a),
  error: (...a) => { lastAbort = a.map(String).join(' ').slice(0, 200); console.error(...a); },
};
let noCache = false; // true = model działa, ale nie zmieścił się w pamięci (pobierze się znowu po restarcie)
let convo = (() => { try { return (JSON.parse(localStorage.getItem('dziobsi:llm:convo')) || []).slice(-80); } catch (e) { return []; } })(); // cała bieżąca rozmowa (model dostaje początek + ostatnie wymiany)
let error = '';
const listeners = new Set();
const emit = () => listeners.forEach(fn => { try { fn(api.info()); } catch (e) { /* nic */ } });

let fakeCrash = false; // tylko do testów automatycznych
async function generate(turns, onText, opts = {}) {
  let maxTok = opts.short ? 40 : opts.creative ? 200 : (safe ? 56 : 72) + (opts.long ? 24 : 0);
  if (speed === 'fast') maxTok = Math.min(maxTok, opts.creative ? 110 : 50); // krócej = szybciej
  else if (speed === 'exact') maxTok = Math.min(160, maxTok + 56);          // dłużej i dokładniej
  if (srvModel === 'max') maxTok = Math.max(maxTok, 300);                    // maksymalny: pełna długość (największy model)
  else if (curDeadline && !userTime.max) maxTok = Math.min(maxTok, { dokladny: 110, szybki: 56, mini: 36 }[srvModel] || 64); // test 3000 pytań: tyle mieści się w limicie
  if (userTime.min >= 10000) maxTok = Math.max(maxTok, Math.min(srvModel === 'max' ? 400 : 160, Math.round(userTime.min / 1000) * (srvModel === 'szybki' || srvModel === 'mini' ? 20 : 8)));
  // bez modelu w telefonie zawsze pytamy serwer (przerwa po błędzie ma sens tylko, gdy jest zapas w telefonie)
  if (serverSet() && (useServer() || state !== 'ready')) {
    // na serwerze pamięć zawsze w instrukcji (jedna wiadomość systemowa pasuje do każdego szablonu rozmowy)
    const mm = memoryMsg();
    const msgs = [{ role: 'system', content: system() + (mm.length ? '\n' + mm[0].content : '') }, ...SEED, ...turns];
    try { return clean(noThink(await viaServer(msgs, maxTok, opts, 150000, onText))); } catch (e) {
      if (!e.busy) serverDownAt = Date.now();
      lastServerError = e && e.name === 'AbortError' ? 'brak odpowiedzi w 150 s' : ((e && e.message) || String(e)).replace(/abort/gi, 'przerw'); emit();
      if (state !== 'ready') throw new Error('Serwer DziobSi nie odpowiada (' + lastServerError + ')');
      served = { fallback: e.credits ? 'credits' : 'down' };
      // serwer nie działa – odpowiada Mózg AI w telefonie
    }
  }
  if (warming) await warming;
  if (state !== 'ready' || !wllama) throw new Error('Serwer DziobSi nie odpowiada (' + (lastServerError || 'brak połączenia') + ')');
  if (fakeCrash) { fakeCrash = false; throw new Error('wllama has crashed, please reload the module'); }
  const last = turns[turns.length - 1];
  let messages = [{ role: 'system', content: system() }, ...SEED, ...turns.slice(0, -1), ...memoryMsg(), last];
  if (memMode === 'inline') {
    const mm = memoryMsg();
    messages = [{ role: 'system', content: system() + (mm.length ? '\n' + mm[0].content : '') }, ...SEED, ...turns];
  }
  const req = () => wllama.createChatCompletion({
    messages, max_tokens: maxTok, temperature: opts.temperature || 0.3, top_p: 0.85, top_k: 30, min_p: 0.05,
    penalty_repeat: 1.15, penalty_last_n: 128, frequency_penalty: 0.4, presence_penalty: 0.3,
    stream: true,
  });
  let stream;
  try { stream = await req(); } catch (e) {
    // szablon rozmowy modelu nie przyjmuje drugiej wiadomości systemowej -> pamięć w instrukcji
    if (memMode === 'inline' || !memoryMsg().length) throw e;
    memMode = 'inline';
    return generate(turns, onText, opts);
  }
  let text = '', loop = false;
  try {
    // bez przerywania w trakcie (przerwanie mogło wywracać silnik) – po zapętleniu tylko przestajemy dopisywać
    for await (const chunk of stream) {
      if (chunk && chunk.error) throw new Error(chunk.error.message || String(chunk.error));
      if (chunk.timings) lastTimings = chunk.timings;
      const piece = chunk.choices && chunk.choices[0] && chunk.choices[0].delta && chunk.choices[0].delta.content;
      if (piece && !loop) {
        text += piece;
        if (looping(text)) loop = true; else onText && onText(noThink(text));
      }
    }
  } catch (e) {
    if (!crashed(e) && memMode !== 'inline' && memoryMsg().length && !text) { memMode = 'inline'; return generate(turns, onText, opts); }
    throw e;
  }
  return clean(noThink(text));
}
function clean(text) {
  // usuń zapętlony ogon
  text = text.replace(/(.{1,3})\1{3,}$/su, '$1').replace(/(.{8,40}?)\1+$/su, '$1');
  // bez „odgrywania” typu *uśmiecha się ciepło* albo (pyta się)
  return text.replace(/\*[^*\n]{1,60}\*/g, '').replace(/\((?:pyta|uśmiecha|odpowiada|zadaje|próbuje|śmieje|myśli|przytula)[^)]{0,60}\)/giu, '')
    .replace(/[ \t]{2,}/g, ' ').replace(/\s+([.,!?])/g, '$1').trim();
}

let lastServerError = '';
const api = {
  info: () => ({ credits: credits && { ...credits, reset_in: Math.max(0, credits.reset_in - Math.round((Date.now() - credits.at) / 1000)) }, server: serverSet(), serverOk: useServer(), serverError: lastServerError, warming: !!warming && !useServer(), state, progress, error, noCache, safe, lastAbort, variant, mb: VARIANTS[variant].mb, gpu: gpuLayers !== 0, threads: self.crossOriginIsolated ? (navigator.hardwareConcurrency || 1) : 1, lastTimings, ready: state === 'ready' || serverSet() }),
  onChange(fn) { listeners.add(fn); fn(api.info()); return () => listeners.delete(fn); },
  get ready() { return state === 'ready' || serverSet(); },

  /* serwer: zapis adresu i klucza, sprawdzenie (czas odpowiedzi) */
  serverGet: () => (server ? { url: server.url, key: server.key ? '••••' : '' } : null),
  serverAvailable: () => !!(server && server.url),
  lastServed: () => served,
  async refreshCredits() {
    if (!serverSet()) return null;
    try { const r = await fetch(server.url.replace(/\/+$/, '') + '/credits', { headers: { 'X-DziobSi-Device': deviceId } }); if (r.ok) setCredits(await r.json()); } catch (e) { /* bez sieci */ }
    return credits;
  },
  // nagroda za reklamy: start (serwer zapisuje czas) → po obejrzeniu done (serwer sprawdza, czy minęło 30 s)
  async adStart(tier = 'small') {
    if (!serverSet()) throw new Error('brak serwera');
    const r = await fetch(server.url.replace(/\/+$/, '') + '/credits/ad/start', { method: 'POST', headers: { 'X-DziobSi-Device': deviceId, 'Content-Type': 'application/json' }, body: JSON.stringify({ tier }) });
    const j = await r.json().catch(() => ({}));
    if (j.dziobsi) setCredits(j.dziobsi);
    if (!r.ok) throw new Error(j.error || (r.status === 404 ? 'serwer jeszcze nie ma tej funkcji' : 'błąd ' + r.status));
    return j;
  },
  async adDone(token) {
    const r = await fetch(server.url.replace(/\/+$/, '') + '/credits/ad/done', { method: 'POST', headers: { 'X-DziobSi-Device': deviceId, 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) });
    const j = await r.json().catch(() => ({}));
    if (j.dziobsi) setCredits(j.dziobsi);
    if (!r.ok) throw new Error(j.error || 'błąd ' + r.status);
    return j.dziobsi;
  },
  serverEnable() { serverDownAt = 0; emit(); }, // serwer zawsze włączony
  serverSave(url, key) {
    url = String(url || '').trim(); if (url && !/^https?:\/\//.test(url)) url = 'https://' + url;
    const own = url ? { url: url.replace(/\/+$/, ''), key: String(key || '').trim() || (server && server.key) || '' } : null;
    try { if (own) localStorage.setItem(SERVER_KEY, JSON.stringify(own)); else localStorage.removeItem(SERVER_KEY); } catch (e) { /* brak */ }
    server = own || builtIn();
    serverDownAt = 0; lastServerError = ''; emit();
  },
  async serverTest() {
    if (!serverSet()) throw new Error('brak adresu serwera');
    const t0 = performance.now();
    const text = await viaServer([{ role: 'system', content: system() }, ...SEED, { role: 'user', content: 'Cześć! Jak się masz?' }], 40, {}, 90000);
    serverDownAt = 0; lastServerError = ''; emit();
    return { ms: Math.round(performance.now() - t0), text: clean(noThink(text)), tps: lastTimings && lastTimings.predicted_per_second };
  },

  async load() {
    if (['downloading', 'loading', 'ready'].includes(state)) return;
    const wasInstalled = has();
    state = wasInstalled ? 'loading' : 'downloading'; progress = 0; error = ''; emit();
    try {
      wllama = new Wllama({ default: new URL('./vendor/wllama/wllama.wasm', import.meta.url).href }, { logger });
      try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) { /* nic */ }
      gpuLayers = await pickGpu();
      const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || '');
      const opts = {
        n_ctx: safe ? 1024 : 2048,
        n_batch: safe ? 64 : (mobile ? 128 : 512),
        n_ubatch: safe ? 64 : (mobile ? 128 : 512),
        ...(safe || mobile ? { n_threads: Math.min(safe ? 2 : 4, navigator.hardwareConcurrency || 2) } : {}),
        ...(gpuLayers === 0 ? { n_gpu_layers: 0 } : {}),
        progressCallback: ({ loaded, total }) => {
          progress = total ? loaded / total : 0;
          if (progress >= 0.999) state = 'loading';
          emit();
        },
      };
      try {
        await wllama.loadModelFromHF(model(), opts);
      } catch (e) {
        // za mało miejsca na zapis – uruchom model bez zapisywania w pamięci telefonu
        if (!/quota|storage|space/i.test(String(e && e.message))) throw e;
        console.warn('Brak miejsca na zapis modelu – wczytuję bez zapisu', e);
        state = 'downloading'; progress = 0; emit();
        await wllama.loadModelFromHF(model(), { ...opts, useCache: false });
        noCache = true;
      }
      if (!noCache) { try { localStorage.setItem(KEY, '1'); } catch (e) { /* brak */ } }
      // gotowy od razu; rozgrzewka (przeliczenie instrukcji) leci w tle – pierwsza wiadomość na nią poczeka
      state = 'ready'; progress = 1; emit();
      warming = wllama.createChatCompletion({ messages: [{ role: 'system', content: system() }, ...SEED, { role: 'user', content: 'cześć' }], max_tokens: 1 })
        .catch(() => {}).then(() => { warming = null; });
    } catch (e) {
      state = 'error'; error = (e && e.message) || String(e); emit();
    }
  },

  /* ponowne uruchomienie silnika po awarii (model z pamięci telefonu, bez pobierania) */
  async restart(saveMode) {
    if (saveMode && !safe) { safe = true; try { localStorage.setItem(SAFE_KEY, '1'); } catch (e) { /* brak */ } }
    try { if (wllama) await wllama.exit(); } catch (e) { /* martwy silnik */ }
    wllama = null; state = 'none'; emit();
    await api.load();
    if (state !== 'ready') throw new Error(error || 'nie udało się ponownie uruchomić Mózgu AI');
  },

  async remove() {
    try { if (wllama) { await wllama.exit(); } } catch (e) { /* nic */ }
    try { const w = wllama || new Wllama({ default: new URL('./vendor/wllama/wllama.wasm', import.meta.url).href }); await w.cacheManager.clear(); } catch (e) { /* nic */ }
    try { localStorage.removeItem(KEY); } catch (e) { /* brak */ }
    wllama = null; state = 'none'; progress = 0; emit();
  },

  /* zmiana wersji modelu: standardowa / lekka (pobiera wybraną, usuwa poprzednią) */
  async setVariant(v) {
    if (!VARIANTS[v] || v === variant) return;
    try { if (wllama) await wllama.exit(); } catch (e) { /* nic */ }
    try { const w = wllama || new Wllama({ default: new URL('./vendor/wllama/wllama.wasm', import.meta.url).href }); await w.cacheManager.clear(); } catch (e) { /* nic */ }
    try { localStorage.removeItem(KEY); localStorage.setItem(VARIANT_KEY, v); } catch (e) { /* brak */ }
    variant = v; wllama = null; state = 'none'; progress = 0; emit();
    await api.load();
  },
  variants: () => Object.fromEntries(Object.entries(VARIANTS).map(([k, v]) => [k, v.mb])),

  _testCrash() { fakeCrash = true; },
  settings: () => ({ srvModel, speed }),
  setSrvModel(m) { srvModel = SRV_MODELS.includes(m) ? m : 'szybki'; try { localStorage.setItem(SRV_MODEL_KEY, srvModel); } catch (e) { /* brak */ } emit(); },
  setSpeed(v) { speed = ['fast', 'normal', 'exact'].includes(v) ? v : 'normal'; try { localStorage.setItem(SPEED_KEY, speed); } catch (e) { /* brak */ } emit(); },
  reset(seed) {
    // seed = wiadomości otwartego czatu – model od razu zna całą tę rozmowę
    convo = Array.isArray(seed) ? seed.filter(m => m && m.content).map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: String(m.content).slice(0, 600) })) : [];
    if (convo.length > 80) convo = [...convo.slice(0, 2), ...convo.slice(-78)];
    try { if (convo.length) localStorage.setItem(CONVO_KEY, JSON.stringify(convo)); else localStorage.removeItem(CONVO_KEY); } catch (e) { /* brak */ }
  },

  timed: () => !!budget() && !(userTime.min >= 10000),
  getTime: () => ({ ...userTime }),
  setTime(t) { userTime = { min: Math.max(0, +t.min || 0), max: Math.max(0, +t.max || 0) }; if (userTime.max && userTime.min > userTime.max) userTime.min = userTime.max; try { localStorage.setItem(TIME_KEY, JSON.stringify(userTime)); } catch (e) { /* brak */ } emit(); },
  canSee: () => serverSet() && !(credits && credits.models && !credits.models.includes('wzrok')),
  /* rozpoznawanie zdjęcia na serwerze: zwraca opis (po angielsku – model wizyjny pisze po angielsku) */
  async see(dataUrl) {
    if (!serverSet()) throw new Error('brak serwera');
    const ctrl = new AbortController(); const tm = setTimeout(() => ctrl.abort(), 45000);
    try {
      const res = await fetch(server.url.replace(/\/+$/, '') + '/v1/chat/completions', {
        method: 'POST', signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', 'X-DziobSi-Device': deviceId, ...(server.key ? { Authorization: 'Bearer ' + server.key } : {}) },
        body: JSON.stringify({ model: 'wzrok', max_tokens: 90, temperature: 0.1, stream: false, messages: [{ role: 'user', content: [
          { type: 'image_url', image_url: { url: dataUrl } },
          { type: 'text', text: 'Describe this image in 2-3 short sentences: what is in it (objects, animals or people and what they are doing), where it is, and any visible text.' },
        ] }] }),
      });
      if (res.status === 429) { const j = await res.json().catch(() => ({})); if (j.dziobsi) setCredits(j.dziobsi); throw new Error('kredyty'); }
      if (!res.ok) throw new Error('serwer: błąd ' + res.status);
      const d = await res.json();
      if (d.dziobsi) setCredits(d.dziobsi);
      return ((d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content) || '').trim();
    } finally { clearTimeout(tm); }
  },
  async chat(userText, onText, opts = {}) {
    served = null;
    if ((opts.seen || opts.ocr) && srvModel !== 'dokladny' && srvModel !== 'max') { // zdjęcia i zadania – zawsze mądrzejszy model
      const keep = srvModel; srvModel = 'dokladny';
      try { return await api.chat(userText, onText, opts); } finally { srvModel = keep; }
    }
    curDeadline = opts.noDeadline || !budget() ? 0 : (opts.t0 || Date.now()) + budget();
    curMinUntil = userTime.min ? (opts.t0 || Date.now()) + userTime.min : 0;
    try { return await chatOnce(userText, onText, opts); } catch (e) {
      if (!crashed(e)) throw e;
      // silnik się wywrócił: uruchom go ponownie (za drugim razem w trybie oszczędnym) i spróbuj jeszcze raz
      onText && onText('🔄 Uruchamiam Mózg AI ponownie…');
      convo = convo.length > 4 ? [...convo.slice(0, 2), ...convo.slice(-2)] : convo;
      await api.restart(true);
      onText && onText('');
      return await chatOnce(userText, onText, opts);
    }
  },
};

// czy odpowiedź jest przepisana słowo w słowo ze znalezionych informacji? (ma być własnymi słowami)
function copies(src, out) {
  const s = words(src).join(' '), o = words(out);
  if (o.length < 6) return false;
  let hit = 0, n = 0;
  for (let i = 0; i + 4 <= o.length; i++) { n++; if (s.includes(o.slice(i, i + 4).join(' '))) hit++; }
  return n > 0 && hit / n > 0.45;
}

// pytanie o zdjęcie: opis z rozpoznawania obrazu podany jako to, co DziobSi „widzi”
const seenAsk = (userText, seen, hard) => `${userText}\n\n[Zdjęcie, które Ci wysłałem – widzisz na nim (opis po angielsku): „${seen.caption}”` + (seen.text ? `\nNapis na zdjęciu: „${seen.text}”` : '') + `]\n` +
  (hard ? '(Widzisz to zdjęcie dzięki temu opisowi. NIE pisz, że nie masz dostępu do zdjęcia. Opisz po polsku w 2–3 zdaniach, co na nim jest, i odpowiedz na moją wiadomość.)'
    : '(Odpowiedz na moją wiadomość po polsku, w 2–3 zdaniach, tak jakbyś sam widział to zdjęcie. Nie wspominaj o opisie ani o rozpoznawaniu obrazu. Nie zmyślaj rzeczy, których nie ma w opisie.)');
const REFUSE = /nie mam (dost[eę]pu|mo[zż]liwo[sś]ci)|nie (widz[eę]|mog[eę] (zobaczy[cć]|obejrze[cć]|odpowiedzie[cć]))|nie jestem w stanie (zobaczy|obejrze|ogl[aą]da)|nie wida[cć] (tu|tutaj) zdj|jako (model|sztuczna inteligencja) nie/i;

async function chatOnce(userText, onText, opts = {}) {
  {
    const ctx = opts.context;
    // przed odpowiedzią DziobSi doinformowuje się: fakty trafiają do wiadomości, a model odpowiada własnymi słowami
    let ask = opts.seen ? seenAsk(userText, opts.seen) : opts.ocr ? `${userText}\n\n[Tekst ze zdjęcia (odczytany automatycznie, mogą być drobne błędy w literach):\n${opts.ocr.text}]` + (opts.ocr.calc ? `\n[Pewne wyniki obliczeń z tego zadania (policzone kalkulatorem, są poprawne): ${opts.ocr.calc}]` : '') + `\n(To moje zadanie domowe. Rozwiąż je krok po kroku, krótko i prosto, po polsku. Gdy są wyniki obliczeń – użyj ich, nie licz sam od nowa. Na końcu napisz „Odpowiedź:” i wynik.)` : opts.hint ? `${userText}\n\n[Wskazówka dla Ciebie: ${opts.hint.replace(/[\p{Extended_Pictographic}\u{FE0F}]/gu, '').trim()}]\n(Odpowiedz zgodnie z tym, po polsku.)` : opts.attach ? `${userText}\n\n[Do wiadomości dołączyłem ${opts.attach}. Nie widzisz go – znasz tylko ten opis.]\n(Odpowiedz krótko, własnymi słowami, nie zmyślaj szczegółów, których nie ma w opisie.)` : ctx ? `${userText}\n\n[Informacje z internetu – hasło „${ctx.title}”: ${ctx.facts}]\n(Najpierw zrozum te informacje, potem odpowiedz DOKŁADNIE na moje pytanie w 1–2 prostych zdaniach, swoimi słowami – tak, jak wytłumaczyłbyś to koledze. Nie przepisuj tekstu z encyklopedii i pomiń to, o co nie pytałem.)` : userText;
    if (opts.words && opts.words.length) ask += `\n[Znaczenia rzadszych słów z mojej wiadomości (ze słownika): ${opts.words.join('; ')}]`;
    // poprzednia rozmowa tylko, gdy wiadomość do niej nawiązuje („a dlaczego?”, „to ile ma lat?”, „jeszcze jeden”) –
    // inaczej model ciągnie stare tematy (np. dalej poleca filmy, gdy piszesz „mam dość szkoły”)
    const followUp = (() => {
      const t = userText.toLowerCase().trim(), n = (t.match(/\p{L}+/gu) || []).length;
      return /^(a|i|ale|to|no|czyli|więc|wiec|dlaczego|czemu|jak to|serio|naprawdę|naprawde|a co|a jak|a ile|a kto|a gdzie|a kiedy)\b/.test(t) ||
        /(?<![\p{L}])(tego|temu|tym|go|jego|jej|ich|nim|niej|nich|on|ona|oni|więcej|wiecej|jeszcze|inny|inna|inne|kolejn\p{L}*|następn\p{L}*|poprzedni\p{L}*|wcześniej|wczesniej|powtórz|powtorz|dalej)(?![\p{L}])/u.test(t);
    })();
    // pamięć rozmowy: model ZAWSZE widzi pierwszą wymianę tego czatu (nie zapomina początku), krótką notkę ze środka
    // i ostatnie wymiany (więcej, gdy wiadomość nawiązuje do poprzednich)
    const cut = (m, n) => ({ role: m.role, content: m.content.length > n ? m.content.slice(0, n) + '…' : m.content });
    const lite = (srvModel === 'mini' || srvModel === 'szybki') && !patient(); // krótki kontekst = szybszy start odpowiedzi
    const conv = () => {
      if (!convo.length) return [];
      const tailN = safe || lite ? 2 : followUp ? (ctx ? 2 : 4) : 2;
      const head = convo.slice(0, 2), tail = convo.slice(Math.max(2, convo.length - tailN));
      const mid = convo.slice(2, Math.max(2, convo.length - tailN)).filter(m => m.role === 'user').map(m => m.content.slice(0, 70));
      const out = head.map(m => cut(m, lite ? 200 : 280));
      if (mid.length && !lite) {
        let note = '', list = mid.length > 8 ? [...mid.slice(0, 3), '…', ...mid.slice(-4)] : mid;
        note = '[Notatka: w tej rozmowie pisałem też: ' + list.map(x => x === '…' ? '…' : '„' + x + '”').join('; ') + ']';
        out.push({ role: 'user', content: note }, { role: 'assistant', content: 'Pamiętam.' });
      }
      return out.concat(tail.map(m => cut(m, 400)));
    };
    if (state !== 'ready' && !serverSet()) throw new Error('Mózg AI nie jest gotowy');
    // krótki kontekst: ostatnie 3 wymiany, najwyżej ~1200 znaków
    if (convo.length > 80) convo = [...convo.slice(0, 2), ...convo.slice(-76)]; // początek rozmowy zostaje zawsze
    let text = await generate([...conv(), { role: 'user', content: ask }], onText, { long: !!(ctx || opts.attach || opts.seen), creative: LONG_OK.test(userText) || !!opts.ocr });
    if (opts.seen && (!text || REFUSE.test(text))) { // model udaje, że nie widzi zdjęcia – druga próba z mocniejszym poleceniem
      onText && onText('');
      const again = await generate([{ role: 'user', content: seenAsk(userText, opts.seen, true) }], onText, { long: true, temperature: 0.4 });
      if (again && !REFUSE.test(again)) text = again;
    }
    const quick = speed === 'fast' || (lite && !opts.ocr && !opts.seen); // tryb szybki / zwykły: bez dodatkowych poprawek (każda to kolejne liczenie)
    const canRetry = () => (!quick || patient()) && timeLeft() > 4000;   // poprawka tylko, gdy zmieści się w limicie czasu
    if (canRetry() && ctx && text && copies(ctx.facts, text)) {
      const own = await generate([...conv(), { role: 'user', content: ask + '\n(Nie przepisuj – powiedz to prościej, swoimi słowami.)' }], onText, { long: true, temperature: 0.5 });
      if (own && !copies(ctx.facts, own)) text = own;
    }
    if (canRetry() && text && /^(jak|co|kto|gdzie|kiedy|dlaczego|czemu|ile|napisz|opowiedz|podaj|wyja[sś]nij)/i.test(userText.trim()) && /nie jestem (pew|w stanie)|nie wiem,? jak|nie potrafi[eę]|nie umiem/i.test(text)) {
      onText && onText('');
      const sure = await generate([...conv(), { role: 'user', content: ask + '\n(Odpowiedz konkretnie – znasz odpowiedź.)' }], onText, { temperature: 0.5, long: true, creative: LONG_OK.test(userText) });
      if (sure && !/nie jestem (pew|w stanie)|nie wiem,? jak|nie potrafi[eę]|nie umiem/i.test(sure)) text = sure;
    }
    { const cap = /stolic\p{L}* (\p{L}+)/iu.exec(userText); if (text && cap && canRetry() && !/stolic/i.test(text)) { onText && onText(''); const t2 = await generate([{ role: 'user', content: ask + '\n(Odpowiedz jednym zdaniem, zaczynając od: „Stolicą ' + cap[1] + ' jest”.)' }], onText, { temperature: 0.3, short: true }); if (t2 && /stolic/i.test(t2)) text = t2; } }
    const longMsg = words(userText).length >= 3; // krótkie wiadomości („Eli”, „ale co”) nie są sprawdzane pod kątem powtarzania
    if ((!text || (longMsg && echoes(userText, text))) && canRetry()) {
      // model powtórzył wiadomość albo nic nie powiedział – spróbuj jeszcze raz
      onText && onText('');
      const again = await generate([...conv(), { role: 'user', content: ask + '\n(Odpowiedz mi własnymi słowami.)' }], onText, { temperature: 0.55, long: !!ctx });
      if (again && !(longMsg && echoes(userText, again))) text = again;
      else if (!text) text = again;
    }
    const topic = topicOf(userText);
    void topic; // (bez ponownego generowania – liczy się szybkość)
    if (english(text) && !canRetry()) text = ''; // brak czasu na poprawkę – aplikacja odpowie sama (po polsku)
    else if (english(text)) {
      // model odpłynął na angielski – zapytaj jeszcze raz, prosząc o polski
      onText && onText('');
      const pl = await generate([...conv(), { role: 'user', content: ask + '\n(Odpowiedz po polsku.)' }], onText, { long: !!ctx });
      if (pl && !english(pl)) text = pl; else text = ''; // dalej obcy język – aplikacja odpowie sama (po polsku)
    }
    const prevs = convo.filter(m => m.role === 'assistant').slice(-3).map(m => m.content);
    const prev = prevs[prevs.length - 1];
    let fresh = dropRepeats(text, prevs);
    if (canRetry() && fresh.length < 25 && prevs.length) {
      // całe zdanie już padło wcześniej – jedna krótka, szybka nowa próba
      onText && onText('');
      const again = await generate([...convo, { role: 'user', content: userText + '\n(Odpowiedz inaczej niż wcześniej.)' }], onText, { temperature: 0.55, short: true });
      fresh = dropRepeats(again, prevs) || again || text;
    }
    text = dropRepeatedQuestion(fresh || text, prev);
    text = text.replace(/\*\*/g, '').replace(/^\s*[#>-]+\s*/gm, '').trim(); // bez urwanych znaczników formatowania
    text = tidy(text, [userText, ctx && ctx.facts, opts.hint, window.DziobMemory && window.DziobMemory.prompt()].filter(Boolean).join(' '), userText);
    text = text.replace(/\s*(\n|\s)\d{1,2}[.)]\s*$/, '').trim(); // urwana lista („… 5.”)
    // „Oczywiście!” na początku pasuje tylko do próśb
    if (!/^\s*czy |pom[oó][zż]|napisz|opowiedz|zr[oó]b|powiedz|daj|wymy[sś]l|mo[zż]esz|prosz[eę]|poka[zż]|wyt[lł]umacz|policz|podaj|polec/i.test(userText)) text = text.replace(/^(Oczywi[sś]cie|Jasne|Pewnie|Okej|Ok)[!,.]\s*(?![zż]e\b)(\p{L})/u, (m, a, c) => c.toUpperCase());
    // krótki limit długości: jeśli odpowiedź urwała się w połowie, zostaw pełne zdania
    if (!/[.!?…)"”]\s*$/.test(text)) { const cut = text.match(/^[\s\S]*[.!?…]/); if (cut && cut[0].length > 15) text = cut[0]; }
    text = text.replace(/\s*(\n|\s)\d{1,2}[.)]\s*$/, '').replace(/[ \t]*\n?[^.!?\n]*:\s*$/, '').trim(); // urwana lista („… 3.”, „Krok 2:”)
    if (text) {
      convo.push({ role: 'user', content: userText }, { role: 'assistant', content: text });
      try { localStorage.setItem(CONVO_KEY, JSON.stringify(convo.length > 80 ? [...convo.slice(0, 2), ...convo.slice(-78)] : convo)); } catch (e) { /* brak */ }
    }
    return text;
  }
}

api._tidy = (t, u) => tidy(t, u || "", u || ""); // do testów automatycznych
window.DziobLLM = api;
window.dispatchEvent(new Event('dziobllm'));
if (state === 'installed') api.load(); // model już pobrany – wczytaj z pamięci telefonu

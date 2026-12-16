/* DziobSi – @DCodeBsi/C: tłumacz opisu gry na kod (bez API, bez internetu).
   Nie wybiera gotowej gry z listy: rozbiera opis na zasady (kto gra, jak się porusza, co zbiera, czego unika,
   do czego strzela, co się jak rusza, co co daje, cel, życia, czas, poziomy, świat) i z tych zasad składa grę.
   Każda kombinacja zasad daje inną grę; nieznane stworki i rzeczy dostają własny, autorski wygląd. */
(function () {
  'use strict';

  /* ---------- słowa -> wygląd (emotki) ---------- */
  const EMOJI = [
    [/^dziobsi/, '🐦'], [/^kotwic/, '⚓'], [/^kot(?!ł)|^kotk|^kotek|^kocur|^kici|^kocie$|^kocia$|^kocię/, '🐱'], [/^pies$|^psa$|^psy$|^psów$|^psow$|^psami$|^psem$|^psu$|^piesek|^piesk|^szczeni/, '🐶'],
    [/^ptak|^ptaszek|^ptaszk|^wróbl|^wróbel|^wrobel/, '🐦'], [/^ryb/, '🐟'], [/^mysz/, '🐭'], [/^ser$|^sera$|^sery$|^serek|^serk|^serem$/, '🧀'],
    [/^jabł|^jabl/, '🍎'], [/^banan/, '🍌'], [/^truskaw/, '🍓'], [/^arbuz/, '🍉'], [/^winogr/, '🍇'], [/^gruszk/, '🍐'], [/^cytryn/, '🍋'], [/^wiśni|^wisni|^czereśn/, '🍒'],
    [/^gwiazd/, '⭐'], [/^monet|^pieniądz|^pieniadz|^pieniędz|^kas[aęy]$|^złot[aeoy]$|^zlot[aeoy]$|^złota$|^złoto$/, '🪙'], [/^diament|^klejnot|^kryszta|^rubin|^szmaragd/, '💎'],
    [/^serc|^serduszk/, '❤️'], [/^bomb|^min[aeyę]$/, '💣'], [/^meteor|^asteroid|^komet/, '☄️'], [/^kamie|^kamyk|^głaz|^glaz|^skał|^skal/, '🪨'],
    [/^potwor|^potwór|^potwork/, '👾'], [/^kosmit|^obcy|^obcych/, '👽'], [/^ufo/, '🛸'], [/^rakiet|^statek kosm|^statk.* kosm/, '🚀'], [/^satelit/, '🛰️'], [/^planet/, '🪐'],
    [/^duch|^duszk|^duszek/, '👻'], [/^zombi/, '🧟'], [/^smok|^smocz/, '🐉'], [/^robot/, '🤖'], [/^wampir/, '🧛'], [/^szkielet|^kościotrup|^czaszk/, '💀'],
    [/^czarodziej|^czarnoksięż|^mag$|^maga$|^magów$|^magowie$/, '🧙'], [/^czarownic|^wiedźm|^wiedzm/, '🧙‍♀️'], [/^elf/, '🧝'], [/^troll/, '🧌'], [/^goblin|^gobli/, '👺'],
    [/^pirat/, '🏴‍☠️'], [/^ninja/, '🥷'], [/^rycerz/, '🤺'], [/^księżniczk|^ksiezniczk|^królewn|^krolewn/, '👸'], [/^król|^krol/, '🤴'], [/^superbohater|^bohater/, '🦸'],
    [/^kosmonaut|^astronaut/, '🧑‍🚀'], [/^policjant|^policj/, '👮'], [/^złodziej|^zlodziej|^bandyt/, '🦹'], [/^żołnierz|^zolnierz/, '💂'], [/^kowboj/, '🤠'],
    [/^dziewczyn|^dziewczynk/, '👧'], [/^chłop|^chlop|^ludzik|^dzieck|^dzieci/, '🧒'], [/^mam[aąy]$/, '👩'], [/^tat[aąy]$/, '👨'], [/^babci/, '👵'], [/^dziad/, '👴'],
    [/^pizz/, '🍕'], [/^cukier|^cukierk|^słodycz|^slodycz|^lizak/, '🍬'], [/^czekolad/, '🍫'], [/^lod[yów]$|^loda$|^lodów$/, '🍦'], [/^ciast|^tort|^babecz/, '🍰'],
    [/^burger|^hamburger/, '🍔'], [/^frytk/, '🍟'], [/^hot ?dog|^parów|^kiełbas|^kielbas/, '🌭'], [/^chleb|^bułk|^bulk/, '🍞'], [/^mleko|^mleka/, '🥛'], [/^mięs|^mies[ao]/, '🍖'],
    [/^marchew|^marchewk/, '🥕'], [/^królik|^krolik|^zając|^zajac|^zajęc|^zajac/, '🐰'], [/^żab|^zab[aky]$|^zabk/, '🐸'], [/^pszcz|^os[ayę]$/, '🐝'], [/^motyl/, '🦋'],
    [/^biedronk/, '🐞'], [/^mrówk|^mrowk|^mrówe/, '🐜'], [/^komar|^much/, '🦟'], [/^ślimak|^slimak/, '🐌'], [/^pająk|^pajak|^pająci|^pajaki|^pająk/, '🕷️'], [/^nietoperz/, '🦇'],
    [/^kwiat|^kwiatk|^róż|^roz[aey]$|^tulipan/, '🌸'], [/^grzyb/, '🍄'], [/^drzew|^choink/, '🌳'], [/^kaktus/, '🌵'], [/^liś[cć]|^lisc|^liści/, '🍃'],
    [/^samoch|^auto$|^auta$|^aut$|^autem$|^autami$|^wyścigówk/, '🚗'], [/^ciężarów|^ciezarow|^tir/, '🚚'], [/^radiowóz|^radiowoz/, '🚓'], [/^czołg|^czolg/, '🪖'], [/^helikopter|^śmigłow/, '🚁'],
    [/^samolot/, '✈️'], [/^rower/, '🚲'], [/^pociąg|^pociag/, '🚂'], [/^łód|^łódk|^łodz|^lodk|^statek|^statk|^okręt|^okret/, '⛵'], [/^fok[aię]$|^foki$|^fok$|^fokami$/, '🦭'], [/^kosz$|^koszyk|^koszem$|^koszyki/, '🧺'], [/^paliw|^benzyn|^kanister/, '⛽'], [/^warzyw/, '🥦'], [/^owoc/, '🍇'], [/^kolumn|^rur[aęy]?$|^rurami$/, '🧱'],
    [/^piłk|^pilk/, '⚽'], [/^wąż|^waz$|^węż|^wez/, '🐍'], [/^rekin/, '🦈'], [/^ośmiorn|^osmiorn/, '🐙'], [/^meduz/, '🪼'], [/^krab/, '🦀'], [/^delfin/, '🐬'], [/^wielory/, '🐋'],
    [/^żółw|^zolw/, '🐢'], [/^krokodyl|^aligator/, '🐊'], [/^dinozaur|^dino$/, '🦖'], [/^słoń|^slon|^słoni/, '🐘'], [/^żyraf|^zyraf/, '🦒'], [/^małp|^malp/, '🐵'],
    [/^lis$|^lisa$|^lisy$|^lisów$|^lisek|^liski/, '🦊'], [/^wilk/, '🐺'], [/^tygrys/, '🐯'], [/^lew$|^lwa$|^lwy$|^lwów$|^lwami$/, '🦁'], [/^niedźw|^niedzw|^miś$|^misia|^misie/, '🐻'],
    [/^pand/, '🐼'], [/^pingwin/, '🐧'], [/^jednoroż|^jednoroz/, '🦄'], [/^koń$|^konia$|^konie$|^koni$|^konik/, '🐴'], [/^krow/, '🐄'], [/^świn|^swin|^prosiacz/, '🐷'],
    [/^kur[aey]$|^kurczak|^kogut|^kurcz/, '🐔'], [/^kacz/, '🦆'], [/^sow[aęy]$|^sowy|^sówk/, '🦉'], [/^orzeł|^orzel|^orł/, '🦅'], [/^papug/, '🦜'], [/^chomik/, '🐹'], [/^kret/, '🐹'],
    [/^jajk|^jaj[aeo]$/, '🥚'], [/^ogień|^ogien|^ognia|^ognist|^płom|^plom|^kul[aię] ogni/, '🔥'], [/^chmur/, '☁️'], [/^piorun|^błyskaw|^blyskaw/, '⚡'], [/^tornad/, '🌪️'],
    [/^kropl|^deszcz/, '💧'], [/^śnieżk|^sniezk|^płatk|^śnieżynk|^sniezynk/, '❄️'], [/^bałwan|^balwan/, '⛄'], [/^dyni/, '🎃'], [/^prezent/, '🎁'], [/^klucz/, '🔑'],
    [/^skarb|^kufer|^skrzyni|^skrzynk/, '💰'], [/^koron/, '👑'], [/^miecz/, '🗡️'], [/^tarcz/, '🛡️'], [/^łuk|^strzał[ay]?$|^strzałami/, '🏹'], [/^kość$|^kości$|^kosc|^kostk/, '🦴'],
    [/^orzech|^żołę|^zole/, '🌰'], [/^wirus|^bakteri|^zarazk/, '🦠'], [/^pocisk|^kul[aięe]$|^kulami$/, '⚫'], [/^cegł|^cegl|^mur/, '🧱'], [/^balon/, '🎈'],
    [/^książ|^ksiaz/, '📚'], [/^telefon/, '📱'], [/^komputer/, '💻'], [/^gitar/, '🎸'], [/^nut[aęy]$|^nutk/, '🎵'], [/^zegar/, '⏰'], [/^magnes/, '🧲'], [/^muszl/, '🐚'],
    [/^perł|^perl/, '🦪'], [/^beczk/, '🛢️'], [/^pudł|^pudl|^paczk|^karton/, '📦'], [/^śmie|^smie/, '🗑️'], [/^lawa|^lawy|^lawą/, '🌋'], [/^fal[aię]$|^fale/, '🌊'],
    [/^tęcz|^tecz/, '🌈'], [/^księżyc|^ksiezyc/, '🌙'], [/^słońc|^slonc/, '☀️'], [/^kolc|^kolec/, '🔺'], [/^bramk|^gol/, '🥅'], [/^drzwi|^wyjści|^wyjsci|^portal/, '🚪'],
    [/^dom$|^domu$|^domek|^domku|^domy$|^domów$/, '🏠'], [/^zam(ek|ku|ki|kach)$/, '🏰'], [/^flag|^met[aęy]$/, '🏁'], [/^lizak/, '🍭'], [/^pączk|^paczek/, '🍩'],
    [/^ciastecz/, '🍪'], [/^miod|^miód/, '🍯'], [/^kawa|^kaw[ęy]$/, '☕'], [/^butel/, '🍼'],
  ];
  const norm = w => w.toLowerCase();
  function emojiOf(word) { const w = norm(word); for (const [re, e] of EMOJI) if (re.test(w)) return e; return null; }

  const THEMES = {
    noc: { bg: ['#0b1030', '#24305e'], ground: '#1b2340', deco: '✨', label: 'noc' },
    kosmos: { bg: ['#05010f', '#1b0f3a'], ground: '#2a1d4f', deco: '⭐', label: 'kosmos' },
    morze: { bg: ['#0b3d6e', '#1f8fd1'], ground: '#d9c38a', deco: '🫧', label: 'pod wodą' },
    las: { bg: ['#1d4d2a', '#5fa864'], ground: '#3d2a14', deco: '🌲', label: 'las' },
    dzungla: { bg: ['#0f3d1f', '#3f9a4a'], ground: '#4a3316', deco: '🌴', label: 'dżungla' },
    pustynia: { bg: ['#e9b46a', '#f8e2ad'], ground: '#c98f45', deco: '🌵', label: 'pustynia' },
    zima: { bg: ['#9fc4e8', '#eef6ff'], ground: '#ffffff', deco: '❄️', label: 'zima' },
    miasto: { bg: ['#2b2f3a', '#59607a'], ground: '#3a3a3a', deco: '🏢', label: 'miasto' },
    lawa: { bg: ['#2a0905', '#8a2a0c'], ground: '#ff6a00', deco: '🔥', label: 'wulkan' },
    jaskinia: { bg: ['#14110f', '#3b332c'], ground: '#2a231d', deco: '🪨', label: 'jaskinia' },
    zamek: { bg: ['#2a2238', '#6a5a80'], ground: '#5a5060', deco: '🏰', label: 'zamek' },
    cukierki: { bg: ['#ffb3d9', '#fff0f8'], ground: '#ff7ab8', deco: '🍬', label: 'kraina słodyczy' },
    plaza: { bg: ['#5cc8ff', '#fff1c4'], ground: '#f2d38a', deco: '🐚', label: 'plaża' },
    laka: { bg: ['#8fd3ff', '#c9f2b0'], ground: '#5fae4a', deco: '🌼', label: 'łąka' },
    dzien: { bg: ['#6ec3ff', '#d8f1ff'], ground: '#6bbf59', deco: '☁️', label: 'dzień' },
  };
  function themeOf(t, view) {
    return /kosmos|kosmicz|planet|galakt|gwiezdn/.test(t) ? 'kosmos' : /pod wod|podwodn|ocean|morz|głębin|glebin/.test(t) ? 'morze'
      : /wulkan|law[aąy]|piekł|piekl/.test(t) ? 'lawa' : /jaskin|grot|kopal|podziem|lochy/.test(t) ? 'jaskinia' : /zamk|zamek|zamczysk|średniow|sredniow/.test(t) ? 'zamek'
      : /dżungl|dzungl|tropik/.test(t) ? 'dzungla' : /\blas\b|lesie|lasy|lasu|puszcz/.test(t) ? 'las' : /pustyn|sahar/.test(t) ? 'pustynia'
      : /zim[aąieę]|śnieg|snieg|mróz|mroz|biegun|lodow/.test(t) ? 'zima' : /cukier|słodk|slodk|słodycz/.test(t) && /krain|świat|swiat/.test(t) ? 'cukierki'
      : /plaż|plaz/.test(t) ? 'plaza' : /łąk|łąc|lak[aię]\b/.test(t) ? 'laka' : /miast|mieście|miescie|ulic|drog[aię]|autostrad/.test(t) ? 'miasto'
      : /\bnoc|nocą|nocy|ciemn|horror|strasz/.test(t) ? 'noc' : view === 'lane' ? 'kosmos' : 'dzien';
  }

  /* ---------- tłumacz: opis -> zasady gry ---------- */
  const STOP = new Set(('w we na do z ze przez przed po od o u za pod nad między miedzy przy dla bez jak gdzie który która które ktory ktora ktore aby żeby zeby by i oraz a ale lub albo czy nie się sie to ten ta te tą tym tego jest są sa ma mają maja ' +
    'gra grę gre gry grze grą gier gracz grasz gracza graczem ty ja on ona ono oni one go jej ich mu mi ci cię cie tak bardzo szybko szybka szybki szybkie wolno wolna powoli dużo duzo mało malo wszystkie wszystkich wszystko ' +
    'każdy kazdy każdą kilka wiele coraz więcej wiecej mniej zawsze czasem potem później pozniej gdy kiedy jeśli jesli też tez też razem naraz raz razy sam sama sami swoje swoich swój swoj jego której ' +
    'zrób zrob stwórz stworz napisz wymyśl wymysl zaprogramuj chcę chce chciałbym moją moja moje mój moj własną wlasna własna autorską autorska fajną fajna prostą prosta trudną trudna łatwą latwa ' +
    'trudny łatwy latwy fajny prosty nową nowa nowy taką taka taki jakąś jakas która gdzie żeby taką coś cos nic nikt może moze można mozna musi musisz trzeba będzie bedzie są jest był byl ' +
    'punkt punkty punktów punktow punktu pkt życie życia żyć zyc zycia zycie serca sekund sekundy sekunda sek minut minuty minuta min poziom poziomy poziomów poziomow level levele leveli ' +
    'noc nocy nocą dzień dzien dnia kosmosie kosmos pustyni pustynia morzu morze oceanie lesie las zimą zima zimie mieście miescie ulicy drodze jaskini zamku łące lace łąka plaży plazy wulkanie ' +
    'dżungli dzungli świecie swiecie świat swiat krainie kraina niebie niebo ziemi ziemia wodzie woda górach gorach góry tle tło tlo planecie ' +
    'gonią gonia goni ścigają scigaja spadają spadaja spada spadające spadajace lecą leca latają lataja lata lata fruwają fruwaja chodzą chodza chodzi patrolują patroluja stoją stoja stoi ' +
    'uciekają uciekaja strzelają strzelaja rzucają rzucaja pojawiają pojawiaja wyskakują wyskakuja znikają znikaja pływają plywaja skaczą skacza biegają biegaja biegnie biega jedzie jeździ jezdzi ' +
    'leci pływa plywa skacze skakać skakac porusza poruszają sterujesz steruje sterować kieruje kierujesz chodzisz idzie idziesz trzeba wygrywa wygrywasz przegrywa przegrywasz kończy konczy ' +
    'daje dają daja dodaje dodają zabiera zabierają odbiera rani ranią przyspiesza spowalnia leczy chroni dostaje dostajesz traci tracisz ' +
    'upuść upusc upuścić upuscic przepuść przepusc spaść spasc spadnie upuszczaj przetrwaj przeżyj przezyj wytrzymaj przetrwać przetrwac przeżyć ślizga slizga ucieka uciekaj żadnego zadnego żadnej nic dachach dachu dachy drodze ekran ' +
    'boss bossa bossem szef szefa ostatni ostatniego końcu koncu początku poczatku środku srodku górze gorze dole ekranu ekranie').split(' '));
  const isStop = w => STOP.has(w) || /^\d/.test(w) || w.length < 2;

  // czasowniki-relacje: co gracz robi z rzeczami
  const REL = [
    ['exit', /^(dojd[źz]|dotrzyj|dociera|dotrze[ćc]?|dojdzie|dojść|dojsc|wróć|wroc|wraca|uciec do|ucieka do|biegnie do|idzie do|dosta[ćc] się)$/],
    ['avoid', /^(unika\p{L}*|omija\p{L}*|uważa\p{L}*|uwaza\p{L}*|ucieka\p{L}*|uciekaj|uciekać|uciekac|chroni|chowa|bój|boi|boją)$/u],
    ['shoot', /^(strzela\p{L}*|zestrzel\p{L}*|niszcz\p{L}*|rozwal\p{L}*|pokon\p{L}*|walcz\p{L}*|bij[eąa]?\p{L}*|atakuj\p{L}*|zabij\p{L}*|zwalcz\p{L}*|trafia\p{L}*|rzuca\p{L}*|ciska\p{L}*|miota\p{L}*|broni\p{L}*|obro[ńn]\p{L}*|odpiera\p{L}*)$/u],
    ['jump', /^(przeskak\p{L}*|skacz\p{L}*|skacze|skakać|skakac|przeskoczy\p{L}*)$/u],
    ['chase', /^(goni|gonisz|gonić|gonic|ściga|sciga|ścigasz|poluje|polujesz|łapie uciekające)$/],
    ['tap', /^(stukaj|stuknij|stukasz|stukać|stukac|klikaj|kliknij|klikasz|klikać|klikac|dotykaj|dotknij|naciskaj|wciskaj|tapnij|klepnij|pacnij|pacaj|uderzaj)$/],
    ['collect', /^(zbiera\p{L}*|zbierz|łap\p{L}*|lap\p{L}*|zjada\p{L}*|zjeść|zjesc|je|jedz|jedzą|zjedz|podnosi\p{L}*|kolekcjon\p{L}*|zdobyw\p{L}*|zdobądź|chwyta\p{L}*|łowi\p{L}*|lowi\p{L}*|szuka\p{L}*|znajd\p{L}*|ratuj\p{L}*|ratuje|uratuj|złap|zlap|pozbieraj|wyłów|kradnie|kradn\p{L}*|wącha|wacha)$/u],
  ];
  const relOf = w => { for (const [r, re] of REL) if (re.test(w)) return r; return null; };
  // zachowania rzeczy: „psy gonią”, „monety spadają”…
  const MOVES = [
    ['chase', /^(goni[ąa]?|ścigają|scigaja|polują|poluja|atakują|atakuja|lecą za|idą za)$/], ['fall', /^(spada\p{L}*|lecą z|leca z|padają|padaja|sypią|sypia)$/u],
    ['flee', /^(uciekają|uciekaja|chowają|chowaja)$/], ['wander', /^(latają|lataja|fruwają|fruwaja|pływają|plywaja|krążą|kraza|biegają|biegaja|skaczą|skacza)$/],
    ['patrol', /^(chodzą|chodza|chodzi|patrolują|patroluja|pilnują|pilnuja)$/], ['static', /^(stoją|stoja|stoi|leżą|leza|leży)$/],
    ['popup', /^(wyskakują|wyskakuja|pojawiają|pojawiaja|znikają|znikaja)$/], ['shooter', /^(strzelają|strzelaja|rzucają|rzucaja|plują|pluja|zieją|zieja)$/],
  ];
  const moveOf = w => { for (const [m, re] of MOVES) if (re.test(w)) return m; return null; };
  const VEHICLE = new Set(['🚀', '✈️', '🛸', '🚁', '🪖', '⛵', '🛰️']);

  function spec(text) {
    const raw = String(text || '').trim();
    let t = ' ' + raw.toLowerCase().replace(/[„"«][^”"»]*[”"»]/g, ' ').replace(/(?:nazwa|tytuł|tytul|nazywa się|nazywa sie)[:\s]+[^,.;\n]+/g, ' ') + ' ';
    t = t.replace(/statek kosmiczny|statku kosmicznym|statkiem kosmicznym|statki kosmiczne|statków kosmicznych/g, 'rakieta').replace(/hot dog/g, 'hotdog')
      .replace(/uważaj na|uwazaj na|uważa na/g, 'uważa').replace(/ucieka przed|uciekaj przed|uciekać przed/g, 'ucieka').replace(/nie dotykaj|nie dotyka|nie wpadnij na|nie wpadaj na/g, 'unika')
      .replace(/lecą z nieba|spadają z nieba|spada z nieba/g, 'spadają').replace(/strzela do|strzelaj do|strzelać do/g, 'strzela').replace(/walczy z|walcz z|walczyć z|walczy ze|walcz ze/g, 'walczy')
      .replace(/skacze przez|skacz przez|skakać przez|skacząc przez/g, 'przeskakuje').replace(/dojdź do|dojść do|dotrzyj do|dociera do|wróć do|wraca do|idzie do|biegnie do/g, 'dojdź');
    const R = []; // przetłumaczone zasady (dla gracza i do podglądu)
    const kinds = []; // rzeczy w grze
    const byKey = {};
    const base = w => w.length > 6 ? w.replace(/(ami|ach|om|ów|ow|iem)$/, '') : w;
    const pretty = w => { const b = base(w); return b.charAt(0).toUpperCase() + b.slice(1, 10); };
    const lookOf = w => emojiOf(w) || ('#' + pretty(w)); // nieznane słowo -> autorski stworek
    const keyOf = w => { const e = emojiOf(w); return e || w.slice(0, Math.max(4, w.length - 3)); };
    const addKind = (w, role) => {
      const k = keyOf(w);
      if (k === playerKey) return null;
      if (byKey[k]) { if (role && byKey[k].role === 'good' && role !== 'good') byKey[k].role = role; return byKey[k]; }
      const K = { e: lookOf(w), word: w, role: role || 'good', move: null, value: 1, effect: null };
      byKey[k] = K; kinds.push(K); return K;
    };

    // --- gracz: pierwszy rzeczownik przed czasownikiem (albo „jestem X”, „grasz jako X”, „sterujesz X”)
    let playerWord = null, playerKey = null;
    const pm = t.match(/(?:jestem|grasz jako|gram jako|gracz to|graczem jest|sterujesz|sterujemy|kierujesz|bohater(?:em)? jest|główny bohater to)\s+(?:\p{L}+\s+)?(\p{L}{3,})/u);
    if (pm && !isStop(pm[1])) playerWord = pm[1];
    const clauses = t.split(/[,;.!?\n]+|\s(?:i|oraz|ale|a|potem|następnie|natomiast)\s/).map(s => s.trim()).filter(Boolean);
    if (!playerWord) {
      for (const c of clauses) {
        const ws = c.match(/\p{L}+/gu) || [];
        for (let wi = 0; wi < ws.length; wi++) { const w = ws[wi]; if (relOf(w)) break;
          // przymiotnik przed rzeczownikiem („kosmicznym kocie”) – graczem jest rzeczownik
          { const nx = ws[wi + 1]; if (!emojiOf(w) && nx && !isStop(nx) && !relOf(nx) && !moveOf(nx) && !/(ą|ją|ują|ają)$/.test(nx) && /(ym|im|ego|ej|ą|ki|gi|ny|wy|ły|ty|ry|ży|ci|ni|we|ne|ła|na|wa|ta|ka|ga|ra|ża)$/.test(w)) continue; }
          if (!isStop(w) && (emojiOf(w) || (w.length >= 3 && !/^(quiz|labiryn|labiryncie|stukaj|klikaj)/.test(w)))) { playerWord = w; break; } }
        if (playerWord || ws.some(relOf)) break;
      }
    }
    if (!playerWord) { const tm = t.match(/(?:zbiera\p{L}*|łap\p{L}*|lap\p{L}*)\s+(?:\p{L}+\s+){0,3}?(\p{L}{3,}(?:iem|em))\b/u); if (tm && emojiOf(tm[1])) playerWord = tm[1]; }
    // słowa-czynności nie są graczem
    if (playerWord && (moveOf(playerWord) || /ą$|ują$|ają$/.test(playerWord))) playerWord = null;
    if (playerWord) playerKey = keyOf(playerWord);

    // --- relacje i zachowania, zdanie po zdaniu
    let lastRel = null, shoot = false, tapRel = false, chaseRel = false, jumpRel = false;
    const tapBad = [];
    for (const c of clauses) {
      if (/boss|szef|na końcu|na koncu/.test(c)) continue; // boss opisany osobno
      const ws = c.match(/\p{L}+/gu) || [];
      let rel = null, negate = false, any = false;
      const relIdx = ws.findIndex(w => relOf(w));
      if (relIdx >= 0) rel = relOf(ws[relIdx]);
      // „nie w pszczoły”, „nie stukaj w…”
      if (/(^|\s)nie\s+(w|we|stukaj|klikaj|dotykaj|naciskaj)\b/.test(c)) negate = true;
      const effRel = rel || (ws.length <= 3 ? lastRel : null);
      // zachowanie w zdaniu („psy gonią”, „monety spadają”)
      const mv = ws.map(moveOf).find(Boolean);
      ws.forEach((w, i) => {
        if (isStop(w) || relOf(w) || moveOf(w)) return;
        const known = !!emojiOf(w);
        const afterRel = relIdx >= 0 && i > relIdx;
        const firstAfter = afterRel && ws.slice(relIdx + 1, i).every(isStop);
        const inherited = !rel && effRel && ws.filter(x => !isStop(x)).length === 1;
        // nieznane słowa (autorskie stworki) tylko tam, gdzie gramatycznie muszą być rzeczą
        if (!known && !(firstAfter || inherited || (mv && !afterRel && i < ws.length && ws.filter(x => !isStop(x) && !moveOf(x)).length === 1))) return;
        if (keyOf(w) === playerKey || w === playerWord) return;
        const prev = ws[i - 1] || '';
        if (/^(w|we|na|po|przy|nad|pod|u|obok|koło|kolo|wokół|wokol|między|miedzy)$/.test(prev) && !(relOf(ws[i - 2] || '') === 'tap' || prev === 'w' && /(^|\s)nie\s+w\b/.test(c))) return; // miejsce, nie rzecz
        if (relIdx >= 0 && relOf(ws[relIdx]) === 'shoot' && /(ami|em|iem|ą)$/.test(w) && i === relIdx + 1) return; // „strzela ogniem” – czym, nie do kogo
        if (relIdx >= 0 && i < relIdx && known && !mv) return; // podmiot zdania (np. gracz w drugim zdaniu)
        let role = null;
        const r = afterRel || inherited ? effRel : null;
        if (r === 'collect' || r === 'chase') role = 'good';
        else if (r === 'avoid') role = 'bad';
        else if (r === 'shoot') role = 'enemy';
        else if (r === 'jump') role = 'obstacle';
        else if (r === 'exit') role = 'exit';
        else if (r === 'tap') role = negate ? 'bad' : 'good';
        else if (negate && tapRel) role = 'bad';
        const role2 = role || (mv === 'chase' || mv === 'shooter' ? 'bad' : mv ? 'good' : null);
        if (!role2 && !byKey[keyOf(w)]) return; // rzecz bez żadnej zasady w zdaniu – pomiń
        const K = addKind(w, role2);
        if (!K) return;
        if (r === 'chase') { K.move = 'flee'; K.moveTxt = true; }
        if (mv && !afterRel && mv !== 'shooter') { K.move = mv; K.moveTxt = true; }
        if (mv === 'shooter' && !afterRel) K.shoots = true;
        if (r === 'tap' && negate) tapBad.push(K);
        any = true;
      });
      if (rel === 'shoot') shoot = true;
      if (rel === 'tap') tapRel = true;
      if (rel === 'chase') chaseRel = true;
      if (rel === 'jump') jumpRel = true;
      if (rel === 'avoid' && /ucieka/.test(c)) for (const K of kinds) if (K.role === 'bad' && !K.move && c.includes(K.word)) { K.move = 'chase'; K.moveTxt = true; }
      if (rel || any) lastRel = effRel;
    }

    // --- co co daje: „serca dają życie”, „gwiazdka daje tarczę”, „diament daje 5 punktów”, „grzyb przyspiesza”
    for (const m of t.matchAll(/(\p{L}{3,})\s+(?:daj[eą]|dodaj[eą]|dodają|to)\s+(\d+\s+)?(\p{L}+)/gu)) {
      const K = kinds.find(k => k.word === m[1] || keyOf(m[1]) === keyOf(k.word)) || (emojiOf(m[1]) ? addKind(m[1], 'good') : null);
      if (!K) continue;
      if (/^(życi|zyci|serc|zdrow|lecz)/.test(m[3])) { K.effect = 'heal'; K.role = 'good'; }
      else if (/^(tarcz|ochron|nieśmier|niesmier|niezniszcz)/.test(m[3])) { K.effect = 'shield'; K.role = 'good'; }
      else if (/^(przyspiesz|szybko|turbo|dopal)/.test(m[3])) { K.effect = 'fast'; K.role = 'good'; }
      else if (/^(punkt|pkt)/.test(m[3])) { K.value = parseInt(m[2], 10) || 2; K.role = K.role === 'bad' ? 'bad' : 'good'; }
    }
    for (const m of t.matchAll(/(\p{L}{3,})\s+(przyspiesza\p{L}*|spowalnia\p{L}*|leczy|leczą|chroni\p{L}*|zabiera\p{L}*|rani\p{L}*|odbiera\p{L}*|wybucha\p{L}*|parzy|parzą|gryzie|gryzą|kłuje|kłują)/gu)) {
      const bad = /zabiera|rani|odbiera|wybucha|parz|gryz|kłuj/.test(m[2]);
      const K = kinds.find(k => k.word === m[1]) || (emojiOf(m[1]) ? addKind(m[1], bad ? 'bad' : 'good') : null); if (!K) continue;
      K.effect = /^przyspiesza/.test(m[2]) ? 'fast' : /^spowalnia/.test(m[2]) ? 'slow' : /^lecz/.test(m[2]) ? 'heal' : /^chroni/.test(m[2]) ? 'shield' : null;
      if (bad) { K.role = 'bad'; K.effect = null; }
    }

    // --- boss
    const bm = t.match(/(?:boss(?:em|a)?|szef(?:em|a)?|na końcu|na koncu|ostatni(?:m)? (?:przeciwnik|wróg|wrog)(?:iem)?(?: jest)?)\s*(?:jest|to|będzie|bedzie)?\s*(?:wielki|ogromny|olbrzymi|zły|zly)?\s*(\p{L}{3,})?/u);
    let boss = null;
    if (bm) {
      const w = bm[1] && !isStop(bm[1]) ? bm[1] : null;
      const e = w ? lookOf(w) : (kinds.find(k => k.role === 'enemy' || k.role === 'bad') || { e: '🐉' }).e;
      boss = { e, hp: /trudn|wielk|ogromn|olbrzym/.test(t) ? 30 : 18 };
    }

    // --- quiz (pytania podane w opisie)
    if (/quiz|teleturniej|test wiedzy|pytania?\s*:/.test(t)) {
      const questions = [];
      for (const part of raw.replace(/^\s*(?:zrób|zrob|stwórz|stworz|napisz)?\s*(?:mi\s+)?(?:quiz\w*|teleturniej|test wiedzy)\s*[:,-]?\s*/i, '').split(/[;\n]+/)) {
        const m = part.match(/^\s*(?:pytani[ea][:\s]*)?(.+?)\s*(?:=|\?|→|->)\s*(.+?)\s*$/);
        if (m && m[2] && m[1].length > 1 && !/quiz|zrób|zrob|stwórz|stworz/i.test(m[1])) questions.push([m[1].trim() + (part.includes('?') ? '?' : ''), m[2].trim()]);
      }
      const qm = raw.match(/[„"«](.+?)[”"»]/);
      return finish({ view: 'quiz', title: qm ? qm[1] : 'Mój quiz', player: { e: '🦉' }, kinds: [], questions, lives: 0, time: null, goal: null, levels: 1, speed: 1, theme: themeOf(t, 'top'),
        rules: [questions.length ? `quiz z Twoimi pytaniami (${questions.length})` : 'quiz z liczenia – pytania losują się same'] }, raw);
    }

    // --- widok (jak gracz się porusza)
    const playerE = playerWord ? lookOf(playerWord) : null;
    let view = 'top';
    if (/labirynt|labiryncie|labiryntu|lochach|korytarz/.test(t)) view = 'maze';
    else if (tapRel && (!playerWord || /^(stuka|klika|dotyka)/.test(playerWord))) view = 'tap';
    else if (/flappy|macha skrzyd|przelatuj|między rurami|miedzy rurami|lata między|lata miedzy/.test(t)) view = 'flap';
    else if (jumpRel || /\b(biegnie|biega|skacze|skakanie|platform|przeszkod)/.test(t)) view = 'side';
    else if (shoot && (VEHICLE.has(playerE) || /z dołu|z dolu|na dole/.test(t))) view = 'lane';
    else if (/spadają|spada|z nieba|z góry|z gory/.test(t) && !shoot) view = 'lane';
    else if (/jedzie|jeździ|jezdzi|wyścig|wyscig|autostrad|po drodze|po ulicy/.test(t) && (playerE === '🚗' || playerE === '🚚' || playerE === '🚓' || playerE === '🚲')) view = 'road';
    if (view === 'tap') playerWord = null;

    // --- domyślne rzeczy, gdy opis ich nie podał (dobrane do widoku)
    const has = r => kinds.some(k => k.role === r);
    const player = { e: playerE || ({ side: '🏃', flap: '🐦', lane: '🚀', road: '🚗', maze: '🐭', top: '🐦', tap: null })[view], shoot, proj: null };
    if (shoot) {
      const pr = t.match(/(?:strzela\p{L}*|rzuca\p{L}*|ciska\p{L}*|bij\p{L}*|walczy)\s+(?:\p{L}+\s+)?(\p{L}+(?:ami|em|ą|mi))\b/u);
      player.proj = (pr && emojiOf(pr[1])) || (player.e === '🐉' ? '🔥' : /laser/.test(t) ? '🔴' : /mieczem|miecz/.test(t) ? '🗡️' : /łuk|strzał/.test(t) ? '🏹' : /śnieżk|sniezk/.test(t) ? '❄️' : /ogni|ogień/.test(t) ? '🔥' : '⚪');
    }
    const defaults = {
      top: [['good', '⭐'], ['bad', '💣']], lane: shoot ? [['enemy', '👾']] : [['good', '⭐'], ['bad', '💣']], road: [['bad', '🚙'], ['good', '🪙']],
      side: [['obstacle', '🪨'], ['good', '🪙']], flap: [['obstacle', '🧱']], maze: [['good', '⭐'], ['bad', '👻']], tap: [['good', '🐹'], ['bad', '💣']],
    }[view];
    if (!kinds.length) for (const [r, e] of defaults) kinds.push({ e, word: '', role: r, move: null, value: 1, effect: null, auto: true });
    if (view === 'side' && !has('obstacle') && !has('bad') && !has('enemy')) kinds.push({ e: '🪨', word: '', role: 'obstacle', value: 1, auto: true });
    if (view === 'flap' && !kinds.some(k => k.role !== 'good')) kinds.push({ e: '🧱', word: '', role: 'obstacle', value: 1, auto: true });
    if (shoot && !has('enemy')) { const b = kinds.find(k => k.role === 'bad'); if (b) b.role = 'enemy'; else kinds.push({ e: '👾', word: '', role: 'enemy', value: 1, auto: true }); }
    if (view === 'maze' && !has('exit')) kinds.push({ e: '🚪', word: '', role: 'exit', value: 0, auto: true });
    // „szuka sera” w labiryncie = ser jest celem poziomu
    if (view === 'maze' && /szuka|znajd/.test(t)) { const g = kinds.find(k => k.role === 'good' && !k.effect); if (g && !kinds.some(k => k.role === 'exit' && !k.auto)) { kinds.splice(kinds.findIndex(k => k.role === 'exit' && k.auto), 1); g.role = 'exit'; } }
    // ruch rzeczy dobrany do widoku (o ile opis nie mówi inaczej)
    for (const K of kinds) {
      if (K.move) continue;
      K.move = view === 'lane' || view === 'road' ? 'fall' : view === 'side' || view === 'flap' ? 'scroll' : view === 'tap' ? 'popup' : view === 'maze' ? (K.role === 'bad' || K.role === 'enemy' ? 'wander' : 'static')
        : K.role === 'good' ? 'static' : K.role === 'exit' ? 'static' : K.role === 'enemy' ? 'chase' : 'wander';
      if (view === 'top' && K.role === 'bad' && /ucieka|uciekaj|goni[ąa] go|gonią cię|gonia cie/.test(t)) { K.move = 'chase'; K.moveTxt = true; }
    }
    if (chaseRel) for (const K of kinds) if (K.role === 'good' && view === 'top') K.move = 'flee';

    // --- liczby i reguły
    const num = re => { const m = t.match(re); return m ? Math.min(999, parseInt(m[1], 10)) : null; };
    let lives = num(/(\d+)\s*(?:ży[cć]|zy[cć]|życia|zycia|serc|szans)/) || (/jedno życie|1 życie|bez żyć|jeden błąd/.test(t) ? 1 : 3);
    let time = num(/(\d+)\s*(?:sek|s\b)/); const mins = num(/(\d+)\s*min/); if (mins) time = mins * 60;
    const goal = num(/(\d+)\s*(?:punkt|pkt)/);
    const levels = num(/(\d+)\s*(?:poziom|level|etap|plansz)/) || (/poziom|level|etap/.test(t) ? 5 : 1);
    const survive = /przetrwa|przeżyj|przezyj|przeżyć|wytrzymaj|jak najdłużej|jak najdluzej/.test(t);
    const collectAll = /wszystkie|wszystkich|każd[ąay] (?:monet|gwiazd|rzecz)/.test(t) && has('good') && !survive;
    if (time == null && view === 'tap') time = 30;
    if (time == null && survive) time = 60;
    const speed = /bardzo szybk|ekstrem|hardcore|bardzo trudn|szalon/.test(t) ? 1.6 : /szybk|trudn/.test(t) ? 1.3 : /wolno|powoli|łatw|latw|spokojn|dla dzieci|dla malucha/.test(t) ? 0.7 : 1;
    const theme = themeOf(t, view === 'lane' && !shoot ? 'top' : view);
    const protect = /broni|obroń|obron|chroni|pilnuj/.test(t) ? (() => { const m = t.match(/(?:broni\p{L}*|obro\p{L}*|chroni\p{L}*|pilnuj\p{L}*)\s+(\p{L}{3,})/u); return m && !isStop(m[1]) ? lookOf(m[1]) : '🏰'; })() : null;
    const missHurts = /nie upuść|nie upusc|nie pozwól spaść|nie pozwol spasc|nie przepuść|nie przepusc|nie może spaść|nic nie może spaść/.test(t);

    // tytuł: z cudzysłowu albo autorski
    const qm = raw.match(/[„"«](.+?)[”"»]/) || raw.match(/(?:nazwa|tytuł|tytul|nazywa się|nazywa sie)[:\s]+([^,.;\n]+)/i);
    // nazwa postaci w mianowniku (jeśli to znane zwierzę/rzecz): „kocie” → „Kot”
    const NAME = { '🐱': 'Kot', '🐶': 'Pies', '🐦': 'Ptak', '🐟': 'Ryba', '🐭': 'Mysz', '🐉': 'Smok', '🤖': 'Robot', '🚗': 'Auto', '👻': 'Duch', '🧟': 'Zombie', '🧛': 'Wampir', '🚀': 'Rakieta', '🦖': 'Dinozaur', '🐸': 'Żaba', '🐰': 'Królik', '🦊': 'Lis', '🐻': 'Miś', '🐼': 'Panda', '🐧': 'Pingwin', '🦄': 'Jednorożec', '🐝': 'Pszczoła', '🦋': 'Motyl', '🐴': 'Koń', '🐷': 'Świnka', '🐵': 'Małpa', '🦁': 'Lew', '🐯': 'Tygrys', '🐍': 'Wąż' };
    const pw = playerWord ? (NAME[emojiOf(playerWord)] || pretty(playerWord)) : '';
    const ADJ = ['Wielk', 'Szalon', 'Dzik', 'Nocn', 'Kosmiczn', 'Zwariowan', 'Tajemnicz', 'Niesamowit', 'Ekstremaln'];
    const [NOUN, END] = view === 'maze' ? ['Labirynt', 'y'] : shoot ? ['Bitwa', 'a'] : view === 'side' ? ['Wyprawa', 'a'] : view === 'tap' ? ['Polowanie', 'e'] : has('bad') ? ['Ucieczka', 'a'] : ['Przygoda', 'a'];
    const seed = [...raw].reduce((a, c) => a + c.charCodeAt(0), 0);
    const adj = ADJ[seed % ADJ.length]; const adjF = adj + (END === 'y' && /[kg]$/.test(adj) ? 'i' : END);
    const title = qm ? qm[1].trim().slice(0, 40) : `${adjF} ${NOUN}${pw ? ' – ' + pw : ''}`;

    // przetłumaczone zasady
    const list = r => kinds.filter(k => k.role === r).map(k => k.e.startsWith('#') ? k.e.slice(1) : k.e).join(' ');
    const VIEW = { top: 'przesuwasz postać palcem po całym ekranie', lane: 'postać jeździ na dole ekranu w lewo i prawo', road: 'jedziesz drogą – omijasz w lewo i prawo',
      side: 'postać biegnie sama, stuknięcie = skok (dwa stuknięcia = podwójny skok)', flap: 'stuknięcie = machnięcie skrzydłami, nie spadnij', maze: 'chodzisz po labiryncie (przesuń palcem)', tap: 'stukasz w rzeczy, które wyskakują' }[view];
    if (player.e) R.push(`gracz: ${player.e.startsWith('#') ? player.e.slice(1) + ' (autorska postać)' : player.e} – ${VIEW}`); else R.push(VIEW);
    if (list('good')) R.push(`${view === 'tap' ? 'stukaj w' : 'zbieraj'}: ${list('good')}`);
    if (list('bad')) R.push(`${view === 'tap' ? 'nie stukaj w' : 'unikaj'}: ${list('bad')}`);
    if (list('enemy')) R.push(`${shoot ? 'strzelaj do' : 'uważaj na'}: ${list('enemy')}${player.proj ? ' (pociski: ' + player.proj + ')' : ''}`);
    if (list('obstacle')) R.push(`przeskakuj: ${list('obstacle')}`);
    if (list('exit')) R.push(`cel poziomu: dojdź do ${list('exit')}`);
    for (const K of kinds) {
      const n = K.e.startsWith('#') ? K.e.slice(1) : K.e;
      if (K.effect) R.push(`${n} ${({ heal: 'daje życie', shield: 'daje tarczę na 5 s', fast: 'przyspiesza na 5 s', slow: 'spowalnia wrogów na 5 s' })[K.effect]}`);
      if (K.value > 1) R.push(`${n} = ${K.value} pkt`);
      if (K.moveTxt && ['chase', 'flee', 'fall', 'wander', 'patrol', 'popup'].includes(K.move) && view === 'top') R.push(`${n} ${({ chase: 'goni gracza', flee: 'ucieka przed graczem', fall: 'spada z góry', wander: 'lata po ekranie', patrol: 'chodzi tam i z powrotem', popup: 'wyskakuje i znika' })[K.move]}`);
      if (K.shoots) R.push(`${n} strzela do gracza`);
    }
    if (protect) R.push(`broń ${protect} – wróg, który do niego dojdzie, zabiera życie`);
    if (missHurts) R.push('nie pozwól nic upuścić – każda upuszczona rzecz to −1 życie');
    if (boss) R.push(`boss: ${boss.e.startsWith('#') ? boss.e.slice(1) : boss.e} (${boss.hp} trafień) – pojawia się ${goal ? 'w połowie drogi do celu' : 'po 30 sekundach'}, pokonaj go, by wygrać`);
    if (collectAll) R.push('wygrywasz, gdy zbierzesz wszystko');
    else if (goal) R.push(`cel: ${goal} pkt${levels > 1 ? ' na poziom' : ''}`);
    if (levels > 1) R.push(`${levels} ${levels % 10 >= 2 && levels % 10 <= 4 && (levels % 100 < 12 || levels % 100 > 14) ? 'poziomy' : 'poziomów'} – każdy szybszy`);
    if (survive) R.push(`przetrwaj ${time} s`);
    else if (time) R.push(`czas: ${time} s`);
    R.push(`${lives} ${lives === 1 ? 'życie' : lives < 5 ? 'życia' : 'żyć'} · świat: ${THEMES[theme].label}${speed > 1 ? ' · szybko' : speed < 1 ? ' · spokojnie' : ''}`);

    return finish({ view, title, player, kinds: kinds.slice(0, 8), boss, protect, missHurts, collectAll, survive, lives: Math.max(1, Math.min(9, lives)), time, goal, levels, speed, theme, rules: R, questions: [] }, raw);
  }
  function finish(S, raw) { S.text = raw; const th = THEMES[S.theme]; S.bg = th.bg; S.ground = th.ground; S.deco = th.deco; return S; }

  function describe(S) { return 'Tak zrozumiałem Twój opis: ' + S.rules.join(' · ') + '.'; }

  /* ---------- silnik gry (wklejany do kodu gry; działa wg CFG) ---------- */
  function ENGINE(CFG) {
    const cv = document.getElementById('c'), ctx = cv.getContext('2d'), ui = document.getElementById('ui');
    let W, H, U, GY; // U = jednostka rozmiaru, GY = poziom ziemi
    function resize() { W = cv.width = innerWidth * devicePixelRatio; H = cv.height = innerHeight * devicePixelRatio; U = Math.min(W, H) / 12; GY = H * .8; }
    addEventListener('resize', resize); resize();
    const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
    const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* podgląd bez pamięci */ } } };
    const best = () => +(LS.get('best:' + CFG.title) || 0);
    const V = CFG.view;
    let state = 'menu', score = 0, lives = CFG.lives, timeLeft = CFG.time, last = 0, objs = [], shots = [], level = 1, clock = 0, spawnT = {}, inv = 0, fast = 0, slow = 0, shield = 0, bossOn = false, dist = 0, exitOut = false;
    const P = { x: 0, y: 0, vy: 0, tx: null, ty: null, jumps: 0, shotT: 0 };
    const keys = {};

    // --- wygląd: emotka albo autorski stworek (nazwa zaczyna się od #)
    const hue = s => [...s].reduce((a, c) => a + c.charCodeAt(0) * 37, 0) % 360;
    function sprite(e, x, y, s, flip) {
      if (!e) return;
      if (e[0] !== '#') { ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1); ctx.font = s + 'px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(e, 0, 0); ctx.restore(); return; }
      const h = hue(e), r = s * .45, wob = Math.sin(clock * 6 + x) * r * .06;
      ctx.fillStyle = 'hsl(' + h + ',70%,55%)'; ctx.beginPath(); ctx.ellipse(x, y + wob, r, r * .9, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'hsl(' + h + ',70%,40%)'; for (const d of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + d * r * .55, y + r * .75, r * .25, r * .14, 0, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#fff'; for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(x + d * r * .32, y - r * .2 + wob, r * .22, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#111'; for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(x + d * r * .32 + r * .06, y - r * .18 + wob, r * .1, 0, 7); ctx.fill(); }
      ctx.strokeStyle = '#111'; ctx.lineWidth = r * .08; ctx.beginPath(); ctx.arc(x, y + r * .15 + wob, r * .3, .2, Math.PI - .2); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = 'bold ' + (s * .22) + 'px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(e.slice(1), x, y + r * 1.02);
    }
    const kindsOf = r => CFG.kinds.filter(k => k.role === r);

    // --- sterowanie
    addEventListener('keydown', e => { keys[e.key] = true; if (e.key === ' ' || e.key === 'ArrowUp') action(); if (V === 'maze') { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) step(d[0], d[1]); } });
    addEventListener('keyup', e => { keys[e.key] = false; });
    let touch = null;
    cv.addEventListener('pointerdown', e => { const x = e.clientX * devicePixelRatio, y = e.clientY * devicePixelRatio; touch = { x, y, sx: e.clientX, sy: e.clientY, px: P.x, py: P.y }; action(x, y); });
    cv.addEventListener('pointermove', e => { if (!touch) return; const x = e.clientX * devicePixelRatio, y = e.clientY * devicePixelRatio; P.tx = touch.px + (x - touch.x) * 1.2; P.ty = touch.py + (y - touch.y) * 1.2; });
    cv.addEventListener('pointerup', e => { if (touch && V === 'maze') swipe(e.clientX - touch.sx, e.clientY - touch.sy); touch = null; P.tx = P.ty = null; });

    function action(x, y) {
      if (state !== 'play') return;
      if (V === 'side') { if (P.jumps < 2) { P.vy = -U * (P.jumps ? 11 : 14); P.jumps++; } }
      else if (V === 'flap') P.vy = -U * 8;
      else if (V === 'tap' && x != null) {
        for (const o of objs) if (!o.dead && Math.hypot(o.x - x, o.y - y) < U * .9) { o.dead = true; touchObj(o, true); return; }
      }
    }

    // --- świat
    function background() {
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, CFG.bg[0]); g.addColorStop(1, CFG.bg[1]);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = .3; for (let i = 0; i < 9; i++) { const sx = V === 'side' || V === 'flap' ? ((i * 197 - dist * .3) % (W + U) + W + U) % (W + U) : (i * 197 + 60) % W; sprite(CFG.deco, sx, (i * 131 + 40) % (H * .6), U * .5); } ctx.globalAlpha = 1;
      if (V === 'side') { ctx.fillStyle = CFG.ground; ctx.fillRect(0, GY + U * .55, W, H); }
      if (V === 'road') { ctx.fillStyle = '#444'; ctx.fillRect(W * .1, 0, W * .8, H); ctx.fillStyle = '#fff'; for (let i = -1; i < 12; i++) for (const lx of [W * .37, W * .63]) ctx.fillRect(lx - U * .06, ((i * H / 8 + dist) % (H + H / 8)) - H / 8, U * .12, H / 16); }
    }
    function hud() {
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, 0, W, U * .9);
      ctx.fillStyle = '#fff'; ctx.font = (U * .42) + 'px system-ui'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText('⭐ ' + score + (goalNow() ? ' / ' + goalNow() : '') + (CFG.levels > 1 ? '   📶 ' + level + '/' + CFG.levels : ''), U * .3, U * .45);
      ctx.textAlign = 'right';
      ctx.fillText((shield > 0 ? '🛡️ ' : '') + (fast > 0 ? '⚡ ' : '') + (CFG.time ? '⏱ ' + Math.ceil(timeLeft) + '   ' : '') + (V !== 'quiz' ? '❤️'.repeat(Math.max(0, Math.min(lives, 9))) : ''), W - U * .3, U * .45);
      if (bossOn) { const B = objs.find(o => o.boss); if (B) { ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(W * .2, U * 1.1, W * .6, U * .25); ctx.fillStyle = '#e33'; ctx.fillRect(W * .2, U * 1.1, W * .6 * B.hp / B.max, U * .25); } }
    }
    const goalNow = () => CFG.goal ? CFG.goal * (CFG.levels > 1 ? level : 1) : 0;
    function card(html) { ui.innerHTML = '<div class="card">' + html + '</div>'; }
    function menu() {
      state = 'menu';
      card('<h1>' + CFG.title + '</h1><ul>' + CFG.rules.map(r => '<li>' + r + '</li>').join('') + '</ul><p>Rekord: ' + best() + '</p><button id="go">Graj ▶</button>');
      document.getElementById('go').onclick = start;
    }
    function start() {
      ui.innerHTML = ''; score = 0; lives = CFG.lives; timeLeft = CFG.time; level = 1; state = 'play';
      if (V === 'quiz') return quizStart();
      newLevel();
    }
    function newLevel() {
      objs = []; shots = []; spawnT = {}; clock = 0; inv = 1; bossOn = false; dist = 0; exitOut = false;
      P.x = V === 'side' || V === 'flap' ? W * .22 : W / 2; P.y = V === 'side' ? GY : V === 'lane' || V === 'road' ? H * .86 : V === 'flap' ? H * .45 : H * .7; P.vy = 0; P.jumps = 0; P.tx = P.ty = null;
      if (V === 'maze') return mazeLevel();
      if (CFG.protect) objs.push({ e: CFG.protect, x: W / 2, y: H - U * .7, base: true, k: { role: 'base' } });
      // rzeczy stałe (zbieranie wszystkich / leżące)
      for (const K of CFG.kinds) if ((K.move === 'static' && K.role !== 'exit') || (K.role === 'exit' && V === 'top')) {
        const n = K.role === 'exit' ? 1 : CFG.collectAll ? 8 + level * 2 : K.role === 'good' ? 4 : 2 + level;
        for (let i = 0; i < n; i++) objs.push(make(K, true));
      }
    }
    function make(K, placed) {
      const o = { k: K, e: K.e, x: 0, y: 0, vx: 0, vy: 0, t: 0, hp: K.role === 'enemy' ? 1 : 0 };
      const sp = U * (K.role === 'good' ? 2.4 : 3) * (1 + (level - 1) * .2) * (1 + clock / 120);
      if (placed || K.move === 'static') { o.x = rnd(U, W - U); o.y = rnd(U * 2.2, H - U * 1.5); if (Math.hypot(o.x - P.x, o.y - P.y) < U * 3) o.y = (o.y + H / 2) % (H - U * 2) + U * 2; if (K.role === 'exit') { o.x = P.x < W / 2 ? W - U * 1.2 : U * 1.2; o.y = U * 2.2; } }
      else if (K.move === 'fall') { o.x = V === 'road' ? pick([W * .24, W * .5, W * .76]) : rnd(U, W - U); o.y = -U; o.vy = sp * (K.role === 'enemy' ? .6 : 1); o.vx = K.role === 'enemy' ? rnd(-1, 1) * U : 0; }
      else if (K.move === 'scroll') { o.x = W + U; o.y = V === 'side' ? (K.role === 'obstacle' || (K.role === 'bad' && Math.random() < .6) ? GY : GY - rnd(U * 2, U * 4.5)) : rnd(U * 2, H - U * 2); o.vx = -U * 4.5 * (1 + clock / 90); }
      else if (K.move === 'popup') { o.x = rnd(U, W - U); o.y = rnd(U * 2, H - U); o.life = Math.max(.7, 1.6 - score * .015); }
      else { // wander / chase / flee / patrol – wchodzą z krawędzi
        const side = Math.floor(rnd(0, 4)); o.x = side === 0 ? -U : side === 1 ? W + U : rnd(0, W); o.y = side === 2 ? U * 1.2 : side === 3 ? H + U : rnd(U * 2, H);
        if (K.move === 'flee' || K.move === 'patrol') { o.x = rnd(U, W - U); o.y = rnd(U * 2.2, H - U); }
        const a = rnd(0, 6.28); o.vx = Math.cos(a) * sp * .7; o.vy = Math.sin(a) * sp * .7; o.sp = sp * (K.move === 'chase' ? .55 : .8);
      }
      return o;
    }
    function hit() {
      if (inv > 0 || shield > 0) return; lives--; inv = 1.2; if (navigator.vibrate) navigator.vibrate(60);
      if (lives <= 0) end(false);
    }
    function point(n) {
      score += n;
      if (CFG.boss && !bossOn && CFG.goal && score >= CFG.goal / 2) spawnBoss();
      if (goalNow() && score >= goalNow() && !CFG.boss) levelDone();
    }
    function levelDone() { if (level < CFG.levels) { level++; flash('Poziom ' + level + '! 🚀'); newLevel(); } else end(true); }
    let flashT = 0, flashTxt = '';
    function flash(s) { flashT = 1.4; flashTxt = s; }
    function spawnBoss() { bossOn = true; const B = { k: { role: 'enemy' }, e: CFG.boss.e, x: W / 2, y: -U * 2, vx: U * 2, vy: U, boss: true, hp: CFG.boss.hp, max: CFG.boss.hp, t: 0 }; objs.push(B); flash('Boss! 😱'); }
    function touchObj(o, tapped) {
      const K = o.k;
      if (K.role === 'good') {
        point(K.value || 1);
        if (K.effect === 'heal') lives = Math.min(9, lives + 1); if (K.effect === 'shield') shield = 5; if (K.effect === 'fast') fast = 5; if (K.effect === 'slow') slow = 5;
        if (CFG.collectAll && !objs.some(x => !x.dead && x.k.role === 'good')) levelDone();
      } else if (K.role === 'exit') { score += 10; if (CFG.boss && !bossOn) spawnBoss(); else levelDone(); }
      else if (K.role === 'bad' || K.role === 'enemy' || K.role === 'obstacle' || K.role === 'shot') hit();
    }
    function end(win) {
      if (state !== 'play') return;
      state = 'over'; const b = Math.max(best(), score); LS.set('best:' + CFG.title, b);
      card('<h1>' + (win ? '🏆 Wygrana!' : 'Koniec gry') + '</h1><p>Wynik: ' + score + ' · rekord: ' + b + (CFG.levels > 1 ? ' · poziom ' + level : '') + '</p><button id="go">Jeszcze raz ↻</button>');
      document.getElementById('go').onclick = start;
    }

    // --- ruch i zasady w każdej klatce
    function update(dt) {
      clock += dt; inv -= dt; fast -= dt; shield -= dt; slow -= dt; flashT -= dt;
      // pociski wrogów lecą prosto
      for (const o of objs) if (o.shot) { o.x += o.vx * dt; o.y += o.vy * dt; if (o.x < -U || o.x > W + U || o.y < -U || o.y > H + U) o.dead = true; }
      // cel poziomu nadjeżdża po pewnym czasie (gdy świat się przesuwa)
      if (V !== 'top' && !exitOut && clock > 20 + level * 5) for (const K of kindsOf('exit')) { exitOut = true; objs.push(make(K)); }
      const ps = U * 9 * (fast > 0 ? 1.6 : 1);
      // gracz
      if (V === 'top' || V === 'lane' || V === 'road') {
        if (P.tx != null) { const dx = P.tx - P.x, dy = (V === 'top' ? P.ty - P.y : 0), d = Math.hypot(dx, dy), m = Math.min(d, ps * dt * 1.6); if (d > 1) { P.x += dx / d * m; P.y += dy / d * m; } }
        const k = ps * dt; if (keys.ArrowLeft) P.x -= k; if (keys.ArrowRight) P.x += k; if (V === 'top') { if (keys.ArrowUp) P.y -= k; if (keys.ArrowDown) P.y += k; }
        P.x = Math.max(U * .5, Math.min(W - U * .5, P.x)); P.y = Math.max(U * 1.5, Math.min(H - U * .6, P.y));
        if (V === 'road') { P.x = Math.max(W * .15, Math.min(W * .85, P.x)); dist += U * 8 * dt; }
      } else if (V === 'side') {
        P.vy += U * 32 * dt; P.y += P.vy * dt; if (P.y >= GY) { P.y = GY; P.vy = 0; P.jumps = 0; } dist += U * 4.5 * dt;
      } else if (V === 'flap') {
        P.vy += U * 22 * dt; P.y += P.vy * dt; dist += U * 4.5 * dt;
        if (P.y > H - U * .5 || P.y < U) { P.y = Math.max(U, Math.min(H - U * .5, P.y)); P.vy = 0; hit(); }
      }
      // pojawianie się rzeczy
      for (const K of CFG.kinds) {
        if (K.move === 'static' || K.role === 'exit') continue;
        const base = K.role === 'good' ? 1.3 : K.role === 'obstacle' ? 1.7 : 1.5;
        const every = Math.max(.35, base / (1 + clock / 60) / (1 + (level - 1) * .25));
        const id = CFG.kinds.indexOf(K); spawnT[id] = (spawnT[id] || rnd(0, every)) - dt;
        const alive = objs.filter(o => o.k === K && !o.dead).length;
        const cap = K.move === 'wander' || K.move === 'chase' || K.move === 'flee' || K.move === 'patrol' ? 2 + level + Math.floor(clock / 25) : 12;
        if (spawnT[id] <= 0 && alive < cap) { spawnT[id] = every * (K.move === 'scroll' ? rnd(.8, 1.6) : 1); objs.push(make(K)); }
      }
      // rzeczy w grze
      const es = slow > 0 ? .45 : 1;
      for (const o of objs) {
        if (o.dead || o.base) continue;
        o.t += dt;
        const K = o.k, m = o.boss ? 'boss' : K.move;
        if (m === 'chase') { const dx = P.x - o.x, dy = P.y - o.y, d = Math.hypot(dx, dy) || 1; o.x += dx / d * o.sp * dt * es; o.y += dy / d * o.sp * dt * es; if (CFG.protect) { const B = objs.find(b => b.base); if (B) { const bx = B.x - o.x, by = B.y - o.y, bd = Math.hypot(bx, by) || 1; o.x += bx / bd * o.sp * .4 * dt; o.y += by / bd * o.sp * .4 * dt; } } }
        else if (m === 'flee') { const dx = o.x - P.x, dy = o.y - P.y, d = Math.hypot(dx, dy) || 1; if (d < U * 5) { o.x += dx / d * U * 5 * dt; o.y += dy / d * U * 5 * dt; } o.x += o.vx * dt * .2; o.y += o.vy * dt * .2; o.x = Math.max(U * .5, Math.min(W - U * .5, o.x)); o.y = Math.max(U * 1.5, Math.min(H - U * .5, o.y)); }
        else if (m === 'wander') { o.x += o.vx * dt * es; o.y += o.vy * dt * es; if (o.x < U * .5 && o.vx < 0 || o.x > W - U * .5 && o.vx > 0) o.vx *= -1; if (o.y < U * 1.5 && o.vy < 0 || o.y > H - U * .5 && o.vy > 0) o.vy *= -1; }
        else if (m === 'patrol') { o.x += o.vx * dt * es; if (o.x < U || o.x > W - U) o.vx *= -1; }
        else if (m === 'fall') { o.y += o.vy * dt * es; o.x += o.vx * dt; if (o.x < U * .5 || o.x > W - U * .5) o.vx *= -1;
          if (o.y > H + U) { o.dead = true; if ((CFG.missHurts && K.role === 'good') || (CFG.protect && K.role !== 'good')) hit(); } }
        else if (m === 'scroll') { o.x += o.vx * dt * es; if (o.x < -U * 2) { o.dead = true; if (K.role === 'obstacle' || K.role === 'bad') point(1); } }
        else if (m === 'popup') { o.life -= dt; if (o.life <= 0) o.dead = true; }
        else if (m === 'boss') { o.y += (U * 3 - o.y) * dt; o.x += o.vx * dt; if (o.x < U * 1.5 || o.x > W - U * 1.5) o.vx *= -1; if (o.t % 1.2 < dt) shootAt(o, '🔥'); }
        if (K.shoots && o.t % 2 < dt && o.t > .5) shootAt(o, K.e === '🐉' ? '🔥' : '🔴');
        // dotknięcie gracza
        if (V !== 'tap' && V !== 'maze' && !o.dead && Math.hypot(o.x - P.x, o.y - P.y) < U * (o.boss ? 1.4 : .8)) {
          if (o.boss) hit(); else { o.dead = true; touchObj(o); }
        }
        // wróg doszedł do bronionej rzeczy
        if (CFG.protect && !o.dead && K.role !== 'good' && K.role !== 'shot') { const B = objs.find(b => b.base); if (B && Math.hypot(o.x - B.x, o.y - B.y) < U) { o.dead = true; inv = 0; hit(); } }
      }
      // strzały gracza
      if (CFG.player.shoot) {
        P.shotT -= dt;
        if (P.shotT <= 0) {
          P.shotT = .32;
          let vx = 0, vy = -U * 14;
          if (V === 'side' || V === 'flap') { vx = U * 14; vy = 0; }
          else if (V === 'top') { const tg = objs.filter(o => !o.dead && (o.k.role === 'enemy' || o.boss)).sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y))[0]; if (tg) { const d = Math.hypot(tg.x - P.x, tg.y - P.y) || 1; vx = (tg.x - P.x) / d * U * 14; vy = (tg.y - P.y) / d * U * 14; } }
          shots.push({ x: P.x, y: P.y, vx, vy });
        }
      }
      for (const s of shots) {
        s.x += s.vx * dt; s.y += s.vy * dt; if (s.x < -U || s.x > W + U || s.y < -U || s.y > H + U) s.dead = true;
        for (const o of objs) if (!o.dead && !s.dead && (o.k.role === 'enemy' || o.boss || (o.k.role === 'obstacle' && V !== 'side')) && Math.hypot(o.x - s.x, o.y - s.y) < U * (o.boss ? 1.4 : .75)) {
          s.dead = true;
          if (o.boss) { o.hp--; if (o.hp <= 0) { o.dead = true; score += 50; end(true); } }
          else { o.dead = true; point(o.k.value || 1); }
        }
      }
      objs = objs.filter(o => !o.dead); shots = shots.filter(s => !s.dead);
      // boss bez celu punktowego: po 30 s
      if (CFG.boss && !bossOn && !CFG.goal && clock > 30) spawnBoss();
    }
    function shootAt(o, e) {
      const d = Math.hypot(P.x - o.x, P.y - o.y) || 1;
      objs.push({ k: { role: 'shot', move: 'shot' }, e, x: o.x, y: o.y, vx: (P.x - o.x) / d * U * 6, vy: (P.y - o.y) / d * U * 6, t: 0, shot: true });
    }

    function draw() {
      for (const o of objs) {
        if (o.base) { sprite(o.e, o.x, o.y, U * 1.6); continue; }
        const s = o.boss ? U * 2.6 : o.shot ? U * .55 : o.k.move === 'popup' ? U * (1 + Math.min(.3, (o.life || 0) * .2)) : U;
        sprite(o.e, o.x, o.y, s, o.vx > 0 && o.k.move !== 'fall');
      }
      for (const s of shots) sprite(CFG.player.proj || '⚪', s.x, s.y, U * .5);
      if (state === 'play' && CFG.player.e && V !== 'maze') {
        if (inv > 0 && Math.floor(clock * 12) % 2) return;
        if (shield > 0) { ctx.strokeStyle = 'rgba(120,200,255,.8)'; ctx.lineWidth = U * .1; ctx.beginPath(); ctx.arc(P.x, P.y, U * .9, 0, 7); ctx.stroke(); }
        sprite(CFG.player.e, P.x, P.y, U * 1.3, V === 'side' || V === 'flap');
      }
    }

    // --- labirynt
    let G = null, N = 0, cell = 0, ox = 0, oy = 0, pos = { x: 0, y: 0 }, things = [];
    function makeMaze(n) {
      const g = Array.from({ length: n }, () => Array.from({ length: n }, () => ({ w: [1, 1, 1, 1], v: 0 })));
      const st = [[0, 0]]; g[0][0].v = 1;
      while (st.length) {
        const [x, y] = st[st.length - 1];
        const nb = [[0, -1, 0, 2], [1, 0, 1, 3], [0, 1, 2, 0], [-1, 0, 3, 1]].filter(([dx, dy]) => g[y + dy] && g[y + dy][x + dx] && !g[y + dy][x + dx].v);
        if (!nb.length) { st.pop(); continue; }
        const [dx, dy, a, b] = pick(nb); g[y][x].w[a] = 0; g[y + dy][x + dx].w[b] = 0; g[y + dy][x + dx].v = 1; st.push([x + dx, y + dy]);
      }
      for (let i = 0; i < n; i++) { const x = Math.floor(rnd(1, n - 1)), y = Math.floor(rnd(1, n - 1)), d = Math.floor(rnd(0, 4)); const [dx, dy, b] = [[0, -1, 2], [1, 0, 3], [0, 1, 0], [-1, 0, 1]][d]; if (g[y + dy] && g[y + dy][x + dx]) { g[y][x].w[d] = 0; g[y + dy][x + dx].w[b] = 0; } }
      return g;
    }
    function mazeLevel() {
      N = 5 + level * 2; G = makeMaze(N); cell = Math.min(W, H - U * 1.2) / (N + .5); ox = (W - cell * N) / 2; oy = U * 1.1 + (H - U * 1.1 - cell * N) / 2;
      pos = { x: 0, y: 0 }; things = [];
      const free = () => { let x, y; do { x = Math.floor(rnd(0, N)); y = Math.floor(rnd(0, N)); } while ((x < 2 && y < 2) || things.some(t => t.x === x && t.y === y)); return { x, y }; };
      for (const K of CFG.kinds) {
        const n = K.role === 'exit' ? 1 : K.role === 'good' ? 3 + level : K.role === 'bad' || K.role === 'enemy' ? 1 + level : 2;
        for (let i = 0; i < n; i++) { const p = K.role === 'exit' ? { x: N - 1, y: N - 1 } : free(); things.push({ k: K, e: K.e, x: p.x, y: p.y, t: 0 }); }
      }
    }
    const canGo = (x, y, d) => !G[y][x].w[d];
    function step(dx, dy) {
      if (state !== 'play' || !G) return;
      const d = dx === 1 ? 1 : dx === -1 ? 3 : dy === 1 ? 2 : 0;
      if (!canGo(pos.x, pos.y, d)) return;
      pos.x += dx; pos.y += dy;
      for (const t of things) if (!t.dead && t.x === pos.x && t.y === pos.y) { if (t.k.role === 'good') { t.dead = true; touchObj(t); } else if (t.k.role === 'exit') { touchObj(t); return; } else hit(); }
    }
    function swipe(dx, dy) { if (Math.hypot(dx, dy) < 20) return; if (Math.abs(dx) > Math.abs(dy)) step(Math.sign(dx), 0); else step(0, Math.sign(dy)); }
    function mazeUpdate(dt) {
      clock += dt; inv -= dt;
      if (keys._t === undefined) keys._t = 0;
      for (const t of things) {
        if (t.dead || (t.k.role !== 'bad' && t.k.role !== 'enemy')) continue;
        t.t += dt * CFG.speed; if (t.t < .7) continue; t.t = 0;
        const opts = [0, 1, 2, 3].filter(d => canGo(t.x, t.y, d));
        let d = pick(opts);
        if (t.k.move === 'chase') { const want = Math.abs(pos.x - t.x) > Math.abs(pos.y - t.y) ? (pos.x > t.x ? 1 : 3) : (pos.y > t.y ? 2 : 0); if (opts.includes(want) && Math.random() < .7) d = want; }
        t.x += d === 1 ? 1 : d === 3 ? -1 : 0; t.y += d === 2 ? 1 : d === 0 ? -1 : 0;
        if (t.x === pos.x && t.y === pos.y) hit();
      }
      things = things.filter(t => !t.dead);
    }
    function mazeDraw() {
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = Math.max(2, cell * .08); ctx.lineCap = 'round'; ctx.beginPath();
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = G[y][x], X = ox + x * cell, Y = oy + y * cell;
        if (c.w[0]) { ctx.moveTo(X, Y); ctx.lineTo(X + cell, Y); } if (c.w[1]) { ctx.moveTo(X + cell, Y); ctx.lineTo(X + cell, Y + cell); }
        if (c.w[2]) { ctx.moveTo(X, Y + cell); ctx.lineTo(X + cell, Y + cell); } if (c.w[3]) { ctx.moveTo(X, Y); ctx.lineTo(X, Y + cell); } }
      ctx.stroke();
      for (const t of things) sprite(t.e, ox + (t.x + .5) * cell, oy + (t.y + .5) * cell, cell * .7);
      if (!(inv > 0 && Math.floor(clock * 12) % 2)) sprite(CFG.player.e, ox + (pos.x + .5) * cell, oy + (pos.y + .5) * cell, cell * .8);
    }

    // --- quiz
    let qs = [], qi = 0;
    const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
    function quizStart() {
      qs = CFG.questions.length ? CFG.questions.map(([q, a]) => ({ q, a, opts: shuffle([a, ...shuffle(CFG.questions.map(x => x[1]).filter(x => x !== a)).slice(0, 3)]) }))
        : Array.from({ length: 10 }, () => { const a = Math.floor(rnd(2, 12)), b = Math.floor(rnd(2, 12)), op = pick(['+', '-', '×']); const r = op === '+' ? a + b : op === '-' ? a - b : a * b; return { q: a + ' ' + op + ' ' + b + ' = ?', a: String(r), opts: shuffle([r, r + 1, r - 2, r + 3].map(String)) }; });
      qi = 0; quizShow();
    }
    function quizShow() {
      if (qi >= qs.length) return end(true);
      const Q = qs[qi]; card('<p>Pytanie ' + (qi + 1) + ' z ' + qs.length + '</p><h1>' + Q.q + '</h1><div class="answers">' + Q.opts.map(o => '<button>' + o + '</button>').join('') + '</div>');
      ui.querySelectorAll('.answers button').forEach(b => { b.onclick = () => { if (b.textContent === Q.a) { score++; b.style.borderColor = '#2a2'; } else b.style.borderColor = '#e33'; qi++; setTimeout(quizShow, 350); }; });
    }

    // --- pętla gry
    function loop(t) {
      const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
      background();
      if (state === 'play' && V !== 'quiz') {
        if (CFG.time) { timeLeft -= dt; if (timeLeft <= 0) { timeLeft = 0; end(true); } }
        if (V === 'maze') mazeUpdate(dt); else update(dt * CFG.speed);
      }
      if (V === 'maze' && G) mazeDraw(); else if (V === 'quiz') sprite(CFG.player.e, W / 2, H * .85, U * 1.5); else draw();
      if (flashT > 0) { ctx.globalAlpha = Math.min(1, flashT); ctx.fillStyle = '#fff'; ctx.font = 'bold ' + U * .9 + 'px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(flashTxt, W / 2, H * .4); ctx.globalAlpha = 1; }
      hud();
      requestAnimationFrame(loop);
    }
    window.__game = { get state() { return state; }, get score() { return score; }, get objs() { return V === 'maze' ? things.length : objs.length; }, start };
    menu(); requestAnimationFrame(loop);
  }

  /* ---------- zasady -> kod gry ---------- */
  function build(S) {
    const cfg = JSON.stringify({ title: S.title, view: S.view, player: S.player, kinds: S.kinds.map(k => ({ e: k.e, role: k.role, move: k.move, value: k.value, effect: k.effect || null, shoots: !!k.shoots })),
      boss: S.boss || null, protect: S.protect || null, missHurts: !!S.missHurts, collectAll: !!S.collectAll, lives: S.lives, time: S.time, goal: S.goal, levels: S.levels, speed: S.speed,
      bg: S.bg, ground: S.ground, deco: S.deco, rules: S.rules, questions: S.questions }, null, 2);
    return `<!doctype html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no">
<title>${S.title.replace(/</g, '')}</title>
<style>
  html, body { margin: 0; height: 100%; overflow: hidden; background: #000; font-family: system-ui, sans-serif; touch-action: none; user-select: none; }
  canvas { display: block; width: 100vw; height: 100vh; }
  #ui { position: fixed; inset: 0; display: grid; place-items: center; pointer-events: none; }
  .card { pointer-events: auto; background: rgba(255,255,255,.93); border-radius: 20px; padding: 20px; max-width: 330px; max-height: 86vh; overflow: auto; text-align: center; box-shadow: 0 10px 40px rgba(0,0,0,.3); }
  .card h1 { margin: 0 0 8px; font-size: 23px; } .card p { margin: 6px 0; color: #444; }
  .card ul { text-align: left; padding-left: 18px; margin: 8px 0; color: #333; font-size: 14px; } .card li { margin: 3px 0; }
  button { font: inherit; font-size: 18px; border: 0; border-radius: 14px; padding: 12px 22px; background: #c96442; color: #fff; margin-top: 10px; }
  .answers { display: grid; gap: 10px; margin-top: 12px; } .answers button { background: #fff; color: #222; border: 2px solid #ddd; margin: 0; }
</style>
</head>
<body>
<canvas id="c"></canvas>
<div id="ui"></div>
<script>
// ===== Twoja gra – zasady przetłumaczone z opisu przez @DCodeBsi/C (zmieniaj śmiało!) =====
// Opis: ${S.text.replace(/\n/g, ' ').replace(/</g, '')}
// view: top | lane | road | side | flap | maze | tap | quiz
// role: good (zbierasz) | bad (unikasz) | enemy (strzelasz) | obstacle (przeskakujesz) | exit (cel)
// move: static | fall | scroll | chase | flee | wander | patrol | popup
const CFG = ${cfg};

// ===== Silnik gry =====
(${ENGINE.toString()})(CFG);
</script>
</body>
</html>`;
  }

  window.DziobGames = { spec, build, describe, emojiOf };
})();

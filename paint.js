/* DziobSi – generator obrazów z kropek (1 kropka = 1 piksel). Bez API, bez internetu.
   Opis -> rozpoznane elementy sceny -> każda kropka liczona osobno (kształty, gradienty, szum). */
(function () {
  'use strict';

  /* ---------- liczby losowe i szum (deterministyczne dla danego opisu) ---------- */
  let SEED = 1;
  function hash2(x, y) {
    let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(SEED, 1442695041)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  let OCT = 4; // szczegółowość (zmniejszana, gdy trzeba zmieścić się w 15 s)
  function fbm(x, y) {
    let s = 0, a = 0.5, f = 1;
    for (let i = 0; i < OCT; i++) { s += a * noise(x * f, y * f); f *= 2.03; a *= 0.5; }
    return s / (1 - Math.pow(0.5, OCT));
  }
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x6D2B79F5) >>> 0; s ^= s >>> 13; return (s >>> 0) / 4294967296; }; }
  function hashStr(t) { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; }

  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  /* ---------- bieżący kolor kropki ---------- */
  let R = 0, G = 0, B = 0, AA = 0.002;
  function put(r, g, b) { R = r; G = g; B = b; }
  function blend(r, g, b, a) { if (a <= 0) return; if (a >= 1) { R = r; G = g; B = b; return; } R += (r - R) * a; G += (g - G) * a; B += (b - B) * a; }
  const cov = d => clamp(0.5 - d / AA, 0, 1);              // pokrycie z odległości (wygładzanie krawędzi)
  const circle = (x, y, cx, cy, r) => Math.hypot(x - cx, y - cy) - r;
  const ellipse = (x, y, cx, cy, rx, ry) => (Math.hypot((x - cx) / rx, (y - cy) / ry) - 1) * Math.min(rx, ry);
  const box = (x, y, x0, y0, x1, y1) => { const dx = Math.max(x0 - x, x - x1), dy = Math.max(y0 - y, y - y1); return dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy); };
  function tri(x, y, ax, ay, bx, by, cx, cy) { // ujemne wewnątrz trójkąta
    const e = (px, py, qx, qy) => { const dx = qx - px, dy = qy - py, l = Math.hypot(dx, dy); return ((x - px) * dy - (y - py) * dx) / l; };
    const s = Math.sign((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) || 1;
    return Math.max(s * e(ax, ay, bx, by), s * e(bx, by, cx, cy), s * e(cx, cy, ax, ay));
  }

  /* ---------- słownik: słowa -> elementy ---------- */
  const COLORS = [
    [/czerwon|krwist|purpur/, [214, 48, 49]], [/niebiesk|granatow|błękit|blekit/, [52, 120, 230]], [/zielon/, [46, 170, 80]],
    [/żółt|zolt/, [246, 205, 50]], [/pomarańcz|pomarancz|rud/, [245, 135, 40]], [/różow|rozow/, [245, 125, 185]],
    [/fiolet/, [150, 80, 210]], [/czarn/, [34, 34, 40]], [/biał|bial/, [245, 245, 245]], [/szar/, [140, 142, 152]],
    [/brązow|brazow/, [132, 82, 44]], [/złot|zlot/, [232, 182, 52]], [/srebrn/, [200, 205, 215]],
  ];
  const RULES = [
    ['night', /noc|nocą|noca|gwiazd|księżyc|ksiezyc|ciemn/, 'noc'],
    ['sunset', /zach[oó]d|wsch[oó]d|wiecz[oó]r|świt|swit/, 'zachód słońca'],
    ['space', /kosmos|kosmicz|planet|rakiet|galakty|saturn|jowisz|\bmars|wenus|merkur|neptun|\buran\b|asteroid|planetoid|na ksi[eę][zż]ycu/, 'kosmos'],
    ['under', /pod wod|podwodn|ryb|akwarium|(?<!\p{L})rafa|dno morza/u, 'pod wodą'],
    ['sea', /morz|ocean|jezior|plaż|plaz|wod[aęy]|łód|lod[zź]|statek|żagl|zagl/, 'morze'],
    ['desert', /pustyn|piasek|wydm|kaktus/, 'pustynia'],
    ['snow', /śnieg|snieg|zim[aęyą]|bałwan|balwan|mróz|mroz/, 'zima'],
    ['city', /miast|budyn|wieżowc|wiezowc|ulic|blok/, 'miasto'],
    ['mount', /gór|gor[aęy]|szczyt|alp|tatr/, 'góry'],
    ['trees', /drzew|las\b|lasy|lesie|choink|park|sosn|dąb|dab/, 'drzewa'],
    ['house', /dom|chat[aęy]|chatk|willa/, 'dom'],
    ['flowers', /kwiat|łąk|łąc|lak[aię]|róż[aey]|tulipan|słonecznik|slonecznik/, 'kwiaty'],
    ['rainbow', /tęcz|tecz/, 'tęcza'],
    ['sun', /słońc|slonc|słoneczn|slonecz/, 'słońce'],
    ['moon', /księżyc|ksiezyc/, 'księżyc'],
    ['cat', /\bkot|kotek|kota\b|kotka|kocur/, 'kot'],
    ['dog', /\bpies|psa\b|\bpsy\b|ps[oó]w|psami|piesek|psem|szczeni|piesk/, 'pies'],
    ['bird', /ptak|ptasz|dziobsi|wróbel|wrobel|sikork|papug|bocian/, 'ptak'],
    ['heart', /serc|miłoś|milos|kocham/, 'serce'],
    ['car', /samoch|\bauto|\baut[ao]\b|wyścig|wyscig/, 'samochód'],
    ['boat', /łód|lod[zź]|statek|żaglówk|zaglowk|kajak/, 'łódka'],
    ['rocket', /rakiet/, 'rakieta'],
    ['planet', /planet|saturn|jowisz|\bmars|wenus|merkur|neptun|ksi[eę][zż]ycu/, 'planeta'],
    ['fish', /ryb/, 'ryba'],
    ['snowman', /bałwan|balwan/, 'bałwan'],
    ['bigflower', /\bkwiat\b|kwiatek|róża|roza|tulipan|słonecznik|slonecznik/, 'kwiat'],
    ['person', /człowie|czlowie|ludzi|ludzik|chłop|chlop|dziewczyn|dzieck|dzieci|mama|mamę|tata|tatę|osob[aęy]|pan[iy]?\b|kobiet|mężczyzn|mezczyzn|królewn|ksi[eę]żniczk/, 'człowiek'],
    ['castle', /zamek|zamku|zamki|pałac|palac|twierdz/, 'zamek'],
    ['rain', /deszcz|pada\b|ulew|kałuż|kaluz|parasol/, 'deszcz'],
    ['storm', /burz|piorun|błyskaw|blyskaw/, 'burza'],
    ['volcano', /wulkan|lawa|lawy/, 'wulkan'],
    ['butterfly', /motyl/, 'motyl'],
    ['bigstar', /gwiazdk|gwiazda\b|gwiazdę|gwiazde/, 'gwiazda'],
    ['balloon', /balon/, 'balon'],
    ['river', /rzek|rzeczk|strumie|potok/, 'rzeka'],
    ['cloudy', /chmur|pochmur/, 'chmury'],
    ['nocloud', /bezchmur|czyste niebo/, null],
  ];

  function parse(prompt) {
    const t = ' ' + prompt.toLowerCase() + ' ';
    const f = {}; const found = [];
    for (const [k, re, label] of RULES) if (re.test(t)) { f[k] = true; if (label && !found.includes(label)) found.push(label); }
    // kolory: pierwszy -> główny obiekt, kolor przy „niebo” -> niebo
    let main = null, sky = null;
    const sm = t.match(/(\p{L}+)\s+niebo|niebo\s+(\p{L}+)/u);
    for (const [re, c] of COLORS) {
      if (sm && re.test(sm[1] || sm[2] || '')) { sky = c; continue; }
      if (!main && re.test(t)) main = c;
    }
    if (main) found.push('kolor');
    const time = f.space ? 'space' : f.under ? 'under' : f.night ? 'night' : f.sunset ? 'sunset' : 'day';
    const ground = f.space || f.under ? 'none' : f.sea || f.boat ? 'sea' : f.desert ? 'desert' : f.snow ? 'snow' : f.city ? 'city' : 'grass';
    const subjects = ['cat', 'dog', 'person', 'bird', 'heart', 'car', 'boat', 'snowman', 'bigflower', 'house', 'castle', 'volcano', 'rocket', 'planet', 'fish'].filter(k => f[k]);
    // liczebniki: „trzy koty”, „2 domy”
    const NUM = { dwa: 2, dwie: 2, dwóch: 2, dwoch: 2, trzy: 3, trzech: 3, cztery: 4, czterech: 4, pięć: 5, piec: 5, sześć: 6, szesc: 6 };
    const count = {};
    for (const m of t.matchAll(/(\d|dwa|dwie|dwóch|dwoch|trzy|trzech|cztery|czterech|pięć|piec|sześć|szesc)\s+(\p{L}+)/gu)) {
      const n = Math.min(6, +m[1] || NUM[m[1]] || 1);
      for (const [k, re] of RULES) if (re.test(' ' + m[2] + ' ') && subjects.concat(['trees', 'butterfly', 'balloon']).includes(k)) count[k] = n;
    }
    // słowa, których nie umiem narysować (żeby uczciwie o tym powiedzieć)
    const STOP = /^(i|a|o|w|we|z|ze|na|nad|pod|przy|do|po|za|przed|obok|koło|kolo|oraz|albo|lub|jest|są|sa|mój|moj|moja|moje|twój|swój|który|która|które|bardzo|duży|duza|duża|duże|duzy|mały|mala|mała|małe|male|maly|piękny|piekny|piękna|piękne|ładny|ladny|ładna|ładne|wielki|wielka|wielkie|stary|stara|nowy|nowa|jasny|jasne|dużo|duzo|wiele|siedzi|siedzący|stoi|leży|lezy|lata|latają|pływa|plywa|biega|śpi|spi|gra|bawi|się|sie|mnie|mi|obraz|obrazek|rysunek|narysuj|namaluj|zdjęcie|scena|tło|tlo|kolorowy|kolorowe|kolorowa|realistyczny|realistyczne|ten|ta|to|tam|tu|tutaj|razem|dzień|dzien|rano|niebo|nieba|niebie|kropek|kropki|pikseli|piksele|jakiś|jakis|coś|cos|super|fajny|fajne|śliczny|sliczny|uroczy|słodki|slodki|wesoły|wesoly|smutny|ogromny|mini|ciemne|jasna|pełny|pelny|bez|od|dla|jak|czy|że|ze|mój|nim|nią|nich)$/u;
    const unknown = [];
    for (const wd of t.match(/\p{L}{3,}/gu) || []) {
      if (STOP.test(wd) || NUM[wd]) continue;
      if (RULES.some(([, re]) => re.test(' ' + wd + ' ')) || COLORS.some(([re]) => re.test(wd))) continue;
      if (!unknown.includes(wd)) unknown.push(wd);
    }
    const known = found.length > 0;
    return { f, time, ground, subjects, main, sky, found, known, count, unknown };
  }

  /* ---------- budowa sceny ---------- */
  function build(prompt, w, h) {
    const P = parse(prompt);
    SEED = hashStr(prompt.toLowerCase().trim() || 'dziobsi') % 100000 + 1;
    const rnd = rng(SEED * 7919);
    const asp = w / h;
    const S = { P, asp, time: P.time, ground: P.ground, horizon: 0.66, shapes: [], trees: [], stars: P.time === 'night' || P.time === 'space' };
    if (P.f.mount) S.horizon = 0.72;
    if (P.ground === 'none') S.horizon = 2;
    const only = P.subjects.length === 1 && ['heart', 'bigflower'].includes(P.subjects[0]) && !P.f.sea && !P.f.trees && !P.f.mount && !P.f.house;
    if (only && P.subjects[0] === 'heart') { S.ground = 'none'; S.horizon = 2; S.plain = true; }
    if (!P.known) S.abstract = true;
    S.sun = (P.f.sun || P.time === 'day' || P.time === 'sunset') && P.time !== 'night' && P.time !== 'space' && P.time !== 'under' && !S.plain;
    S.moon = P.time === 'night' || P.f.moon && P.time !== 'day';
    S.sunX = (0.62 + rnd() * 0.25) * asp; S.sunY = P.time === 'sunset' ? S.horizon - 0.08 : 0.16 + rnd() * 0.08;
    S.moonX = (0.15 + rnd() * 0.2) * asp; S.moonY = 0.16 + rnd() * 0.06;
    S.clouds = !P.f.nocloud && (P.time === 'day' || P.time === 'sunset') && !S.plain;
    S.cloudOff = rnd() * 50;
    S.mountOff = rnd() * 50;
    // drzewa
    if (P.f.trees) {
      const n = 5 + Math.floor(rnd() * 5);
      for (let i = 0; i < n; i++) {
        const depth = rnd();
        S.trees.push({ x: rnd() * asp, y: S.horizon + 0.02 + depth * 0.18, s: 0.1 + depth * 0.14, pine: P.f.snow || rnd() < 0.4 });
      }
      S.trees.sort((a, b) => a.y - b.y);
    }
    // obiekty główne rozstawione na ziemi
    const groundKinds = P.subjects.filter(k => !['rocket', 'planet', 'fish', 'bird', 'volcano'].includes(k) || (k === 'bird' && P.subjects.length === 1));
    const ground = [];
    for (const k of groundKinds) for (let j = 0; j < (P.count[k] || 1); j++) ground.push(k);
    ground.forEach((k, i) => {
      const n = ground.length;
      const x = n === 1 ? (k === 'house' && P.subjects.length > 1 ? 0.3 : 0.5) * asp : ((i + 0.5) / n) * asp;
      const big = k === 'castle' ? 1.25 : 1;
      S.shapes.push({ k, x, y: S.ground === 'none' ? 0.62 : S.horizon + 0.2 + (n > 3 ? (i % 2) * 0.05 : 0), s: (n === 1 ? 0.3 : Math.max(0.12, 0.3 - n * 0.035)) * big, color: groundKinds.indexOf(k) === 0 ? P.main : null });
    });
    if (P.f.volcano) S.volcano = { x: 0.5 * asp, top: S.horizon - 0.32, base: S.horizon + 0.01, w: 0.42 };
    if (P.f.butterfly) for (let i = 0; i < (P.count.butterfly || 2); i++) S.shapes.push({ k: 'butterfly', x: (0.15 + rnd() * 0.7) * asp, y: 0.3 + rnd() * 0.25, s: 0.05 + rnd() * 0.03, color: i === 0 ? P.main : null });
    if (P.f.balloon) for (let i = 0; i < (P.count.balloon || 1); i++) S.shapes.push({ k: 'balloon', x: (0.2 + rnd() * 0.6) * asp, y: 0.18 + rnd() * 0.2, s: 0.12, color: i === 0 ? P.main : null });
    if (P.f.bigstar) S.shapes.push({ k: 'bigstar', x: 0.5 * asp, y: S.ground === 'none' ? 0.5 : 0.3, s: S.ground === 'none' ? 0.35 : 0.15, color: P.main });
    S.rain = P.f.rain || P.f.storm; S.storm = P.f.storm;
    if (S.rain) { S.sun = false; S.clouds = true; S.dark = true; }
    if (P.f.cloudy) S.clouds = true;
    S.river = P.f.river && S.ground === 'grass';
    if (P.f.rocket) S.shapes.push({ k: 'rocket', x: 0.62 * asp, y: 0.5, s: 0.3, color: P.main });
    if (P.f.planet) S.planet = { x: 0.32 * asp, y: 0.42, r: 0.2, color: P.subjects[0] === 'planet' ? P.main : null };
    if (P.f.fish) for (let i = 0; i < 4; i++) S.shapes.push({ k: 'fish', x: (0.2 + rnd() * 0.6) * asp, y: 0.25 + rnd() * 0.5, s: 0.08 + rnd() * 0.1, color: i === 0 ? P.main : null, flip: rnd() < 0.5 });
    if (P.f.bird && P.subjects.length > 1) for (let i = 0; i < 3; i++) S.shapes.push({ k: 'vbird', x: (0.2 + rnd() * 0.5) * asp, y: 0.12 + rnd() * 0.15, s: 0.03 + rnd() * 0.02 });
    // miasto
    if (S.ground === 'city') {
      S.city = []; let x = -0.02;
      while (x < asp) { const bw = 0.06 + rnd() * 0.08; S.city.push({ x0: x, x1: x + bw, top: S.horizon - 0.08 - rnd() * 0.3, seed: Math.floor(rnd() * 1e6) }); x += bw + 0.005; }
    }
    S.abstractHue = rnd();
    return S;
  }

  /* ---------- tło ---------- */
  function sky(S, x, y) {
    const v = y;
    if (S.abstract) {
      const q = fbm(x * 2 + fbm(x * 3, y * 3) * 2, y * 2 + S.abstractHue * 9);
      const h = (S.abstractHue + q * 0.6) % 1;
      const a = 0.5 + 0.5 * Math.cos(6.283 * (h + 0.0)), b = 0.5 + 0.5 * Math.cos(6.283 * (h + 0.33)), c = 0.5 + 0.5 * Math.cos(6.283 * (h + 0.67));
      put(40 + 200 * a, 40 + 200 * b, 50 + 190 * c); return;
    }
    if (S.time === 'space') {
      const n = fbm(x * 2.2 + 3, y * 2.2);
      put(6 + 40 * n * n, 4 + 14 * n, 18 + 70 * n * n);
      blend(170, 60, 160, smooth(0.55, 0.85, fbm(x * 1.5 + 9, y * 1.5)) * 0.45);
      return;
    }
    if (S.time === 'under') {
      put(12 + 30 * (1 - v), 70 + 90 * (1 - v), 120 + 100 * (1 - v));
      const ray = 0.5 + 0.5 * Math.sin((x * 9 + y * 3)) ; blend(200, 240, 255, ray * ray * (1 - v) * 0.18);
      return;
    }
    const t = clamp(v / S.horizon, 0, 1);
    if (S.time === 'night') put(5 + 20 * t, 10 + 30 * t, 36 + 60 * t);
    else if (S.time === 'sunset') {
      if (t < 0.5) { const k = t / 0.5; put(42 + 170 * k, 30 + 60 * k, 90 + 30 * k); }
      else { const k = (t - 0.5) / 0.5; put(212 + 40 * k, 90 + 110 * k, 120 - 20 * k); }
    } else if (S.plain) put(255 - 30 * v, 225 - 40 * v, 236 - 20 * v);
    else if (S.dark) put(95 + 60 * t, 105 + 60 * t, 120 + 60 * t);
    else put(70 + 130 * t, 150 + 80 * t, 245 + 8 * t);
    if (S.P.sky) blend(S.P.sky[0], S.P.sky[1], S.P.sky[2], 0.5);
  }

  function stars(S, x, y, px, py, cell) {
    if (y > S.horizon) return;
    const cx = Math.floor(px / cell), cy = Math.floor(py / cell);
    const r = hash2(cx + 777, cy - 333);
    if (r < 0.985) return;
    const ox = (cx + 0.5) * cell, oy = (cy + 0.5) * cell;
    const d = Math.hypot(px + 0.5 - ox, py + 0.5 - oy) / (cell * 0.5);
    const b = clamp(1 - d, 0, 1) * (0.5 + (r - 0.985) * 33);
    blend(255, 250, 225, b);
  }

  function lights(S, x, y) {
    if (S.sun) {
      const d = Math.hypot(x - S.sunX, y - S.sunY);
      const col = S.time === 'sunset' ? [255, 200, 90] : [255, 238, 150];
      blend(col[0], col[1], col[2], Math.exp(-d * 9) * 0.55);
      blend(col[0], col[1] + 10, col[2] + 40, cov(d - 0.07));
    }
    if (S.moon) {
      const d = Math.hypot(x - S.moonX, y - S.moonY);
      blend(200, 210, 255, Math.exp(-d * 12) * 0.35);
      const c = cov(d - 0.06) * (1 - cov(Math.hypot(x - S.moonX - 0.03, y - S.moonY + 0.015) - 0.055));
      blend(250, 245, 215, c);
    }
  }

  function clouds(S, x, y) {
    if (y > S.horizon - 0.02) return;
    const n = fbm(x * 2.4 + S.cloudOff, y * 6 + S.cloudOff);
    const c = smooth(0.58, 0.78, n) * smooth(S.horizon, S.horizon * 0.35, y);
    let col = S.dark ? [120, 125, 135] : S.time === 'sunset' ? [255, 190, 170] : [255, 255, 255];
    if (REAL > 0.35) { // spód chmury ciemniejszy, wierzch oświetlony
      const up = fbm(x * 2.4 + S.cloudOff, (y - 0.02) * 6 + S.cloudOff);
      const sh = clamp(0.78 + (n - up) * 2.2, 0.62, 1.05);
      col = [col[0] * sh, col[1] * sh, col[2] * (sh * 0.95 + 0.05)];
    }
    blend(col[0], col[1], col[2], (S.dark ? smooth(0.42, 0.65, n) : c) * 0.9);
  }

  function rainbow(S, x, y) {
    const d = Math.hypot(x - 0.5 * S.asp, y - S.horizon - 0.05);
    const r0 = 0.36, r1 = 0.5;
    if (d < r0 || d > r1 || y > S.horizon) return;
    const k = (d - r0) / (r1 - r0);
    const C = [[148, 0, 211], [75, 0, 130], [40, 90, 255], [30, 200, 80], [255, 240, 0], [255, 130, 0], [255, 30, 30]];
    const i = clamp(Math.floor(k * 7), 0, 6);
    blend(C[i][0], C[i][1], C[i][2], 0.55 * smooth(0, 0.08, k) * smooth(1, 0.92, k));
  }

  function mountains(S, x, y) {
    for (const layer of [0, 1]) {
      const amp = layer ? 0.22 : 0.3, base = layer ? S.horizon + 0.005 : S.horizon - 0.04;
      const ridge = base - amp * (0.35 + 0.65 * fbm(x * (layer ? 2.2 : 1.4) + S.mountOff + layer * 7, layer * 3.1));
      if (y < ridge) continue;
      const t = clamp((y - ridge) / (base - ridge + 0.001), 0, 1);
      if (layer) put(88 - 30 * t, 96 - 25 * t, 118 - 30 * t); else put(150 - 20 * t, 160 - 20 * t, 190 - 20 * t);
      if (S.time === 'night') { R *= 0.45; G *= 0.5; B *= 0.65; }
      if (S.time === 'sunset') blend(160, 80, 110, 0.35);
      const snowLine = ridge + 0.035 + 0.02 * noise(x * 30, 1);
      if (y < snowLine && ridge < S.horizon - 0.13) blend(245, 248, 255, 0.95 * (S.time === 'night' ? 0.6 : 1));
    }
  }

  function city(S, x, y) {
    for (const b of S.city) {
      if (x < b.x0 || x > b.x1 || y < b.top) continue;
      put(S.time === 'night' ? 25 : 70, S.time === 'night' ? 28 : 78, S.time === 'night' ? 45 : 100);
      const wx = (x - b.x0) / 0.018, wy = (y - b.top) / 0.025;
      const fx = wx - Math.floor(wx), fy = wy - Math.floor(wy);
      if (fx > 0.3 && fx < 0.75 && fy > 0.3 && fy < 0.75 && x > b.x0 + 0.006 && x < b.x1 - 0.006) {
        const lit = hash2(Math.floor(wx) + b.seed, Math.floor(wy)) > (S.time === 'night' ? 0.45 : 1.1);
        if (lit) put(255, 220, 120); else blend(150, 190, 230, S.time === 'night' ? 0.15 : 0.5);
      }
      return;
    }
  }

  function ground(S, x, y) {
    if (y < S.horizon) return;
    const t = (y - S.horizon) / (1 - S.horizon);
    const night = S.time === 'night' ? 0.45 : 1;
    switch (S.ground) {
      case 'sea': {
        put((30 + 40 * (1 - t)) * night, (90 + 70 * (1 - t)) * night, (150 + 70 * (1 - t)) * night);
        if (REAL > 0.35) { // odbicie nieba w wodzie
          const r0 = R, g0 = G, b0 = B, wob = (noise(x * 30, y * 90) - 0.5) * 0.03;
          sky(S, x + wob, S.horizon - (y - S.horizon) * 1.4);
          const k = (REAL - 0.35) / 0.65 * (0.55 - 0.35 * t);
          R = r0 + (R - r0) * k; G = g0 + (G - g0) * k; B = b0 + (B - b0) * k;
        }
        const rip = noise(x * 25, y * 160) ; blend(255, 255, 255, smooth(0.7, 0.95, rip) * 0.35);
        if (S.sun && Math.abs(x - S.sunX) < 0.03 + t * 0.12) blend(255, 230, 150, smooth(0.6, 0.85, noise(x * 60, y * 220)) * 0.8);
        if (S.moon && Math.abs(x - S.moonX) < 0.02 + t * 0.08) blend(240, 240, 210, smooth(0.65, 0.9, noise(x * 60, y * 220)) * 0.6);
        break;
      }
      case 'desert': {
        const dune = 0.5 + 0.5 * Math.sin(x * 8 + y * 30 + noise(x * 3, y * 3) * 3);
        put((222 - 30 * dune) * night, (180 - 35 * dune) * night, (110 - 30 * dune) * night);
        break;
      }
      case 'snow': { const n = fbm(x * 8, y * 20); put((225 + 25 * n) * night, (232 + 20 * n) * night, (245 + 10 * n) * (night * 1.05)); break; }
      case 'city': put(55 * night + 10, 58 * night + 10, 66 * night + 10); if (Math.abs(y - (S.horizon + 0.17)) < 0.006 && Math.floor(x * 20) % 2) put(240, 230, 150); break;
      default: {
        const n = fbm(x * 10, y * 30);
        put((60 + 50 * (1 - t) + 30 * n) * night, (140 + 50 * (1 - t) + 25 * n) * night, (50 + 20 * n) * night);
        if (REAL > 0.35) { // źdźbła trawy (gęstsze i większe z przodu)
          const k = (REAL - 0.35) / 0.65, f = 260 / (0.3 + t);
          const blade = noise(x * f, y * f * 0.12 + noise(x * f * 0.5, 0) * 2);
          const v = (blade - 0.5) * 70 * k;
          R += v * 0.6 * night; G += v * night; B += v * 0.3 * night;
        }
        if (S.time === 'sunset') blend(200, 120, 60, 0.15);
      }
    }
  }

  function flowerField(S, x, y, px, py, cell) {
    if (y < S.horizon + 0.02 || S.ground !== 'grass') return;
    const c = cell * (1 + (y - S.horizon) * 4);
    const cx = Math.floor(px / c), cy = Math.floor(py / c);
    const r = hash2(cx + 99, cy + 55);
    if (r < 0.88) return;
    const ox = (cx + 0.5) * c, oy = (cy + 0.5) * c;
    const d = Math.hypot(px + 0.5 - ox, py + 0.5 - oy) / (c * 0.45);
    const COL = [[255, 80, 120], [255, 220, 60], [255, 255, 255], [180, 90, 255], [255, 140, 40]];
    const col = S.P.main && r > 0.94 ? S.P.main : COL[Math.floor(hash2(cx, cy) * 5)];
    blend(col[0], col[1], col[2], clamp(1.2 - d, 0, 1));
    if (d < 0.35) blend(250, 200, 40, 0.8);
  }

  function tree(T, x, y, S) {
    const s = T.s;
    if (Math.abs(x - T.x) > s * 0.6 || y > T.y + 0.01 || y < T.y - s * 1.6) return;
    const night = S.time === 'night' ? 0.5 : 1;
    blend(100 * night, 66 * night, 40 * night, cov(box(x, y, T.x - s * 0.06, T.y - s * 0.5, T.x + s * 0.06, T.y)));
    if (T.pine) {
      for (let i = 0; i < 3; i++) {
        const top = T.y - s * (1.55 - i * 0.35), bot = T.y - s * (0.75 - i * 0.25);
        const half = s * (0.28 + i * 0.1);
        const d = tri(x, y, T.x, top, T.x - half, bot, T.x + half, bot);
        blend((30 + i * 8) * night, (110 + i * 12) * night, (60 + i * 6) * night, cov(d));
        if (S.ground === 'snow') blend(245, 248, 255, cov(d) * smooth(top + s * 0.18, top + s * 0.05, y) * 0.9);
      }
    } else {
      const n = noise(x * 60 / s, y * 60 / s) * s * 0.08;
      const d = circle(x, y, T.x, T.y - s * 0.95, s * 0.45) - n;
      blend((40 + 40 * noise(x * 40, y * 40)) * night, (120 + 40 * noise(x * 50, y * 50)) * night, 50 * night, cov(d));
    }
  }

  /* ---------- obiekty ---------- */
  function drawShape(o, x, y, S) {
    const s = o.s, cx = o.x, gy = o.y, c = o.color;
    const night = S.time === 'night' ? 0.6 : 1;
    switch (o.k) {
      case 'cat': case 'dog': {
        if (Math.abs(x - cx) > s * 1.2 || y < gy - s * 2 || y > gy + 0.02) return;
        const col = c || (o.k === 'cat' ? [60, 60, 70] : [150, 100, 60]);
        const k = night;
        const r = col[0] * k, g = col[1] * k, b = col[2] * k;
        // ogon
        // ogon: wygięta kreska (kot – długi, pies – krótki)
        const ty0 = o.k === 'cat' ? gy - s * 0.95 : gy - s * 0.7, ty1 = gy - s * 0.15;
        if (y > ty0 && y < ty1) {
          const k = (ty1 - y) / (ty1 - ty0);
          const tx = cx + s * (0.38 + 0.12 * k) + Math.sin(k * 3.2) * s * 0.16;
          blend(r, g, b, cov(Math.abs(x - tx) - s * (0.06 - 0.02 * k)));
        }
        blend(r, g, b, cov(ellipse(x, y, cx, gy - s * 0.55, s * 0.42, s * 0.58)));          // tułów
        blend(r, g, b, cov(circle(x, y, cx, gy - s * 1.3, s * 0.36)));                         // głowa
        if (o.k === 'cat') {
          blend(r, g, b, cov(tri(x, y, cx - s * 0.33, gy - s * 1.35, cx - s * 0.12, gy - s * 1.6, cx - s * 0.3, gy - s * 1.82)));
          blend(r, g, b, cov(tri(x, y, cx + s * 0.33, gy - s * 1.35, cx + s * 0.12, gy - s * 1.6, cx + s * 0.3, gy - s * 1.82)));
        } else {
          blend(r * 0.7, g * 0.7, b * 0.7, cov(ellipse(x, y, cx - s * 0.36, gy - s * 1.22, s * 0.11, s * 0.26)));
          blend(r * 0.7, g * 0.7, b * 0.7, cov(ellipse(x, y, cx + s * 0.36, gy - s * 1.22, s * 0.11, s * 0.26)));
          blend(40, 30, 30, cov(circle(x, y, cx, gy - s * 1.18, s * 0.06)));
        }
        const eye = o.k === 'cat' ? [240, 220, 70] : [30, 25, 25];
        blend(eye[0], eye[1], eye[2], cov(circle(x, y, cx - s * 0.13, gy - s * 1.36, s * 0.065)));
        blend(eye[0], eye[1], eye[2], cov(circle(x, y, cx + s * 0.13, gy - s * 1.36, s * 0.065)));
        if (o.k === 'cat') { blend(20, 20, 20, cov(ellipse(x, y, cx - s * 0.13, gy - s * 1.36, s * 0.02, s * 0.055))); blend(20, 20, 20, cov(ellipse(x, y, cx + s * 0.13, gy - s * 1.36, s * 0.02, s * 0.055))); }
        blend(255, 150, 160, cov(circle(x, y, cx, gy - s * 1.24, s * 0.035)));
        return;
      }
      case 'bird': {
        if (Math.abs(x - cx) > s * 1.1 || Math.abs(y - (gy - s)) > s * 1.1) return;
        const by = gy - s * 0.95;
        const body = c || [255, 255, 255];
        blend(body[0], body[1], body[2], cov(circle(x, y, cx, by, s * 0.55)));
        blend(body[0] * 0.85, body[1] * 0.85, body[2] * 0.85, cov(ellipse(x, y, cx - s * 0.18, by + s * 0.1, s * 0.3, s * 0.18)));
        blend(250, 170, 40, cov(tri(x, y, cx + s * 0.45, by - s * 0.15, cx + s * 1.0, by + s * 0.03, cx + s * 0.45, by + s * 0.18)));
        blend(25, 25, 30, cov(circle(x, y, cx + s * 0.12, by - s * 0.18, s * 0.1)));
        blend(255, 255, 255, cov(circle(x, y, cx + s * 0.15, by - s * 0.21, s * 0.035)));
        return;
      }
      case 'vbird': {
        if (Math.abs(x - cx) > s * 1.2 || Math.abs(y - gy) > s) return;
        const dx = Math.abs(x - cx), yy = gy - dx * 0.6 + (dx * dx) / s * 0.5;
        blend(30, 30, 40, cov(Math.abs(y - yy) - s * 0.08));
        return;
      }
      case 'heart': {
        // serce jako funkcja odległości (szpic na dole, dwa łuki u góry)
        const hs = S.plain ? 0.62 : s * 1.3;
        const base = S.plain ? 0.84 : gy;
        let X = Math.abs(x - cx) / hs; const Y = (base - y) / hs;
        if (X > 0.8 || Y < -0.1 || Y > 1.15) return;
        let d;
        if (Y + X > 1) d = Math.hypot(X - 0.25, Y - 0.75) - Math.SQRT2 / 4;
        else { const m = 0.5 * Math.max(X + Y, 0); d = Math.sqrt(Math.min((X) ** 2 + (Y - 1) ** 2, (X - m) ** 2 + (Y - m) ** 2)) * Math.sign(X - Y); }
        const col = c || [230, 40, 80];
        const k = cov(d * hs);
        blend(col[0] * (0.75 + 0.3 * Y), col[1] * (0.8 + 0.3 * Y), col[2] * (0.8 + 0.3 * Y), k);
        blend(255, 255, 255, k * cov(circle(x, y, cx - hs * 0.28, base - hs * 0.78, hs * 0.07)) * 0.7);
        return;
      }
      case 'house': {
        const wdt = s * 1.1, hgt = s * 0.8, x0 = cx - wdt / 2, x1 = cx + wdt / 2, top = gy - hgt;
        if (x < x0 - s * 0.2 || x > x1 + s * 0.2 || y < top - s * 0.7 || y > gy + 0.01) return;
        const wall = c || [235, 220, 190];
        blend(wall[0] * night, wall[1] * night, wall[2] * night, cov(box(x, y, x0, top, x1, gy)));
        blend(180 * night, 50 * night, 45 * night, cov(tri(x, y, x0 - s * 0.12, top + 0.002, cx, top - s * 0.62, x1 + s * 0.12, top + 0.002)));
        blend(110 * night, 70 * night, 40 * night, cov(box(x, y, cx - s * 0.1, gy - s * 0.38, cx + s * 0.1, gy)));
        const win = S.time === 'night' ? [255, 215, 110] : [150, 200, 240];
        blend(win[0], win[1], win[2], cov(box(x, y, x0 + s * 0.12, top + s * 0.18, x0 + s * 0.34, top + s * 0.4)));
        blend(win[0], win[1], win[2], cov(box(x, y, x1 - s * 0.34, top + s * 0.18, x1 - s * 0.12, top + s * 0.4)));
        return;
      }
      case 'car': {
        if (Math.abs(x - cx) > s * 1.1 || y < gy - s * 0.9 || y > gy + 0.02) return;
        const col = c || [214, 48, 49];
        blend(col[0], col[1], col[2], cov(box(x, y, cx - s * 0.9, gy - s * 0.5, cx + s * 0.9, gy - s * 0.18) - s * 0.06));
        blend(col[0], col[1], col[2], cov(box(x, y, cx - s * 0.45, gy - s * 0.82, cx + s * 0.35, gy - s * 0.45) - s * 0.06));
        blend(170, 215, 245, cov(box(x, y, cx - s * 0.38, gy - s * 0.76, cx - s * 0.06, gy - s * 0.5)));
        blend(170, 215, 245, cov(box(x, y, cx + s * 0.0, gy - s * 0.76, cx + s * 0.28, gy - s * 0.5)));
        for (const wx of [cx - s * 0.5, cx + s * 0.5]) { blend(30, 30, 35, cov(circle(x, y, wx, gy - s * 0.17, s * 0.17))); blend(170, 170, 180, cov(circle(x, y, wx, gy - s * 0.17, s * 0.07))); }
        blend(255, 230, 120, cov(circle(x, y, cx + s * 0.86, gy - s * 0.38, s * 0.05)));
        return;
      }
      case 'boat': {
        if (Math.abs(x - cx) > s * 1.1 || y < gy - s * 1.6 || y > gy + s * 0.2) return;
        blend(120, 70, 40, cov(tri(x, y, cx - s * 0.8, gy - s * 0.3, cx + s * 0.8, gy - s * 0.3, cx + s * 0.55, gy)) * 0 + cov(box(x, y, cx - s * 0.7, gy - s * 0.3, cx + s * 0.7, gy - s * 0.05) - s * 0.04));
        blend(90, 60, 40, cov(box(x, y, cx - s * 0.02, gy - s * 1.5, cx + s * 0.02, gy - s * 0.3)));
        const sail = c || [250, 250, 245];
        blend(sail[0], sail[1], sail[2], cov(tri(x, y, cx + s * 0.04, gy - s * 1.45, cx + s * 0.04, gy - s * 0.38, cx + s * 0.7, gy - s * 0.38)));
        blend(sail[0] * 0.9, sail[1] * 0.9, sail[2] * 0.9, cov(tri(x, y, cx - s * 0.04, gy - s * 1.2, cx - s * 0.04, gy - s * 0.38, cx - s * 0.5, gy - s * 0.38)));
        return;
      }
      case 'snowman': {
        if (Math.abs(x - cx) > s * 0.6 || y < gy - s * 1.75 || y > gy + 0.01) return;
        blend(248, 250, 255, cov(circle(x, y, cx, gy - s * 0.32, s * 0.34)));
        blend(248, 250, 255, cov(circle(x, y, cx, gy - s * 0.88, s * 0.26)));
        blend(248, 250, 255, cov(circle(x, y, cx, gy - s * 1.3, s * 0.19)));
        blend(30, 30, 35, cov(circle(x, y, cx - s * 0.07, gy - s * 1.34, s * 0.025)));
        blend(30, 30, 35, cov(circle(x, y, cx + s * 0.07, gy - s * 1.34, s * 0.025)));
        blend(245, 130, 30, cov(tri(x, y, cx, gy - s * 1.31, cx + s * 0.2, gy - s * 1.27, cx, gy - s * 1.24)));
        const hat = c || [30, 30, 35];
        blend(hat[0], hat[1], hat[2], cov(box(x, y, cx - s * 0.2, gy - s * 1.5, cx + s * 0.2, gy - s * 1.46)));
        blend(hat[0], hat[1], hat[2], cov(box(x, y, cx - s * 0.12, gy - s * 1.72, cx + s * 0.12, gy - s * 1.48)));
        return;
      }
      case 'bigflower': {
        const fy = gy - s * 1.25;
        if (Math.abs(x - cx) > s * 0.8 || y < fy - s * 0.6 || y > gy + 0.01) return;
        blend(50, 140, 60, cov(box(x, y, cx - s * 0.03, fy, cx + s * 0.03, gy)));
        blend(60, 160, 70, cov(ellipse(x, y, cx + s * 0.16, gy - s * 0.45, s * 0.16, s * 0.06)));
        const col = c || [240, 70, 110];
        for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; blend(col[0], col[1], col[2], cov(circle(x, y, cx + Math.cos(a) * s * 0.26, fy + Math.sin(a) * s * 0.26, s * 0.17))); }
        blend(250, 200, 40, cov(circle(x, y, cx, fy, s * 0.16)));
        return;
      }
      case 'rocket': {
        if (Math.abs(x - cx) > s * 0.6 || Math.abs(y - gy) > s * 1.3) return;
        blend(255, 150, 40, cov(tri(x, y, cx - s * 0.13, gy + s * 0.55, cx + s * 0.13, gy + s * 0.55, cx, gy + s * (0.95 + 0.15 * noise(y * 80, 3)))));
        const col = c || [235, 235, 240];
        blend(200, 40, 50, cov(tri(x, y, cx - s * 0.18, gy + s * 0.2, cx - s * 0.42, gy + s * 0.6, cx - s * 0.18, gy + s * 0.55)));
        blend(200, 40, 50, cov(tri(x, y, cx + s * 0.18, gy + s * 0.2, cx + s * 0.42, gy + s * 0.6, cx + s * 0.18, gy + s * 0.55)));
        blend(col[0], col[1], col[2], cov(ellipse(x, y, cx, gy, s * 0.2, s * 0.6)));
        blend(200, 40, 50, cov(ellipse(x, y, cx, gy - s * 0.42, s * 0.12, s * 0.18)) * smooth(gy - s * 0.35, gy - s * 0.45, y));
        blend(100, 180, 240, cov(circle(x, y, cx, gy - s * 0.1, s * 0.08)));
        return;
      }
      case 'person': {
        if (Math.abs(x - cx) > s * 0.7 || y < gy - s * 1.9 || y > gy + 0.01) return;
        const shirt = c || [70, 130, 220];
        const skin = [240, 200, 165];
        blend(50 * night, 50 * night, 70 * night, cov(box(x, y, cx - s * 0.17, gy - s * 0.65, cx - s * 0.05, gy)));            // nogi
        blend(50 * night, 50 * night, 70 * night, cov(box(x, y, cx + s * 0.05, gy - s * 0.65, cx + s * 0.17, gy)));
        blend(skin[0] * night, skin[1] * night, skin[2] * night, cov(box(x, y, cx - s * 0.42, gy - s * 1.25, cx - s * 0.3, gy - s * 0.75) - s * 0.03)); // ręce
        blend(skin[0] * night, skin[1] * night, skin[2] * night, cov(box(x, y, cx + s * 0.3, gy - s * 1.25, cx + s * 0.42, gy - s * 0.75) - s * 0.03));
        blend(shirt[0] * night, shirt[1] * night, shirt[2] * night, cov(box(x, y, cx - s * 0.3, gy - s * 1.3, cx + s * 0.3, gy - s * 0.6) - s * 0.05)); // tułów
        blend(skin[0] * night, skin[1] * night, skin[2] * night, cov(circle(x, y, cx, gy - s * 1.55, s * 0.24)));              // głowa
        blend(90 * night, 60 * night, 30 * night, cov(ellipse(x, y, cx, gy - s * 1.68, s * 0.25, s * 0.13)));                  // włosy
        blend(30, 30, 35, cov(circle(x, y, cx - s * 0.08, gy - s * 1.56, s * 0.03)));
        blend(30, 30, 35, cov(circle(x, y, cx + s * 0.08, gy - s * 1.56, s * 0.03)));
        blend(200, 80, 80, cov(Math.abs(circle(x, y, cx, gy - s * 1.5, s * 0.1)) - s * 0.015) * (y > gy - s * 1.5 ? 1 : 0));
        return;
      }
      case 'castle': {
        const wdt = s * 1.4, x0 = cx - wdt / 2, x1 = cx + wdt / 2, top = gy - s * 0.9;
        if (x < x0 - s * 0.3 || x > x1 + s * 0.3 || y < top - s * 0.9 || y > gy + 0.01) return;
        const stone = c || [175, 170, 160];
        const st = (k) => [stone[0] * k * night, stone[1] * k * night, stone[2] * k * night];
        let col = st(1);
        blend(col[0], col[1], col[2], cov(box(x, y, x0, top, x1, gy)));
        for (let i = 0; i < 6; i++) { const bx = x0 + (i + 0.5) * wdt / 6; if (i % 2 === 0) blend(col[0], col[1], col[2], cov(box(x, y, bx - wdt / 24, top - s * 0.1, bx + wdt / 24, top))); }
        col = st(0.85);
        for (const tx of [x0, x1]) {
          blend(col[0], col[1], col[2], cov(box(x, y, tx - s * 0.18, top - s * 0.45, tx + s * 0.18, gy)));
          blend(140 * night, 40 * night, 50 * night, cov(tri(x, y, tx - s * 0.24, top - s * 0.44, tx, top - s * 0.85, tx + s * 0.24, top - s * 0.44)));
        }
        blend(70 * night, 50 * night, 35 * night, cov(Math.max(box(x, y, cx - s * 0.15, gy - s * 0.4, cx + s * 0.15, gy), -circle(x, y, cx, gy - s * 0.4, s * 0.15) > 0 ? -1 : box(x, y, cx - s * 0.15, gy - s * 0.4, cx + s * 0.15, gy))));
        blend(70 * night, 50 * night, 35 * night, cov(circle(x, y, cx, gy - s * 0.4, s * 0.15)));
        const win = S.time === 'night' ? [255, 215, 110] : [60, 60, 80];
        for (const wx of [x0, x1]) blend(win[0], win[1], win[2], cov(box(x, y, wx - s * 0.05, top - s * 0.25, wx + s * 0.05, top - s * 0.1)));
        return;
      }
      case 'butterfly': {
        if (Math.abs(x - cx) > s * 1.2 || Math.abs(y - gy) > s * 1.2) return;
        const col = c || [250, 140, 40];
        for (const sd of [-1, 1]) {
          blend(col[0], col[1], col[2], cov(ellipse(x, y, cx + sd * s * 0.5, gy - s * 0.25, s * 0.5, s * 0.42)));
          blend(col[0] * 0.8, col[1] * 0.6, col[2] + 40, cov(ellipse(x, y, cx + sd * s * 0.38, gy + s * 0.35, s * 0.32, s * 0.3)));
          blend(255, 255, 255, cov(circle(x, y, cx + sd * s * 0.55, gy - s * 0.3, s * 0.1)) * 0.8);
        }
        blend(40, 30, 30, cov(ellipse(x, y, cx, gy, s * 0.07, s * 0.55)));
        return;
      }
      case 'balloon': {
        if (Math.abs(x - cx) > s * 0.6 || y < gy - s * 0.7 || y > gy + s * 1.2) return;
        const col = c || [230, 60, 70];
        const sw = Math.sin((y - gy) * 40) * s * 0.03;
        blend(80, 80, 90, cov(Math.abs(x - cx - sw) - s * 0.008) * (y > gy + s * 0.55 ? 1 : 0));
        blend(col[0], col[1], col[2], cov(ellipse(x, y, cx, gy, s * 0.42, s * 0.55)));
        blend(255, 255, 255, cov(ellipse(x, y, cx - s * 0.15, gy - s * 0.2, s * 0.08, s * 0.14)) * 0.6);
        return;
      }
      case 'bigstar': {
        if (Math.abs(x - cx) > s * 1.1 || Math.abs(y - gy) > s * 1.1) return;
        const a = Math.atan2(y - gy, x - cx) + Math.PI / 2, r = Math.hypot(x - cx, y - gy);
        const k = 0.5 + 0.5 * Math.cos(a * 5);
        const edge = s * (0.45 + 0.55 * Math.pow(k, 2.2));
        const col = c || [250, 205, 50];
        blend(col[0], col[1], col[2], cov(r - edge));
        blend(255, 250, 220, cov(r - edge) * smooth(edge, 0, r) * 0.4);
        return;
      }
      case 'fish': {
        if (Math.abs(x - cx) > s * 1.1 || Math.abs(y - gy) > s * 0.6) return;
        const dir = o.flip ? -1 : 1;
        const col = c || [255, 150, 40];
        blend(col[0], col[1], col[2], cov(tri(x, y, cx - dir * s * 0.45, gy, cx - dir * s * 0.85, gy - s * 0.3, cx - dir * s * 0.85, gy + s * 0.3)));
        blend(col[0], col[1], col[2], cov(ellipse(x, y, cx, gy, s * 0.55, s * 0.3)));
        blend(255, 255, 255, cov(ellipse(x, y, cx - dir * s * 0.05, gy, s * 0.06, s * 0.26)) * 0.7);
        blend(20, 20, 25, cov(circle(x, y, cx + dir * s * 0.3, gy - s * 0.06, s * 0.05)));
        return;
      }
    }
  }

  function volcano(S, x, y) {
    const V = S.volcano;
    const half = V.w * (y - V.top) / (V.base - V.top);
    if (y < V.top - 0.15 || y > V.base || Math.abs(x - V.x) > V.w) return;
    if (y >= V.top && Math.abs(x - V.x) < half + 0.04) {
      const d = Math.abs(x - V.x) - half - 0.04 * (1 - (y - V.top) / (V.base - V.top));
      blend(95 - 30 * noise(x * 30, y * 30), 70, 60, cov(d));
      const lava = Math.abs(x - V.x - Math.sin(y * 25) * 0.02) < 0.012 + (y - V.top) * 0.08 && y < V.top + 0.18;
      if (lava) blend(255, 110 + 80 * noise(x * 50, y * 50), 20, 0.9);
    }
    const smoke = fbm(x * 6, y * 6 + 5) * smooth(V.top + 0.02, V.top - 0.15, y) * smooth(0.18, 0, Math.abs(x - V.x));
    blend(120, 115, 115, smooth(0.25, 0.7, smoke) * 0.8);
  }

  function river(S, x, y) {
    if (y < S.horizon) return;
    const t = (y - S.horizon) / (1 - S.horizon);
    const cxr = S.asp * (0.55 + 0.15 * Math.sin(t * 5 + S.cloudOff));
    const wR = 0.01 + t * 0.12;
    const d = Math.abs(x - cxr) - wR;
    if (d > 0.01) return;
    blend(70, 140, 210, cov(d));
    blend(255, 255, 255, cov(d) * smooth(0.7, 0.95, noise(x * 40, y * 120)) * 0.4);
  }

  function rainFx(S, x, y, px, py, h) {
    const sx = px - py * 0.25;
    const col = Math.floor(sx / Math.max(1, h / 160));
    const r = hash2(col, 41);
    if (r < 0.75) return;
    const len = 0.04, off = r * 7;
    const ph = ((y + off * 0.3) % 0.12) / 0.12;
    if (ph < len / 0.12) blend(200, 210, 230, 0.45);
    if (S.storm) {
      const lx = S.asp * 0.68 + Math.sin(y * 30) * 0.03 + Math.sin(y * 71) * 0.015;
      if (y < S.horizon - 0.05 && y > 0.08) { const d = Math.abs(x - lx) - 0.004; blend(255, 255, 210, cov(d)); blend(255, 255, 220, Math.exp(-Math.abs(x - lx) * 40) * 0.25); }
    }
  }

  function shadows(S, x, y) {
    if (S.ground === 'none' || y < S.horizon) return;
    for (const o of S.shapes) {
      if (['vbird', 'butterfly', 'balloon', 'bigstar', 'rocket', 'fish'].includes(o.k)) continue;
      const d = ellipse(x, y, o.x + o.s * 0.15, o.y, o.s * 0.65, o.s * 0.09);
      if (d < 0.05) blend(0, 0, 0, smooth(o.s * 0.05, -o.s * 0.05, d) * (0.12 + 0.25 * REAL));
    }
  }

  function planet(Pn, x, y) {
    const d = Math.hypot(x - Pn.x, y - Pn.y);
    if (d > Pn.r * 2) return;
    const col = Pn.color || [220, 170, 110];
    const ringY = (y - Pn.y) / 0.32, ringD = Math.hypot((x - Pn.x), ringY * 1.0);
    const ring = ringD > Pn.r * 1.25 && ringD < Pn.r * 1.7 && Math.abs(y - Pn.y) < Pn.r * 0.55 ? 1 : 0;
    if (ring && y < Pn.y) blend(230, 210, 170, 0.75);
    const band = 0.5 + 0.5 * Math.sin((y - Pn.y) / Pn.r * 9 + noise(x * 20, y * 4) * 2);
    const shade = clamp(1 - Math.hypot(x - Pn.x + Pn.r * 0.35, y - Pn.y + Pn.r * 0.35) / (Pn.r * 2), 0.25, 1);
    blend(col[0] * (0.7 + 0.3 * band) * shade * 1.3, col[1] * (0.7 + 0.3 * band) * shade * 1.3, col[2] * (0.8 + 0.2 * band) * shade * 1.3, cov(d - Pn.r));
    if (ring && y >= Pn.y) blend(230, 210, 170, 0.75);
  }

  function underwaterFloor(S, x, y) {
    if (S.time !== 'under') return;
    const sand = 0.86 + 0.03 * Math.sin(x * 6) + 0.02 * noise(x * 10, 2);
    if (y > sand) put(200 - 40 * noise(x * 40, y * 40), 180 - 40 * noise(x * 40, y * 40), 120);
    for (let i = 0; i < 6; i++) {
      const sx = (i + 0.5) / 6 * S.asp + Math.sin(y * 18 + i) * 0.015;
      if (Math.abs(x - sx) < 0.012 && y > 0.55 + hash2(i, 9) * 0.2) blend(40, 150, 80, 0.9);
    }
    const bc = hash2(Math.floor(x * 40), Math.floor(y * 40) + 500);
    if (bc > 0.993) blend(220, 240, 255, cov(circle(x, y, (Math.floor(x * 40) + 0.5) / 40, (Math.floor(y * 40) + 0.5) / 40, 0.008)) * 0.8);
  }

  /* ---------- jedna kropka ---------- */
  function pixel(S, px, py, w, h, starCell) {
    const x = (px + 0.5) / h, y = (py + 0.5) / h; // x w jednostkach wysokości (0..asp)
    sky(S, x, y);
    if (S.abstract) return;
    if (S.stars) stars(S, x, y, px, py, starCell);
    if (S.time !== 'space' && S.time !== 'under') lights(S, x, y);
    if (S.P.f.rainbow) rainbow(S, x, y);
    if (S.clouds) clouds(S, x, y);
    if (S.planet) planet(S.planet, x, y);
    if (S.P.f.mount) mountains(S, x, y);
    if (S.volcano) volcano(S, x, y);
    if (S.city) city(S, x, y);
    ground(S, x, y);
    if (S.river) river(S, x, y);
    underwaterFloor(S, x, y);
    if (S.P.f.flowers) flowerField(S, x, y, px, py, starCell * 1.5);
    shadows(S, x, y);
    const lit = REAL > 0.35 ? (REAL - 0.35) / 0.65 : 0;
    for (const T of S.trees) { const r0 = R, g0 = G, b0 = B; tree(T, x, y, S); if (lit && (R !== r0 || G !== g0 || B !== b0)) light(S, x, y, T.x, T.y - T.s * 0.9, T.s, lit); }
    for (const o of S.shapes) { const r0 = R, g0 = G, b0 = B; drawShape(o, x, y, S); if (lit && (R !== r0 || G !== g0 || B !== b0)) light(S, x, y, o.x, o.y - o.s * 0.8, o.s, lit); }
    if (S.rain) rainFx(S, x, y, px, py, h);
    style(S, x, y, px, py, w, h);
  }

  // cieniowanie bryły: kierunek światła od słońca/księżyca (albo z lewej-góry)
  function light(S, x, y, cx, cy, s, k) {
    let lx = -0.6, ly = -0.8;
    if (S.sun) { lx = S.sunX - cx; ly = S.sunY - cy; } else if (S.moon) { lx = S.moonX - cx; ly = S.moonY - cy; }
    const l = Math.hypot(lx, ly) || 1; lx /= l; ly /= l;
    const nx = (x - cx) / (s * 1.1), ny = (y - cy) / (s * 1.1);
    const f = 1 + clamp(nx * lx + ny * ly, -1, 1) * 0.32 * k - clamp(nx * nx + ny * ny, 0, 1) * 0.12 * k;
    R *= f; G *= f; B *= f;
  }

  /* ---------- styl: rysunek (płaskie kolory + kontury) … realizm (światło, mgiełka, ziarno, winieta) ---------- */
  let REAL = 0.5;
  function style(S, x, y, px, py, w, h) {
    if (REAL > 0.35) {
      const k = (REAL - 0.35) / 0.65;
      if (S.horizon < 1.5) {                                   // mgiełka przy horyzoncie (perspektywa powietrzna)
        const hz = Math.exp(-Math.abs(y - S.horizon) * 9) * 0.22 * k;
        blend(200, 210, 225, S.time === 'night' ? hz * 0.4 : hz);
      }
      if (S.sun) { const d = Math.hypot(x - S.sunX, y - S.sunY); const g = Math.exp(-d * 2.5) * 0.12 * k; R += (255 - R) * g; G += (235 - G) * g; B += (190 - B) * g; }
      const vx = px / w - 0.5, vy = py / h - 0.5, vig = 1 - (vx * vx + vy * vy) * 0.9 * k;  // winieta
      const grain = (hash2(px + 9000, py - 9000) - 0.5) * 16 * k;                         // ziarno jak na zdjęciu
      R = R * vig + grain; G = G * vig + grain; B = B * vig + grain;
    } else {
      const k = (0.35 - REAL) / 0.35, step = 255 / (4 + Math.round((1 - k) * 6));          // mniej kolorów = rysunek
      R += (Math.round(R / step) * step - R) * k; G += (Math.round(G / step) * step - G) * k; B += (Math.round(B / step) * step - B) * k;
    }
  }
  // kontury dla stylu rysunku (po narysowaniu wszystkich kropek)
  function outline(data, w, h) {
    const k = clamp((0.35 - REAL) / 0.35, 0, 1);
    if (k <= 0) return;
    const src = new Uint8ClampedArray(data);
    const th = 40 + (1 - k) * 60;
    const t = Math.max(1, Math.round(h / 400));
    for (let y = 0; y < h - t; y++) for (let x = 0; x < w - t; x++) {
      const i = (y * w + x) * 4, r = (y * w + x + t) * 4, b = ((y + t) * w + x) * 4;
      const d = Math.abs(src[i] - src[r]) + Math.abs(src[i + 1] - src[r + 1]) + Math.abs(src[i + 2] - src[r + 2]) +
                Math.abs(src[i] - src[b]) + Math.abs(src[i + 1] - src[b + 1]) + Math.abs(src[i + 2] - src[b + 2]);
      if (d > th) { const m = 1 - 0.75 * k; data[i] = src[i] * m; data[i + 1] = src[i + 1] * m; data[i + 2] = src[i + 2] * m; }
    }
  }

  /* ---------- rysowanie z postępem, najwyżej 15 s ---------- */
  async function render(opts) {
    const { prompt, w, h, onProgress, onRows } = opts;
    REAL = opts.realism == null ? 0.5 : clamp(opts.realism, 0, 1);
    const LIMIT = 15000;
    const t0 = performance.now();
    const S = build(prompt, w, h);
    AA = 1.5 / h;
    OCT = REAL < 0.35 ? 2 : 4;
    const data = new Uint8ClampedArray(w * h * 4);
    const total = w * h;
    const starCell = Math.max(1, Math.round(h / 110));
    // małe obrazy rysujemy wolniej, żeby było widać powstawanie kropka po kropce (ok. 3 s)
    const minMs = Math.min(3000, 600 + total / 4);
    let row = 0, mode = 'normal';
    while (row < h) {
      const frameStart = performance.now();
      const elapsed = frameStart - t0;
      // tempo: dopasuj ilość pracy, żeby zmieścić się w limicie
      const doneFrac = row / h;
      if (doneFrac > 0.03 && mode === 'normal') {
        const projected = elapsed / doneFrac;
        if (projected > LIMIT * 0.85) { OCT = 2; mode = 'fast'; }
      }
      if (elapsed > LIMIT * 0.8 && mode !== 'turbo') { OCT = 1; mode = 'turbo'; }
      const budget = 28;
      const startRow = row;
      while (row < h && performance.now() - frameStart < budget) {
        for (let px = 0; px < w; px++) {
          pixel(S, px, row, w, h, starCell);
          const i = (row * w + px) * 4;
          data[i] = R; data[i + 1] = G; data[i + 2] = B; data[i + 3] = 255;
        }
        row++;
        // wolniej dla małych obrazów
        if (performance.now() - t0 < minMs * (row / h)) break;
      }
      onRows && onRows(data, startRow, row);
      onProgress && onProgress({ done: row * w, total, pct: Math.round(row / h * 100), ms: performance.now() - t0 });
      await new Promise(r => requestAnimationFrame ? requestAnimationFrame(() => r()) : setTimeout(r, 0));
    }
    if (REAL < 0.35) { outline(data, w, h); onRows && onRows(data, 0, h); }
    return { data, w, h, ms: performance.now() - t0, found: S.P.found, known: S.P.known, unknown: S.P.unknown, mode };
  }

  /* Pojedynczy obiekt na przezroczystym tle: rysowany 2× (na czarnym i białym tle) -> dokładna przezroczystość krawędzi. */
  const FLY = { bird: 1, butterfly: 1, balloon: 1, bigstar: 1, rocket: 1, planet: 1, fish: 1, heart: 1 };
  function sprite(k, color, size) {
    const N = size || 320;
    SEED = 4242; AA = 1.5 / N; REAL = 1; OCT = 3;
    const S = { P: { f: {}, main: color }, asp: 1, time: 'day', ground: 'grass', horizon: 0.95, sun: true, sunX: 0.15, sunY: 0.05, shapes: [] };
    const o = { k, x: 0.5, y: FLY[k] ? 0.55 : 0.97, s: FLY[k] ? 0.4 : ({ house: 0.6, castle: 0.5, car: 0.5, boat: 0.55 }[k] || 0.46), color };
    const c = document.createElement('canvas'); c.width = c.height = N;
    const ctx = c.getContext('2d'), img = ctx.createImageData(N, N), d = img.data;
    let x0 = N, y0 = N, x1 = 0, y1 = 0;
    for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
      const x = (px + 0.5) / N, y = (py + 0.5) / N;
      put(0, 0, 0); drawShape(o, x, y, S); let ch = R !== 0 || G !== 0 || B !== 0; if (ch) light(S, x, y, o.x, o.y - o.s * 0.8, o.s, 1);
      const br = R, bg = G, bb = B;
      put(255, 255, 255); drawShape(o, x, y, S); if (ch || R !== 255 || G !== 255 || B !== 255) light(S, x, y, o.x, o.y - o.s * 0.8, o.s, 1);
      const a = clamp(1 - ((R - br) + (G - bg) + (B - bb)) / 765, 0, 1);
      const i = (py * N + px) * 4;
      if (a > 0.004) {
        d[i] = br / a; d[i + 1] = bg / a; d[i + 2] = bb / a; d[i + 3] = a * 255;
        if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
      }
    }
    ctx.putImageData(img, 0, 0);
    if (x1 < x0) return null;
    const t = document.createElement('canvas'); t.width = x1 - x0 + 1; t.height = y1 - y0 + 1;
    t.getContext('2d').drawImage(c, -x0, -y0);
    return t;
  }

  window.DziobPaint = { render, parse, sprite };
})();

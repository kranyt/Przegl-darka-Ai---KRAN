/* DziobSi – prawdziwe zdjęcia z internetu (Wikimedia Commons: darmowe, bez klucza, z licencjami).
   To wyszukiwarka zdjęć, nie AI. Zdjęcie jest przerabiane na kropki w wybranym rozmiarze. */
(function () {
  'use strict';

  // polskie słowa -> angielskie (lepsze wyniki wyszukiwania)
  const PL_EN = [
    [/kot|kotek|kota|koty|kotk/, 'cat'], [/\bpies|psa\b|psy|piesek|psów|psow/, 'dog'], [/ptak|ptaki|ptaszek/, 'bird'], [/\bdom|domek|domy/, 'house'],
    [/gór|gor[ay]|szczyt/, 'mountains'], [/morz|ocean/, 'sea'], [/plaż|plaz/, 'beach'], [/zach[oó]d/, 'sunset'], [/wsch[oó]d/, 'sunrise'], [/noc/, 'night'],
    [/gwiazd/, 'stars'], [/\blas\b|lesie|lasy|leśn/, 'forest'], [/drzew/, 'tree'], [/kwiat|róż|roz[aey]/, 'flower'], [/łąk|łąc|lak/, 'meadow'],
    [/zim|śnieg|snieg/, 'winter snow'], [/pustyn/, 'desert'], [/miast/, 'city'], [/zamek|zamku|pałac/, 'castle'], [/wulkan/, 'volcano'],
    [/tęcz|tecz/, 'rainbow'], [/rzek/, 'river'], [/jezior/, 'lake'], [/łód|lodk|żagl|zagl/, 'sailboat'], [/samoch|\bauto/, 'car'], [/rakiet/, 'rocket'],
    [/planet/, 'planet'], [/kosmos|kosmicz|galakty/, 'galaxy'], [/ryb/, 'fish'], [/serc/, 'heart'], [/motyl/, 'butterfly'], [/balon/, 'balloon'],
    [/koń|kon\b|konie|konik/, 'horse'], [/słoń(?!c)|słoni|slon(?!c)/, 'elephant'], [/żyraf|zyraf/, 'giraffe'], [/\blew\b|lwa\b|lwy/, 'lion'], [/tygrys/, 'tiger'],
    [/małp|malp/, 'monkey'], [/niedźw|niedzw/, 'bear'], [/\blis\b|lisa|lisek/, 'fox'], [/wilk/, 'wolf'], [/sow/, 'owl'], [/pingwin/, 'penguin'],
    [/delfin/, 'dolphin'], [/rekin/, 'shark'], [/krow/, 'cow'], [/dinozaur/, 'dinosaur'], [/burz|piorun/, 'thunderstorm'], [/deszcz/, 'rain'],
    [/chmur/, 'clouds'], [/słońc|slonc/, 'sun'], [/księżyc|ksiezyc/, 'moon'], [/wodospad/, 'waterfall'], [/most\b|mostu/, 'bridge'],
    [/czerwon/, 'red'], [/niebiesk/, 'blue'], [/zielon/, 'green'], [/żółt|zolt/, 'yellow'], [/czarn/, 'black'], [/biał|bial/, 'white'], [/różow|rozow/, 'pink'],
    [/pomarańcz|pomarancz/, 'orange'], [/fiolet/, 'purple'], [/jesie/, 'autumn'], [/wiosn/, 'spring'], [/lato|latem/, 'summer'], [/pizz/, 'pizza'],
    [/człowie|czlowie|ludzi/, 'people'], [/dziecko|dzieci/, 'children'], [/pociąg|pociag/, 'train'], [/samolot/, 'airplane'], [/rower/, 'bicycle'],
  ];
  const STOP = /^(i|a|o|w|we|z|ze|na|nad|pod|przy|do|po|za|przed|obok|oraz|jest|bardzo|duży|mały|piękny|ładny|obraz|zdjęcie|narysuj|pokaż)$/;
  function query(prompt) {
    const words = (prompt.toLowerCase().match(/\p{L}+/gu) || []).filter(w => !STOP.test(w));
    const out = [];
    for (const w of words) { const hit = PL_EN.find(([re]) => re.test(w)); const q = hit ? hit[1] : w; if (!out.includes(q)) out.push(q); }
    return out.slice(0, 5).join(' ');
  }

  const API = 'https://commons.wikimedia.org/w/api.php';
  let lastCheck = [];
  async function search(q, width, signal) {
    const url = API + '?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=20' +
      '&gsrsearch=' + encodeURIComponent('filetype:bitmap ' + q) +
      '&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=' + Math.min(2048, Math.max(320, width));
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error('wyszukiwarka zdjęć: ' + res.status);
    const data = await res.json();
    const pages = Object.values((data.query && data.query.pages) || {}).sort((a, b) => a.index - b.index);
    return pages.map(p => p.imageinfo && p.imageinfo[0] && { title: p.title.replace(/^File:/, '').replace(/\.\w+$/, ''), info: p.imageinfo[0] })
      .filter(x => x && /jpeg|png/.test(x.info.mime) && x.info.width >= 300);
  }
  const strip = h => String(h || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

  function loadImage(src, signal) {
    return new Promise((ok, fail) => {
      const img = new Image(); img.crossOrigin = 'anonymous'; img.decoding = 'async';
      img.onload = () => ok(img); img.onerror = () => fail(new Error('nie udało się wczytać zdjęcia'));
      if (signal) signal.addEventListener('abort', () => fail(new Error('za długo')));
      img.src = src;
    });
  }

  /* Pobierz zdjęcie pasujące do opisu i zwróć jego kropki w rozmiarze w×h (przycięte do proporcji). */
  async function get(prompt, w, h, onStatus) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    try {
      const q = query(prompt) || prompt;
      onStatus && onStatus(`🌐 Szukam zdjęcia: „${q}”…`);
      let list = await search(q, w, ctrl.signal);
      if (!list.length && q.includes(' ')) list = await search(q.split(' ')[0], w, ctrl.signal); // luźniejsze szukanie
      if (!list.length) throw new Error('nie znalazłem pasującego zdjęcia');
      const pick = list[Math.floor(Math.random() * Math.min(6, list.length))];
      onStatus && onStatus('🌐 Pobieram zdjęcie…');
      const img = await loadImage(pick.info.thumburl || pick.info.url, ctrl.signal);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d');
      const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
      x.imageSmoothingQuality = 'high';
      x.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      const data = x.getImageData(0, 0, w, h).data;
      const m = pick.info.extmetadata || {};
      return {
        data, query: q,
        credit: { title: pick.title, author: strip(m.Artist && m.Artist.value) || 'nieznany', license: strip(m.LicenseShortName && m.LicenseShortName.value) || 'Wikimedia Commons', page: pick.info.descriptionurl },
      };
    } finally { clearTimeout(timer); }
  }

  /* ---------- składanie własnego obrazu z elementów z internetu ---------- */
  const SUBJ_EN = { cat: 'cat', dog: 'dog', bird: 'bird', person: 'person', house: 'house', car: 'car', boat: 'boat', snowman: 'snowman',
    bigflower: 'flower', castle: 'castle', rocket: 'rocket', planet: 'planet', fish: 'fish', heart: 'heart', butterfly: 'butterfly', balloon: 'balloon' };
  function bgQuery(P) {
    const f = P.f, q = [];
    if (P.time === 'sunset') q.push('sunset'); if (P.time === 'night') q.push('night');
    if (P.time === 'space') return 'galaxy stars';
    if (P.time === 'under') return 'underwater coral reef';
    if (f.mount) q.push('mountains');
    q.push({ sea: 'sea', desert: 'desert', snow: 'snowy landscape', city: 'city street', grass: f.trees ? 'forest' : f.flowers ? 'flower meadow' : 'meadow' }[P.ground] || 'landscape');
    if (f.rain) q.push('rain'); if (f.storm) q.push('storm');
    return q.join(' ');
  }
  async function searchCutouts(en, signal, words) {
    const url = API + '?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=20' +
      '&gsrsearch=' + encodeURIComponent('filemime:image/png ' + en + ' ' + (words || 'transparent')) + '&prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=512';
    let res = await fetch(url, { signal });
    if (res.status === 429 || res.status >= 500) { await new Promise(r => setTimeout(r, 700)); res = await fetch(url, { signal }); } // limit zapytań – ponów
    if (!res.ok) { lastCheck.push([en, words, 'HTTP ' + res.status]); return []; }
    const data = await res.json();
    lastCheck.push([en, words, 'wyników: ' + Object.keys((data.query && data.query.pages) || {}).length]);
    return Object.values((data.query && data.query.pages) || {}).sort((a, b) => a.index - b.index)
      .map(p => p.imageinfo && p.imageinfo[0] && { title: p.title.replace(/^File:/, '').replace(/\.\w+$/, ''), info: p.imageinfo[0] })
      .filter(x => x && /png/.test(x.info.mime));
  }
  // czy obrazek naprawdę ma przezroczyste tło (brzegi przezroczyste, środek pełny)?
  // czy tytuł zdjęcia naprawdę mówi o tym obiekcie (i nie jest logo, herbem, ikoną…)
  const SYN = {
    cat: 'cat|cats|kitten|kitty|tabby', dog: 'dog|dogs|puppy|malamute|shepherd|retriever|terrier|chihuahua|husky|labrador|poodle|bulldog|spaniel|dachshund|beagle|collie',
    bird: 'bird|sparrow|robin|parrot|owl|tit|finch|pigeon|eagle|swallow|blackbird', person: 'person|man|woman|boy|girl|child|people',
    house: 'house|cottage|home|villa|cabin|hut', tree: 'tree|trees|oak|pine|spruce|birch|maple|fir', flower: 'flower|rose|tulip|sunflower|daisy|lily|orchid|poppy', car: 'car|automobile|sedan|hatchback|coupe|cabriolet', boat: 'boat|sailboat|ship|yacht|canoe|kayak',
    snowman: 'snowman', castle: 'castle|fortress|palace', rocket: 'rocket|spacecraft',
    planet: 'planet|saturn|jupiter|mars|earth', fish: 'fish|goldfish|carp|trout|salmon', heart: 'heart', butterfly: 'butterfly', balloon: 'balloon',
  };
  const BADTITLE = /decal|anime|manga|template|hot dog|gingerbread|candy|escudo|agency|border|\bbend\b|collage|cartoon|logo|seal|emblem|icon|flag|coat of arms|plant|ficus|indoor|interior|\broom\b|martin|mouse|\btree\b|\bsign\b|\bmap\b|diagram|symbol|cartoon|clip ?art|vector|drawing|font|text|banner|badge|wordmark|poster|album|cover/i;
  const titleOk = (title, en) => new RegExp('(^|[^a-z])(' + (SYN[en] || en) + ')([^a-z]|$)', 'i').test(title) && !BADTITLE.test(title);
  function isCutout(img) { const r = cutoutScore(img); return r.edge > 0.6 && r.mid > 0.25; }
  function cutoutScore(img) {
    const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d');
    x.drawImage(img, 0, 0, 48, 48);
    let d; try { d = x.getImageData(0, 0, 48, 48).data; } catch (e) { return false; }
    let edge = 0, edgeT = 0, mid = 0, midT = 0;
    for (let yy = 0; yy < 48; yy++) for (let xx = 0; xx < 48; xx++) {
      const a = d[(yy * 48 + xx) * 4 + 3], border = xx < 3 || yy < 3 || xx > 44 || yy > 44;
      if (border) { edgeT++; if (a < 20) edge++; } else if (xx > 14 && xx < 34 && yy > 14 && yy < 34) { midT++; if (a > 200) mid++; }
    }
    return { edge: edge / edgeT, mid: mid / midT };
  }
  async function findCutout(en, signal, need) {
    const hits = [];
    // kilka sposobów szukania naraz; kandydaci sprawdzani równolegle
    for (const words of ['transparent background', 'transparent', 'cutout']) { // po kolei (Wikimedia ogranicza równoczesne zapytania)
      const all = await searchCutouts(en, signal, words).catch(e => { lastCheck.push([en, words, 'błąd ' + e.message]); return []; });
      const list = all.filter(it => titleOk(it.title, en)).slice(0, 10);
      const checked = await Promise.all(list.map(async it => {
        try { const img = await loadImage(it.info.thumburl || it.info.url, signal); const sc = cutoutScore(img); lastCheck.push([en, words, it.title, sc.edge.toFixed(2), sc.mid.toFixed(2)]); return sc.edge > 0.6 && sc.mid > 0.4 ? { img, it } : null; }
        catch (e) { lastCheck.push([en, words, it.title, 'błąd', e.message]); return null; }
      }));
      for (const h of checked) if (h && !hits.some(x => x.it.title === h.it.title)) hits.push(h);
      if (hits.length >= (need || 1)) break;
    }
    return hits;
  }
  const credit = it => { const m = it.info.extmetadata || {}; return { title: it.title, author: strip(m.Artist && m.Artist.value) || 'nieznany', license: strip(m.LicenseShortName && m.LicenseShortName.value) || 'Wikimedia Commons', page: it.info.descriptionurl }; };

  /* ---------- „X na Y”, „X obok Y”, „X nad Y”… – obiekty ustawione względem siebie ---------- */
  const CEL = [[/jowisz/, 'Jupiter planet', 'Jowisz'], [/saturn/, 'Saturn planet', 'Saturn'], [/\bmars/, 'Mars planet', 'Mars'], [/ksi[eę][zż]yc/, 'full Moon', 'Księżyc'],
    [/\bziemi|\bziemia/, 'Earth from space', 'Ziemia'], [/wenus/, 'Venus planet', 'Wenus'], [/merkur/, 'Mercury planet', 'Merkury'], [/neptun/, 'Neptune planet', 'Neptun'],
    [/\buran/, 'Uranus planet', 'Uran'], [/s[lł]o[nń]c/, 'Sun solar surface', 'Słońce'], [/planet/, 'planet', 'planeta'], [/asteroid|planetoid|meteor/, 'asteroid', 'planetoida']];
  const OBJ = [[/dach/, 'house', 'roof'], [/\bdom|domu|domek|domku/, 'house'], [/drzew/, 'tree'], [/samoch|\bauto|aucie/, 'car'], [/[lł][oó]d[kz]|[lł]odzi|statk/, 'boat'],
    [/st[oó][lł]|stole/, 'table'], [/krzes/, 'chair'], [/kanap/, 'sofa'], [/[lł][oó][zż]k|lozk/, 'bed'], [/ska[lł]|kamie/, 'rock'], [/p[lł]ot/, 'fence'],
    [/rower/, 'bicycle'], [/koni|ko[nń]\b|koniu/, 'horse'], [/s[lł]o[nń](iu|ia)?\b|s[lł]oni/, 'elephant'], [/\bpsie|\bpsa\b|\bpies/, 'dog'], [/[zż][oó][lł]w/, 'turtle'],
    [/balon/, 'balloon'], [/chmur/, 'cloud'], [/rakiet/, 'rocket'], [/zamk|zamek/, 'castle'], [/g[lł]ow/, 'head']];
  function relation(prompt) {
    const t = prompt.toLowerCase().replace(/^(narysuj|namaluj|zr[oó]b|stw[oó]rz|wygeneruj|poka[zż])( mi)?\s+/, '').trim();
    const m = /^(.*?\p{L})\s+(na|w|we|pod|nad|obok|przy|ko[lł]o|za|przed)\s+(\p{L}.*)$/u.exec(t);
    if (!m) return null;
    const PA = window.DziobPaint.parse(m[1]);
    const a = PA.subjects.find(k => SUBJ_EN[k]);
    if (!a) return null;
    const head = m[3].split(/\s+/).slice(0, 2).join(' '); // tylko słowo zaraz po „na/nad/obok…”
    const cel = CEL.find(([re]) => re.test(head));
    if (cel && /^(na|w|we|nad|obok|przy)$/.test(m[2])) return { a, aPhrase: m[1], prep: m[2], cel: { en: cel[1], pl: cel[2] } };
    const ob = OBJ.find(([re]) => re.test(head));
    if (ob) return { a, aPhrase: m[1], prep: m[2], obj: { en: ob[1], roof: ob[2] === 'roof' }, rest: m[3] };
    return null;
  }
  async function composeRel(R, prompt, w, h, onStatus, ctrl) {
    const P = window.DziobPaint.parse(prompt);
    const aEn = SUBJ_EN[R.a];
    const credits = [], missing = [], drawn = [];
    const bq = R.cel ? 'galaxy stars night sky' : bgQuery(P);
    onStatus && onStatus(`🌐 Układam scenę: ${aEn} ${R.prep} ${R.cel ? R.cel.en : R.obj.en}…`);
    const bgSearch = async () => { const words = bq.split(' '); for (let n = words.length; n >= 1; n--) { const l = await search(words.slice(0, n).join(' '), w, ctrl.signal); if (l.length) return l; } return search(R.cel ? 'stars' : 'landscape', w, ctrl.signal); };
    const [bgList, aCut, bRes] = await Promise.all([
      bgSearch(),
      findCutout(aEn, ctrl.signal, 1).catch(() => []),
      R.cel ? search(R.cel.en, w, ctrl.signal).catch(() => []) : findCutout(R.obj.en, ctrl.signal, 1).catch(() => []),
    ]);
    if (!bgList.length) throw new Error('nie znalazłem tła');
    const bgIt = bgList[Math.floor(Math.random() * Math.min(5, bgList.length))];
    const bg = await loadImage(bgIt.info.thumburl || bgIt.info.url, ctrl.signal);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
    const s0 = Math.max(w / bg.naturalWidth, h / bg.naturalHeight);
    x.drawImage(bg, (w - bg.naturalWidth * s0) / 2, (h - bg.naturalHeight * s0) / 2, bg.naturalWidth * s0, bg.naturalHeight * s0);
    credits.push({ role: 'tło', ...credit(bgIt) });
    const getImg = (pool, k) => {
      if (pool && pool.length) return { img: pool[0].img, it: pool[0].it };
      const sp = window.DziobPaint.sprite(k, null); if (sp) { drawn.push(SUBJ_EN[k] || k); return { img: sp }; }
      missing.push(SUBJ_EN[k] || k); return null;
    };
    const put = (o, cx, base, th, shadow) => {
      const iw = o.img.naturalWidth || o.img.width, ih = o.img.naturalHeight || o.img.height, tw = th * iw / ih;
      if (shadow) { x.save(); x.fillStyle = 'rgba(0,0,0,0.35)'; x.filter = `blur(${Math.max(2, th * 0.04)}px)`; x.beginPath(); x.ellipse(cx + tw * 0.05, base, tw * 0.42, th * 0.05, 0, 0, Math.PI * 2); x.fill(); x.restore(); }
      x.drawImage(o.img, cx - tw / 2, base - th, tw, th);
      if (o.it && !credits.some(cr => cr.title === o.it.title)) credits.push({ role: 'obiekt', ...credit(o.it) });
      return { x: cx - tw / 2, y: base - th, w: tw, h: th };
    };
    const A = getImg(aCut, R.a);
    if (R.cel) {
      // wielka planeta na dole, A stoi na jej powierzchni
      const r = Math.max(w, h) * 0.85, cx = w / 2, top = h * 0.6, cy = top + r;
      const pit = bRes[Math.floor(Math.random() * Math.min(4, bRes.length))];
      x.save(); x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.clip();
      if (pit) {
        const pim = await loadImage(pit.info.thumburl || pit.info.url, ctrl.signal);
        // gdzie na zdjęciu jest tarcza planety (jasne piksele na czarnym tle) – dopasowujemy ją do koła
        let bx = 0, by = 0, bw = pim.naturalWidth, bhh = pim.naturalHeight;
        try {
          const N = 64, t = document.createElement('canvas'); t.width = t.height = N; const tx = t.getContext('2d'); tx.drawImage(pim, 0, 0, N, N);
          const dd = tx.getImageData(0, 0, N, N).data; let x0 = N, y0 = N, x1 = -1, y1 = -1;
          for (let yy = 0; yy < N; yy++) for (let xx = 0; xx < N; xx++) { const i = (yy * N + xx) * 4; if (dd[i] + dd[i + 1] + dd[i + 2] > 90) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; } }
          if (x1 > x0 && y1 > y0 && (x1 - x0) > N * 0.2) { bx = x0 / N * pim.naturalWidth; by = y0 / N * pim.naturalHeight; bw = (x1 - x0 + 1) / N * pim.naturalWidth; bhh = (y1 - y0 + 1) / N * pim.naturalHeight; }
        } catch (e) { /* bez dopasowania */ }
        const sc = (2 * r * 1.04) / Math.max(bw, bhh);
        x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
        x.drawImage(pim, cx - (bx + bw / 2) * sc, cy - (by + bhh / 2) * sc, pim.naturalWidth * sc, pim.naturalHeight * sc);
        credits.push({ role: R.cel.pl, ...credit(pit) });
      } else { const g = x.createRadialGradient(cx, top, r * 0.1, cx, cy, r); g.addColorStop(0, '#d9b38c'); g.addColorStop(1, '#6b4a2b'); x.fillStyle = g; x.fillRect(0, 0, w, h); drawn.push(R.cel.pl); }
      const sh = x.createLinearGradient(0, top, 0, h); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.45)'); x.fillStyle = sh; x.fillRect(0, top, w, h - top);
      x.restore();
      x.save(); x.strokeStyle = 'rgba(180,210,255,0.55)'; x.lineWidth = Math.max(2, w * 0.006); x.filter = `blur(${Math.max(1, w * 0.004)}px)`; x.beginPath(); x.arc(cx, cy, r, Math.PI * 1.05, Math.PI * 1.95); x.stroke(); x.restore();
      if (A) { const th = h * 0.32; const base = R.prep === 'nad' ? top - h * 0.12 : top + h * 0.015; put(A, cx + (R.prep === 'obok' || R.prep === 'przy' ? w * 0.3 : 0), base, th, R.prep !== 'nad'); }
    } else {
      const B = getImg(bRes, R.obj.en === 'house' ? 'house' : R.obj.en);
      const bh = { house: 0.55, tree: 0.62, car: 0.3, table: 0.3, chair: 0.36, sofa: 0.3, bed: 0.3, rock: 0.25, fence: 0.22, bicycle: 0.32, horse: 0.45, elephant: 0.5, dog: 0.3, turtle: 0.18, balloon: 0.45, cloud: 0.25, rocket: 0.55, castle: 0.6, head: 0.3 }[R.obj.en] || 0.35;
      const flyB = /balloon|cloud/.test(R.obj.en);
      const ground = h * 0.9, cx = w / 2;
      const behind = R.prep === 'za';
      const aH = Math.min(h * 0.3, Math.max(h * 0.12, h * bh * 0.5));
      let bBox = null;
      const drawB = () => { if (B) bBox = put(B, cx, flyB ? h * 0.55 : ground, h * bh, !flyB); else bBox = { x: cx - w * 0.15, y: ground - h * bh, w: w * 0.3, h: h * bh }; };
      if (!behind) drawB();
      if (A) {
        const bb = bBox || { x: cx - w * 0.15, y: ground - h * bh, w: w * 0.3, h: h * bh };
        if (R.prep === 'na') put(A, bb.x + bb.w / 2, bb.y + bb.h * (R.obj.roof || R.obj.en === 'house' ? 0.1 : 0.06), aH * 0.9, false);
        else if (R.prep === 'nad') put(A, bb.x + bb.w / 2, bb.y - h * 0.04, aH, false);
        else if (R.prep === 'pod') put(A, bb.x + bb.w * 0.55, ground + h * 0.03, aH * 0.85, true);
        else if (/^(obok|przy|ko[lł]o)$/.test(R.prep)) put(A, Math.min(w - w * 0.12, bb.x + bb.w + aH * 0.45), ground, aH, true);
        else if (R.prep === 'przed') put(A, bb.x + bb.w * 0.5, ground + h * 0.06, aH * 1.1, true);
        else if (behind) put(A, cx + w * 0.08, ground - h * 0.06, aH * 0.85, true);
        else put(A, bb.x + bb.w / 2, bb.y + bb.h * 0.85, aH * 0.75, false); // „w”
      }
      if (behind) drawB();
    }
    return { data: x.getImageData(0, 0, w, h).data, credits, missing, drawn, bgQuery: bq };
  }

  async function compose(prompt, w, h, onStatus) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 14000);
    try {
      { const R = relation(prompt); if (R) return await composeRel(R, prompt, w, h, onStatus, ctrl); }
      const P = window.DziobPaint.parse(prompt);
      const items = [];
      for (const k of P.subjects) for (let j = 0; j < (P.count[k] || 1); j++) if (SUBJ_EN[k]) items.push(k);
      if (P.f.butterfly) items.push('butterfly'); if (P.f.balloon) items.push('balloon');
      const bq = bgQuery(P);
      onStatus && onStatus(`🌐 Szukam tła: „${bq}” i elementów: ${items.map(k => SUBJ_EN[k]).join(', ') || '–'}…`);
      // tło i wycięte obiekty – szukane równocześnie
      const kinds = [...new Set(items)];
      const bgSearch = async () => { // od najdokładniejszego do najprostszego zapytania
        const words = bq.split(' ');
        for (let n = words.length; n >= 1; n--) { const l = await search(words.slice(0, n).join(' '), w, ctrl.signal); if (l.length) return l; }
        return search('landscape', w, ctrl.signal);
      };
      const enOf = k => (k === 'person' ? (/dziewczyn|kobiet|mama|ksi[eę]żniczk/i.test(prompt) ? 'girl' : /chłop|chlop|mężczyzn|tata/i.test(prompt) ? 'boy' : 'person') : SUBJ_EN[k]);
      // dodatki sceny z osobnych zdjęć: drzewa i kwiaty
      const extras = [];
      if (P.f.trees) for (let i = 0; i < 3; i++) extras.push('tree');
      if (P.f.flowers) for (let i = 0; i < 4; i++) extras.push('flower');
      const exKinds = [...new Set(extras)];
      const needOf = k => items.filter(x => x === k).length;
      const [bgList, ...found] = await Promise.all([bgSearch(),
        ...kinds.map(k => findCutout(enOf(k), ctrl.signal, needOf(k)).catch(() => [])),
        ...exKinds.map(k => findCutout(k, ctrl.signal, 2).catch(() => []))]);
      const cut = found.slice(0, kinds.length), exCut = found.slice(kinds.length);
      if (!bgList.length) throw new Error('nie znalazłem tła');
      const bgIt = bgList[Math.floor(Math.random() * Math.min(5, bgList.length))];
      onStatus && onStatus('🌐 Składam obraz…');
      const bg = await loadImage(bgIt.info.thumburl || bgIt.info.url, ctrl.signal);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
      const s0 = Math.max(w / bg.naturalWidth, h / bg.naturalHeight);
      x.drawImage(bg, (w - bg.naturalWidth * s0) / 2, (h - bg.naturalHeight * s0) / 2, bg.naturalWidth * s0, bg.naturalHeight * s0);
      // średni kolor tła – do dopasowania kolorów obiektów
      const sm = document.createElement('canvas'); sm.width = sm.height = 8; sm.getContext('2d').drawImage(c, 0, 0, 8, 8);
      const sd = sm.getContext('2d').getImageData(0, 0, 8, 8).data; let mr = 0, mg = 0, mb = 0;
      for (let i = 0; i < sd.length; i += 4) { mr += sd[i]; mg += sd[i + 1]; mb += sd[i + 2]; } mr /= 64; mg /= 64; mb /= 64;
      const credits = [{ role: 'tło', ...credit(bgIt) }], missing = [], drawn = [];
      extras.forEach((k, i) => {
        const pool = exCut[exKinds.indexOf(k)] || [];
        if (!pool.length) return;
        const f = pool[i % pool.length], img = f.img, iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
        const th = k === 'tree' ? h * (0.35 + Math.random() * 0.15) : h * (0.09 + Math.random() * 0.05);
        const tw = th * iw / ih;
        const cx = k === 'tree' ? w * ([0.12, 0.88, 0.7][i % 3] + (Math.random() - 0.5) * 0.06) : w * (0.08 + Math.random() * 0.84);
        const base = k === 'tree' ? h * (0.72 + Math.random() * 0.06) : h * (0.9 + Math.random() * 0.08);
        x.drawImage(img, cx - tw / 2, base - th, tw, th);
        if (!credits.some(cr => cr.title === f.it.title)) credits.push({ role: k, ...credit(f.it) });
      });
      const n = items.length, flying = { bird: 1, butterfly: 1, balloon: 1, planet: 1, rocket: 1 };
      const used = {};
      items.forEach((k, i) => {
        const pool = cut[kinds.indexOf(k)] || [];
        used[k] = (used[k] || 0) + 1;
        let found = pool.length ? pool[(used[k] - 1) % pool.length] : null; // każdy egzemplarz – inne zdjęcie (gdy jest)
        if (!found) { // brak wyciętego zdjęcia -> DziobSi rysuje obiekt sam (realistycznie) i wkleja w zdjęcie
          const sp = window.DziobPaint.sprite(k, k === kinds[0] ? P.main : null);
          if (!sp) { if (!missing.includes(SUBJ_EN[k])) missing.push(SUBJ_EN[k]); return; }
          found = { img: sp, drawn: true };
          if (!drawn.includes(SUBJ_EN[k])) drawn.push(SUBJ_EN[k]);
        }
        const img = found.img;
        const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
        const big = { house: 1.5, castle: 1.7, car: 1.1 }[k] || 1;
        const th = h * (n === 1 ? 0.45 : Math.max(0.2, 0.42 - n * 0.04)) * big * (flying[k] ? 0.6 : 1);
        const tw = th * iw / ih;
        const cx = w * (n === 1 ? 0.5 : (i + 0.5) / n) + (Math.random() - 0.5) * w * 0.04;
        const base = flying[k] ? h * (0.25 + Math.random() * 0.2) : h * (0.86 + (n > 3 ? (i % 2) * 0.05 : 0));
        if (!flying[k]) { // cień na ziemi
          x.save(); x.fillStyle = 'rgba(0,0,0,0.35)'; x.filter = `blur(${Math.max(2, th * 0.04)}px)`;
          x.beginPath(); x.ellipse(cx + tw * 0.08, base, tw * 0.45, th * 0.06, 0, 0, Math.PI * 2); x.fill(); x.restore();
        }
        // obiekt z kolorami lekko dopasowanymi do światła tła
        const o = document.createElement('canvas'); o.width = Math.max(1, Math.round(tw)); o.height = Math.max(1, Math.round(th));
        const ox = o.getContext('2d'); ox.drawImage(img, 0, 0, o.width, o.height);
        try {
          const od = ox.getImageData(0, 0, o.width, o.height), dd = od.data;
          const kr = Math.pow(mr / 128, 0.3), kg = Math.pow(mg / 128, 0.3), kb = Math.pow(mb / 128, 0.3);
          for (let p = 0; p < dd.length; p += 4) { dd[p] *= kr; dd[p + 1] *= kg; dd[p + 2] *= kb; }
          ox.putImageData(od, 0, 0);
        } catch (e) { /* bez dopasowania */ }
        x.drawImage(o, cx - tw / 2, base - th);
        if (found.it && !credits.some(cr => cr.title === found.it.title)) credits.push({ role: SUBJ_EN[k], ...credit(found.it) });
      });
      const data = x.getImageData(0, 0, w, h).data;
      return { data, credits, missing, drawn, bgQuery: bq };
    } finally { clearTimeout(timer); }
  }

  window.DziobNetPhoto = { get, query, compose, relation, _debug: () => lastCheck };
})();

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

  window.DziobNetPhoto = { get, query };
})();

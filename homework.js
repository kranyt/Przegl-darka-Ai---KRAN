/* DziobSi – zadania ze zdjęcia: odczyt tekstu (OCR w telefonie, bez internetu) i dokładne liczenie działań. */
(function () {
  'use strict';

  /* ---------- OCR (Tesseract, polski słownik – wszystko w telefonie) ---------- */
  let worker = null, loading = null, progressCb = null;
  const base = () => new URL('.', location.href).href;

  function loadScript(src) {
    return new Promise((ok, bad) => {
      const s = document.createElement('script');
      s.src = src; s.onload = ok; s.onerror = () => bad(new Error('Brak modułu do czytania tekstu'));
      document.head.appendChild(s);
    });
  }

  async function getWorker() {
    if (worker) return worker;
    if (!loading) loading = (async () => {
      if (!window.Tesseract) await loadScript('vendor/tesseract/tesseract.min.js');
      const b = base() + 'vendor/tesseract/';
      worker = await window.Tesseract.createWorker('pol', 1, {
        workerPath: b + 'worker.min.js', corePath: b, langPath: b + 'lang', gzip: true,
        workerBlobURL: false, cacheMethod: 'none',
        logger: m => { if (progressCb && m && m.status === 'recognizing text') progressCb(Math.round((m.progress || 0) * 100)); },
      });
      return worker;
    })().catch(e => { loading = null; throw e; });
    return loading;
  }

  // zdjęcie → szary obraz o dobrej wielkości (małe powiększamy, duże zmniejszamy) z podbitym kontrastem
  async function prepare(url) {
    const img = new Image();
    img.src = url;
    await new Promise((ok, bad) => { img.onload = ok; img.onerror = () => bad(new Error('Nie umiem otworzyć zdjęcia')); });
    const w0 = img.naturalWidth, h0 = img.naturalHeight, long = Math.max(w0, h0);
    let k = long > 2200 ? 2200 / long : 1;
    if (Math.min(w0, h0) * k < 900) k = Math.min(2400 / long, 900 / Math.min(w0, h0));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k));
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
    let lo = 255, hi = 0;
    const g = new Uint8ClampedArray(p.length / 4);
    for (let i = 0, j = 0; i < p.length; i += 4, j++) { const v = (p[i] * 0.299 + p[i + 1] * 0.587 + p[i + 2] * 0.114) | 0; g[j] = v; if (v < lo) lo = v; if (v > hi) hi = v; }
    const span = Math.max(40, hi - lo);
    for (let i = 0, j = 0; i < p.length; i += 4, j++) { const v = Math.max(0, Math.min(255, ((g[j] - lo) * 255) / span)); p[i] = p[i + 1] = p[i + 2] = v; }
    x.putImageData(d, 0, 0);
    return c;
  }

  async function readText(att, onProgress) {
    progressCb = onProgress || null;
    const w = await getWorker();
    const canvas = await prepare(att.url);
    const r = await w.recognize(canvas, {}, { text: true, blocks: true });
    progressCb = null;
    const text = cleanText(rebuild(r && r.data) || (r && r.data && r.data.text) || '');
    return { text, confidence: (r && r.data && r.data.confidence) || 0 };
  }

  // tekst złożony z pojedynczych znaków: „-” o kształcie kropki (wąski, wysoki jak szeroki) to kropka mnożenia „·”
  function rebuild(d) {
    if (!d || !Array.isArray(d.blocks)) return '';
    const lines = [];
    for (const bl of d.blocks) for (const pa of (bl.paragraphs || [])) for (const li of (pa.lines || [])) {
      const words = (li.words || []).map(wd => {
        const sy = wd.symbols || [];
        if (!sy.length) return wd.text || '';
        return sy.map(c => {
          const b = c.bbox || {}, w = (b.x1 - b.x0) || 0, h = (b.y1 - b.y0) || 0;
          return /^[-—–−•]$/.test(c.text) && w > 0 && h > 0 && w < h * 1.7 && w < 40 ? '\u0001' + c.text : c.text;
        }).join('');
      });
      // kropka mnożenia tylko między liczbami („7·3”, „2 · (x+1)”); gdzie indziej zostaje oryginalny znak
      lines.push(words.join(' ').replace(/([\d)x])(\s*)\u0001.(\s*)(?=[\d(x])/gi, '$1$2·$3').replace(/\u0001(.)/g, '$1'));
    }
    return lines.join('\n');
  }

  // usuń śmieci OCR: puste linie, linie z samych znaków
  function cleanText(t) {
    return t.replace(/\r/g, '').split('\n').map(l => l.replace(/[|_~`]+/g, ' ').replace(/\s+/g, ' ').trim())
      .filter(l => (l.match(/[\p{L}\d]/gu) || []).length >= 2).join('\n').trim();
  }

  /* ---------- działania i równania: liczymy kalkulatorem (zawsze poprawnie) ---------- */
  const normMath = s => s.replace(/[·•∙×]/g, '*').replace(/÷/g, '/').replace(/[−–—]/g, '-')
    .replace(/(\d)\s*[xX]\s*(?=\d)/g, '$1*').replace(/(\d)\s*:\s*(?=\d)/g, '$1/').replace(/(\d),(\d)/g, '$1.$2')
    .replace(/\^/g, '**');

  function evalExpr(e) {
    if (!/^[\d\s+\-*/().]+$/.test(e) || !/\d/.test(e) || !/[-+*/]/.test(e.replace(/^\s*-/, ''))) return null;
    try { const v = Function('"use strict";return (' + e + ')')(); return typeof v === 'number' && isFinite(v) ? v : null; } catch (er) { return null; }
  }

  // ułamek zwykły dla wyniku (np. 0.75 → 3/4), gdy mianownik jest mały
  function frac(v) {
    if (Number.isInteger(v)) return null;
    let h1 = 1, h0 = 0, k1 = 0, k0 = 1, b = v;
    for (let i = 0; i < 20; i++) {
      const a = Math.floor(b); [h1, h0] = [a * h1 + h0, h1]; [k1, k0] = [a * k1 + k0, k1];
      if (Math.abs(v - h1 / k1) < 1e-9) break;
      b = 1 / (b - a); if (!isFinite(b)) break;
    }
    return k1 > 1 && k1 <= 1000 && Math.abs(v - h1 / k1) < 1e-9 ? `${h1}/${k1}` : null;
  }
  const fmt = v => { const r = Math.round(v * 1e10) / 1e10; const f = frac(r); return r.toLocaleString('pl-PL', { maximumFractionDigits: 6 }) + (f ? ` (= ${f})` : ''); };

  // równanie liniowe z x: „2x + 3 = 11”, „x - 5 = 12”, „3(x+1) = 12”
  function solveLinear(line) {
    const m = normMath(line).replace(/\s+/g, '').match(/^([\dx+\-*/().]+)=([\dx+\-*/().]+)$/i);
    if (!m || !/x/i.test(m[0])) return null;
    const side = s => s.toLowerCase().replace(/(\d|\))(?=[x(])/g, '$1*').replace(/x(?=[\d(])/g, 'x*');
    const L = side(m[1]), R = side(m[2]);
    const f = x => { try { return Function('x', '"use strict";return (' + L + ')-(' + R + ')')(x); } catch (e) { return NaN; } };
    const f0 = f(0), f1 = f(1), f2 = f(2), a = f1 - f0;
    if (!isFinite(f0) || !isFinite(a) || Math.abs(a) < 1e-12 || Math.abs((f2 - f1) - a) > 1e-9) return null; // tylko liniowe
    return -f0 / a;
  }

  function findMath(text) {
    const out = [], seen = new Set();
    for (const raw of text.split('\n')) {
      const line = raw.trim();
      // etykieta przykładu („a)”, „1.”, a OCR czasem czyta „d)” jako „dy”)
      const eq = line.replace(/^\s*(?:\d+\s*[.)]|[a-h]\s*[.):y])\s*(?=[\d(x-])/i, '');
      const xv = /x/i.test(eq) && /=/.test(eq) ? solveLinear(eq.replace(/[?.]+$/, '')) : null;
      if (xv !== null) { const k = eq; if (!seen.has(k)) { seen.add(k); out.push(`${eq} → x = ${fmt(xv)}`); } continue; }
      const n = normMath(eq);
      const colon = /\d\s*:\s*\d/.test(line) && !/\d\s*\/\s*\d/.test(line); // dzielenie zapisane dwukropkiem
      for (const m of n.matchAll(/[(\d][\d\s.+\-*/()]*[\d)]/g)) {
        let e = m[0].trim();
        // zgubiony nawias z OCR: „6·8-3)” → „6·(8-3)”
        if ((e.match(/\)/g) || []).length > (e.match(/\(/g) || []).length) e = e.replace(/^([\d.]+\s*[*/]\s*)([\d.]+\s*[-+]\s*[\d.]+\s*\))/, '$1($2');
        if (e.length < 3 || /^\d+[.)]?$/.test(e)) continue;
        const v = evalExpr(e);
        if (v === null) continue;
        const shown = e.replace(/\*\*/g, '^').replace(/\*/g, '·').replace(/\//g, colon ? ':' : '/').replace(/\s+/g, ' ');
        if (seen.has(shown)) continue; seen.add(shown);
        out.push(`${shown} = ${fmt(v)}`);
      }
    }
    return out.slice(0, 12);
  }

  // czy tekst to same działania (wtedy odpowiadamy bez modelu – szybko i bezbłędnie)
  function onlyMath(text) {
    const t = text.replace(/(?<!\p{L})(oblicz\p{L}*|policz|rozwi[aą][zż]\p{L}*|zadani\p{L}*|zad|przyk[lł]ad\p{L}*|ile|wynosi|jest|r[oó]wnani\p{L}*|podaj|wynik\p{L}*|i|oraz|dzia[lł]ani\p{L}*|upro[sś][cć]|sprawd[zź]|wykonaj|x)(?!\p{L})/giu, '')
      .replace(/^\s*[a-h]\s*[.):y]/gim, '');
    return (t.match(/\p{L}/gu) || []).length <= 6;
  }

  // zmniejszone zdjęcie (JPEG) do rozpoznania na serwerze – mało danych, szybkie wysłanie
  async function small(url, max = 512) {
    const img = new Image(); img.src = url;
    await new Promise((ok, bad) => { img.onload = ok; img.onerror = () => bad(new Error('Nie umiem otworzyć zdjęcia')); });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.8);
  }

  // czy odczytany tekst to zadanie do zrobienia (a nie np. napis na koszulce)
  function isTask(text, ask) {
    const letters = (text.match(/\p{L}/gu) || []).length;
    if (/odr[oó]b|zadani|rozwi[aą]|lekcj|prac[aęy] domow|oblicz|policz|przet[lł]umacz|sprawd[zź]/i.test(ask || '')) return true;
    if (findMath(text).length) return true;
    return letters >= 20 && /zadani|zad\.|oblicz|rozwi[aą]|uzupe[lł]nij|podkre[sś]l|napisz|odpowiedz|wyja[sś]nij|przet[lł]umacz|[cć]wiczeni|ile |dlaczego|wymie[nń]|opisz|\?/i.test(text);
  }

  window.DziobHomework = { readText, findMath, onlyMath, solveLinear, small, isTask, _prepare: prepare };
})();

/* DziobSi – znaczenia słów (słownik z polskiego Wikisłownika, CC BY-SA, data/znaczenia/NN.json).
   Działa bez internetu. Zna też odmiany („kotami” → kot, „biegłem” → biec). */
(function () {
  'use strict';
  const N = 64, cache = new Map();
  const shard = w => { let s = 0; for (const ch of w) s += ch.codePointAt(0); return s % N; };
  async function part(i) {
    if (cache.has(i)) return cache.get(i);
    const p = fetch('data/znaczenia/' + String(i).padStart(2, '0') + '.json').then(r => r.ok ? r.json() : null).catch(() => null);
    cache.set(i, p);
    if (cache.size > 12) cache.delete(cache.keys().next().value); // nie trzymaj w pamięci całego słownika
    const v = await p; if (!v) cache.delete(i); return v;
  }
  async function entry(w) { const p = await part(shard(w)); return p && p.w[w] ? { lemma: w, pos: p.w[w][0], defs: p.w[w].slice(1) } : null; }
  async function lookup(word) {
    const w = String(word || '').toLowerCase().replace(/^[^\p{L}]+|[^\p{L}-]+$/gu, '');
    if (w.length < 2) return null;
    let e = await entry(w);
    if (!e) { const p = await part(shard(w)); const lem = p && p.f[w]; if (lem) e = await entry(lem); }
    // stopniowanie i kilka częstych końcówek, których nie ma w odmianie
    if (!e) for (const [a, b] of [[/^naj/, ''], [/niejszy$/, 'ny'], [/niejsza$/, 'na'], [/niejsze$/, 'ne'], [/iejszy$/, 'y'], [/^naj(.+)niejszy$/, '$1ny'], [/szy$/, 'i'], [/szy$/, 'y'], [/ość$/, 'y'], [/ie$/, 'y']]) {
      if (!a.test(w)) continue; const c = w.replace(a, b); if (c.length < 3 || c === w) continue;
      e = await entry(c); if (!e) { const p = await part(shard(c)); if (p && p.f[c]) e = await entry(p.f[c]); }
      if (e) break;
    }
    return e ? { word: w, ...e } : null;
  }
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  // odpowiedź na „co znaczy X?”
  function format(e) {
    const head = (e.word !== e.lemma ? `📖 **${e.word}** to forma słowa **${e.lemma}**` : `📖 **${e.lemma}**`) + (e.pos ? ` – ${e.pos.replace(/,.*$/, '')}` : '');
    const defs = e.defs.slice(0, 3);
    return head + '\n' + (defs.length === 1 ? cap(defs[0]) + '.' : defs.map((d, i) => `${i + 1}. ${cap(d)}`).join('\n')) + '\n\n_Źródło: Wikisłownik_';
  }
  // trudniejsze słowa w wiadomości → krótkie znaczenia dla Mózgu AI (żeby nie zgadywał, co znaczą)
  async function explain(text, max = 3) {
    const B = window.Brain, seen = new Set(), out = [];
    const ws = (String(text).toLowerCase().match(/\p{L}{4,}/gu) || []).filter(w => !seen.has(w) && seen.add(w));
    const rare = ws.filter(w => !(B && B.rank && B.rank.get(w) <= 12000)).sort((a, b) => ((B && B.rank && B.rank.get(b)) || 1e9) - ((B && B.rank && B.rank.get(a)) || 1e9));
    for (const w of rare.slice(0, 6)) {
      if (out.length >= max) break;
      const e = await lookup(w); if (e && e.defs[0]) out.push(`${w}${e.lemma !== w ? ' (' + e.lemma + ')' : ''} – ${e.defs[0].slice(0, 120)}`);
    }
    return out;
  }
  window.DziobSlowa = { lookup, format, explain, _shard: shard };
})();

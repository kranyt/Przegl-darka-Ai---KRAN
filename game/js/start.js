// Pewny start grafiki: ponawianie, tryb awaryjny i powrot po utracie kontekstu WebGL
import { G } from './util.js'; import { HD } from './hd.js';
const $ = i => document.getElementById(i), wait = t => new Promise(r => setTimeout(r, t)), APK = location.hostname === 'gra.mangocoast.invalid', ORD = ['niska', 'srednia', 'wysoka', 'ultra'];
const safe = () => new URLSearchParams(location.search).has('safe');
/** w aplikacji tylko nowy proces zdejmuje blokade grafiki; w przegladarce wystarcza przeladowanie */
const restart = () => { if (APK) location.href = 'https://gra.mangocoast.invalid/__restart'; else location.reload(); };
export const Start = {
  /** po restarcie awaryjnym: bez hiperrealizmu i na nizszej jakosci */
  init(qn) { if (!safe()) return qn; HD.off(); return this.lower(qn); },
  lower(qn) { const q = ORD[Math.max(0, ORD.indexOf(qn) - 1)]; try { localStorage.setItem('mc-q', q); } catch { } return q; },
  /** kontekst WebGL 2 z kilku prob; za kazdym razem swieze plotno, bo stare moze pamietac odmowe */
  async context() {
    let why = ''; const T = [0, 400, 1200, 2500, 4000, 6000, 8000];
    for (let i = 0; i < T.length; i++) {
      if (i) { $('lt').textContent = 'Uruchamiam grafikę, próba ' + (i + 1); await wait(T[i]); if (G.hd) { HD.off(); return 'bez-hd'; } const o = $('c'), n = o.cloneNode(false); o.replaceWith(n); }
      const c = $('c'); c.addEventListener('webglcontextcreationerror', e => { why = e.statusMessage || why; }, { once: true });
      const base = { alpha: true, depth: false, stencil: false, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false }, gl = c.getContext('webgl2', i % 2 ? base : { ...base, powerPreference: 'high-performance' });
      if (gl && !gl.isContextLost()) return { canvas: c, gl };
      if (APK && i === 2 && !safe()) { restart(); await wait(4000); }
    }
    return { why };
  },
  explain(why) {
    const old = !window.WebGL2RenderingContext; this.fail(old ? 'Ta przeglądarka jest za stara na tę grę. Zaktualizuj Chrome i Android System WebView w Sklepie Play.' : `Telefon chwilowo zablokował grafikę 3D. Zamknij ${APK ? 'grę' : 'przeglądarkę'} na liście ostatnich aplikacji i otwórz ponownie.`, why);
  },
  fail(m, why) { $('load').hidden = false; $('start').hidden = true; $('lt').textContent = m; if (why) { const s = document.createElement('small'); s.textContent = String(why).slice(0, 160); $('lt').append(document.createElement('br'), s); } let b = $('again'); if (!b) { b = document.createElement('button'); b.id = 'again'; b.textContent = 'Spróbuj ponownie'; b.onclick = () => { HD.off(); restart(); }; $('load').append(b); } },
  /** utrata kontekstu w trakcie gry: zapis, lzejsze ustawienia i nowy start */
  watch(canvas, save) {
    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault(); if (G.dead) return; G.dead = 1; try { if (!G.menu) save(); } catch { } const bg = document.hidden;
      if (!bg) { if (G.hd) HD.off(); else this.lower(G.qn); }
      const go = async () => { $('hud').hidden = true; $('start').hidden = true; $('load').hidden = false; $('lt').textContent = bg ? 'Wznawiam grę' : 'Zabrakło pamięci grafiki. Uruchamiam grę na lżejszych ustawieniach'; await wait(1200); bg ? location.reload() : restart(); };
      if (bg) document.addEventListener('visibilitychange', function f() { if (!document.hidden) { document.removeEventListener('visibilitychange', f); go(); } }); else go();
    });
  }
};

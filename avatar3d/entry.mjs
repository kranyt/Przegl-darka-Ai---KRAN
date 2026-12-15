/* DziobSi – realistyczny człowiek 3D w rozmowie: rusza ustami pod polskie głoski, mruga, gestykuluje,
   patrzy w oczy, oddycha. Silnik: TalkingHead (MIT) + three.js (MIT). Postać: MakeHuman/MPFB (CC0).
   Budowanie: npm run avatar3d  →  vendor/talkinghead/avatar3d.js */
import { TalkingHead } from '../vendor/talkinghead/src/talkinghead.mjs';

// polskie litery → kształty ust (wizemy Oculus); najpierw dwuznaki
const DI = [['dż', 'CH'], ['dź', 'CH'], ['dz', 'SS'], ['cz', 'CH'], ['sz', 'CH'], ['rz', 'CH'], ['ch', 'kk'], ['ci', 'CH'], ['si', 'CH'], ['zi', 'CH'], ['ni', 'nn']];
const ONE = {
  a: 'aa', ą: 'O', e: 'E', ę: 'E', i: 'I', y: 'I', o: 'O', ó: 'U', u: 'U',
  b: 'PP', p: 'PP', m: 'PP', f: 'FF', w: 'FF', t: 'DD', d: 'DD', n: 'nn', ń: 'nn', l: 'nn', ł: 'U',
  r: 'RR', s: 'SS', z: 'SS', c: 'SS', ś: 'CH', ź: 'CH', ż: 'CH', ć: 'CH', k: 'kk', g: 'kk', h: 'kk', j: 'I', x: 'kk', v: 'FF', q: 'kk',
};
const DUR = { aa: 1.0, E: 0.9, I: 0.85, O: 1.0, U: 0.95, PP: 1.1, FF: 1.0, DD: 0.9, nn: 0.85, RR: 0.8, SS: 1.2, CH: 1.2, kk: 1.1 };

function plan(text, totalMs) {
  const words = text.toLowerCase().replace(/[^\p{L}\s,.!?-]/gu, ' ').split(/\s+/).filter(Boolean);
  const units = []; // [viseme, waga] + przerwy
  const wStart = [];
  for (const w of words) {
    wStart.push(units.length);
    let i = 0;
    while (i < w.length) {
      const d = DI.find(([k]) => w.startsWith(k, i));
      if (d) { units.push([d[1], DUR[d[1]]]); i += d[0].length; continue; }
      const v = ONE[w[i]];
      if (v) { const last = units[units.length - 1]; if (last && last[0] === v) last[1] += 0.6; else units.push([v, DUR[v]]); }
      else if (/[,.!?]/.test(w[i])) units.push([null, 3]);
      i++;
    }
    units.push([null, 0.8]); // odstęp między słowami
  }
  const sum = units.reduce((a, u) => a + u[1], 0) || 1, k = totalMs / sum;
  const o = { words: [], wtimes: [], wdurations: [], visemes: [], vtimes: [], vdurations: [] };
  let t = 0; const times = units.map(u => { const s = t; t += u[1] * k; return s; });
  units.forEach((u, i) => { if (u[0]) { o.visemes.push(u[0]); o.vtimes.push(times[i]); o.vdurations.push(u[1] * k); } });
  words.forEach((w, i) => {
    const a = wStart[i], b = i + 1 < wStart.length ? wStart[i + 1] : units.length;
    o.words.push(w); o.wtimes.push(times[a]); o.wdurations.push((times[b - 1] || times[a]) - times[a] + units[b - 1][1] * k);
  });
  return o;
}

let head = null, loading = null, host = null, speakTimer = null;
const GESTURES = ['handup', 'index', 'side', 'shrug', 'ok', 'thumbup'];

async function mount(el, url) {
  if (head && host === el) return head;
  if (loading) return loading;
  host = el;
  loading = (async () => {
    head = new TalkingHead(el, {
      ttsEndpoint: '', lipsyncModules: [], lipsyncLang: 'fi', cameraView: 'upper', cameraRotateEnable: false, cameraPanEnable: false, cameraZoomEnable: false,
      avatarMood: 'happy', modelFPS: 30, modelPixelRatio: Math.min(2, window.devicePixelRatio || 1), lightAmbientIntensity: 2, lightDirectIntensity: 25,
    });
    await head.showAvatar({ url, body: 'F', avatarMood: 'happy', lipsyncLang: 'fi' });
    head.setView('upper', { cameraDistance: 0.8, cameraY: 0.1 });
    return head;
  })();
  try { return await loading; } finally { loading = null; }
}

// mówi: usta pod głoski przez ok. totalMs (czas mowy z syntezy w telefonie), co chwilę gest rąk
function speak(text, totalMs) {
  if (!head) return;
  stop();
  const ms = Math.max(600, totalMs || text.length * 70);
  const o = plan(text, ms);
  const ctx = head.audioCtx, buf = ctx.createBuffer(1, Math.max(1, Math.round(ctx.sampleRate * ms / 1000)), ctx.sampleRate);
  head.speakAudio({ audio: buf, ...o }, { isRaw: true });
  let n = 0;
  const g = () => { if (n++ > 0 || Math.random() < 0.7) head.playGesture(GESTURES[(Math.random() * GESTURES.length) | 0], 1.6 + Math.random(), Math.random() < 0.5, 700); };
  g(); speakTimer = setInterval(g, 2600);
  setTimeout(() => clearInterval(speakTimer), ms);
}
function stop() { if (!head) return; clearInterval(speakTimer); try { head.stopSpeaking(); head.stopGesture(500); } catch (e) { /* nic */ } }
function state(s) {
  if (!head) return;
  if (s === 'listen') { stop(); head.setMood('neutral'); head.makeEyeContact(8000); }
  else if (s === 'think') { stop(); head.setMood('neutral'); head.lookAt(window.innerWidth * 0.7, 0, 2500); head.playGesture('index', 2.5, true, 800); }
  else head.setMood('happy');
}
function pause(on) { if (!head) return; if (on) head.stop(); else head.start(); }

function view(v, o) { if (head) head.setView(v, o || {}); }
window.DziobAvatar3D = { mount, speak, stop, state, pause, plan, view };

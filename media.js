/* DziobSi – zdjęcia i filmy w czacie + głos (rozmowa na żywo, 3 głosy). Wszystko w telefonie. */
(function () {
  'use strict';

  /* ---------- zdjęcia i filmy: miniatura + opis z analizy obrazu ---------- */
  const COLORS = [
    ['czarny', 20, 20, 20], ['biały', 240, 240, 240], ['szary', 128, 128, 128], ['czerwony', 210, 40, 40],
    ['pomarańczowy', 240, 140, 30], ['żółty', 240, 220, 50], ['zielony', 60, 170, 70], ['ciemnozielony', 30, 90, 40],
    ['niebieski', 50, 100, 220], ['błękitny', 120, 190, 240], ['granatowy', 25, 35, 100], ['fioletowy', 140, 70, 190],
    ['różowy', 240, 140, 190], ['brązowy', 120, 75, 40], ['beżowy', 215, 195, 160], ['turkusowy', 40, 190, 190],
  ];
  const nearest = (r, g, b) => {
    let best = null, bd = 1e9;
    for (const c of COLORS) { const d = (r - c[1]) ** 2 + (g - c[2]) ** 2 + (b - c[3]) ** 2; if (d < bd) { bd = d; best = c[0]; } }
    return best;
  };

  function analyze(canvas) {
    const s = 48, c = document.createElement('canvas'); c.width = s; c.height = s;
    const x = c.getContext('2d'); x.drawImage(canvas, 0, 0, s, s);
    const px = x.getImageData(0, 0, s, s).data, count = {};
    let light = 0, sat = 0, skin = 0, sky = 0, green = 0;
    for (let i = 0; i < px.length; i += 4) {
      const r = px[i], g = px[i + 1], b = px[i + 2], y = (i / 4 / s) | 0;
      const n = nearest(r, g, b); count[n] = (count[n] || 0) + 1;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      light += (r + g + b) / 3; sat += mx ? (mx - mn) / mx : 0;
      if (r > 95 && g > 40 && b > 20 && r > g && r > b && r - mn > 15 && Math.abs(r - g) > 15) skin++;
      if (y < s / 3 && b > r && b > 120) sky++;
      if (g > r && g > b && g > 80) green++;
    }
    const n = s * s, top = Object.entries(count).sort((a, b) => b[1] - a[1]).filter(e => e[1] / n > 0.08).slice(0, 3).map(e => e[0]);
    light /= n; sat /= n;
    const hints = [];
    if (sky / (n / 3) > 0.45) hints.push('u góry chyba niebo');
    if (green / n > 0.35) hints.push('dużo zieleni (może przyroda)');
    if (skin / n > 0.12) hints.push('możliwe, że jest na nim człowiek');
    return {
      colors: top.length ? top : [nearest(...[0, 1, 2].map(k => { let t = 0; for (let i = k; i < px.length; i += 4) t += px[i]; return t / n; }))],
      light: light < 70 ? 'ciemne' : light > 185 ? 'bardzo jasne' : light > 130 ? 'jasne' : 'średnio jasne',
      vivid: sat > 0.45 ? 'kolorowe, żywe barwy' : sat < 0.15 ? 'prawie bez kolorów' : 'stonowane barwy',
      hints,
    };
  }

  function thumb(src, w, h, max = 360) {
    const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    return c;
  }

  const fmtDur = s => s >= 60 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${Math.round(s)} s`;

  function describe(a) {
    const kind = a.kind === 'video' ? `film (${fmtDur(a.duration)})` : 'zdjęcie';
    const orient = a.w > a.h * 1.15 ? 'poziome' : a.h > a.w * 1.15 ? 'pionowe' : 'kwadratowe';
    return `${kind} ${a.w}×${a.h}, ${orient}, ${a.info.light}, ${a.info.vivid}; przeważające kolory: ${a.info.colors.join(', ')}` + (a.info.hints.length ? '; ' + a.info.hints.join(', ') : '');
  }

  async function load(file) {
    const url = URL.createObjectURL(file);
    if (file.type.startsWith('video/')) {
      const v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
      await new Promise((ok, bad) => { v.onloadeddata = ok; v.onerror = () => bad(new Error('Nie umiem otworzyć tego filmu')); setTimeout(() => bad(new Error('Film wczytuje się za długo')), 15000); });
      const dur = isFinite(v.duration) ? v.duration : 0;
      await new Promise(ok => { v.onseeked = ok; v.currentTime = Math.min(dur * 0.3, 3) || 0.1; setTimeout(ok, 3000); });
      const t = thumb(v, v.videoWidth, v.videoHeight);
      const a = { kind: 'video', url, w: v.videoWidth, h: v.videoHeight, duration: dur, thumb: t.toDataURL('image/jpeg', 0.7), info: analyze(t), name: file.name };
      a.desc = describe(a); return a;
    }
    const img = new Image();
    img.src = url;
    await new Promise((ok, bad) => { img.onload = ok; img.onerror = () => bad(new Error('Nie umiem otworzyć tego zdjęcia')); });
    const t = thumb(img, img.naturalWidth, img.naturalHeight);
    const a = { kind: 'image', url, w: img.naturalWidth, h: img.naturalHeight, thumb: t.toDataURL('image/jpeg', 0.75), info: analyze(t), name: file.name };
    a.desc = describe(a); return a;
  }

  // odpowiedź bez Mózgu AI (#KashI albo brak modelu)
  function quickReply(a, text) {
    const what = a.kind === 'video' ? 'Fajny film' : 'Fajne zdjęcie';
    const extra = a.info.hints.length ? ` Wygląda na to, że ${a.info.hints[0]}.` : '';
    return `${what}! 📎 Jest ${a.info.light}, ${a.info.vivid}, najwięcej tu koloru: ${a.info.colors.join(', ')}.${extra}` +
      (a.kind === 'video' ? ` Trwa ${fmtDur(a.duration)}.` : '') + (text ? ' Co chcesz o nim wiedzieć?' : ' Opowiesz mi, co na nim jest?');
  }

  /* ---------- głos ---------- */
  const cap = window.Capacitor;
  const native = !!(cap && cap.isNativePlatform && cap.isNativePlatform() && cap.nativePromise);
  const call = (plugin, method, opts) => cap.nativePromise(plugin, method, opts || {});

  const VOICES = {
    robot: { label: '🤖 Robot', pitch: 0.35, rate: 0.85, want: 'male' },
    human: { label: '🧑 Człowiek', pitch: 1.0, rate: 1.0, want: null },
    anime: { label: '🌸 Anime uwu', pitch: 1.75, rate: 1.08, want: 'female' },
  };
  const FEMALE = /(afb|oda|zfg|female|kobieta|paulina|zosia|ewa|agnieszka|maja|marta|zofia|ola|anna)/i;
  const MALE = /(bmg|jmk|male|mężczyzna|adam|jacek|krzysztof|jan|piotr|marek)/i;

  let voiceList = null;
  async function voices() {
    if (voiceList) return voiceList;
    try {
      if (native) { voiceList = ((await call('TextToSpeech', 'getSupportedVoices')).voices || []).map((v, i) => ({ i, name: v.voiceURI || v.name || '', lang: v.lang || '' })); }
      else if (window.speechSynthesis) {
        let vs = speechSynthesis.getVoices();
        if (!vs.length) { await new Promise(r => { speechSynthesis.onvoiceschanged = r; setTimeout(r, 1500); }); vs = speechSynthesis.getVoices(); }
        voiceList = vs.map((v, i) => ({ i, name: v.name, lang: v.lang, v }));
      } else voiceList = [];
    } catch (e) { voiceList = []; }
    return voiceList;
  }
  async function pickVoice(want) {
    const pl = (await voices()).filter(v => /^pl/i.test(v.lang));
    if (!pl.length || !want) return null;
    const re = want === 'female' ? FEMALE : MALE;
    return pl.find(v => re.test(v.name) && !/network/i.test(v.name)) || pl.find(v => re.test(v.name)) || null;
  }

  // tekst do czytania: bez emotek, kodu, linków i stopki
  function speakable(t) {
    return String(t || '')
      .replace(/```[\s\S]*?```/g, ' Kod jest w czacie. ')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/Jeśli masz jeszcze[^\n]*/g, '')
      .replace(/[*_#>`~|]/g, '')
      .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '')
      .replace(/\s+/g, ' ').trim();
  }
  // akcent anime: miękkie „r” jak „ł” (brzmi jak „w”) i słodkie „uwu~” na końcu zdań
  function uwu(t) {
    let n = 0;
    return t.replace(/r(?!z)/g, 'ł').replace(/R(?!z)/g, 'Ł')
      .replace(/([.!?])(\s|$)/g, (m, p, s) => (++n % 2 ? ` uwu${p}` : p) + s);
  }

  let speaking = false;
  async function speak(text, id) {
    const V = VOICES[id] || VOICES.human;
    let t = speakable(text);
    if (!t) return;
    if (id === 'anime') t = uwu(t);
    if (id === 'robot') t = t.replace(/,/g, '. ');
    const voice = await pickVoice(V.want);
    speaking = true;
    try {
      if (native) {
        await call('TextToSpeech', 'speak', { text: t, lang: 'pl-PL', rate: V.rate, pitch: V.pitch, volume: 1, voice: voice ? voice.i : -1, category: 'playback' });
      } else if (window.speechSynthesis) {
        speechSynthesis.cancel();
        await new Promise(r => {
          const u = new SpeechSynthesisUtterance(t);
          u.lang = 'pl-PL'; u.rate = V.rate; u.pitch = Math.min(2, V.pitch); if (voice && voice.v) u.voice = voice.v;
          u.onend = u.onerror = r; speechSynthesis.speak(u);
          setTimeout(r, 3000 + t.length * 120); // zabezpieczenie: niektóre przeglądarki nie zgłaszają końca
        });
      }
    } finally { speaking = false; }
  }
  async function stopSpeaking() {
    try { if (native) await call('TextToSpeech', 'stop'); else if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { /* nic */ }
    speaking = false;
  }

  const canListen = () => native || !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  let webRec = null;
  async function listen() {
    if (native) {
      const p = await call('SpeechRecognition', 'requestPermissions').catch(() => null);
      if (p && p.speechRecognition && p.speechRecognition !== 'granted') throw new Error('Brak zgody na mikrofon');
      const r = await call('SpeechRecognition', 'start', { language: 'pl-PL', maxResults: 1, partialResults: false, popup: false });
      return ((r && r.matches) || [])[0] || '';
    }
    const R = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!R) throw new Error('Ta przeglądarka nie umie słuchać');
    return new Promise((ok, bad) => {
      const r = webRec = new R(); r.lang = 'pl-PL'; r.interimResults = false; r.maxAlternatives = 1;
      let got = '';
      r.onresult = e => { got = e.results[0][0].transcript; };
      r.onerror = e => (e.error === 'no-speech' || e.error === 'aborted') ? ok('') : bad(new Error(e.error));
      r.onend = () => ok(got);
      r.start();
    });
  }
  async function stopListening() {
    try { if (native) await call('SpeechRecognition', 'stop'); else if (webRec) webRec.abort(); } catch (e) { /* nic */ }
  }

  window.DziobMedia = { load, quickReply, describe, VOICES, speakable, speak, stopSpeaking, listen, stopListening, canListen, isSpeaking: () => speaking };
})();

/* DziobSi – mały pasek reklamy na dole ekranu (APK: AdMob, strona: AdSense). Bez ustawień w ads-config.js – nic nie robi. */
(function () {
  'use strict';
  const C = window.DZIOBSI_ADS || {};
  const setH = px => document.documentElement.style.setProperty('--ad-h', (px || 0) + 'px');
  const native = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());

  async function admob() {
    if (!C.admobBanner) return;
    const AdMob = window.Capacitor.registerPlugin('AdMob');
    try {
      await AdMob.initialize({});
      // zgoda RODO (UE): Google sam pokazuje okienko, jeśli trzeba
      try { const c = await AdMob.requestConsentInfo(); if (c && c.isConsentFormAvailable && c.status === 'REQUIRED') await AdMob.showConsentForm(); } catch (e) { /* brak formularza */ }
      AdMob.addListener('bannerAdSizeChanged', s => setH(s && s.height));
      AdMob.addListener('bannerAdFailedToLoad', () => setH(0));
      await AdMob.showBanner({ adId: C.admobBanner, adSize: 'ADAPTIVE_BANNER', position: 'BOTTOM_CENTER', margin: 0 });
    } catch (e) { console.warn('Reklama AdMob:', e); setH(0); }
  }

  function adsense() {
    if (!C.adsenseClient || !C.adsenseSlot || location.protocol === 'file:') return;
    const bar = document.createElement('div'); bar.id = 'adBar';
    bar.innerHTML = `<ins class="adsbygoogle" style="display:block;width:100%;height:60px" data-ad-client="${C.adsenseClient}" data-ad-slot="${C.adsenseSlot}" data-full-width-responsive="false"></ins>`;
    document.body.appendChild(bar);
    const s = document.createElement('script'); s.async = true; s.crossOrigin = 'anonymous';
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(C.adsenseClient);
    s.onload = () => { try { (window.adsbygoogle = window.adsbygoogle || []).push({}); setH(60); } catch (e) { bar.remove(); } };
    s.onerror = () => { bar.remove(); setH(0); }; // np. bloker reklam
    document.head.appendChild(s);
  }

  // ---------- Adsterra ----------
  const code = (C.adsterraCode || '').trim();
  const AW = +(code.match(/'width'\s*:\s*(\d+)/) || [])[1] || 320;
  const AH = +(code.match(/'height'\s*:\s*(\d+)/) || [])[1] || 50;
  // ramka z reklamą; scale > 1 = powiększona
  function frame(scale) {
    const box = document.createElement('div'); box.className = 'ad-box';
    box.style.width = Math.round(AW * scale) + 'px'; box.style.height = Math.round(AH * scale) + 'px';
    const f = document.createElement('iframe');
    f.setAttribute('scrolling', 'no'); f.title = 'Reklama';
    f.style.cssText = `border:0;width:${AW}px;height:${AH}px;display:block;transform:scale(${scale});transform-origin:0 0`;
    f.srcdoc = '<!doctype html><html><body style="margin:0;overflow:hidden">' + code + '</body></html>';
    box.appendChild(f);
    return box;
  }

  function adsterra() {
    if (!code) return false;
    if (AH <= 100) { // niski pasek – na dole ekranu
      const bar = document.createElement('div'); bar.id = 'adBar'; bar.style.height = (AH + 10) + 'px'; bar.style.paddingTop = '5px';
      bar.appendChild(frame(1)); document.body.appendChild(bar); setH(AH + 10);
      return true;
    }
    // komputer: dwie duże reklamy po bokach czatu; telefon: jedna w oknie „Czaty” (nie zasłania rozmowy)
    let sides = [], inChats = null, lastScale = 0;
    const place = () => {
      const space = (innerWidth - 760) / 2 - 24;
      if (!native && space >= AW) {
        const scale = Math.max(1, Math.min(2.2, space / AW, (innerHeight - 140) / AH));
        if (Math.abs(scale - lastScale) > 0.05 || !sides.length) {
          sides.forEach(x => x.remove()); lastScale = scale;
          sides = ['left', 'right'].map(side => { const d = document.createElement('div'); d.className = 'ad-side ad-' + side; d.appendChild(frame(scale)); document.body.appendChild(d); return d; });
        }
        if (inChats) { inChats.remove(); inChats = null; }
      } else {
        sides.forEach(x => x.remove()); sides = []; lastScale = 0;
        const list = document.getElementById('chatsList');
        if (list && !inChats) { inChats = document.createElement('div'); inChats.className = 'ad-chats'; inChats.appendChild(frame(1)); list.after(inChats); }
      }
    };
    place();
    let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(place, 300); });
    return true;
  }

  // ---------- reklamy pełnoekranowe ----------
  // co 10 wiadomości: 5 s + 3 s · wiadomość > 220 znaków: 5 s + 5 s · > 500 słów: 30 s + 15 s
  // co 4. wiadomość w rozmowie głosowej: 3 s · wejście do Słownika: 10 s + 10 s
  const KEY = 'dziobsi-ad-count', KEY_LIVE = 'dziobsi-ad-live';
  let showing = false;
  const queue = [];
  function fullscreen(times, done) {
    if (!code) { if (done) done(); return; }
    if (showing) { queue.push([times, done]); return; }
    showing = true;
    const ov = document.createElement('div'); ov.className = 'ad-full';
    const top = document.createElement('div'); top.className = 'ad-full-top';
    const slot = document.createElement('div'); slot.className = 'ad-full-slot';
    ov.append(top, slot); document.body.appendChild(ov);
    const scale = () => Math.max(1, Math.min((innerWidth - 32) / AW, (innerHeight - 120) / AH, 3));
    const show = i => {
      if (i >= times.length) { ov.remove(); showing = false; if (done) done(); if (queue.length) fullscreen(...queue.shift()); return; }
      slot.replaceChildren(frame(scale()));
      let left = times[i];
      const upd = () => { top.textContent = times.length > 1 ? `Reklama ${i + 1}/${times.length} · ${left} s` : `Reklama · ${left} s`; };
      upd();
      const iv = setInterval(() => { left--; if (left > 0) upd(); else { clearInterval(iv); show(i + 1); } }, 1000);
    };
    show(0);
  }
  const bump = (key, every) => {
    const n = (+localStorage.getItem(key) || 0) + 1;
    if (n >= every) { localStorage.setItem(key, '0'); return true; }
    localStorage.setItem(key, String(n)); return false;
  };
  window.DziobAds = {
    onSend(text, live) {
      if (!code) return;
      text = text || '';
      const words = (text.match(/\S+/g) || []).length;
      const tenth = bump(KEY, 10);
      let times = null;
      if (words > 500) times = [30, 15];
      else if (text.length > 220) times = [5, 5];
      else if (tenth) times = [5, 3];
      if (live && bump(KEY_LIVE, 4) && !times) times = [3];
      if (times) setTimeout(() => fullscreen(times), 400);
    },
    onDict() { if (code) fullscreen([10, 10]); },
    available: () => !!code,
    // reklama z nagrodą: pokazuje się przez `secs` sekund, potem resolve
    play: secs => new Promise(res => fullscreen([secs], res)),
  };

  if (native) { if (C.admobBanner) admob(); else adsterra(); }
  else if (!adsterra()) adsense();
})();

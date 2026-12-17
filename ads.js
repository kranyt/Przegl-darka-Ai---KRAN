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

  function adsterra() {
    const code = (C.adsterraCode || '').trim();
    if (!code) return false;
    const w = +(code.match(/'width'\s*:\s*(\d+)/) || [])[1] || 320;
    const h = +(code.match(/'height'\s*:\s*(\d+)/) || [])[1] || 50;
    const frame = () => {
      const f = document.createElement('iframe');
      f.setAttribute('scrolling', 'no'); f.title = 'Reklama';
      f.style.cssText = `border:0;width:${w}px;height:${h}px;display:block;margin:0 auto`;
      f.srcdoc = '<!doctype html><html><body style="margin:0;overflow:hidden">' + code + '</body></html>';
      return f;
    };
    if (h <= 100) { // niski pasek – na dole ekranu
      const bar = document.createElement('div'); bar.id = 'adBar'; bar.style.height = (h + 10) + 'px'; bar.style.paddingTop = '5px';
      bar.appendChild(frame()); document.body.appendChild(bar); setH(h + 10);
      return true;
    }
    // wysoki baner – z boku na dużym ekranie, a na telefonie w oknie „Czaty” (nie zasłania rozmowy)
    const side = document.createElement('div'); side.id = 'adSide'; side.style.width = w + 'px';
    const close = document.createElement('button'); close.className = 'ad-x'; close.textContent = '×'; close.title = 'Zamknij reklamę';
    let closed = false;
    close.onclick = () => { closed = true; side.remove(); };
    side.append(close, frame());
    let inChats = null;
    const place = () => {
      if (closed) return;
      if (innerWidth >= 900) { if (side.parentNode !== document.body) document.body.appendChild(side); }
      else {
        const list = document.getElementById('chatsList');
        if (list && side.parentNode !== list.parentNode) { inChats = inChats || document.createElement('div'); inChats.className = 'ad-chats'; inChats.appendChild(side); list.after(inChats); }
      }
    };
    place(); addEventListener('resize', place);
    return true;
  }

  if (native) { if (C.admobBanner) admob(); else adsterra(); }
  else if (!adsterra()) adsense();
})();

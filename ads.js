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
    if (!C.adsterraCode || !C.adsterraCode.trim()) return false;
    const bar = document.createElement('div'); bar.id = 'adBar';
    const f = document.createElement('iframe');
    f.setAttribute('scrolling', 'no'); f.style.cssText = 'border:0;width:320px;height:50px;display:block;margin:5px auto';
    f.srcdoc = '<!doctype html><html><body style="margin:0;overflow:hidden">' + C.adsterraCode + '</body></html>';
    bar.appendChild(f); document.body.appendChild(bar); setH(60);
    return true;
  }

  if (native) { if (C.admobBanner) admob(); else adsterra(); }
  else if (!adsterra()) adsense();
})();

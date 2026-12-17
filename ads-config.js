/* DziobSi – reklamy. Puste pola = brak reklam.
   Identyfikatory reklam NIE są tajne (każda aplikacja z reklamami ma je w sobie).
   - Android (APK): Google AdMob → admobBanner = identyfikator jednostki reklamowej „Baner” (ca-app-pub-…/…)
     (identyfikator APLIKACJI AdMob ca-app-pub-…~… wpisz w android/app/src/main/AndroidManifest.xml)
   - Strona internetowa: Google AdSense → adsenseClient = „ca-pub-…”, adsenseSlot = numer jednostki reklamowej */
window.DZIOBSI_ADS = {
  admobBanner: '',
  adsenseClient: '',
  adsenseSlot: '',
  // Adsterra: wklej cały kod baneru 320x50 z panelu Adsterra (Get code) między ` `
  adsterraCode: ``,
};

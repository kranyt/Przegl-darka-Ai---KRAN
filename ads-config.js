/* DziobSi – reklamy. Puste pola = brak reklam.
   Identyfikatory reklam NIE są tajne (każda aplikacja z reklamami ma je w sobie).
   - Android (APK): Google AdMob → admobBanner = identyfikator jednostki reklamowej „Baner” (ca-app-pub-…/…)
     (identyfikator APLIKACJI AdMob ca-app-pub-…~… wpisz w android/app/src/main/AndroidManifest.xml)
   - Strona internetowa: Google AdSense → adsenseClient = „ca-pub-…”, adsenseSlot = numer jednostki reklamowej */
window.DZIOBSI_ADS = {
  admobBanner: '',
  adsenseClient: '',
  adsenseSlot: '',
  // Adsterra: cały kod baneru z panelu Adsterra (Get code) między ` `
  adsterraCode: `<script>
  atOptions = {
    'key' : 'f5b7145aa6528140469050c691fba8a5',
    'format' : 'iframe',
    'height' : 300,
    'width' : 160,
    'params' : {}
  };
</script>
<script data-cfasync="false" src="https://bellnewyork.org/22/f5b7145aa6528140469050c691fba8a5"></script>`,
};

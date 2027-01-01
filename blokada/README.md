# Blokada aplikacji

Aplikacja na Androida 14+ (robiona pod Pixela 10a). Wybrane aplikacje otwierają się dopiero
po wpisaniu PIN-u (góra ekranu) albo przyłożeniu palca (dół). Po wyjściu z aplikacji można do
niej wrócić bez odblokowywania przez 40 sekund, liczone osobno dla każdej aplikacji.

## Budowanie

W `local.properties` (plik jest poza gitem, bo repozytorium jest publiczne) dopisz:

    sdk.dir=/ścieżka/do/android-sdk
    blokada.pin=<4 cyfry>

Potem `./gradlew testDebugUnitTest assembleDebug`. Plik APK pojawi się w `app/build/outputs/apk/debug`.
PIN trafia do APK zwykłym tekstem, więc nie publikuj tego pliku.

## Pierwsze uruchomienie

1. Zainstaluj APK i otwórz aplikację (PIN lub odcisk).
2. Przejdź trzy kroki na ekranie: dostęp do użycia, wyświetlanie nad innymi aplikacjami, działanie w tle.
   Jeśli telefon odmówi: Informacje o aplikacji → ⋮ → „Zezwól na ustawienia z ograniczeniami” i spróbuj ponownie.
3. Zaznacz aplikacje. Warto dodać też Ustawienia, bo tam można wyłączyć blokadę.

## Działanie w tle

Blokady pilnuje stała usługa z powiadomieniem. Wstaje sama po restarcie telefonu i po aktualizacji.
Po „Wymuś zatrzymanie” trzeba raz otworzyć aplikację, bo Android nie pozwala jej wtedy wystartować.

## Ograniczenia

- Otwarcie aplikacji jest sprawdzane 4 razy na sekundę, więc jej treść może na moment mignąć.
- Panel odcisku palca rysuje Android i nie da się go ostylować ani umieścić pod nim PIN-u.
- Jeśli w telefonie jest włączone odblokowywanie twarzą w aplikacjach, panel może przyjąć też twarz.
- Blokada chroni przed osobą, która wzięła odblokowany telefon do ręki. Tryb awaryjny lub ADB ją omijają.

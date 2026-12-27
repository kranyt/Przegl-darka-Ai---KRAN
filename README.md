# Przegl-darka-Ai---KRAN
Przeglądarka używa Sztucznej Inteligencji Gemini

# Mango Coast – gra na telefon

Oryginalna gra akcji z otwartym światem w słonecznym, fikcyjnym mieście inspirowanym Miami. Działa w przeglądarce telefonu (WebGL 2), bez instalacji. Można ją dodać do ekranu głównego i grać offline.

![Jazda bulwarem](docs/jazda.jpg)
![Łódź w zatoce](docs/lodz.jpg)
![Plaża](docs/plaza.jpg)
![Celowanie](docs/bron.jpg)
![Hiperrealizm](docs/hiperrealizm.jpg)
![Hiperrealizm nocą](docs/hiperrealizm-noc.jpg)
![Auta](docs/auta.jpg)
![Wnętrze baru](docs/wnetrze.jpg)
![Ragdoll](docs/ragdoll.jpg)

## Uruchomienie

```sh
cd game && python3 -m http.server 8080   # potem http://localhost:8080
```

Nie ma etapu budowania. Na GitHub Pages wystarczy udostępnić katalog `game/`. Dopisek `?fps` w adresie pokazuje liczbę klatek, `?q=niska|srednia|wysoka` wymusza jakość.

## Aplikacja na Androida

`android/` to pełnoekranowa powłoka WebView (Android 8+), która działa bez internetu i bez żadnych uprawnień. Budowanie bez Gradle:

```sh
BT=<sdk>/build-tools/35.0.0 PLATFORM=<sdk>/platforms/android-35 android/build.sh   # wynik: android/build/MangoCoast.apk
```

Bez zmiennej `KEYSTORE` plik jest podpisany kluczem testowym. Do Google Play potrzebny jest własny klucz.

## Co jest w grze

- miasto ok. 1,2 × 1 km: plaża i bulwar art déco, zatoka z dwiema groblami, centrum z wieżowcami, port, magazyny z muralami, wille, wyspa i molo
- 152 budynki z prawdziwym wnętrzem (hotele, sklepy, jubilerzy, butiki, bary, lombardy): wchodzi się bez wczytywania, a kasy, sejfy i gabloty da się okraść
- w mieście trwają zawsze 2–4 kradzieże: torebek, aut i napady na sklepy. Złodzieja można zatrzymać i dostać nagrodę
- ragdoll: ciosy, kij, potrącenia, wybuchy i część trafień z broni przewracają postać fizycznie
- tryb Hiperrealizm w ustawieniach: tekstury 1024 px, prawdziwa głębia ścian i okien, odbicia ekranowe, lakier bezbarwny aut, światło odbite, rozmycie ruchu i fotograficzne kolory AgX (dla mocnych urządzeń; po braku pamięci wyłącza się sam)
- 14 misji fabularnych w dwóch aktach (pościgi, śledzenie, eskorta, obrona klubu, walka ze śmigłowcem i na motorówkach), każdą można powtórzyć
- 3 trasy wyścigów, kurierka, kursy taxi, napady na sklepy, 20 ukrytych złotych mango
- 7 rodzajów broni o fikcyjnych modelach: odrzut, rozrzut, przeładowanie, ślady po kulach, granaty i wyrzutnia, koło broni
- dwie postacie do przełączania, 8 modeli pojazdów (także autobus i van) oraz łódź
- żywe miasto: 32–72 auta w ruchu i 100–360 przechodniów naraz, zależnie od jakości. Kierowcy ustępują pierwszeństwa i omijają przeszkody, a ludzie czekają na światłach, siedzą w kawiarniach, rozmawiają w grupkach i opalają się
- 5 poziomów poszukiwań: radiowozy, policjanci, śmigłowiec. Policja szuka w ostatnim znanym miejscu, a zmiana auta poza jej wzrokiem pomaga uciec
- auta z wnętrzem i kierowcą za przezroczystą szybą, ludzie z własnymi rysami twarzy, okularami, czapkami i mundurami
- 1000 animacji z motion capture (893 nagrania): chód, bieg, taniec, gesty, sport, praca. Można je obejrzeć w telefonie, w zakładce „Animacje”
- pełna doba, burze, trzy stacje radiowe z muzyką generowaną na żywo

## Sterowanie

| | Telefon | Klawiatura | Pad |
|---|---|---|---|
| Ruch, kamera | lewa i prawa strona ekranu | WASD i mysz | gałki |
| Auto | ikona auta | F | Y |
| Akcja, misja, sklep | żółty przycisk | E | X |
| Broń, strzał | ikony | Q, Tab lub 1–8, lewy przycisk | LB, RT |
| Celowanie, przeładowanie | ikony | prawy przycisk, R | LT, B |
| Skok, drift | ikona, Drift | Spacja | A, RB |

## Jak to powstało

| Katalog | Zawartość |
|---|---|
| `tools/blender/` | skrypty Blendera (`bpy`): postacie, auta, broń, rekwizyty, palmy i ich impostory, ikona |
| `tools/mocap.py` | przenosi nagrania CMU na szkielet gry, wycina 1000 rozłącznych fragmentów i pakuje je do 4 MB |
| `tools/textures.py` | 24 materiały PBR miasta liczone z map wysokości |
| `game/js/` | silnik i logika gry (three.js) |
| `game/tests/` | testy rozgrywki i misji: `node game/tests/run.cjs game/tests/missions.cjs` (wymaga Playwright) |

Unreal Engine nie jest użyty.

Optymalizacja: całe miasto to jeden materiał z tablicą tekstur, auta i rekwizyty są rysowane instancjami, palmy mają LOD i impostory, dalszy tłum odtwarza animacje wypalone w teksturze, cienie całego miasta to jedna rzadko odświeżana mapa, wnętrza za szybami liczy shader, światło setek latarni i neonów siedzi w jednej teksturze, a rozdzielczość sama dopasowuje się do płynności.

## Licencje

- three.js: MIT. Kroje Big Shoulders Display i Barlow Condensed: SIL OFL 1.1.
- Postacie: na bazie siatki, skór, ubrań i włosów MakeHuman. Projekt udostępnia te zasoby na CC0; użyta paczka npm `makehuman-data` pochodzi z 2017 r., sprzed tej zmiany, i ma jeszcze w metadanych AGPL3.
- Ruch: CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, finansowanie NSF EIA-0196217), konwersja BVH: B. Hahne. Baza pozwala używać danych także w produktach komercyjnych, ale nie sprzedawać samych danych.
- Reszta (pojazdy, miasto, tekstury, dźwięk, muzyka, fabuła) powstała dla tej gry.

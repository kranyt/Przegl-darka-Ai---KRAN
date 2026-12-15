# 🐦 DziobSi – Dziob Inteligence

Aplikacja AI na telefon (PWA + APK) ze słownikiem **5 000 000 słów**.

## Wersja
Aktualna wersja: **3.12.0** (widoczna w aplikacji: ekran startowy i Ustawienia → Wersja aplikacji).

## Co potrafi
- **Modele DziobSi** (`-vN` = build **danego modelu**: ile razy zmieniał się jego kod – liczy `npm run model-builds` do `model-builds.js`; wszystkie działają w aplikacji, bez cudzego AI):
  - czat (wybór u góry czatu i w Ustawieniach): `#KashI-v10` – najszybszy i najprostszy, gotowe odpowiedzi;
    `#Doks/P-v23` – Mózg AI pisze każdą odpowiedź sam, bez Wikipedii; `#EsSi+-v28` – najlepszy: Mózg AI +
    doinformowanie się w Wikipedii + pamięć i wszystko inne,
  - DziobSi Photo Generator (zakładka Obraz): `+Dlik/P-v5` – rysunek, bez internetu; `+Tloku/P-v5` – realistyczny;
    `+Biok/P-v13` – najlepszy, składa obraz z kilku prawdziwych zdjęć z internetu,
  - Code: `@DCodeBsi/C-v3`.
- **Historia czatów** – przycisk 🕘 u góry: lista zapisanych rozmów (do 60), otwieranie i usuwanie; ✏️ zaczyna nowy czat.
- **Bez gotowych odpowiedzi – DziobSi najpierw się doinformowuje** (`wiki.js` + `llm.js`) – przy pytaniach o świat
  DziobSi sprawdza temat w polskiej Wikipedii, a znalezione fakty dostaje Mózg AI, który pisze odpowiedź
  własnymi słowami (gdy przepisze tekst słowo w słowo – pisze jeszcze raz). Pod odpowiedzią jest link, gdzie sprawdzał.
  Wikipedia to encyklopedia, nie AI. Także „lubisz mnie?” i pytania o pamięć pisze model (pamięć dostaje w instrukcji).
  Bez pobranego Mózgu AI pokazywane są tylko znalezione informacje z linkiem.
- **Kilka zdjęć z internetu w jednym obrazie** – każdy egzemplarz obiektu (np. „dwa psy”) to inne zdjęcie,
  a drzewa i kwiaty z opisu też są wycinane z osobnych zdjęć.
- **Przekleństwa** – DziobSi odpowiada normalnie, tak jakby nic się nie stało (wulgarne słowa są pomijane).
- **Płynna animacja odpowiedzi** – cała odpowiedź pojawia się naraz z miękkim wjazdem, a nie litera po literze.
- **Obraz realistyczny ze zdjęć** (`netphoto.js`, Obraz → „🌐 Realistyczny ze zdjęć z internetu”) – DziobSi składa
  własny obraz: tło z prawdziwego zdjęcia + wycięte obiekty z opisu (PNG z przezroczystym tłem), postawione na
  ziemi, z cieniem i kolorami dopasowanymi do tła. Gdy nie ma pasującego wyciętego zdjęcia, DziobSi rysuje obiekt sam
  (z przezroczystym tłem) i wkleja go w zdjęcie. Źródło – wyszukiwarka
  zdjęć Wikimedia Commons (darmowa, bez klucza; to nie jest AI). Polskie słowa tłumaczone na angielski,
  zdjęcie przerabiane na kropki w wybranym rozmiarze, z podpisem: autor, licencja, link. Bez internetu –
  obraz rysowany lokalnie.
- **Szybsze odpowiedzi Mózgu AI** – krótsze odpowiedzi (1–2 zdania), bez ponownego generowania.
- **Tłumacz opisu na grę** (`gamegen.js`, model `@DCodeBsi/C`, zakładka Code albo w czacie „zrób grę …”) – nie wybiera
  gotowej gry z listy, tylko tłumaczy opis na zasady i składa z nich grę: gracz i sposób ruchu (palcem po ekranie, na dole
  ekranu, bieg ze skokami, machanie skrzydłami, droga, labirynt, stukanie), rzeczy do zbierania / unikania / strzelania /
  przeskakiwania, cel do dojścia, zachowania („psy gonią”, „monety spadają”, „myszy uciekają”), efekty („serca dają życie”,
  „gwiazdka daje tarczę”, „diament daje 5 punktów”), boss, obrona („broni zamku”), „nie upuść”, punkty, czas, poziomy,
  życia, tempo i świat. Nieznane słowa (własne stworki, np. „glumpy zbiera blorby”) dostają autorski wygląd z nazwą.
  W kodzie gry jest czytelny `CFG` z zasadami. Test: `tests/game-test.js` (17 różnych opisów → 17 działających gier).
- **Obraz z kropek** (`paint.js`, zakładka Obraz, albo w czacie „narysuj …”) – opis zamieniany na scenę
  (np. kot, pies, ptak, dom, drzewa, góry, morze, łódka, pustynia, zima, miasto, noc, zachód słońca,
  kosmos, planeta, rakieta, ryby, tęcza, kwiaty, serce, samochód, bałwan + kolory) i rysowany kropka po kropce
  (1 kropka = 1 piksel), bez internetu i bez API. Rozmiar: 64×64, 1024×1024 albo własny (do 2048×2048).
  Widać postęp (ile kropek i ile procent); obraz powstaje w najwyżej 15 sekund. Zapis do PNG.
  Po rozmiarze pytanie „Jak realistyczny?”: Rysunek (płaskie kolory, kontury), Realistyczny (światło, cienie,
  mgiełka, ziarno, winieta) albo Własny (suwak). Rozumie liczebniki („trzy koty”), a także człowieka, zamek,
  deszcz, burzę, wulkan, motyle, balon, gwiazdę, rzekę; czego nie umie – mówi wprost.
- **Czat nie blokuje się**: w dymku licznik czasu („Mózg AI się przygotowuje… 12 s”), przycisk ■ przerywa
  czekanie i odpowiada od razu; po 2,5 min bez odpowiedzi czat sam się odblokowuje.
- **Mózg AI startuje sam** po otwarciu aplikacji (jeśli jest pobrany); wersja **Lekka** (~783 MB)
  dla telefonów, którym brakuje pamięci.
- **Pamięć** (`memory.js`) – DziobSi zapamiętuje fakty o użytkowniku (imię, wiek, miasto, co lubi
  i czego nie, zwierzęta, rodzeństwo, „zapamiętaj…”), także po zamknięciu aplikacji. Mózg AI dostaje
  je w instrukcji, a rozmowa (ostatnie wymiany) też jest zapamiętywana. „Co o mnie wiesz?” wypisuje
  pamięć, „zapomnij wszystko” ją czyści; podgląd i usuwanie w Ustawieniach → Pamięć.
- **Rozmowa zamiast „znam to słowo”** – DziobSi nie komentuje słów, tylko rozmawia. Słownik działa w tle
  (poprawianie literówek) i w zakładce Słownik. Dopóki Mózg AI nie jest pobrany, w czacie widać baner
  „Włącz pełny Mózg AI”, a pod odpowiedziami znacznik „⚡ Tryb podstawowy” / „🧠 Mózg AI”.
- **Mózg AI w telefonie** (`llm.js`) – polski model językowy **Bielik 1.5B** (SpeakLeash, Q4_K_M ~973 MB)
  uruchamiany lokalnie przez [wllama](https://github.com/ngxson/wllama) (llama.cpp w WebAssembly).
  Czyta wiadomość i sam układa odpowiedź; gdy użytkownik nie pyta – po prostu rozmawia.
  Pobiera się raz (Ustawienia → Mózg AI), potem działa bez internetu. Słownik 5 000 000 słów
  podpowiada modelowi poprawki literówek użytkownika i poprawia pisownię odpowiedzi modelu. Bez pobranego modelu działa mózg na regułach.
- Każda odpowiedź kończy się: *„Jeśli masz jeszcze jakieś zapytanie, pytaj – jestem otwarty na wszystko! 🐦”*
- **Wygląd** – ciepły, spokojny styl (kremowy / grafitowy, szeryfowa czcionka odpowiedzi)
  z efektem **Liquid Glass** (szklane, rozmyte panele i pływający pasek zakładek);
  motyw jasny, ciemny lub automatyczny.
- **Krótkie odpowiedzi** – DziobSi odpowiada zwięźle.
- **Rozmowa** (`talk.js`) – odpowiada na pytania o siebie („lubisz mnie?” → „Tak, bardzo cię lubię! 💛”),
  pytania tak/nie z odmianą czasownika (lubisz → lubię, możesz → mogę), uczucia, ulubione rzeczy,
  stolice, ciekawostki, krótkie definicje; zapamiętuje imię użytkownika.
- **DziobSi Code** – opisz, co zbudować („gra”, „kalkulator”, „lista zadań”, „zegar”, „strona”…),
  a DziobSi wstawi kod do edytora z podglądem na żywo. W czacie: „napisz pętlę w python”,
  „zrób grę” – kod z przyciskami *Kopiuj* i *Otwórz w Code*.
- **Samodzielne AI** – odpowiada wyłącznie własny „mózg” DziobSi, bez internetu
  i bez wspomagania innymi AI.
- **Analiza słów** – każde słowo, nawet spoza słownika, DziobSi krótko rozbiera:
  część mowy, przedrostki, złożenia, podobne słowa, możliwa literówka.
- **Wulgaryzmy** – DziobSi pomija niecenzuralne słowa i odpowiada na resztę wiadomości normalnie
  (wykrywa też zapisy typu `k.u.r.w.a`, `chuuuj`, `kórwa`); słownik jest z nich oczyszczony.
- **5 000 000 słów** (`data/slownik.bin`, ~22 MB) – polskie słowa ze wszystkimi odmianami
  i angielskie; zapisane posortowane, z kodowaniem przedrostkowym w blokach po 32 słowa
  (`bigdict.js`): w pamięci zostają spakowane, a sprawdzenie słowa to wyszukiwanie binarne
  i rozpakowanie jednego bloku (ułamek milisekundy).
- **500 000 najczęstszych słów** (`data/slowa.txt`) – ranking popularności, rymy, losowanie:
  sprawdzanie pisowni i podpowiedzi poprawek, rymy, słowa na / kończące się na…,
  losowe słowa.
- **Słownik** – wyszukiwarka po 5 000 000 słowach (także wzorce `kot*`, `k?t`); najpierw popularne.
- Kalkulator, godzina, data.
- Działa **offline** i instaluje się na ekranie głównym telefonu (Android i iPhone).

## Wspólny serwer DziobSi (VPS właściciela) – szybkie odpowiedzi dla wszystkich
Jeden serwer obsługuje wszystkich użytkowników aplikacji – użytkownik nic nie ustawia (w Ustawieniach widzi tylko stan
i przełącznik). Skrypt `scripts/vps/install.sh` stawia na VPS-ie (Ubuntu 24.04 LTS+):
- **llama.cpp** (`llama-server`, kompilowany pod procesor serwera) z modelem **Bielik 4.5B v3** (przy 6 GB RAM i więcej;
  mniejsze serwery: Bielik 1.5B; wybór: `MODEL=duzy|standard|lekki`),
- **kredyty** (`scripts/vps/credits.py`, jak limity w Claude): każdy telefon ma pulę (domyślnie 2000), która odnawia się
  co 5 h od pierwszego pytania; odpowiedź kosztuje tokeny odpowiedzi + 10 za pytanie. W aplikacji: plakietka ⚡ u góry
  czatu, koszt pod odpowiedzią i stan w Ustawieniach. Po wyczerpaniu odpowiada Mózg AI w telefonie albo tryb podstawowy.
  Zmiana: `CREDITS_LIMIT=… CREDITS_WINDOW_H=…` przy instalacji,
- ustawienia na szybkość i mało RAM-u: kilka rozmów naraz (dobór do liczby rdzeni), kontekst 2048 na rozmowę,
  pamięć rozmowy q8_0, flash attention, małe bufory, ponowne użycie przeliczonej instrukcji, limit długości odpowiedzi,
- **nginx** jako jedyne wejście z internetu: tylko czat, limity na adres IP (30 odpowiedzi/min, 4 naraz), CORS,
  bez zapisywania rozmów; **HTTPS** od Let's Encrypt (dla adresu `vps-….vps.ovh.net` albo własnej domeny).

Na serwerze, jako root:
```
curl -fsSL https://raw.githubusercontent.com/kranyt/Przegl-darka-Ai---KRAN/ccr-b750805c-pi5q7j/scripts/vps/install.sh | sudo bash
```
Adres i klucz ze skryptu wpisuje się raz do `server-config.js` (i wydaje nową wersję aplikacji). Klucz jest wbudowany
w aplikację, więc nie jest tajny – przed nadużyciem chronią limity w nginx. Gdy serwer nie działa, odpowiada Mózg AI
w telefonie albo tryb podstawowy. Test (instalacja skryptem + aplikacja + czasy + RAM + kilka osób naraz):
`.github/workflows/vps-test.yml`.

## APK (Android)
Workflow `.github/workflows/apk.yml` buduje **DziobSi.apk** przy każdym pushu
(projekt Capacitor w `android/`). Plik pobierzesz z zakładki **Releases**
(albo z artefaktów w zakładce Actions). Na telefonie: pobierz → otwórz → zainstaluj
(zezwól na instalację z nieznanych źródeł).

Lokalnie (z Android SDK): `npm ci && npm run build && npx cap sync android && cd android && ./gradlew assembleDebug`.

## Wersja przeglądarkowa (PWA)
1. Włącz GitHub Pages: *Settings → Pages → Source: GitHub Actions*.
   Workflow `.github/workflows/pages.yml` opublikuje aplikację.
2. Otwórz adres strony na telefonie
   (np. `https://<twoj-login>.github.io/<nazwa-repo>/`).
3. Android/Chrome: „Zainstaluj aplikację”. iPhone/Safari: Udostępnij → „Do ekranu początkowego”.

## Uruchomienie lokalnie
```
python3 -m http.server 8000
```
i otwórz http://localhost:8000

## Źródła słów (5 000 000)
| Źródło | Słów | Licencja |
|---|---:|---|
| [SJP.pl – słownik do gier](https://sjp.pl/sl/growy/) (przez [kamilmielnik/scrabble-dictionaries](https://github.com/kamilmielnik/scrabble-dictionaries)) – polski z odmianami | 3 219 043 | GPL 2 / LGPL 2.1 / CC BY 4.0 / MPL 1.1 / Apache 2.0 |
| [FrequencyWords](https://github.com/hermitdave/FrequencyWords) (OpenSubtitles) – polski 2018 + 2016 | 826 286 | CC BY-SA 4.0 |
| [dwyl/english-words](https://github.com/dwyl/english-words) – angielski | 312 919 | Unlicense |
| FrequencyWords – angielski | 641 752 | CC BY-SA 4.0 |

Wulgaryzmy (polskie i angielskie) są usunięte. Słowa z list częstości pochodzą z napisów
filmowych – są tam też imiona, nazwy i rzadkie formy potoczne.
Skrypt budujący: kolejność SJP → polskie listy częstości → angielski słownik → angielska lista częstości, aż do 5 000 000.

#!/usr/bin/env python3
"""3000 różnych pytań do pomiaru i strojenia szybkości odpowiedzi DziobSi (tests/pytania-3000.txt)."""
import random
random.seed(3000)
ANIM = ['kot','pies','koń','słoń','delfin','rekin','orzeł','pingwin','żyrafa','lew','tygrys','wilk','lis','sowa','pszczoła','mrówka','żaba','wąż','krokodyl','wieloryb','papuga','chomik','królik','jeż','bóbr','żubr','bocian','foka','panda','koala']
ANIM_G = {'kot':'kota','pies':'psa','koń':'konia','słoń':'słonia','delfin':'delfina','rekin':'rekina','orzeł':'orła','pingwin':'pingwina','żyrafa':'żyrafy','lew':'lwa','tygrys':'tygrysa','wilk':'wilka','lis':'lisa','sowa':'sowy','pszczoła':'pszczoły','mrówka':'mrówki','żaba':'żaby','wąż':'węża','krokodyl':'krokodyla','wieloryb':'wieloryba','papuga':'papugi','chomik':'chomika','królik':'królika','jeż':'jeża','bóbr':'bobra','żubr':'żubra','bocian':'bociana','foka':'foki','panda':'pandy','koala':'koali'}
SCI = ['fotosynteza','grawitacja','atom','DNA','elektryczność','magnetyzm','tęcza','wulkan','trzęsienie ziemi','czarna dziura','galaktyka','ewolucja','klimat','efekt cieplarniany','tlen','woda','prąd','dźwięk','światło','komórka','wirus','bakteria','szczepionka','mózg','serce','krew','planeta','gwiazda','Księżyc','Słońce','kometa','meteoryt','ocean','pustynia','las deszczowy','lodowiec','burza','piorun','chmura','deszcz']
WHY = ['niebo jest niebieskie','trawa jest zielona','woda jest mokra','zimą jest zimno','ptaki latają','ryby nie toną','liście opadają jesienią','morze jest słone','koty mruczą','psy merdają ogonem','ludzie śpią','ziewamy','Księżyc świeci','gwiazdy migają','lód pływa po wodzie','jabłka spadają','mamy czkawkę','cebula szczypie w oczy','włosy siwieją','komary gryzą','niedźwiedzie śpią zimą','słońce zachodzi','ocean ma fale','ser ma dziury','zebra ma paski']
PPL = ['Mikołaj Kopernik','Maria Skłodowska-Curie','Fryderyk Chopin','Adam Mickiewicz','Jan Paweł II','Lech Wałęsa','Albert Einstein','Isaac Newton','Leonardo da Vinci','Napoleon','Juliusz Cezar','Kleopatra','Mozart','Beethoven','Szekspir','Galileusz','Karol Darwin','Nikola Tesla','Thomas Edison','Józef Piłsudski','Henryk Sienkiewicz','Wisława Szymborska','Robert Lewandowski','Kazimierz Wielki','Bolesław Chrobry','Mieszko I','Tadeusz Kościuszko','Stanisław Lem','Olga Tokarczuk','Ignacy Łukasiewicz']
PLACE = ['Kraków','Gdańsk','Wrocław','Poznań','Zakopane','Malbork','Warszawa','Toruń','Lublin','Łódź','Paryż','Rzym','Londyn','Nowy Jork','Tokio','Egipt','Grecja','Islandia','Mount Everest','Amazonia','Sahara','Antarktyda','Tatry','Bałtyk','Mazury','Wieliczka','Wenecja','Barcelona','Australia','Kanada']
TOP = ['koty','psy','kosmos','dinozaury','piłka nożna','gry komputerowe','Minecraft','muzyka','filmy','książki','gotowanie','pizza','podróże','rowery','samochody','programowanie','matematyka','historia Polski','morze','góry','wakacje','szkoła','przyjaźń','sport','rysowanie','zwierzęta','robotyka','pogoda','zima','lato']
TASK = ['naukę do sprawdzianu','sen','koncentrację','stres przed egzaminem','nudę','porządek w pokoju','oszczędzanie pieniędzy','naukę angielskiego','poranne wstawanie','motywację do ćwiczeń','zdrowe jedzenie','czas przed ekranem','pisanie wypracowania','naukę tabliczki mnożenia','kłótnię z przyjacielem','nowych znajomych','wystąpienie przed klasą','prezent dla mamy','urodziny kolegi','strach przed ciemnością']
FOOD = ['naleśniki','jajecznicę','pierogi','spaghetti','pizzę','ciasto czekoladowe','zupę pomidorową','kanapki','sałatkę','gofry','placki ziemniaczane','omlet','koktajl owocowy','herbatę','kakao','muffinki','tosty','ryż','frytki','rosół']
WORD = ['dom','kot','szkoła','jabłko','przyjaciel','książka','samochód','pies','okno','słońce','wiosna','miłość','ręka','woda','drzewo','telefon','komputer','rower','morze','chleb']
CHAT = ['cześć!','hej, co tam?','siema','dzień dobry','dobry wieczór','jak się masz?','co robisz?','nudzi mi się','opowiedz mi coś ciekawego','lubisz mnie?','kim jesteś?','kto cię stworzył?','jak masz na imię?','ile masz lat?','umiesz liczyć?','co potrafisz?','jesteś mądry?','dzięki!','dziękuję za pomoc','dobranoc','jestem smutny','jestem szczęśliwy','mam dziś urodziny','zdałem sprawdzian!','dostałem jedynkę','pogadajmy','zaproponuj coś','opowiedz żart','opowiedz zagadkę','powiedz coś miłego','pocieszysz mnie?','masz jakieś hobby?','jaki jest twój ulubiony kolor?','lubisz koty czy psy?','co lubisz robić?','czy ty śpisz?','czy masz uczucia?','jesteś robotem?','co myślisz o ludziach?','możemy być przyjaciółmi?']
T = []
for a in ANIM:
    g = ANIM_G[a]
    T += [f'co je {a}?', f'gdzie żyje {a}?', f'ile lat żyje {a}?', f'opowiedz mi o zwierzęciu: {a}', f'jak duży jest {a}?', f'ciekawostka o zwierzęciu {a}', f'czy {a} jest groźny?', f'jak śpi {a}?', f'jak opiekować się zwierzęciem: {a}', f'dlaczego lubimy {g}?']
for s in SCI:
    T += [f'co to jest {s}?', f'wyjaśnij mi {s} prosto', f'jak działa {s}?', f'ciekawostka: {s}', f'po co jest {s}?']
T += [f'dlaczego {w}?' for w in WHY] + [f'czemu {w}?' for w in WHY]
for p in PPL:
    T += [f'kim był {p}?' if not p.startswith(('Maria','Kleopatra','Wisława','Olga')) else f'kim była {p}?', f'z czego słynie {p}?', f'kiedy żył {p}?' if not p.startswith(('Maria','Kleopatra','Wisława','Olga')) else f'kiedy żyła {p}?', f'ciekawostka o: {p}', f'co osiągnął {p}?' if not p.startswith(('Maria','Kleopatra','Wisława','Olga')) else f'co osiągnęła {p}?']
for pl in PLACE:
    T += [f'co warto zobaczyć w miejscu {pl}?', f'opowiedz o: {pl}', f'ciekawostka o miejscu {pl}', f'czy warto jechać do miejsca {pl}?', f'z czego słynie {pl}?']
for t in TOP:
    T += [f'pogadajmy o temacie {t}', f'co sądzisz o: {t}?', f'opowiedz mi coś o: {t}', f'lubisz {t}?', f'może pogadamy o: {t}?', f'ciekawostka: {t}', f'polecisz coś związanego z: {t}?']
for t in TASK:
    T += [f'jak poradzić sobie z: {t}?', f'masz radę na {t}?', f'pomóż mi z: {t}', f'co zrobić, żeby ogarnąć {t}?']
for f in FOOD:
    T += [f'jak zrobić {f}?', f'przepis na {f}', f'co potrzebuję, żeby zrobić {f}?', f'czy {f} są zdrowe?' if f.endswith(('i','y')) else f'czy {f} jest zdrowa?']
for w in WORD:
    T += [f'jak jest po angielsku „{w}”?', f'wymyśl zdanie ze słowem „{w}”', f'rym do słowa „{w}”', f'synonim słowa „{w}”', f'napisz krótki wierszyk o słowie „{w}”']
T += CHAT
for _ in range(400):
    a, b = random.randint(2, 99), random.randint(2, 30)
    T.append(random.choice([f'ile to {a} razy {b}?', f'ile to {a} plus {b}?', f'ile to {a*b} podzielić przez {b}?', f'ile to {a+b} minus {b}?', f'oblicz {a}*{b}', f'ile to {b}% z {a*10}?']))
PREF = ['', '', '', 'hej, ', 'mam pytanie: ', 'słuchaj, ', 'DziobSi, ', 'powiedz mi, ', 'szybko: ', 'a ', 'ej ']
SUF = ['', '', '', '', ' pls', ' 🙂', '?', ' bo nie wiem', ' krótko']
out, seen = [], set()
random.shuffle(T)
i = 0
while len(out) < 3000:
    q = T[i % len(T)]
    if i >= len(T):  # druga runda: te same pytania inaczej powiedziane
        q = random.choice(PREF) + q + random.choice(SUF)
        if random.random() < 0.3: q = q.lower()
        if random.random() < 0.15: q = q.replace('ą','a').replace('ę','e').replace('ó','o').replace('ł','l').replace('ż','z').replace('ś','s').replace('ć','c').replace('ń','n')
    i += 1
    if q not in seen: seen.add(q); out.append(q)
open(__file__.replace('gen-3000.py', 'pytania-3000.txt'), 'w').write('\n'.join(out) + '\n')
print(len(out), 'unikalnych bazowych:', len(T))

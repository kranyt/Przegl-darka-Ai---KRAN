import random, json, unicodedata
random.seed(100000)
Q = {}  # tekst -> oczekiwanie
def add(q, exp=None):
    q = q.strip()
    if q and q.lower() not in {k.lower() for k in ()}:
        if q not in Q: Q[q] = exp
# --- rachunki z wynikiem
def fmt(v):
    v = round(v, 10)
    if abs(v - round(v)) < 1e-9: v = int(round(v))
    return v
for _ in range(52000):
    a, b = random.randint(2, 999), random.randint(2, 99)
    k = random.randint(0, 9)
    if k == 0: add(f"ile to {a} razy {b}?", a*b)
    elif k == 1: add(f"ile to {a} plus {b}?", a+b)
    elif k == 2: add(f"ile to {a*b} podzielić przez {b}?", a)
    elif k == 3: add(f"ile to {a} minus {b}?", a-b)
    elif k == 4: add(f"oblicz {a}*{b}", a*b)
    elif k == 5: add(f"ile to {b} do kwadratu?", b*b)
    elif k == 6: add(f"pierwiastek z {b*b}", b)
    elif k == 7: add(f"ile to {b}% z {a*10}?", fmt(b*a*10/100))
    elif k == 8: add(f"policz {a}+{b}", a+b)
    else: add(f"ile to {random.randint(2,12)} do potęgi {random.randint(2,6)}?".replace('?','?'), None)
# potęgi z wynikiem
for q in [q for q in list(Q) if 'do potęgi' in q and Q[q] is None]:
    p = q.split(); Q[q] = int(p[2]) ** int(p[5].rstrip('?'))
# --- stolice
CAP = {'Polski':'Warszawa','Niemiec':'Berlin','Francji':'Paryż','Hiszpanii':'Madryt','Portugalii':'Lizbona','Włoch':'Rzym','Grecji':'Ateny','Austrii':'Wiedeń','Szwajcarii':'Berno','Czech':'Praga','Słowacji':'Bratysława','Węgier':'Budapeszt','Rumunii':'Bukareszt','Bułgarii':'Sofia','Ukrainy':'Kijów','Litwy':'Wilno','Łotwy':'Ryga','Estonii':'Tallinn','Finlandii':'Helsinki','Szwecji':'Sztokholm','Norwegii':'Oslo','Danii':'Kopenhaga','Holandii':'Amsterdam','Belgii':'Bruksela','Irlandii':'Dublin','Wielkiej Brytanii':'Londyn','Islandii':'Reykjavík','Chorwacji':'Zagrzeb','Serbii':'Belgrad','Turcji':'Ankara','Rosji':'Moskwa','Chin':'Pekin','Japonii':'Tokio','Korei Południowej':'Seul','Indii':'Nowe Delhi','Australii':'Canberra','Kanady':'Ottawa','USA':'Waszyngton','Meksyku':'Meksyk','Brazylii':'Brasília','Argentyny':'Buenos Aires','Egiptu':'Kair','Kenii':'Nairobi','Maroka':'Rabat','Białorusi':'Mińsk','Słowenii':'Lublana','Albanii':'Tirana','Anglii':'Londyn','Szkocji':'Edynburg'}
for c, v in CAP.items():
    for t in ["jaka jest stolica {}?", "co jest stolicą {}?", "stolica {} to?", "jaka jest stolica {}", "a jaka jest stolica {}?"]:
        add(t.format(c), ('cap', v))
# --- tłumaczenia
TR = {'pies':('dog','Hund'),'kot':('cat','Katze'),'dom':('house','Haus'),'szkoła':('school','Schule'),'jabłko':('apple','Apfel'),'woda':('water','Wasser'),'chleb':('bread','Brot'),'mleko':('milk','Milch'),'samochód':('car','Auto'),'rower':('bike','Fahrrad'),'książka':('book','Buch'),'słońce':('sun','Sonne'),'drzewo':('tree','Baum'),'miasto':('city','Stadt'),'telefon':('phone','Telefon'),'czerwony':('red','rot'),'zielony':('green','grün'),'jeden':('one','eins'),'trzy':('three','drei'),'dziękuję':('thank you','danke'),'proszę':('please','bitte'),'koń':('horse','Pferd'),'ptak':('bird','Vogel'),'zima':('winter','Winter'),'lato':('summer','Sommer'),'noc':('night','Nacht'),'dzień':('day','Tag'),'ryba':('fish','Fisch'),'stół':('table','Tisch'),'okno':('window','Fenster')}
for w, (en, de) in TR.items():
    add(f'jak przetłumaczyć "{w}" na angielski?', ('has', en)); add(f'jak jest "{w}" po angielsku?', ('has', en)); add(f'jak jest {w} po angielsku?', ('has', en))
    add(f'jak jest "{w}" po niemiecku?', ('has', de)); add(f'przetłumacz {w} na niemiecki', ('has', de))
# --- słowa/terminy
TERMS = """fotosynteza grawitacja atom wulkan demokracja internet DNA komórka bakteria wirus szczepionka krew mózg płuca serce żołądek szkielet mięśnie witaminy białko cukier kalorie recykling smog klimat pogoda erozja magma kometa galaktyka satelita energia siła prędkość masa temperatura termometr mikroskop teleskop ekosystem dżungla pustynia tundra sawanna lodowiec tsunami huragan tornado burza piorun tęcza mgła szron rosa kontynent równik biegun mapa kompas konstytucja sejm prezydent premier podatek pieniądz bank inflacja giełda firma reklama algorytm aplikacja przeglądarka hasło haker smartfon robot YouTube TikTok Instagram emoji mem podcast e-sport olimpiada mundial maraton szachy sudoku origami sonet epopeja bajka baśń legenda mit powieść nowela fraszka rym narrator ułamek procent trójkąt prostokąt koło sześcian objętość potęga pierwiastek równanie symetria wykres statystyka prawdopodobieństwo rzeczownik czasownik przymiotnik przysłówek zaimek liczebnik metafora ortografia interpunkcja rozprawka dinozaur mamut ewolucja planeta gwiazda Słońce Księżyc Mars Jowisz Saturn atmosfera ozon tlen wodór węgiel żelazo złoto magnes prąd bateria elektryczność światło dźwięk echo ciśnienie wiatr deszcz śnieg grad lód para chmura ocean morze rzeka jezioro góra wyspa półwysep zatoka las łąka bagno jaskinia stalaktyt rafa koralowa delfin wieloryb rekin ośmiornica pingwin orzeł sowa nietoperz pszczoła mrówka motyl pająk żaba wąż krokodyl słoń żyrafa lew tygrys panda koala kangur chomik królik papuga sztuczna inteligencja Minecraft Roblox Fortnite Scratch HTML Python JavaScript Linux Windows Android iPhone Wi-Fi bluetooth piksel megabajt chmura obliczeniowa NATO Unia Europejska ONZ euro złoty euro waluta""".split()
TERMS = list(dict.fromkeys(TERMS + ['sztuczna inteligencja','rafa koralowa','Unia Europejska','chmura obliczeniowa','efekt cieplarniany','czarna dziura','liczba pierwsza','liczba ujemna','pole kwadratu','układ słoneczny','globalne ocieplenie','prawa człowieka','energia słoneczna','energia wiatrowa','gra komputerowa','układ krwionośny','układ nerwowy']))
for t in TERMS:
    for tpl in ["co to jest {}?", "czym jest {}?", "wyjaśnij mi {}", "wytłumacz prosto co to {}", "co to {}?", "opowiedz coś o {}", "do czego służy {}?"]:
        add(tpl.format(t), ('model', None))
# --- ludzie
PEOPLE = """Józef Piłsudski|Maria Skłodowska-Curie|Mikołaj Kopernik|Fryderyk Chopin|Jan Paweł II|Adam Mickiewicz|Juliusz Słowacki|Henryk Sienkiewicz|Bolesław Prus|Wisława Szymborska|Czesław Miłosz|Stanisław Lem|Jan Matejko|Tadeusz Kościuszko|Kazimierz Pułaski|Lech Wałęsa|Mieszko I|Bolesław Chrobry|Kazimierz Wielki|Władysław Jagiełło|Jan III Sobieski|Isaac Newton|Galileusz|Leonardo da Vinci|Mozart|Beethoven|Szekspir|Krzysztof Kolumb|Juliusz Cezar|Kleopatra|Aleksander Wielki|Napoleon|Albert Einstein|Abraham Lincoln|Nelson Mandela|Steve Jobs|Bill Gates|Elon Musk|Leo Messi|Cristiano Ronaldo|Robert Lewandowski|Iga Świątek|Adam Małysz|Robert Kubica|Kamil Stoch|Neil Armstrong|Jurij Gagarin|Walt Disney|Charles Darwin|Thomas Edison|Nikola Tesla|Ignacy Łukasiewicz|Józef Wybicki|Marie Curie|Pablo Picasso|Vincent van Gogh|Michael Jordan|Usain Bolt|Martin Luther King|Mahatma Gandhi|Winston Churchill|Jan Brzechwa|Julian Tuwim|Maria Konopnicka|Ignacy Paderewski|Stefan Batory|Zygmunt Stary|Bona Sforza|Kazimierz Deyna|Zbigniew Boniek|Wojciech Szczęsny|Marie Antoinette|Homer|Platon|Sokrates|Archimedes|Pitagoras""".split('|')
for p in PEOPLE:
    for tpl in ["kim był {}?", "kto to jest {}?", "opowiedz o {}", "czym się zasłużył {}?", "kim była {}?" if p.endswith('a') and p != 'Kopernik' else "co wiesz o {}?"]:
        add(tpl.format(p), ('model', None))
# --- fakty, porady, przepisy, slang, memy, persona, social, nastroje, kreatywne
FACTQ = ["ile nóg ma pająk","ile nóg ma mrówka","ile jest planet","ile jest kontynentów","ile województw ma Polska","ile kości ma człowiek","ile dni ma rok przestępny","ile godzin ma doba","ile lat żyje pies","ile lat żyje kot","ile lat żyje chomik","kiedy Polska odzyskała niepodległość","kiedy wybuchła II wojna światowa","kiedy był chrzest Polski","kiedy była bitwa pod Grunwaldem","jaka jest najdłuższa rzeka w Polsce","jaki jest najwyższy szczyt w Polsce","jaki jest najwyższy szczyt na świecie","jaki jest największy ocean","jaka jest największa planeta","jaka jest najmniejsza planeta","jakie jest najszybsze zwierzę","w jakiej temperaturze wrze woda","w jakiej temperaturze zamarza woda","dlaczego niebo jest niebieskie","dlaczego morze jest słone","skąd się bierze deszcz","dlaczego liście żółkną","co jedzą pandy","co jedzą koty","kto wynalazł telefon","kto wynalazł żarówkę","kto wynalazł samolot","kto wynalazł radio","kto odkrył Amerykę","kto odkrył penicylinę","gdzie leży Kraków","gdzie leży Warszawa","gdzie leży Gdańsk","ile serc ma ośmiornica","czy pingwin to ptak","jak śpią delfiny","dlaczego ziewamy","ile wody trzeba pić","dlaczego lód pływa","jak daleko jest Księżyc","ile trwa rok na Marsie","jaka jest największa wyspa","dlaczego mamy pory roku","dlaczego jest dzień i noc","kiedy wymarły dinozaury","ile ludzi mieszka w Polsce","kto był pierwszym królem Polski","kto napisał Pana Tadeusza","kto napisał Balladynę","kto napisał Krzyżaków","kto napisał Lalkę","kto napisał Małego Księcia","kto napisał Harrego Pottera","kto napisał W pustyni i w puszczy","kto napisał Akademię pana Kleksa","kto napisał Lokomotywę","jak obliczyć pole kwadratu","jak obliczyć pole prostokąta","jak obliczyć pole trójkąta","jak obliczyć pole koła","jak obliczyć obwód koła","z czego składa się woda","jaka dzisiaj data","jaki jest dzień tygodnia","ile dni do świąt","ile dni do wakacji","ile dni do sylwestra"]
for f in FACTQ:
    for v in [f+"?", f, f.capitalize()+"?", "a "+f+"?"]: add(v, ('model', None))
ADV = ["jak szybko zasnąć","jak przeprosić mamę","jak przeprosić tatę","jak zagadać do dziewczyny","jak zagadać do chłopaka","jak zdobyć przyjaciół","jak się skupić","jak się nie stresować","jak nauczyć się tabliczki mnożenia","jak się uczyć do kartkówki","jak się uczyć do sprawdzianu","jak dbać o chomika","jak nauczyć psa siadać","jak przestać się nudzić","jak zarobić kieszonkowe","jak zostać youtuberem","jak pogodzić się z kolegą","jak pogodzić się z przyjaciółką","jak powiedzieć rodzicom o złej ocenie","jak nauczyć się angielskiego","jak zapamiętać daty","jak napisać rozprawkę","jak napisać list","jak napisać opowiadanie","jak zrobić prezentację","jak oszczędzać pieniądze","jak być lepszym w szkole","jak mieć więcej energii","jak przestać się bać ciemności","jak poradzić sobie ze stresem","co zrobić gdy ktoś mnie wyśmiewa","co zrobić gdy nie mam z kim się bawić","jak zasnąć gdy się boję","jak przygotować się do egzaminu","jak dbać o psa","jak dbać o kota","jak nauczyć się pływać","jak jeździć na rowerze","jak zrobić dobre pierwsze wrażenie","jak przestać grać tyle w gry"]
for a in ADV:
    for v in [a+"?", a, "pomóż mi "+a.replace("jak ","",1)]: add(v, ('model', None))
REC = ["naleśniki","jajecznicę","omlet","kanapkę","tosty","herbatę","kakao","makaron","ryż","frytki","ciasto","pizzę","zupę pomidorową","sałatkę","koktajl","gofry","popcorn","lemoniadę","jajko na twardo","muffinki","ciasteczka","kotlety","pierogi","placki ziemniaczane","budyń","galaretkę","lody","hot dogi","spaghetti","kisiel"]
for r in REC:
    for v in [f"jak zrobić {r}?", f"przepis na {r}", f"jak się robi {r}?"]: add(v, ('model', None))
SL = "sigma rizz skibidi gyatt ohio aura cringe based npc slay delulu mewing brainrot pov ez gg xd sus goat flex fanum tax".split()
for w in SL:
    for v in [f"co to znaczy {w}?", f"co znaczy {w}?", f"co to jest {w}?", f"wyjaśnij mi {w}", f"co oznacza {w}?"]: add(v, ('model', None))
for w in "cool nice sorry friend happy sad beautiful random crush chill hype bro awesome weekend love game".split(): add(f'co znaczy "{w}"?', ('model', None)); add(f'co znaczy {w} po angielsku?', ('model', None))
SOC = "siema|hej|cześć|elo|yo|witaj|witam|dzień dobry|dobry wieczór|hejka|siemka|siema ziomek|hej DziobSi|co tam|co słychać|jak leci|jak się masz|co robisz|co porabiasz|jak ci minął dzień|dzięki|dziękuję bardzo|thx|dzięki za pomoc|pa|papa|nara|do jutra|dobranoc|na razie|trzymaj się|jesteś super|fajna apka|ale z ciebie mistrz|jesteś najlepszy|kocham tę apkę|jesteś głupi|nie lubię cię|jesteś nudny|ok|aha|spoko|hmm|xd|lol|haha|nie wiem|tak|nie|może|dobra|git|six seven|67|skibidi toilet|tung tung tung sahur|tralalero tralala|bombardiro crocodilo|jestem sigma|mam rizz|ohio moment|fanum tax|mewing|aura +1000".split('|')
for s in SOC:
    for v in [s, s+"!", s+"?", s.capitalize()]: add(v, ('model', None))
PERS = "jaki jest twój ulubiony kolor|jakie jest twoje ulubione jedzenie|jaka jest twoja ulubiona gra|jaki jest twój ulubiony film|jakie lubisz zwierzęta|ile masz lat|gdzie mieszkasz|masz rodzinę|czy masz uczucia|czy śpisz|co umiesz robić|jesteś mądry|jesteś robotem|czy jesteś człowiekiem|kto cię stworzył|kto jest twoim twórcą|jak się nazywasz|kim jesteś|umiesz śpiewać|umiesz tańczyć|umiesz pływać|umiesz grać w szachy|umiesz grać w piłkę|umiesz rysować|umiesz liczyć|umiesz programować|lubisz mnie|jesteśmy przyjaciółmi|będziesz moim kumplem|czy masz imię|kto cię zrobił|kto jest twoim założycielem|czy jesteś AI|czy masz ciało|czy umiesz mówić po angielsku".split('|')
for p in PERS:
    for v in [p+"?", p, "a "+p+"?"]: add(v, ('model', None))
MOOD = "jestem smutny|jestem smutna|jestem zły|jestem zła|jestem zmęczony|jestem zmęczona|nudzi mi się|nudzi mi się strasznie|mam dość szkoły|mam dość wszystkiego|boję się ciemności|boję się kartkówki|boję się sprawdzianu|stresuję się|nikt mnie nie rozumie|nikt mnie nie lubi|pokłóciłem się z siostrą|pokłóciłam się z przyjaciółką|mam zły dzień|dostałem uwagę|dostałam jedynkę|dostałem jedynkę|przegrałem mecz|mój pies jest chory|boli mnie głowa|boli mnie brzuch|nie mogę spać|jestem szczęśliwy|mam super dzień|wygrałam konkurs|wygrałem mecz|dostałem nowy telefon|jadę na wakacje|mam urodziny|mam urodziny jutro|zdałam test|zdałem egzamin|dostałem piątkę z matmy|mam nowego kota|kupiłem grę|kupiłem nowy rower|zapomniałem zeszytu|spóźniłem się|zgubiłem klucze|jest upał|jest zimno|pada deszcz|kurwa ale nuda|ja pierdolę jaki upał|zajebisty film|chujowy dzień|kurde zapomniałem|cholera spóźniłem się|w chuj zimno|jebać sprawdziany|zajebiście dzisiaj|ten nauczyciel to debil|o kurwa wygrałem|ten mecz był chujowy|ten film był zajebisty|ten film był słaby|lekcja była nudna".split('|')
for m in MOOD:
    for v in [m, m+"!", m+" :("]: add(v, ('model', None))
CRE = ["wiersz o wiośnie","wiersz o lecie","wiersz o jesieni","wiersz o zimie","wiersz o przyjaźni","wierszyk o psie","wierszyk o kocie","rymowankę o kocie","rap o grach","rap o szkole","rap o wakacjach","piosenkę o kocie","limeryk o żabie","życzenia na święta","życzenia urodzinowe dla mamy","życzenia dla babci","krótkie opowiadanie o kosmosie","bajkę o smoku","historię o duchu","list do przyjaciela","zagadkę o zwierzęciu","krótki wiersz o morzu","wierszyk o szkole","rap o piłce nożnej"]
for c in CRE:
    for v in [f"napisz {c}", f"wymyśl {c}", f"ułóż {c}"]: add(v, ('model', None))
for j in ["dowcip","żart","kawał","suchar","żart o szkole","żart o psie","kawał o informatyku","żart o matematyce","ciekawostkę","ciekawostkę o kosmosie","ciekawostkę o zwierzętach","ciekawostkę o Polsce","ciekawostkę o dinozaurach","zagadkę","bajkę","krótką bajkę"]:
    for v in [f"opowiedz {j}", f"powiedz {j}", f"daj {j}"]: add(v, ('model', None))
for k in ["film","serial","anime","książkę","grę na telefon","grę na PC","muzykę","grę","coś do obejrzenia","coś do czytania"]:
    for v in [f"polec mi {k}", f"co polecasz: {k}?", f"zaproponuj {k}"]: add(v, ('model', None))
CODE = ["napisz kod w pythonie który liczy do 20","napisz pętlę w pythonie","jak zrobić funkcję w pythonie","napisz kod w javascript który liczy do 3","hello world w javascript","hello world w pythonie","zrób grę o kosmosie","zrób grę o piłce","zrób quiz o zwierzętach","zrób grę o samochodach","zrób grę o kocie","napisz stronę internetową","zrób kalkulator","jak zrobić kalkulator","jak zrobić stronę internetową","narysuj psa","narysuj kota","narysuj zachód słońca","narysuj smoka","narysuj dom"]
for c in CODE: add(c, ('model', None))
MEM = [("mam na imię Ola","jak mam na imię?","Ola"),("mam 11 lat","ile mam lat?","11"),("mieszkam w Poznaniu","gdzie mieszkam?","Pozna"),("mam kota Filemona","jak ma na imię mój kot?","Filemon"),("mam psa Azora","jak ma na imię mój pies?","Azor"),("lubię rysować","co lubię?","rysow"),("mam na imię Kuba","jak mam na imię?","Kuba"),("mam 13 lat","ile mam lat?","13")]
qs = list(Q.items())
def strip_pl(s): return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn').replace('ł','l').replace('Ł','L')
base = [q for q,e in qs if not isinstance(e, (int, float)) and (e is None or e[0]=='model')]
PRE = ['', '', '', 'a ', 'ej ', 'DziobSi, ', 'powiedz mi ', 'hej, ', 'mam pytanie: ', 'słuchaj, ', 'ziomek ', 'no to ', 'dobra, ', 'a powiedz ', 'siema, ', 'pytanie: ']
SUF = ['', '', '', '?', '!', ' pls', ' proszę', ' :)', ' :(', '??', ' xd', ' szybko', ' ziom', ' plis', '...', ' 😊', ' bo nie wiem']
def typo(t):
    t = strip_pl(t) if random.random() < .6 else t
    r = random.random()
    if r < .3 and len(t) > 6: i = random.randint(2, len(t)-2); t = t[:i] + t[i+1:]
    elif r < .45 and len(t) > 6: i = random.randint(2, len(t)-2); t = t[:i] + t[i+1] + t[i] + t[i+2:]
    elif r < .55 and ' ' in t:
        sp = [k for k, ch in enumerate(t) if ch == ' ']; i = random.choice(sp); t = t[:i] + t[i+1:]
    return t
out = []
for q, e in qs: out.append((q, e))
seen0 = set(q for q, _ in out)
tries = 0
while len(seen0) < 100500 and tries < 3000000:
    tries += 1
    q = random.choice(base)
    v = random.choice(PRE) + (q[0].lower() + q[1:] if random.random() < .5 else q).rstrip('?!') + random.choice(SUF)
    if random.random() < .5: v = typo(v)
    if random.random() < .2: v = typo(v)
    exp = Q.get(q)
    out.append((v.strip(), exp if isinstance(exp, list) and exp[0] in ('cap', 'has') and q == v else ('model', None))); seen0.add(v.strip())
seen = set(); uniq = []
for q, e in out:
    if q not in seen: seen.add(q); uniq.append((q, e))
random.shuffle(uniq)
uniq = uniq[:99500]
for i in range(250):
    st, qq, ans = MEM[i % len(MEM)]
    pos = random.randint(0, len(uniq)-3)
    uniq[pos:pos] = [(st, ('model', None)), (qq, ('has', ans))]
uniq = uniq[:100000]
print(len(uniq), 'pytań')
import os
os.makedirs('tests/q100k', exist_ok=True)
for i in range(500):
    part = uniq[i*200:(i+1)*200]
    open(f'tests/q100k/b{i:03d}.txt', 'w').write("\n".join(q for q, _ in part) + "\n")
    json.dump({q: e for q, e in part if isinstance(e, (int, float)) or (isinstance(e, list) and e[0] in ('cap', 'has'))}, open(f'tests/q100k/b{i:03d}.json', 'w'), ensure_ascii=False)

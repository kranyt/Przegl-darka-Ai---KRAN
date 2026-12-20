# check-100k.py <katalog z odpowiedzi-NNN.txt> – sprawdza każdą odpowiedź testu 100 000 (wynik rachunku, stolica, słowo, przecieki, angielski, urwane…)
import json, re, sys
import glob, os
D = next((a for a in sys.argv[1:] if not a.startswith('--')), '.')
def parse(nn):
    raw = open(os.path.join(D, f'odpowiedzi-{nn}.txt'), encoding='utf-8', errors='replace').read().split('\n')
    lines = [l[29:] if re.match(r'^\d{4}-\d\d-\d\dT', l) else l for l in raw]
    out, q = [], None
    for l in lines:
        m = re.match(r'^>> (.*?)   \(([\d.]+) s\)$', l)
        if m: q = (m.group(1), float(m.group(2))); continue
        if q and l.startswith('   '):
            a = l[3:]
            a = re.sub(r' \| (🧠|⚡|💾|💻|🐦 #|#EsSi).*$', '', a)
            out.append((q[0], q[1], a)); q = None
    return out
ENG = re.compile(r'\b(the|you|your|is|are|this|that|and|with|they|have|what|would|could)\b', re.I)
LEAK = re.compile(r'(Użytkownik (prosi|pyta|się|ma |dzieli|żartuje|narzeka|używa)|Odpowiedz (krótko|jednym|rzeczowo)|nie wymyślaj|Nie pytaj|Jesteś DziobSi|memHint|ptasim dziobem|DziobSi, jego|stworzył mnie i założył|\bhint\b|Zacznij od słów)', re.I)
FEM = re.compile(r'\b(jestem (gotowa|zadowolona|szczęśliwa|pewna)|zrobiłam|byłam|chciałabym|mogłabym|czytałam|oglądałam)\b', re.I)
WEA = re.compile(r'Nie sprawdzę prognozy|IMGW')
def num_ok(a, v):
    a2 = a.replace('\u00a0', ' ')
    cands = set()
    if isinstance(v, float) and abs(v - round(v)) > 1e-9: s = ('%.10g' % v).replace('.', ','); cands.add(s)
    else:
        v = int(round(v)); cands |= {str(v), f'{v:,}'.replace(',', ' ')}
    return any(re.search(r'(?<![\d,])' + re.escape(c) + r'(?![\d])', a2) for c in cands)
flags = []
tot = 0
Q = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'q100k')
model = 0
for f in sorted(glob.glob(os.path.join(D, 'odpowiedzi-*.txt'))):
    nn = re.search(r'odpowiedzi-(\d+)', f).group(1)
    exp = json.load(open(os.path.join(Q, f'b{nn}.json')))
    res = parse(nn)
    model += sum(1 for _, t, _ in res if t > 0.5)
    asked = open(os.path.join(Q, f'b{nn}.txt'), encoding='utf-8').read().split('\n')[:-1]
    if len(res) < len(asked): flags.append((nn, '(BRAK)', 0, f'tylko {len(res)}/{len(asked)} odpowiedzi'))
    for q, t, a in res:
        tot += 1
        e = exp.get(q); why = []
        if not a.strip(): why.append('pusta')
        if isinstance(e, (int, float)) and not num_ok(a, e): why.append(f'wynik≠{e}')
        if isinstance(e, list) and e[0] == 'cap' and e[1].lower() not in a.lower(): why.append(f'stolica≠{e[1]}')
        if isinstance(e, list) and e[0] == 'has' and e[1].lower() not in a.lower(): why.append(f'brak „{e[1]}”')
        if LEAK.search(a): why.append('przeciek instrukcji')
        if FEM.search(a): why.append('forma żeńska')
        if WEA.search(a) and not re.search(r'pogod(?!zi)|pada|deszcz|śnieg|snieg|słońc|slonc|stopni|temperatur|upał|zimno', q, re.I): why.append('pogoda nie na temat')
        if '[' in a and '```' not in a and 'html' not in a: why.append('nawias [ ]')
        if re.search(r'Ups, Mózg AI|zabrakło pamięci|Serwer DziobSi', a): why.append('błąd serwera')
        sents = [s for s in re.split(r'(?<=[.!?])\s+', a) if s]
        if any(len(ENG.findall(s)) >= 3 and not re.search('[ąćęłńóśźż]', s) for s in sents) and 'python' not in a and 'html' not in a and 'po angielsku' not in a: why.append('angielski')
        if len(a) > 80 and re.search(r'[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż0-9,–-]\s*$', a) and '```' not in a and 'html' not in a and 'python' not in a: why.append('urwane')
        if len(sents) != len(set(sents)): why.append('powtórzenie')
        if why: flags.append((nn, q, t, ', '.join(why) + ' :: ' + a[:200]))
print(f'sprawdzono {tot} odpowiedzi (z AI: {model}), podejrzanych {len(flags)}')
for f in flags: print(f'[{f[0]}] {f[1]}  ->  {f[3]}')
# --ai: wypisz też wszystkie odpowiedzi napisane przez AI (do przeczytania jedna po drugiej)
if '--ai' in sys.argv:
    print('\n=== ODPOWIEDZI AI ===')
    for f in sorted(glob.glob(os.path.join(D, 'odpowiedzi-*.txt'))):
        nn = re.search(r'odpowiedzi-(\d+)', f).group(1)
        for q, t, a in parse(nn):
            if t > 0.5: print(f'[{nn}] {q} || {a[:220]}')

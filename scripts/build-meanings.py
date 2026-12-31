#!/usr/bin/env python3
"""Słownik znaczeń z polskiego Wikisłownika (CC BY-SA): data/znaczenia/NN.json
   (64 części; każda: {"w": {słowo: [część mowy, znaczenie1, znaczenie2…]}, "f": {forma: słowo}}).
   użycie: build-meanings.py plwiktionary-latest-pages-articles.xml.bz2 KATALOG_WYJŚCIOWY"""
import bz2, json, os, re, sys, xml.etree.ElementTree as ET
src, out = sys.argv[1], sys.argv[2]
N = 64
def shard(w): return sum(ord(c) for c in w) % N   # to samo liczy aplikacja (słowa po polsku, małymi literami)
TPL = re.compile(r'\{\{[^{}]*\}\}')
def clean(t):
    t = re.sub(r'<ref[^>]*/>|<ref[^>]*>.*?</ref>', '', t, flags=re.S)
    t = re.sub(r'<!--.*?-->', '', t, flags=re.S)
    t = re.sub(r'\{\{(?:skrót|skr)\|[^{}|]*\|([^{}|]*)\}\}', r'\1', t)
    t = re.sub(r'\{\{zob\|([^{}|]*)[^{}]*\}\}', r'zob. \1', t)
    t = re.sub(r'\{\{(?:przest|przen|pot|daw|książk|wulg|pogard|żart|reg|gw|środ|zdrobn|zgrub|lekcew|rzad|euf|iron|poet|bibl)[^{}]*\}\}', lambda m: '(' + m.group(0)[2:-2].split('|')[0] + '.) ', t)
    for _ in range(4): t = TPL.sub('', t)
    t = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]', r'\1', t)
    t = re.sub(r"'''?|<[^>]+>", '', t)
    t = re.sub(r'\s+', ' ', t).strip(' ;:,')
    return t
words, forms = {}, {}
POS = re.compile(r"^''([^']+)''\s*$")
def parse(title, text):
    for sec in re.split(r'\n(?===)', text):
        if '({{język polski}})' not in sec.split('\n', 1)[0]: continue
        mz = re.search(r'\{\{znaczenia\}\}(.*?)(?=\n\{\{[a-ząćęłńóśźż ]+\}\}\s*\n|\Z)', sec, re.S)
        if not mz: continue
        pos, defs = '', []
        for line in mz.group(1).split('\n'):
            m = POS.match(line.strip())
            if m and not pos: pos = clean(m.group(1))[:40]
            m = re.match(r'^:\s*\(\d+\.\d+\)\s*(.+)', line.strip())
            if m:
                d = clean(m.group(1))
                if len(d) >= 3 and not re.match(r'^(forma|zob\.)', d) and d not in defs: defs.append(d[:170])
        if not defs: continue
        w = title.lower()
        if w not in words: words[w] = [pos] + defs[:3]
        mo = re.search(r'\{\{odmiana\}\}(.*?)(?=\n\{\{[a-ząćęłńóśźż ]+\}\}\s*\n|\Z)', sec, re.S)
        if mo:
            for v in re.findall(r'\|\s*[^=|{}]+?=\s*([^|{}\n]+)', mo.group(1)):
                for f in re.split(r'\s*/\s*|\s*,\s*', clean(v)):
                    f = f.lower().strip()
                    if f and f != w and ' ' not in f and len(f) <= 30 and f not in forms: forms[f] = w
        return
n = 0
ctx = ET.iterparse(bz2.open(src), events=('end',))
title = None
for ev, el in ctx:
    tag = el.tag.rsplit('}', 1)[-1]
    if tag == 'title': title = el.text or ''
    elif tag == 'ns' and el.text != '0': title = None
    elif tag == 'text' and title and ':' not in title:
        parse(title, el.text or '')
        n += 1
        if n % 50000 == 0: print(n, len(words), len(forms), flush=True)
    if tag == 'page': el.clear()
for f in [f for f in forms if f in words]: del forms[f]
os.makedirs(out, exist_ok=True)
parts = [{'w': {}, 'f': {}} for _ in range(N)]
for w, d in words.items(): parts[shard(w)]['w'][w] = d
for f, w in forms.items(): parts[shard(f)]['f'][f] = w
tot = 0
for i, p in enumerate(parts):
    s = json.dumps(p, ensure_ascii=False, separators=(',', ':'))
    open(f'{out}/{i:02d}.json', 'w', encoding='utf8').write(s); tot += len(s.encode())
print(f'słów ze znaczeniami: {len(words)} · odmian: {len(forms)} · razem {tot/1e6:.1f} MB')
for t in ['kot', 'zamek', 'rizz', 'fotosynteza', 'kotami', 'zamkach', 'biegłem', 'piękniejszy', 'sigma', 'prokrastynacja']:
    w = forms.get(t, t); print(t, '→', w, words.get(w))

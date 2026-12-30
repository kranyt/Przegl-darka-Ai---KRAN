#!/usr/bin/env python3
"""Pomiar szybkości i jakości odpowiedzi DziobSi na wielu pytaniach (prosto do llama-server, z tą samą instrukcją co aplikacja).
użycie: speed-train.py ETYKIETA PLIK_PYTAN OD ILE [model=port:max_tokens ...]"""
import json, re, statistics, sys, time, urllib.request
label, qfile, start, count = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
models = [(m.split('=')[0], int(m.split('=')[1].split(':')[0]), int(m.split(':')[1])) for m in sys.argv[5:]] or [('dokladny', 8080, 110)]
KEY = open('/etc/dziobsi/api-key').read().strip()
src = open('llm.js', encoding='utf8').read()
SYSTEM = re.search(r"const SYSTEM = `([^`]+)`", src).group(1)
SEED = [{'role': 'user', 'content': 'Jak się masz?'}, {'role': 'assistant', 'content': 'Świetnie, dzięki! A u Ciebie co słychać?'}]
qs = [l.strip() for l in open(qfile, encoding='utf8') if l.strip()][start:start + count]
EN = re.compile(r"\b(the|and|is|are|you|what|this|that|with|have)\b", re.I)
REF = re.compile(r"nie (mogę|potrafię) (odpowiedzieć|pomóc)|jako (model|sztuczna inteligencja)|nie mam dostępu", re.I)
def ask(port, maxtok, q):
    body = {'messages': [{'role': 'system', 'content': SYSTEM}, *SEED, {'role': 'user', 'content': q}], 'max_tokens': maxtok, 'temperature': 0.3, 'top_p': 0.85, 'top_k': 30,
            'min_p': 0.05, 'repeat_penalty': 1.1, 'repeat_last_n': 64, 'cache_prompt': True, 'stream': True, 'stream_options': {'include_usage': True}}
    req = urllib.request.Request(f'http://127.0.0.1:{port}/v1/chat/completions', data=json.dumps(body).encode(), headers={'Content-Type': 'application/json', 'Authorization': 'Bearer ' + KEY})
    t0 = time.time(); ttft = None; text = ''; tim = {}
    with urllib.request.urlopen(req, timeout=300) as r:
        for line in r:
            line = line.decode('utf8', 'ignore').strip()
            if not line.startswith('data: ') or line == 'data: [DONE]': continue
            d = json.loads(line[6:])
            if d.get('timings'): tim = d['timings']
            for c in d.get('choices') or []:
                t = (c.get('delta') or {}).get('content') or ''
                if t and ttft is None and t.strip(): ttft = time.time() - t0
                text += t
    return ttft or (time.time() - t0), time.time() - t0, text.strip(), tim
res = {m[0]: [] for m in models}
for i, q in enumerate(qs):
    name, port, maxtok = models[i % len(models)]
    try: ttft, tot, text, tim = ask(port, maxtok, q)
    except Exception as e:
        print(json.dumps({'q': q, 'm': name, 'err': str(e)}, ensure_ascii=False)); continue
    flags = [f for f, bad in [('pusta', not text), ('angielski', len(EN.findall(text)) >= 3), ('odmowa', bool(REF.search(text))),
                               ('powtórka', bool(re.search(r'(\b\w{4,}\b)(?:\W+\w+){0,3}\W+\1\W+\1', text, re.I))), ('bez_polskich_liter', len(text) > 40 and not re.search('[ąęółśżźćń]', text, re.I))] if bad]
    res[name].append({'ttft': ttft, 'tot': tot, 'tps': tim.get('predicted_per_second'), 'pn': tim.get('prompt_n'), 'acc': tim.get('draft_n_accepted'), 'dn': tim.get('draft_n'), 'flags': flags})
    print(json.dumps({'q': q, 'm': name, 'ttft': round(ttft, 2), 'tot': round(tot, 2), 'tps': round(tim.get('predicted_per_second') or 0, 1), 'pn': tim.get('prompt_n'), 'f': flags, 'a': text[:220]}, ensure_ascii=False), flush=True)
def pct(v, p): v = sorted(v); return v[min(len(v) - 1, int(len(v) * p))] if v else 0
for name, r in res.items():
    if not r: continue
    tt = [x['ttft'] for x in r]; to = [x['tot'] for x in r]; tp = [x['tps'] for x in r if x['tps']]
    dn = sum(x['dn'] or 0 for x in r); acc = sum(x['acc'] or 0 for x in r)
    fl = {}
    for x in r:
        for f in x['flags']: fl[f] = fl.get(f, 0) + 1
    print(f"WYNIK [{label}] {name}: {len(r)} pytań · pierwsze słowo mediana {statistics.median(tt):.2f} s, 90% {pct(tt, .9):.2f} s · cała odpowiedź mediana {statistics.median(to):.2f} s, 90% {pct(to, .9):.2f} s · {statistics.median(tp) if tp else 0:.1f} tok/s"
          + (f" · trafione zgadywanie {acc}/{dn} ({100 * acc / dn:.0f}%)" if dn else '') + f" · problemy: {fl or 'brak'}", flush=True)

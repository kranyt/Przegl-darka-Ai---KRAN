#!/usr/bin/env python3
"""Test rozpoznawania zdjęć na serwerze: prawdziwe zdjęcia → model wizyjny (opis) → odpowiedź po polsku."""
import base64, json, subprocess, sys, time, urllib.request
KEY = open('/etc/dziobsi/api-key').read().strip()
URL = 'http://127.0.0.1/v1/chat/completions'
IMGS = [
    ('kot', 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3a/Cat03.jpg/640px-Cat03.jpg'),
    ('jabłko', 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/15/Red_Apple.jpg/640px-Red_Apple.jpg'),
    ('pies', 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/26/YellowLabradorLooking_new.jpg/640px-YellowLabradorLooking_new.jpg'),
    ('rower', 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/41/Left_side_of_Flying_Pigeon.jpg/640px-Left_side_of_Flying_Pigeon.jpg'),
]
def post(body, dev='telefon-test-wzrok'):
    req = urllib.request.Request(URL, data=json.dumps(body).encode(), headers={'Content-Type': 'application/json', 'Authorization': 'Bearer ' + KEY, 'X-DziobSi-Device': dev})
    t = time.time()
    with urllib.request.urlopen(req, timeout=180) as r:
        d = json.loads(r.read())
    return d['choices'][0]['message']['content'].strip(), time.time() - t
ok = 0
for name, url in IMGS:
    try:
        raw = subprocess.run(['curl', '-fsSL', '-A', 'DziobSi-test/1.0', url], capture_output=True, check=True).stdout
        # jak w telefonie: zmniejszone do 512 px
        try: small = subprocess.run(['convert', '-', '-resize', '512x512>', '-quality', '80', 'jpg:-'], input=raw, capture_output=True).stdout or raw
        except FileNotFoundError: small = raw
    except Exception as e:
        print(f'{name}: nie pobrano zdjęcia ({e})'); continue
    data = 'data:image/jpeg;base64,' + base64.b64encode(small).decode()
    try:
        cap, t1 = post({'model': 'wzrok', 'max_tokens': 140, 'temperature': 0.1, 'messages': [{'role': 'user', 'content': [
            {'type': 'image_url', 'image_url': {'url': data}},
            {'type': 'text', 'text': 'Describe this image in detail in 2-4 sentences: the main objects, animals or people (what they are doing), the place, the colors and any visible text.'}]}]})
    except Exception as e:
        print(f'{name}: BŁĄD rozpoznawania ({e})'); continue
    ask = (f'Co jest na tym zdjęciu?\n\n[Do wiadomości dołączyłem zdjęcie. Rozpoznawanie obrazu opisało je tak (po angielsku): „{cap}”]\n'
           '(Odpowiedz na moją wiadomość po polsku, na podstawie tego, co jest na zdjęciu – tak, jakbyś sam je widział. Nie wspominaj o opisie ani o rozpoznawaniu obrazu. Nie zmyślaj rzeczy, których nie ma w opisie.)')
    pl, t2 = post({'model': 'szybki', 'max_tokens': 96, 'temperature': 0.3, 'messages': [
        {'role': 'system', 'content': 'Jesteś DziobSi – miła polska sztuczna inteligencja. Piszesz tylko po polsku, krótko.'}, {'role': 'user', 'content': ask}]})
    hit = {'kot': 'cat', 'jabłko': 'apple', 'pies': 'dog', 'rower': 'bicycle'}[name] in cap.lower() or (name == 'rower' and 'bike' in cap.lower())
    ok += hit
    print(f'\n[{name}] {"✅" if hit else "❌"} rozpoznawanie {t1:.1f} s: {cap}\n   po polsku ({t2:.1f} s): {pl}')
print(f'\nrozpoznane poprawnie: {ok}/{len(IMGS)}')

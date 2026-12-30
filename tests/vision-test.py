#!/usr/bin/env python3
"""Test rozpoznawania zdjęć na serwerze: prawdziwe zdjęcia → model wizyjny (opis) → odpowiedź po polsku."""
import base64, json, subprocess, sys, time, urllib.request
KEY = open('/etc/dziobsi/api-key').read().strip()
URL = 'http://127.0.0.1/v1/chat/completions'
OC = 'https://raw.githubusercontent.com/opencv/opencv/4.x/samples/data/'
WM = 'https://commons.wikimedia.org/wiki/Special:FilePath/'
# (nazwa, adres, słowa, po których poznajemy dobre rozpoznanie)
IMGS = [
    ('owoce', OC + 'fruits.jpg', ['fruit', 'apple', 'orange', 'banana', 'grape']),
    ('małpa', OC + 'baboon.jpg', ['monkey', 'baboon', 'mandrill', 'primate', 'ape']),
    ('piłkarz', OC + 'messi5.jpg', ['soccer', 'football', 'ball', 'player']),
    ('kot', WM + 'Cat03.jpg?width=500', ['cat', 'kitten']),
    ('pies', WM + 'YellowLabradorLooking_new.jpg?width=500', ['dog', 'labrador', 'puppy']),
]
def post(body, dev='telefon-test-wzrok'):
    req = urllib.request.Request(URL, data=json.dumps(body).encode(), headers={'Content-Type': 'application/json', 'Authorization': 'Bearer ' + KEY, 'X-DziobSi-Device': dev})
    t = time.time()
    with urllib.request.urlopen(req, timeout=180) as r:
        d = json.loads(r.read())
    return d['choices'][0]['message']['content'].strip(), time.time() - t
ok = 0
for name, url, words in IMGS:
    try:
        raw = subprocess.run(['curl', '-fsSL', '-A', 'DziobSiTest/1.0 (test aplikacji; github.com)', url], capture_output=True, check=True).stdout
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
    hit = any(w in cap.lower() for w in words)
    ok += hit
    print(f'\n[{name}] {"✅" if hit else "❌"} rozpoznawanie {t1:.1f} s: {cap}\n   po polsku ({t2:.1f} s): {pl}')
print(f'\nrozpoznane poprawnie: {ok}/{len(IMGS)}')

#!/usr/bin/env python3
"""DziobSi – kredyty (jak limity w Claude): każdy telefon ma pulę kredytów, która odnawia się co kilka godzin.
Stoi między nginx a llama-server: sprawdza kredyty, przekazuje pytanie do modelu, liczy koszt odpowiedzi.

Koszt jednej odpowiedzi = liczba tokenów odpowiedzi + 10 za pytanie.
Ustawienia (zmienne środowiskowe usługi): CREDITS_LIMIT (domyślnie 2000), CREDITS_WINDOW_H (domyślnie 5).
Tylko biblioteka standardowa Pythona."""
import json, os, re, sqlite3, threading, time, urllib.request, urllib.error
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler

LIMIT = int(os.environ.get('CREDITS_LIMIT', '2000'))
WINDOW = float(os.environ.get('CREDITS_WINDOW_H', '5')) * 3600
PER_QUESTION = 10
UPSTREAM = os.environ.get('UPSTREAM', 'http://127.0.0.1:8080')
DB = os.environ.get('CREDITS_DB', '/var/lib/dziobsi/credits.db')
PORT = int(os.environ.get('PORT', '8090'))

lock = threading.Lock()
db = sqlite3.connect(DB, check_same_thread=False)
db.execute('CREATE TABLE IF NOT EXISTS credits (device TEXT PRIMARY KEY, used INTEGER, window_start REAL)')
db.commit()
DEVICE_RE = re.compile(r'^[A-Za-z0-9_-]{8,64}$')


def status(device, now=None):
    """(zużyte, początek okna) – po upływie okna licznik startuje od zera"""
    now = now or time.time()
    row = db.execute('SELECT used, window_start FROM credits WHERE device=?', (device,)).fetchone()
    if not row or now - row[1] >= WINDOW:
        return 0, None
    return row[0], row[1]


def info(device):
    used, start = status(device)
    return {'limit': LIMIT, 'left': max(0, LIMIT - used), 'used': used,
            'reset_in': int(start + WINDOW - time.time()) if start else int(WINDOW), 'window_h': WINDOW / 3600}


def charge(device, cost):
    now = time.time()
    with lock:
        used, start = status(device, now)
        if start is None:
            start, used = now, 0
        db.execute('INSERT OR REPLACE INTO credits (device, used, window_start) VALUES (?,?,?)', (device, used + cost, start))
        db.commit()


class H(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, *a):  # rozmów nie zapisujemy
        pass

    def send(self, code, obj, extra=None):
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def device(self):
        d = self.headers.get('X-DziobSi-Device', '')
        return d if DEVICE_RE.match(d) else None

    def do_GET(self):
        if self.path.startswith('/credits'):
            d = self.device()
            return self.send(200, info(d)) if d else self.send(400, {'error': 'brak identyfikatora telefonu'})
        if self.path == '/health':
            return self.send(200, {'status': 'ok'})
        self.send(404, {'error': 'nie ma'})

    def do_POST(self):
        if self.path != '/v1/chat/completions':
            return self.send(404, {'error': 'nie ma'})
        d = self.device()
        if not d:
            return self.send(400, {'error': 'brak identyfikatora telefonu'})
        n = int(self.headers.get('Content-Length') or 0)
        if n > 64 * 1024:
            return self.send(413, {'error': 'za długie'})
        raw = self.rfile.read(n)
        st = info(d)
        if st['left'] <= 0:
            return self.send(429, {'error': 'credits', 'message': 'Skończyły się kredyty', 'dziobsi': st})
        # odpowiedź nie dłuższa niż zostało kredytów
        try:
            req = json.loads(raw)
            req['max_tokens'] = max(8, min(int(req.get('max_tokens') or 160), 160, st['left'] - PER_QUESTION if st['left'] > PER_QUESTION + 8 else 8))
            req['stream'] = False
            raw = json.dumps(req).encode()
        except Exception:
            return self.send(400, {'error': 'zły format'})
        up = urllib.request.Request(UPSTREAM + '/v1/chat/completions', data=raw, method='POST',
                                    headers={'Content-Type': 'application/json', 'Authorization': self.headers.get('Authorization', '')})
        try:
            with urllib.request.urlopen(up, timeout=170) as r:
                out = json.loads(r.read())
        except urllib.error.HTTPError as e:
            return self.send(e.code, {'error': 'model: błąd ' + str(e.code)})
        except Exception as e:
            return self.send(502, {'error': 'model nie odpowiada'})
        cost = int((out.get('usage') or {}).get('completion_tokens') or 0) + PER_QUESTION
        charge(d, cost)
        out['dziobsi'] = {**info(d), 'cost': cost}
        self.send(200, out)


if __name__ == '__main__':
    ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()

#!/usr/bin/env python3
"""DziobSi – kredyty dzienne.
Stoi między nginx a llama-server: sprawdza kredyty, przekazuje pytanie do modelu, liczy koszt odpowiedzi.

Koszt jednej odpowiedzi = liczba tokenów odpowiedzi + 10 za pytanie.

Kredyty odnawiają się codziennie o północy (czas serwera) – niewykorzystane NIE przechodzą na kolejny dzień (nie sumują się). Przydział na dziś liczy się raz, rano:
  * moc serwera = zmierzona szybkość modelu × liczba odpowiedzi naraz × cała doba,
  * pula na dziś = moc × CREDITS_TARGET (min. 75%) × korekta z wczoraj
    (jeśli wczoraj serwer był wykorzystany mniej niż w 75%, dziś rozdaje więcej, i odwrotnie),
  * na telefon = pula / liczba osób z wczoraj zaokrąglona w górę do pełnych kroków po CREDITS_STEP (3),
    więc przydział zmienia się dopiero co ~3 osoby, a nie przy każdej.
Gdy dziś przyjdzie więcej osób, niż było wczoraj, i pula się skończy, NIKOMU nie odejmujemy kredytów –
każdy dostaje swój dzienny przydział, a DziobSi po prostu odpowiada wolniej (bez kolejki – wszystkie pytania liczą się naraz).

Ustawienia (zmienne środowiskowe usługi): CREDITS_LIMIT (0 = automatycznie; liczba = stały przydział),
CREDITS_TARGET (0.75), CREDITS_STEP (3), CREDITS_START_USERS (30, pierwszy dzień), CREDITS_MIN (500), SLOTS.
Tylko biblioteka standardowa Pythona."""
import json, math, os, re, secrets, sqlite3, threading, time, urllib.request, urllib.error
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler

FIXED = int(os.environ.get('CREDITS_LIMIT', '0'))
TARGET = max(0.75, float(os.environ.get('CREDITS_TARGET', '0.75')))
STEP = max(1, int(os.environ.get('CREDITS_STEP', '3')))
START_USERS = int(os.environ.get('CREDITS_START_USERS', '30'))
MIN_LIMIT = int(os.environ.get('CREDITS_MIN', '500'))
SLOTS = max(1, int(os.environ.get('SLOTS', '2')))
PER_QUESTION = 10
# nagroda za reklamy: 10 obejrzanych reklam (każda min. 30 s) = +10 000 kredytów na dziś; maks. kilka nagród dziennie
AD_SECONDS = int(os.environ.get('AD_SECONDS', '30'))
AD_PER_REWARD = int(os.environ.get('AD_PER_REWARD', '10'))
AD_REWARD = int(os.environ.get('AD_REWARD', '10000'))
AD_MAX_REWARDS = int(os.environ.get('AD_MAX_REWARDS', '3'))
# duży pakiet: 20 reklam po 35 s = +50 000 kredytów na dziś
AD2_SECONDS = int(os.environ.get('AD2_SECONDS', '35'))
AD2_PER_REWARD = int(os.environ.get('AD2_PER_REWARD', '20'))
AD2_REWARD = int(os.environ.get('AD2_REWARD', '50000'))
AD2_MAX_REWARDS = int(os.environ.get('AD2_MAX_REWARDS', '1'))
TIERS = {
    'small': {'table': 'ads', 'seconds': AD_SECONDS, 'need': AD_PER_REWARD, 'reward': AD_REWARD, 'max': AD_MAX_REWARDS},
    'big': {'table': 'ads_big', 'seconds': AD2_SECONDS, 'need': AD2_PER_REWARD, 'reward': AD2_REWARD, 'max': AD2_MAX_REWARDS},
}
UPSTREAM = os.environ.get('UPSTREAM', 'http://127.0.0.1:8080')
UPSTREAM_FAST = os.environ.get('UPSTREAM_FAST', '')  # model zwykły (1.5B); puste = główny
UPSTREAM_VISION = os.environ.get('UPSTREAM_VISION', '')  # rozpoznawanie zdjęć; puste = brak
UPSTREAM_BIG = os.environ.get('UPSTREAM_BIG', '')  # drugi, największy model (tryb maksymalny); puste = główny
UPSTREAM_TINY = os.environ.get('UPSTREAM_TINY', '')  # model błyskawiczny (najmniejszy); puste = zwykły albo główny
# telefony jako dodatkowe serwery (łączą się tunelem SSH): PHONES="szybki=http://127.0.0.1:9101,mini=http://127.0.0.1:9102"
PHONES = {k.strip(): v.strip() for k, v in (x.split('=', 1) for x in os.environ.get('PHONES', '').split(',') if '=' in x)}
PHONE_MIN_TPS = float(os.environ.get('PHONE_MIN_TPS', '12'))  # wolniejszy telefon nie dostaje pytań (nie zdążyłby w limicie czasu)
PHONE_SLOTS = int(os.environ.get('PHONE_SLOTS', '1'))          # ile pytań naraz na jeden telefon
DB = os.environ.get('CREDITS_DB', '/var/lib/dziobsi/credits.db')
PORT = int(os.environ.get('PORT', '8090'))

lock = threading.Lock()
db = sqlite3.connect(DB, check_same_thread=False)
db.executescript('''
CREATE TABLE IF NOT EXISTS usage (device TEXT, day TEXT, used INTEGER, PRIMARY KEY (device, day));
CREATE TABLE IF NOT EXISTS days (day TEXT PRIMARY KEY, per_user INTEGER, budget INTEGER, capacity INTEGER, boost REAL, users_basis INTEGER);
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v REAL);
CREATE TABLE IF NOT EXISTS ads (device TEXT, day TEXT, watched INTEGER, bonus INTEGER, PRIMARY KEY (device, day));
CREATE TABLE IF NOT EXISTS ad_tokens (token TEXT PRIMARY KEY, device TEXT, started REAL);
CREATE TABLE IF NOT EXISTS ads_big (device TEXT, day TEXT, watched INTEGER, bonus INTEGER, PRIMARY KEY (device, day));
CREATE TABLE IF NOT EXISTS ad_tokens2 (token TEXT PRIMARY KEY, device TEXT, started REAL, tier TEXT);
''')
db.commit()
DEVICE_RE = re.compile(r'^[A-Za-z0-9_-]{8,64}$')


def today(now=None):
    return time.strftime('%Y-%m-%d', time.localtime(now or time.time()))


def seconds_to_midnight(now=None):
    now = now or time.time()
    t = time.localtime(now)
    midnight = time.mktime((t.tm_year, t.tm_mon, t.tm_mday + 1, 0, 0, 0, 0, 0, -1))
    return max(1, int(midnight - now))


def meta(k, default):
    row = db.execute('SELECT v FROM meta WHERE k=?', (k,)).fetchone()
    return row[0] if row else default


def capacity_per_day():
    """ile tokenów serwer zrobi przez dobę przy pełnym obciążeniu (z pomiarów szybkości modelu)"""
    tps = meta('tps', 8.0)  # tokeny/s jednej odpowiedzi
    return int(tps * SLOTS * 0.7 * 86400)  # 0.7 – kilka odpowiedzi naraz dzieli procesor


def plan(day):
    """przydział na dany dzień – liczony raz (przy pierwszym pytaniu dnia) i potem stały"""
    row = db.execute('SELECT per_user, budget, users_basis FROM days WHERE day=?', (day,)).fetchone()
    if row:
        return {'per_user': FIXED or row[0], 'budget': row[1], 'users_basis': row[2]}
    cap = capacity_per_day()
    prev = db.execute('SELECT day, capacity, boost FROM days WHERE day<? ORDER BY day DESC LIMIT 1', (day,)).fetchone()
    boost, users = 1.0, START_USERS
    if prev:
        pday, pcap, pboost = prev
        users_prev, used_prev = db.execute('SELECT COUNT(*), COALESCE(SUM(used),0) FROM usage WHERE day=?', (pday,)).fetchone()
        if users_prev:
            users = users_prev
            util = used_prev / max(1, pcap)
            # wykorzystanie poniżej 75% -> rozdaj więcej; powyżej -> trochę mniej (ale pula nigdy poniżej 75% mocy)
            boost = min(50.0, max(1.0, (pboost or 1.0) * min(2.0, max(0.5, TARGET / max(util, 0.01)))))
    users_basis = max(STEP, math.ceil(users / STEP) * STEP)  # zmiana dopiero co ~3 osoby
    budget = int(cap * TARGET * boost)
    per_user = FIXED or max(MIN_LIMIT, int(budget / users_basis) // 50 * 50)
    db.execute('INSERT OR REPLACE INTO days VALUES (?,?,?,?,?,?)', (day, per_user, budget, cap, boost, users_basis))
    db.commit()
    return {'per_user': per_user, 'budget': budget, 'users_basis': users_basis}


def info(device):
    """kredyty na DZIŚ: dzienny przydział + nagrody za reklamy z dzisiaj.
    Niewykorzystane kredyty NIE przechodzą na następny dzień – o północy każdy zaczyna od nowa."""
    with lock:
        day = today()
        p = plan(day)
        row = db.execute('SELECT used FROM usage WHERE device=? AND day=?', (device, day)).fetchone()
        used = row[0] if row else 0
        total = db.execute('SELECT COALESCE(SUM(used),0) FROM usage WHERE day=?', (day,)).fetchone()[0]
        tiers = {k: (db.execute(f"SELECT watched, bonus FROM {t['table']} WHERE device=? AND day=?", (device, day)).fetchone() or (0, 0)) for k, t in TIERS.items()}
    bonus = sum(b for _, b in tiers.values())
    def tinfo(k):
        t = TIERS[k]; watched, b = tiers[k]
        return {'watched': watched % t['need'], 'need': t['need'], 'seconds': t['seconds'], 'reward': t['reward'],
                'rewards_left': max(0, t['max'] - (b // t['reward'] if t['reward'] else 0))}
    limit = p['per_user'] + bonus
    return {'limit': limit, 'left': max(0, limit - used), 'used': used, 'bonus': bonus, 'daily_limit': p['per_user'],
            'ads': tinfo('small'), 'ads_big': tinfo('big'), 'carry_over': False,
            'reset_in': seconds_to_midnight(), 'daily': True, 'people_basis': p['users_basis'],
            'slow': bool(total >= p['budget'] and not FIXED),
            'models': ['dokladny', 'szybki', 'mini'] + (['max'] if UPSTREAM_BIG else []) + (['wzrok'] if UPSTREAM_VISION else [])}


def charge(device, cost):
    with lock:
        db.execute('INSERT INTO usage (device, day, used) VALUES (?,?,?) ON CONFLICT(device, day) DO UPDATE SET used=used+?',
                   (device, today(), cost, cost))
        db.commit()


def ad_start(device, tier):
    with lock:
        now = time.time()
        db.execute('DELETE FROM ad_tokens2 WHERE started<?', (now - 3600,))
        if db.execute('SELECT COUNT(*) FROM ad_tokens2 WHERE device=?', (device,)).fetchone()[0] >= 5:
            db.execute('DELETE FROM ad_tokens2 WHERE device=?', (device,))
        tok = secrets.token_hex(16)
        db.execute('INSERT INTO ad_tokens2 VALUES (?,?,?,?)', (tok, device, now, tier))
        db.commit()
    return tok


def ad_done(device, tok):
    """reklama zaliczona tylko, gdy od startu minęło co najmniej tyle sekund, ile trwa reklama w pakiecie (serwer sam mierzy czas)"""
    with lock:
        day, now = today(), time.time()
        row = db.execute('SELECT device, started, tier FROM ad_tokens2 WHERE token=?', (tok,)).fetchone()
        if not row or row[0] != device or row[2] not in TIERS:
            return 'zła reklama'
        t = TIERS[row[2]]
        if now - row[1] < t['seconds'] - 1:
            return 'reklama trwała za krótko'
        db.execute('DELETE FROM ad_tokens2 WHERE token=?', (tok,))
        a = db.execute(f"SELECT watched, bonus FROM {t['table']} WHERE device=? AND day=?", (device, day)).fetchone()
        watched, bonus = (a or (0, 0))
        if t['reward'] and bonus // t['reward'] >= t['max']:
            return 'limit nagród na dziś'
        watched += 1
        if watched % t['need'] == 0:
            bonus += t['reward']
        db.execute(f"INSERT OR REPLACE INTO {t['table']} VALUES (?,?,?,?)", (device, day, watched, bonus))
        db.commit()
    return None


def learn_speed(out):
    """średnia szybkość modelu (tokeny/s) – z niej liczy się moc serwera na kolejny dzień"""
    tps = (out.get('timings') or {}).get('predicted_per_second') or 0
    if 0.5 < tps < 500:
        with lock:
            old = meta('tps', None)
            db.execute('INSERT OR REPLACE INTO meta VALUES (?,?)', ('tps', tps if old is None else old * 0.95 + tps * 0.05))
            db.commit()


# ---- telefony: stan (połączony?, szybkość, zajęty?) sprawdzany w tle
phone = {u: {'ok': False, 'tps': None, 'busy': 0, 'bench': 0} for u in PHONES.values()}
def phone_usable(u):
    st = phone.get(u)
    return bool(st and st['ok'] and st['busy'] < PHONE_SLOTS and (st['tps'] or 0) >= PHONE_MIN_TPS)
def phone_tps(u, tps):
    st = phone.get(u)
    if st and 0.2 < (tps or 0) < 500:
        st['tps'] = tps if st['tps'] is None else st['tps'] * 0.8 + tps * 0.2
def phone_watch():
    while True:
        for u, st in phone.items():
            try:
                with urllib.request.urlopen(u + '/health', timeout=3) as r:
                    ok = r.status == 200
            except Exception:
                ok = False
            if ok and not st['ok']:
                st['bench'] = 0  # dopiero się połączył – zmierz szybkość
            st['ok'] = ok
            if ok and st['busy'] == 0 and time.time() - st['bench'] > 600:
                # krótki pomiar szybkości (bez użytkownika) co 10 min
                st['bench'] = time.time()
                try:
                    body = json.dumps({'messages': [{'role': 'user', 'content': 'Opowiedz krótko, czym jest tęcza.'}], 'max_tokens': 32, 'temperature': 0.3}).encode()
                    q = urllib.request.Request(u + '/v1/chat/completions', data=body, method='POST', headers={'Content-Type': 'application/json'})
                    with urllib.request.urlopen(q, timeout=120) as r:
                        phone_tps(u, (json.loads(r.read()).get('timings') or {}).get('predicted_per_second'))
                except Exception:
                    st['ok'] = False
        time.sleep(15)


def cleanup():
    with lock:
        old = today(time.time() - 40 * 86400)
        db.execute('DELETE FROM usage WHERE day<?', (old,))
        db.execute('DELETE FROM days WHERE day<?', (old,))
        db.execute('DELETE FROM ads WHERE day<?', (old,))
        db.execute('DELETE FROM ads_big WHERE day<?', (old,))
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
        if self.path == '/phones':  # tylko lokalnie (nginx tego nie udostępnia): stan telefonów-serwerów
            return self.send(200, {r: {'połączony': phone[u]['ok'], 'tokeny_na_s': round(phone[u]['tps'] or 0, 1), 'zajęty': phone[u]['busy'],
                                       'dostaje_pytania': phone_usable(u) or (phone[u]['ok'] and phone[u]['busy'] >= PHONE_SLOTS)} for r, u in PHONES.items()})
        if self.path == '/health':
            return self.send(200, {'status': 'ok'})
        self.send(404, {'error': 'nie ma'})

    def ask(self, raw):
        u, r = self.open_up(raw)
        out = {}
        try:
            with r:
                out = json.loads(r.read())
            return out
        finally:
            self.done_up(u, out.get('timings'))

    def upstreams(self):
        """kolejność serwerów dla tego pytania: najpierw wolny i dość szybki telefon, potem VPS"""
        m = getattr(self, 'model', '')
        order = {'szybki': ['szybki'], 'mini': ['mini', 'szybki']}.get(m, [])
        out = [PHONES[r] for r in order if r in PHONES and phone_usable(PHONES[r])]
        return out + [self.upstream()]

    def open_up(self, raw):
        """połączenie z pierwszym działającym serwerem (telefon się rozłączył → od razu VPS)"""
        last = None
        for u in self.upstreams():
            if u in phone:
                with lock:  # rezerwacja telefonu (dwa pytania naraz nie trafią na jeden telefon)
                    if not phone_usable(u): continue
                    phone[u]['busy'] += 1
            req = urllib.request.Request(u + '/v1/chat/completions', data=raw, method='POST',
                                         headers={'Content-Type': 'application/json', 'Authorization': self.headers.get('Authorization', '')})
            try:
                r = urllib.request.urlopen(req, timeout=300 if u not in phone else 20)
                return u, r
            except urllib.error.HTTPError as e:
                if u in phone: phone[u]['ok'] = False; phone[u]['busy'] -= 1; last = e; continue
                raise
            except Exception as e:
                if u in phone: phone[u]['ok'] = False; phone[u]['busy'] -= 1
                last = e
        raise last or Exception('brak serwera')

    def done_up(self, u, timings):
        if u in phone:
            phone[u]['busy'] = max(0, phone[u]['busy'] - 1)
            phone_tps(u, (timings or {}).get('predicted_per_second'))
        elif timings:
            learn_speed({'timings': timings})

    def upstream(self):
        m = getattr(self, 'model', '')
        if m == 'wzrok':
            return UPSTREAM_VISION
        if m == 'max':
            return UPSTREAM_BIG or UPSTREAM
        if m == 'mini':
            return UPSTREAM_TINY or UPSTREAM_FAST or UPSTREAM
        if m == 'szybki':
            return UPSTREAM_FAST or UPSTREAM
        return UPSTREAM

    def relay(self, d, raw):
        """odpowiedź na bieżąco (strumień): pierwsze słowa po ~1 s zamiast czekania na całość"""
        try:
            u, r = self.open_up(raw)
        except urllib.error.HTTPError as e:
            return self.send(e.code, {'error': 'model: błąd ' + str(e.code)})
        except Exception:
            return self.send(502, {'error': 'model nie odpowiada'})
        self.send_response(200)
        self.send_header('Content-Type', 'text/event-stream; charset=utf-8')
        self.send_header('Cache-Control', 'no-cache')
        self.send_header('X-Accel-Buffering', 'no')
        self.send_header('Connection', 'close')
        self.end_headers()
        self.close_connection = True
        pieces, usage, timings, alive = 0, None, None, True
        try:
            with r:
                for line in r:
                    if not line.startswith(b'data:'):
                        continue
                    payload = line[5:].strip()
                    if payload == b'[DONE]':
                        break
                    try:
                        j = json.loads(payload)
                    except Exception:
                        continue
                    if j.get('usage'):
                        usage = j['usage']
                    if j.get('timings'):
                        timings = j['timings']
                        j.pop('timings', None)
                    ch = (j.get('choices') or [{}])[0] if j.get('choices') else {}
                    if (ch.get('delta') or {}).get('content'):
                        pieces += 1
                    if alive:
                        try:
                            self.wfile.write(b'data: ' + json.dumps(j, ensure_ascii=False).encode() + b'\n\n')
                            self.wfile.flush()
                        except Exception:
                            alive = False  # telefon się rozłączył – liczymy to, co policzył model
        except Exception:
            pass
        self.done_up(u, timings)
        cost = int((usage or {}).get('completion_tokens') or pieces) + PER_QUESTION
        charge(d, cost)
        if alive:
            try:
                self.wfile.write(b'data: ' + json.dumps({'dziobsi': {**info(d), 'cost': cost}}, ensure_ascii=False).encode() + b'\n\ndata: [DONE]\n\n')
                self.wfile.flush()
            except Exception:
                pass

    def do_POST(self):
        if self.path in ('/credits/ad/start', '/credits/ad/done'):
            d = self.device()
            if not d:
                return self.send(400, {'error': 'brak identyfikatora telefonu'})
            n = int(self.headers.get('Content-Length') or 0)
            try:
                body = json.loads(self.rfile.read(min(n, 1024)) or b'{}') if n else {}
            except Exception:
                return self.send(400, {'error': 'zły format'})
            if self.path.endswith('/start'):
                tier = 'big' if body.get('tier') == 'big' else 'small'
                st = info(d)
                if st['ads_big' if tier == 'big' else 'ads']['rewards_left'] <= 0:
                    return self.send(429, {'error': 'limit nagród na dziś', 'dziobsi': st})
                return self.send(200, {'token': ad_start(d, tier), 'seconds': TIERS[tier]['seconds'], 'tier': tier})
            tok = str(body.get('token') or '')
            err = ad_done(d, tok)
            return self.send(400 if err else 200, {'error': err, 'dziobsi': info(d)} if err else {'ok': True, 'dziobsi': info(d)})
        if self.path != '/v1/chat/completions':
            return self.send(404, {'error': 'nie ma'})
        d = self.device()
        if not d:
            return self.send(400, {'error': 'brak identyfikatora telefonu'})
        n = int(self.headers.get('Content-Length') or 0)
        if n > 700 * 1024:
            return self.send(413, {'error': 'za długie'})
        raw = self.rfile.read(n)
        st = info(d)
        if st['left'] <= 0:
            return self.send(429, {'error': 'credits', 'message': 'Skończyły się dzisiejsze kredyty', 'dziobsi': st})
        # odpowiedź nie dłuższa niż zostało kredytów
        try:
            req = json.loads(raw)
            req['max_tokens'] = max(8, min(int(req.get('max_tokens') or 160), 400 if str(req.get('model') or '') == 'max' else 160, st['left'] - PER_QUESTION if st['left'] > PER_QUESTION + 8 else 8))
            stream = bool(req.get('stream'))
            self.model = str(req.get('model') or '')
            if self.model == 'wzrok' and not UPSTREAM_VISION:
                return self.send(503, {'error': 'brak rozpoznawania zdjęć na serwerze'})
            if self.model != 'wzrok' and n > 64 * 1024:
                return self.send(413, {'error': 'za długie'})
            if stream:
                req['stream_options'] = {'include_usage': True}
            raw = json.dumps(req).encode()
        except Exception:
            return self.send(400, {'error': 'zły format'})
        if stream:
            return self.relay(d, raw)
        try:
            # bez kolejki: każde pytanie od razu trafia do modelu; przy tłoku wszystkie liczą się razem, tylko wolniej
            out = self.ask(raw)
        except urllib.error.HTTPError as e:
            return self.send(e.code, {'error': 'model: błąd ' + str(e.code)})
        except Exception:
            return self.send(502, {'error': 'model nie odpowiada'})
        cost = int((out.get('usage') or {}).get('completion_tokens') or 0) + PER_QUESTION
        charge(d, cost)
        out.pop('timings', None)
        out['dziobsi'] = {**info(d), 'cost': cost}
        self.send(200, out)


if __name__ == '__main__':
    cleanup()
    if phone:
        threading.Thread(target=phone_watch, daemon=True).start()
    ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()

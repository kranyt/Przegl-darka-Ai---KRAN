#!/usr/bin/env bash
# DziobSi – WSPÓLNY serwer Mózgu AI dla wszystkich użytkowników aplikacji (VPS, Ubuntu 24.04 LTS lub nowsze).
# Silnik: llama.cpp (llama-server) + polskie modele językowe (licencje: LICENCJE.txt).
# Ustawione na: szybkie odpowiedzi, mało RAM-u, kilka rozmów naraz, limity na osobę (ochrona przed zapchaniem).
#
# Uruchom na serwerze (jako root):
#   curl -fsSL https://raw.githubusercontent.com/kranyt/Przegl-darka-Ai---KRAN/ccr-b750805c-pi5q7j/scripts/vps/install.sh | sudo bash
# Opcje (zmienne przed „bash”):
#   MODEL=duzy (4.5B, mądrzejszy; domyślnie przy 6 GB RAM i więcej) | standard (1.5B) | lekki (1.5B, najmniej RAM)
#   EXTRA=0 (bez dodatkowych modeli: zwykłego i błyskawicznego)
#   DOMAIN=twoja.domena.pl   HTTPS=0 (tylko test, bez certyfikatu)
#   CREDITS_LIMIT=0 (kredyty dzienne liczone automatycznie z liczby osób; liczba = stały przydział na telefon)
#   CREDITS_TARGET=0.75 (serwer wykorzystany min. w 75%)  CREDITS_STEP=3 (przydział zmienia się co ~3 osoby)
set -euo pipefail

MODEL="${MODEL:-auto}"              # auto | duzy | standard | lekki
CREDITS_LIMIT="${CREDITS_LIMIT:-0}"
CREDITS_TARGET="${CREDITS_TARGET:-0.75}"
CREDITS_STEP="${CREDITS_STEP:-3}"
SRC="https://raw.githubusercontent.com/kranyt/Przegl-darka-Ai---KRAN/ccr-b750805c-pi5q7j/scripts/vps"
HTTPS="${HTTPS:-1}"
DOMAIN="${DOMAIN:-$(hostname -f)}"  # na OVH: vps-xxxxxxxx.vps.ovh.net – działa od razu, bez kupowania domeny
DIR=/opt/dziobsi
PORT=8080
SLOTS="${SLOTS:-}"                  # ile odpowiedzi liczy się naraz (puste = dobór do rdzeni); nikt nie czeka w kolejce – przy tłoku każda liczy się trochę dłużej

log() { printf '\n\033[1;33m🐦 [%s] %s\033[0m\n' "$(date +%T)" "$*"; }
[ "$(id -u)" = 0 ] || { echo "Uruchom jako root (sudo)."; exit 1; }

CORES=$(nproc)
RAM_MB=$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)
log "Serwer: ${CORES} rdzeni, ${RAM_MB} MB RAM, adres: ${DOMAIN}"
[ "$MODEL" = auto ] && { [ "$RAM_MB" -ge 6000 ] && MODEL=duzy || MODEL=standard; }
# kilka rozmów naraz: każda ma własny kontekst 2048 (q8_0 – ok. 15 MB na rozmowę przy tym modelu)
[ -n "$SLOTS" ] || SLOTS=$(( CORES >= 8 ? 12 : CORES >= 4 ? 8 : 6 ))

# Mały serwer: plik wymiany, żeby kompilacja się nie wywróciła (model i tak działa w RAM)
if [ "$RAM_MB" -lt 3000 ] && ! swapon --show | grep -q .; then
  log "Mało RAM-u – dodaję 2 GB pliku wymiany (tylko na czas kompilacji i na zapas)"
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  sysctl -q vm.swappiness=10; echo 'vm.swappiness=10' > /etc/sysctl.d/99-dziobsi.conf
fi

log "Instaluję narzędzia"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq build-essential cmake git curl ca-certificates openssl libcurl4-openssl-dev libssl-dev >/dev/null

log "Pobieram i kompiluję llama.cpp pod TEN procesor (najszybsza wersja)"
TAG=$(curl -fsSL --max-time 20 https://api.github.com/repos/ggml-org/llama.cpp/releases/latest | grep -oP '"tag_name":\s*"\K[^"]+' || true)
if [ -x "$DIR/llama-server" ] && [ -n "$TAG" ] && [ "$(cat "$DIR/llama.cpp-version" 2>/dev/null)" = "$TAG" ] && [ "${REBUILD:-0}" != 1 ]; then
  echo "   llama.cpp $TAG już skompilowany – pomijam (REBUILD=1 wymusza)"
else
rm -rf /tmp/llama.cpp
git clone -q --depth 1 ${TAG:+--branch "$TAG"} https://github.com/ggml-org/llama.cpp /tmp/llama.cpp
JOBS=$(( RAM_MB / 1500 )); [ "$JOBS" -lt 1 ] && JOBS=1; [ "$JOBS" -gt "$CORES" ] && JOBS=$CORES
cmake -S /tmp/llama.cpp -B /tmp/llama.cpp/build -DCMAKE_BUILD_TYPE=Release -DGGML_NATIVE=ON -DBUILD_SHARED_LIBS=OFF \
  -DLLAMA_BUILD_TESTS=OFF -DLLAMA_BUILD_EXAMPLES=OFF >/dev/null
cmake --build /tmp/llama.cpp/build --config Release -j "$JOBS" --target llama-server >/dev/null
mkdir -p "$DIR/models"
install -m 755 /tmp/llama.cpp/build/bin/llama-server "$DIR/llama-server"
echo "${TAG:-master}" > "$DIR/llama.cpp-version"
rm -rf /tmp/llama.cpp
fi
mkdir -p "$DIR/models"

log "Pobieram główny model AI (${MODEL})"
hf_file() { # repozytorium + nazwa pliku GGUF w danej kwantyzacji (szukane w Hugging Face)
  local name="$1" quant="$2" repo f
  for repo in $(curl -fsSL --max-time 20 "https://huggingface.co/api/models?search=${name}&limit=20" | grep -oP '"id":"\K[^"]+' | grep -i gguf); do
    f=$(curl -fsSL --max-time 20 "https://huggingface.co/api/models/$repo" | grep -oP '"rfilename":"\K[^"]+' | grep -i "$quant" | grep -i '\.gguf$' | grep -vi 'imatrix\|mmproj' | head -1)
    [ -n "$f" ] && { echo "$repo/$f"; return; }
  done
}
case "$MODEL" in
  duzy) PICK=$(hf_file Bielik-4.5B-v3.0-Instruct Q4_K_M) ;;
  lekki) PICK="second-state/Bielik-1.5B-v3.0-Instruct-GGUF/Bielik-1.5B-v3.0-Instruct-Q3_K_M.gguf" ;;
  *) PICK="second-state/Bielik-1.5B-v3.0-Instruct-GGUF/Bielik-1.5B-v3.0-Instruct-Q4_K_M.gguf" ;;
esac
[ -n "${PICK:-}" ] || { echo "Nie znalazłem modelu ${MODEL} – spróbuj MODEL=standard"; exit 1; }
REPO=$(echo "$PICK" | cut -d/ -f1-2); FILE=$(echo "$PICK" | cut -d/ -f3-)
echo "   główny model: ${MODEL}"
[ -s "$DIR/models/$FILE" ] || { curl -fL --retry 4 -o "$DIR/models/$FILE.part" "https://huggingface.co/$REPO/resolve/main/$FILE" && mv -f "$DIR/models/$FILE.part" "$DIR/models/$FILE"; }
[ -s "$DIR/models/$FILE" ] || { echo "Nie udało się pobrać modelu"; exit 1; }
echo "$REPO/$FILE" > "$DIR/model"
# dodatkowe modele – w aplikacji: Ustawienia → Dokładność (suwak)
#   szybki = 1.5B Q4_K_M (domyślny w aplikacji), mini = 1.5B w najmniejszej kwantyzacji (najszybszy, najsłabszy)
B15=second-state/Bielik-1.5B-v3.0-Instruct-GGUF
get_model() { # $1 = lista plików do spróbowania (pierwszy, który się pobierze); wypisuje nazwę pliku
  local f
  for f in $1; do
    [ -s "$DIR/models/$f" ] && { echo "$f"; return; }
    curl -fsL --retry 3 -o "$DIR/models/$f.part" "https://huggingface.co/$B15/resolve/main/$f" && mv -f "$DIR/models/$f.part" "$DIR/models/$f" && { echo "$f"; return; }
    rm -f "$DIR/models/$f.part"
  done
}
FAST_FILE=""; TINY_FILE=""
if [ "${EXTRA:-1}" = 1 ]; then
  if [ "$MODEL" = duzy ]; then
    log "Pobieram model zwykły (szybki)"
    FAST_FILE=$(get_model "Bielik-1.5B-v3.0-Instruct-Q4_K_M.gguf")
  fi
  # tryb błyskawiczny = model zwykły z krótszą odpowiedzią (najmocniej ściśnięty model pisał bełkot – test 3000 pytań)
  systemctl disable --now dziobsi-mini 2>/dev/null || true; rm -f /etc/systemd/system/dziobsi-mini.service "$DIR"/models/Bielik-1.5B-v3.0-Instruct-Q2_K.gguf "$DIR"/models/Bielik-1.5B-v3.0-Instruct-Q3_K_S.gguf
fi
# drugi, największy model do trybu maksymalnego (bez limitu czasu) – tylko gdy jest dość RAM i miejsca na dysku
BIG_FILE=""; BIG_PORT=8084
FREE_MB=$(df --output=avail -m "$DIR" | tail -1)
if [ "${BIG:-1}" = 1 ] && [ "${EXTRA:-1}" = 1 ]; then
  BPICK=""
  if [ "$RAM_MB" -ge 22000 ] && [ "$FREE_MB" -ge 9000 ]; then BPICK=$(hf_file Bielik-11B-v2.3-Instruct Q4_K_M)
  # test optymalizacji: 7B w Q3_K_M = ok. 1 GB mniej RAM niż Q4_K_M, ta sama szybkość, bez gorszych odpowiedzi w teście
  elif [ "$RAM_MB" -ge 15000 ] && [ "$FREE_MB" -ge 6000 ]; then BPICK=$(hf_file Bielik-7B-Instruct-v0.1 Q4_K_S)
  elif [ "$RAM_MB" -ge 11500 ] && [ "$FREE_MB" -ge 5000 ]; then BPICK=$(hf_file Bielik-7B-Instruct-v0.1 Q3_K_M); fi
  # stare wersje dużego modelu (inne ściśnięcie) – usuwamy, żeby nie zajmowały dysku
  for old in "$DIR"/models/bielik-7b-instruct-v0.1.*.gguf; do [ -e "$old" ] && [ "$(basename "$old")" != "$(basename "${BPICK:-x}")" ] && rm -f "$old"; done
  if [ -n "$BPICK" ]; then
    log "Pobieram największy model (tryb maksymalny)"
    BREPO=$(echo "$BPICK" | cut -d/ -f1-2); BIG_FILE=$(echo "$BPICK" | cut -d/ -f3-)
    [ -s "$DIR/models/$BIG_FILE" ] || { curl -fL --retry 4 -o "$DIR/models/$BIG_FILE.part" "https://huggingface.co/$BREPO/resolve/main/$BIG_FILE" && mv -f "$DIR/models/$BIG_FILE.part" "$DIR/models/$BIG_FILE"; } || { rm -f "$DIR/models/$BIG_FILE.part"; BIG_FILE=""; }
  fi
fi
echo "   zwykły: $([ -n "$FAST_FILE" ] && echo tak || echo "główny") · maksymalny: $([ -n "$BIG_FILE" ] && echo "osobny, największy model" || echo "główny model")"
FAST_PORT=8081; TINY_PORT=8082; VISION_PORT=8083
# rozpoznawanie zdjęć: mały model widzący obrazy (opisuje, co jest na zdjęciu) + jego „oko” (mmproj)
VIS_FILE=""; VIS_PROJ=""
if [ "${VISION:-1}" = 1 ] && [ "$RAM_MB" -ge 3500 ]; then
  log "Pobieram model do rozpoznawania zdjęć"
  for VREPO in ggml-org/SmolVLM2-500M-Video-Instruct-GGUF ggml-org/SmolVLM-500M-Instruct-GGUF ggml-org/SmolVLM2-256M-Video-Instruct-GGUF; do
    LIST=$(curl -fsSL --max-time 20 "https://huggingface.co/api/models/$VREPO" | grep -oP '"rfilename":"\K[^"]+\.gguf' || true)
    M=$(echo "$LIST" | grep -vi mmproj | grep -i 'Q8_0' | head -1); [ -n "$M" ] || M=$(echo "$LIST" | grep -vi mmproj | head -1)
    J=$(echo "$LIST" | grep -i mmproj | grep -i 'Q8_0' | head -1); [ -n "$J" ] || J=$(echo "$LIST" | grep -i mmproj | head -1)
    [ -n "$M" ] && [ -n "$J" ] || continue
    ok=1
    for f in "$M" "$J"; do
      [ -s "$DIR/models/$f" ] || { curl -fsL --retry 3 -o "$DIR/models/$f.part" "https://huggingface.co/$VREPO/resolve/main/$f" && mv -f "$DIR/models/$f.part" "$DIR/models/$f"; } || { rm -f "$DIR/models/$f.part"; ok=0; }
    done
    [ "$ok" = 1 ] && { VIS_FILE=$M; VIS_PROJ=$J; break; }
  done
fi
echo "   rozpoznawanie zdjęć: $([ -n "$VIS_FILE" ] && echo tak || echo brak)"
# model dostaje 90% mocy całego serwera (CPUQuota), 10% zostaje dla nginx, kredytów i SSH
QUOTA=$(( CORES * 90 ))

log "Tworzę klucz aplikacji i użytkownika usługi"
id dziobsi >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin dziobsi
# telefony jako dodatkowe serwery: łączą się tunelem SSH na konto bez powłoki, które pozwala TYLKO wystawić jeden port na 127.0.0.1
id dziobsi-tel >/dev/null 2>&1 || useradd --create-home --shell /usr/sbin/nologin dziobsi-tel
install -d -m 700 -o dziobsi-tel -g dziobsi-tel /home/dziobsi-tel/.ssh
touch /home/dziobsi-tel/.ssh/authorized_keys; chown dziobsi-tel:dziobsi-tel /home/dziobsi-tel/.ssh/authorized_keys; chmod 600 /home/dziobsi-tel/.ssh/authorized_keys
cat > /usr/local/bin/dziobsi-telefon <<'TEL'
#!/usr/bin/env bash
# dziobsi-telefon zwykly|blyskawiczny 'ssh-ed25519 AAAA… nazwa'   – dodaje telefon
# dziobsi-telefon usun zwykly|blyskawiczny                          – odłącza telefon
# dziobsi-telefon stan                                              – czy telefony są połączone i jak szybkie
set -e
F=/home/dziobsi-tel/.ssh/authorized_keys
port() { case "$1" in zwykly) echo 9101;; blyskawiczny) echo 9102;; *) echo "rola: zwykly albo blyskawiczny" >&2; exit 1;; esac; }
case "${1:-stan}" in
  stan) curl -s http://127.0.0.1:8090/phones; echo;;
  usun) P=$(port "$2"); sed -i "/permitlisten=\"127.0.0.1:$P\"/d" $F; echo "Odłączono telefon ($2).";;
  *) P=$(port "$1"); K="${2:-}"; echo "$K" | grep -qE '^ssh-(ed25519|rsa) [A-Za-z0-9+/=]+' || { echo "Wklej klucz z telefonu (zaczyna się od ssh-ed25519)"; exit 1; }
     sed -i "/permitlisten=\"127.0.0.1:$P\"/d" $F
     echo "restrict,port-forwarding,permitlisten=\"127.0.0.1:$P\",command=\"/usr/sbin/nologin\" $K" >> $F
     echo "✅ Dodano telefon jako serwer: $1 (port $P). Na telefonie uruchom: bash ~/dziobsi-start.sh";;
esac
TEL
chmod 755 /usr/local/bin/dziobsi-telefon
mkdir -p /etc/dziobsi
[ -s /etc/dziobsi/api-key ] || openssl rand -hex 20 > /etc/dziobsi/api-key
chown -R dziobsi: /etc/dziobsi "$DIR"; chmod 600 /etc/dziobsi/api-key

# Ustawienia pod szybkość i mało RAM-u (serwer dla wielu osób):
#  -np SLOTS -c         kilka rozmów naraz, każda z kontekstem 2048 (łączenie w paczki = lepsze wykorzystanie procesora)
#  -n 160               limit długości jednej odpowiedzi (nikt nie zajmie serwera długim tekstem)
#  -ctk/-ctv q8_0 + -fa pamięć rozmowy (KV) o połowę mniejsza, flash attention = szybciej
#  -b/-ub 256           mniejsze bufory obliczeń
#  --cache-ram 64       mała dodatkowa pamięć podręczna zapytań (domyślnie do 8 GB!)
#  --cache-reuse 256    instrukcja i początek rozmowy liczone raz, potem z pamięci = szybki start odpowiedzi
#  -t (rdzenie)         wszystkie rdzenie VPS-a – każde pytanie liczy się na całym procesorze
#  CPUQuota             model może zająć 90% mocy serwera (reszta dla systemu, żeby serwer nie zamarzał)
cat > /etc/systemd/system/dziobsi.service <<UNIT
[Unit]
Description=DziobSi – serwer Mózgu AI
After=network-online.target

[Service]
User=dziobsi
ExecStart=$DIR/llama-server -m $DIR/models/$FILE --host 127.0.0.1 --port $PORT \\
  -c $(( 2048 * SLOTS )) -np $SLOTS -n 160 -b 256 -ub 256 -t $CORES -tb $CORES \\
  -fa on -ctk q8_0 -ctv q8_0 --cache-reuse 256 --cache-ram 64 \\
  --no-ui --api-key-file /etc/dziobsi/api-key --alias dziobsi
Restart=always
RestartSec=3
Nice=-5
CPUQuota=${QUOTA}%
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
ReadOnlyPaths=$DIR /etc/dziobsi
PrivateTmp=true

[Install]
WantedBy=multi-user.target
UNIT
extra_unit() { # $1 nazwa usługi, $2 plik modelu, $3 port, $4 alias
  cat > /etc/systemd/system/$1.service <<UNIT
[Unit]
Description=DziobSi – dodatkowy model ($4)
After=network-online.target

[Service]
User=dziobsi
ExecStart=$DIR/llama-server -m $DIR/models/$2 --host 127.0.0.1 --port $3 \\
  -c $(( 2048 * SLOTS )) -np $SLOTS -n 160 -b 256 -ub 256 -t $CORES -tb $CORES \\
  -fa on -ctk q8_0 -ctv q8_0 --cache-reuse 256 --cache-ram 64 \\
  --no-ui --api-key-file /etc/dziobsi/api-key --alias $4
Restart=always
RestartSec=3
Nice=-5
CPUQuota=${QUOTA}%
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
ReadOnlyPaths=$DIR /etc/dziobsi
PrivateTmp=true

[Install]
WantedBy=multi-user.target
UNIT
}
[ -n "$FAST_FILE" ] && extra_unit dziobsi-fast "$FAST_FILE" $FAST_PORT dziobsi-szybki
if [ -n "$BIG_FILE" ]; then
  extra_unit dziobsi-max "$BIG_FILE" $BIG_PORT dziobsi-max
  # jedna rozmowa naraz, dłuższe odpowiedzi
  sed -i "s#-c \$(( 2048 \* SLOTS )) -np \$SLOTS -n 160#-c 4096 -np 1 -n 400#; s#-c [0-9]* -np [0-9]* -n 160#-c 4096 -np 1 -n 400#" /etc/systemd/system/dziobsi-max.service
fi
if [ -n "$VIS_FILE" ]; then
cat > /etc/systemd/system/dziobsi-vision.service <<UNIT
[Unit]
Description=DziobSi – rozpoznawanie zdjęć
After=network-online.target

[Service]
User=dziobsi
ExecStart=$DIR/llama-server -m $DIR/models/$VIS_FILE --mmproj $DIR/models/$VIS_PROJ --host 127.0.0.1 --port $VISION_PORT \\
  -c 8192 -np 2 -n 200 -t $CORES -tb $CORES --no-ui --api-key-file /etc/dziobsi/api-key --alias dziobsi-wzrok
Restart=always
RestartSec=3
Nice=-5
CPUQuota=${QUOTA}%
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
ReadOnlyPaths=$DIR /etc/dziobsi
PrivateTmp=true

[Install]
WantedBy=multi-user.target
UNIT
fi
systemctl daemon-reload
systemctl enable -q dziobsi
systemctl restart dziobsi
if [ -n "$FAST_FILE" ]; then systemctl enable -q dziobsi-fast; systemctl restart dziobsi-fast; else systemctl disable --now dziobsi-fast 2>/dev/null || true; fi
if [ -n "$BIG_FILE" ]; then systemctl enable -q dziobsi-max; systemctl restart dziobsi-max; else systemctl disable --now dziobsi-max 2>/dev/null || true; fi
if [ -n "$VIS_FILE" ]; then systemctl enable -q dziobsi-vision; systemctl restart dziobsi-vision; else systemctl disable --now dziobsi-vision 2>/dev/null || true; fi

KREDYTY_OPIS=$([ "$CREDITS_LIMIT" -gt 0 ] && echo "${CREDITS_LIMIT} na telefon dziennie" || echo "dzienne, dzielone automatycznie wg liczby osób (co ${CREDITS_STEP} os.), serwer wykorzystany min. w $(awk "BEGIN{print $CREDITS_TARGET*100}")%")
log "Kredyty: $KREDYTY_OPIS"
apt-get install -y -qq python3 >/dev/null
HERE="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" 2>/dev/null && pwd || true)"
if [ -f "$HERE/credits.py" ]; then install -m 644 "$HERE/credits.py" "$DIR/credits.py"; else curl -fsSL "$SRC/credits.py" -o "$DIR/credits.py"; fi
cat > /etc/systemd/system/dziobsi-credits.service <<UNIT
[Unit]
Description=DziobSi – kredyty użytkowników
After=dziobsi.service

[Service]
User=dziobsi
Environment=CREDITS_LIMIT=$CREDITS_LIMIT CREDITS_TARGET=$CREDITS_TARGET CREDITS_STEP=$CREDITS_STEP SLOTS=$SLOTS UPSTREAM=http://127.0.0.1:$PORT UPSTREAM_FAST=${FAST_FILE:+http://127.0.0.1:$FAST_PORT} UPSTREAM_BIG=${BIG_FILE:+http://127.0.0.1:$BIG_PORT} UPSTREAM_VISION=${VIS_FILE:+http://127.0.0.1:$VISION_PORT} CREDITS_DB=/var/lib/dziobsi/credits.db PORT=8090 PHONES=szybki=http://127.0.0.1:9101,mini=http://127.0.0.1:9102
StateDirectory=dziobsi
ExecStart=/usr/bin/python3 $DIR/credits.py
Restart=always
RestartSec=2
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable -q dziobsi-credits
systemctl restart dziobsi-credits

log "Czekam, aż Mózg AI się uruchomi"
for i in $(seq 1 240); do curl -fs "http://127.0.0.1:$PORT/health" >/dev/null 2>&1 && break; sleep 1; done
curl -fs "http://127.0.0.1:$PORT/health" >/dev/null || { journalctl -u dziobsi -n 40 --no-pager; echo "Serwer nie wystartował"; exit 1; }

log "nginx: jedyne wejście z internetu – tylko czat, limity na osobę, CORS, bez zapisywania rozmów"
apt-get install -y -qq nginx >/dev/null
cat > /etc/nginx/sites-available/dziobsi <<NGINX
# limit: 30 odpowiedzi na minutę z jednego adresu IP (z zapasem 10), maks. 4 naraz z jednego IP
limit_req_zone \$binary_remote_addr zone=dziobsi_req:10m rate=30r/m;
limit_conn_zone \$binary_remote_addr zone=dziobsi_conn:10m;
server {
    listen 80;
    listen [::]:80;
    server_name $DOMAIN;
    access_log off;                 # nie zapisujemy, kto i o co pyta
    client_max_body_size 32k;       # krótkie wiadomości (rozmowa jest na telefonie)
    server_tokens off;

    location = /health { proxy_pass http://127.0.0.1:$PORT/health; }

    location = /credits {
        if (\$request_method = OPTIONS) {
            add_header Access-Control-Allow-Origin * always;
            add_header Access-Control-Allow-Methods "GET, OPTIONS" always;
            add_header Access-Control-Allow-Headers "X-DziobSi-Device" always;
            add_header Access-Control-Max-Age 86400 always;
            return 204;
        }
        add_header Access-Control-Allow-Origin * always;
        proxy_pass http://127.0.0.1:8090;
    }

    # nagroda za reklamy (start / koniec obejrzanej reklamy – czas mierzy serwer)
    location ~ ^/credits/ad/(start|done)\$ {
        if (\$request_method = OPTIONS) {
            add_header Access-Control-Allow-Origin * always;
            add_header Access-Control-Allow-Methods "POST, OPTIONS" always;
            add_header Access-Control-Allow-Headers "Content-Type, X-DziobSi-Device" always;
            add_header Access-Control-Max-Age 86400 always;
            return 204;
        }
        limit_req zone=dziobsi_req burst=10 nodelay;
        limit_req_status 429;
        add_header Access-Control-Allow-Origin * always;
        proxy_pass http://127.0.0.1:8090;
    }

    location = /v1/chat/completions {
        client_max_body_size 700k;  # zdjęcie do rozpoznania (zmniejszone w telefonie do ok. 50 KB)
        if (\$request_method = OPTIONS) {
            add_header Access-Control-Allow-Origin * always;
            add_header Access-Control-Allow-Methods "POST, OPTIONS" always;
            add_header Access-Control-Allow-Headers "Authorization, Content-Type, X-DziobSi-Device" always;
            add_header Access-Control-Max-Age 86400 always;
            return 204;
        }
        limit_req zone=dziobsi_req burst=10 nodelay;
        limit_conn dziobsi_conn 4;
        limit_req_status 429;
        limit_conn_status 429;
        proxy_hide_header Access-Control-Allow-Origin;
        add_header Access-Control-Allow-Origin * always;
        proxy_pass http://127.0.0.1:8090;    # przez kredyty
        proxy_read_timeout 180s;
        proxy_buffering off;
    }

    location / { return 404; }     # reszta silnika (ustawienia, statystyki) niedostępna z internetu
}
NGINX
ln -sf /etc/nginx/sites-available/dziobsi /etc/nginx/sites-enabled/dziobsi
rm -f /etc/nginx/sites-enabled/default
nginx -t -q && systemctl reload nginx || systemctl restart nginx

if [ "$HTTPS" = 1 ]; then
  log "HTTPS: darmowy certyfikat Let's Encrypt dla ${DOMAIN} (odnawia się sam)"
  apt-get install -y -qq certbot python3-certbot-nginx >/dev/null
  certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos --register-unsafely-without-email --redirect -q
  if command -v ufw >/dev/null; then ufw allow OpenSSH >/dev/null; ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null; ufw --force enable >/dev/null; fi
  URL="https://$DOMAIN"
else
  URL="http://127.0.0.1"
fi

log "Test szybkości"
KEY=$(cat /etc/dziobsi/api-key)
T0=$(date +%s.%N)
ANS=$(curl -fs --max-time 120 "http://127.0.0.1:$PORT/v1/chat/completions" -H "Authorization: Bearer $KEY" -H 'Content-Type: application/json' \
  -d '{"messages":[{"role":"system","content":"Jesteś DziobSi. Odpowiadasz krótko po polsku."},{"role":"user","content":"Cześć! Jak się masz?"}],"max_tokens":60}' \
  | grep -oP '"content":"\K[^"]*' | head -1)
T1=$(date +%s.%N)
RSS=$(ps -o rss= -C llama-server | awk '{s+=$1} END {print int(s/1024)}')
printf '   odpowiedź: %s\n   czas: %.1f s · RAM Mózgu AI: %s MB\n' "$ANS" "$(awk "BEGIN{print $T1-$T0}")" "$RSS"

cat <<DONE

✅ Gotowe! Serwer obsługuje wszystkich użytkowników DziobSi (${SLOTS} odpowiedzi naraz – przy tłoku nikt nie czeka w kolejce, odpowiedzi liczą się tylko trochę dłużej).
   modele: dokładny$([ -n "$FAST_FILE" ] && echo ", zwykły"), błyskawiczny$([ -n "$BIG_FILE" ] && echo ", maksymalny")$([ -n "$VIS_FILE" ] && echo ", rozpoznawanie zdjęć") · kredyty: $KREDYTY_OPIS
Te dwie linijki wpisuje się RAZ do aplikacji (plik server-config.js) – użytkownicy nic nie ustawiają:
   adres:  $URL
   klucz:  $KEY
Sprawdzenie stanu:  systemctl status dziobsi      Logi:  journalctl -u dziobsi -f
DONE

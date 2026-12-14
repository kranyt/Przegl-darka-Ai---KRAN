#!/usr/bin/env bash
# DziobSi – serwer Mózgu AI na własnym VPS (Ubuntu 24.04 LTS lub nowsze).
# Silnik: llama.cpp (llama-server), model: Bielik 1.5B v3 Instruct (ten sam co w telefonie).
# Ustawione na: szybkie odpowiedzi + jak najmniej RAM-u.
#
# Uruchom na serwerze (jako root):
#   curl -fsSL https://raw.githubusercontent.com/kranyt/Przegl-darka-Ai---KRAN/ccr-b750805c-pi5q7j/scripts/vps/install.sh | sudo bash
# Opcje (zmienne przed „bash”):  MODEL=lekki  (mniej RAM, ~780 MB)   DOMAIN=twoja.domena.pl   HTTPS=0 (tylko test, bez certyfikatu)
set -euo pipefail

MODEL="${MODEL:-standard}"          # standard = Q4_K_M (~970 MB, lepsza jakość) | lekki = Q3_K_M (~780 MB)
HTTPS="${HTTPS:-1}"
DOMAIN="${DOMAIN:-$(hostname -f)}"  # na OVH: vps-xxxxxxxx.vps.ovh.net – działa od razu, bez kupowania domeny
DIR=/opt/dziobsi
PORT=8080

log() { printf '\n\033[1;33m🐦 %s\033[0m\n' "$*"; }
[ "$(id -u)" = 0 ] || { echo "Uruchom jako root (sudo)."; exit 1; }

CORES=$(nproc)
RAM_MB=$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)
log "Serwer: ${CORES} rdzeni, ${RAM_MB} MB RAM, adres: ${DOMAIN}"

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
TAG=$(curl -fsSL https://api.github.com/repos/ggml-org/llama.cpp/releases/latest | grep -oP '"tag_name":\s*"\K[^"]+' || true)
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

log "Pobieram model Bielik (${MODEL})"
if [ "$MODEL" = lekki ]; then FILE=Bielik-1.5B-v3.0-Instruct-Q3_K_M.gguf; else FILE=Bielik-1.5B-v3.0-Instruct-Q4_K_M.gguf; fi
[ -s "$DIR/models/$FILE" ] || curl -fL --retry 4 -o "$DIR/models/$FILE.part" \
  "https://huggingface.co/second-state/Bielik-1.5B-v3.0-Instruct-GGUF/resolve/main/$FILE" && mv -f "$DIR/models/$FILE.part" "$DIR/models/$FILE" 2>/dev/null || true
[ -s "$DIR/models/$FILE" ] || { echo "Nie udało się pobrać modelu"; exit 1; }

log "Tworzę klucz dostępu i użytkownika usługi"
id dziobsi >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin dziobsi
mkdir -p /etc/dziobsi
[ -s /etc/dziobsi/api-key ] || openssl rand -hex 20 > /etc/dziobsi/api-key
chown -R dziobsi: /etc/dziobsi "$DIR"; chmod 600 /etc/dziobsi/api-key

# Ustawienia pod szybkość i mało RAM-u:
#  -c 2048 -np 1        krótki kontekst, jedna rozmowa naraz (mało pamięci)
#  -ctk/-ctv q8_0 + -fa pamięć rozmowy (KV) o połowę mniejsza, flash attention = szybciej
#  -b/-ub 512           mniejsze bufory obliczeń
#  --cache-reuse 256    instrukcja i początek rozmowy liczone raz, potem z pamięci = szybki start odpowiedzi
#  -t (rdzenie)         wszystkie rdzenie VPS-a
cat > /etc/systemd/system/dziobsi.service <<UNIT
[Unit]
Description=DziobSi – serwer Mózgu AI (llama.cpp + Bielik)
After=network-online.target

[Service]
User=dziobsi
ExecStart=$DIR/llama-server -m $DIR/models/$FILE --host 127.0.0.1 --port $PORT \\
  -c 2048 -np 1 -b 512 -ub 512 -t $CORES -tb $CORES \\
  -fa on -ctk q8_0 -ctv q8_0 --cache-reuse 256 \\
  --no-webui --api-key-file /etc/dziobsi/api-key --alias dziobsi
Restart=always
RestartSec=3
Nice=-5
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
ReadOnlyPaths=$DIR /etc/dziobsi
PrivateTmp=true

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable -q dziobsi
systemctl restart dziobsi

log "Czekam, aż Mózg AI się uruchomi"
for i in $(seq 1 90); do curl -fs "http://127.0.0.1:$PORT/health" >/dev/null 2>&1 && break; sleep 1; done
curl -fs "http://127.0.0.1:$PORT/health" >/dev/null || { journalctl -u dziobsi -n 40 --no-pager; echo "Serwer nie wystartował"; exit 1; }

if [ "$HTTPS" = 1 ]; then
  log "HTTPS: instaluję Caddy (sam pobiera i odnawia darmowy certyfikat dla ${DOMAIN})"
  apt-get install -y -qq debian-keyring debian-archive-keyring apt-transport-https gnupg >/dev/null
  curl -fsSL 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -fsSL 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -qq && apt-get install -y -qq caddy >/dev/null
  cat > /etc/caddy/Caddyfile <<CADDY
$DOMAIN {
	encode gzip
	reverse_proxy 127.0.0.1:$PORT
}
CADDY
  systemctl reload caddy || systemctl restart caddy
  if command -v ufw >/dev/null; then ufw allow OpenSSH >/dev/null; ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null; ufw --force enable >/dev/null; fi
  URL="https://$DOMAIN"
else
  URL="http://127.0.0.1:$PORT"
fi

log "Test szybkości"
KEY=$(cat /etc/dziobsi/api-key)
T0=$(date +%s.%N)
ANS=$(curl -fs "http://127.0.0.1:$PORT/v1/chat/completions" -H "Authorization: Bearer $KEY" -H 'Content-Type: application/json' \
  -d '{"messages":[{"role":"system","content":"Jesteś DziobSi. Odpowiadasz krótko po polsku."},{"role":"user","content":"Cześć! Jak się masz?"}],"max_tokens":60}' \
  | grep -oP '"content":"\K[^"]*' | head -1)
T1=$(date +%s.%N)
RSS=$(ps -o rss= -C llama-server | awk '{s+=$1} END {print int(s/1024)}')
printf '   odpowiedź: %s\n   czas: %.1f s · RAM Mózgu AI: %s MB\n' "$ANS" "$(awk "BEGIN{print $T1-$T0}")" "$RSS"

cat <<DONE

✅ Gotowe! Wpisz w aplikacji DziobSi → Ustawienia → 🖥️ Serwer DziobSi:
   adres:  $URL
   klucz:  $KEY
Klucz zachowaj dla siebie (każdy, kto go zna, może używać Twojego serwera).
Sprawdzenie stanu:  systemctl status dziobsi      Logi:  journalctl -u dziobsi -f
DONE

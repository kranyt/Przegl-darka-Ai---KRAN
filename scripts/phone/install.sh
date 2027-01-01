#!/data/data/com.termux/files/usr/bin/bash
# DziobSi – telefon z Androidem jako dodatkowy serwer (w aplikacji Termux).
# użycie:  curl -fsSL https://raw.githubusercontent.com/kranyt/Przegl-darka-Ai---KRAN/ccr-b750805c-pi5q7j/scripts/phone/install.sh | bash -s zwykly
#          (zwykly = Samsung A56 – tryb Zwykły, blyskawiczny = Samsung A32 – tryb Błyskawiczny)
set -e
ROLE="${1:-zwykly}"; HOST="${HOST:-vps-1518bcf8.vps.ovh.ca}"
case "$ROLE" in zwykly) PORT=9101;; blyskawiczny) PORT=9102;; *) echo "Rola: zwykly albo blyskawiczny"; exit 1;; esac
say() { printf '\n\033[1;33m🐦 %s\033[0m\n' "$*"; }
[ -d /data/data/com.termux ] || { echo "Uruchom to w aplikacji Termux (z F-Droid)."; exit 1; }
say "Instaluję programy (llama.cpp, SSH)"
pkg update -y >/dev/null 2>&1 || true
pkg install -y llama-cpp openssh autossh curl >/dev/null
command -v llama-server >/dev/null || { echo "Brak llama-server w pakietach Termux – zaktualizuj Termux z F-Droid i spróbuj ponownie."; exit 1; }
mkdir -p ~/dziobsi ~/.ssh
RAM=$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)
# A32 (4 GB RAM) – lżejsza wersja modelu, A56 – zwykła
if [ "$RAM" -lt 5000 ]; then F=Bielik-1.5B-v3.0-Instruct-Q3_K_M.gguf; else F=Bielik-1.5B-v3.0-Instruct-Q4_K_M.gguf; fi
say "Pobieram model ($F, ok. 1 GB)"
[ -s ~/dziobsi/$F ] || curl -fL --retry 4 -o ~/dziobsi/$F.part "https://huggingface.co/second-state/Bielik-1.5B-v3.0-Instruct-GGUF/resolve/main/$F" && mv -f ~/dziobsi/$F.part ~/dziobsi/$F 2>/dev/null || true
[ -s ~/dziobsi/$F ] || { echo "Nie udało się pobrać modelu"; exit 1; }
[ -s ~/.ssh/dziobsi ] || ssh-keygen -q -t ed25519 -N "" -C "dziobsi-$ROLE" -f ~/.ssh/dziobsi
# połowa rdzeni = duże rdzenie (małe tylko spowalniają)
T=$(( $(nproc) / 2 )); [ "$T" -lt 2 ] && T=2
NOUI=$(llama-server --help 2>&1 | grep -q -- '--no-ui' && echo --no-ui || true)
cat > ~/dziobsi-start.sh <<START
#!/data/data/com.termux/files/usr/bin/bash
# DziobSi – serwer na telefonie: model + tunel do VPS (same się podnoszą po błędzie)
termux-wake-lock 2>/dev/null || true
pkill -f "llama-server -m $HOME/dziobsi" 2>/dev/null || true; pkill -f "dziobsi-tunel" 2>/dev/null || true
(while true; do llama-server -m $HOME/dziobsi/$F --host 127.0.0.1 --port 8080 -c 2048 -np 1 -n 160 -t $T -fa on $NOUI > $HOME/dziobsi/serwer.log 2>&1; sleep 3; done) &
(while true; do ssh -N -o ServerAliveInterval=15 -o ServerAliveCountMax=3 -o ExitOnForwardFailure=yes -o StrictHostKeyChecking=accept-new \\
   -o SetEnv=DZIOBSI=dziobsi-tunel -i $HOME/.ssh/dziobsi -R 127.0.0.1:$PORT:127.0.0.1:8080 dziobsi-tel@$HOST > $HOME/dziobsi/tunel.log 2>&1; sleep 10; done) &
echo "🐦 DziobSi działa na tym telefonie ($ROLE). Zostaw Termux włączony, telefon na ładowarce i w Wi-Fi."
START
chmod +x ~/dziobsi-start.sh
# start po włączeniu telefonu (wymaga aplikacji Termux:Boot z F-Droid)
mkdir -p ~/.termux/boot && printf '#!/data/data/com.termux/files/usr/bin/bash\nbash ~/dziobsi-start.sh\n' > ~/.termux/boot/dziobsi.sh && chmod +x ~/.termux/boot/dziobsi.sh
say "Gotowe! Teraz na VPS-ie (przez SSH) wpisz JEDNO polecenie:"
echo
echo "sudo dziobsi-telefon $ROLE '$(cat ~/.ssh/dziobsi.pub)'"
echo
echo "Potem na tym telefonie: bash ~/dziobsi-start.sh"
echo "W ustawieniach Androida: Termux → Bateria → Bez ograniczeń (inaczej telefon uśpi serwer)."

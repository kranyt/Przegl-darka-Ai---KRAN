#!/usr/bin/env bash
# Optymalizacja Bielika: te same pytania, różne „ściśnięcia” modelu (kwantyzacje) i ustawienia → szybkość, RAM, jakość
set -u
DIR=/opt/dziobsi; KEY=$(cat /etc/dziobsi/api-key); P=8099
echo "=== zainstalowane jednostki"; for u in /etc/systemd/system/dziobsi*.service; do echo "$u: $(grep -oP '(?<= -m )\S+' $u | xargs -r basename) $(grep -oP '\-c \d+ -np \d+' $u)"; done
ls -la $DIR/models
sudo systemctl stop dziobsi-max dziobsi-fast dziobsi-vision 2>/dev/null   # pomiar bez innych modeli w tle
files() { curl -fsSL "https://huggingface.co/api/models/$1" | grep -oP '"rfilename":"\K[^"]+\.gguf' ; }
get() { [ -s "$DIR/models/$2" ] || sudo curl -fsL -o "$DIR/models/$2" "https://huggingface.co/$1/resolve/main/$2"; }
test_one() { # $1 etykieta, $2 plik, $3 opcje
  sudo -u dziobsi $DIR/llama-server -m $DIR/models/$2 --host 127.0.0.1 --port $P -t $(nproc) -tb $(nproc) -fa on -ctk q8_0 -ctv q8_0 --no-ui --api-key-file /etc/dziobsi/api-key $3 > /tmp/srv.log 2>&1 &
  local pid=$!
  for i in $(seq 1 150); do curl -sf http://127.0.0.1:$P/health >/dev/null && break; sleep 2; done
  curl -sf http://127.0.0.1:$P/health >/dev/null || { echo "WYNIK [$1] nie wystartował"; tail -5 /tmp/srv.log; kill $pid; return; }
  python3 tests/speed-train.py "$1" tests/pytania-3000.txt 0 60 test=$P:110 > /tmp/o.txt
  local rss=$(ps -o rss= -p $(pgrep -f "port $P" | head -1) | awk '{print int($1/1024)}')
  echo "$(grep WYNIK /tmp/o.txt) · RAM $rss MB · plik $(du -m $DIR/models/$2 | cut -f1) MB"
  grep -h '"q"' /tmp/o.txt | sed -n '3p;11p;25p' | python3 -c "import sys,json;[print('   ',json.loads(l)['q'],'→',json.loads(l)['a'][:160]) for l in sys.stdin]"
  sudo kill $pid; sleep 3
}
# główny (dokładny) model 4.5B
R45=$(curl -fsSL "https://huggingface.co/api/models?search=Bielik-4.5B-v3.0-Instruct&limit=20" | grep -oP '"id":"\K[^"]+' | grep -i gguf | head -1); echo "repo 4.5B: $R45"; files $R45
for q in Q4_K_M IQ4_XS Q4_K_S Q3_K_M Q3_K_L; do f=$(files $R45 | grep -i "$q\." | head -1); [ -n "$f" ] || continue; get $R45 $f && test_one "4.5B-$q" $f "-c 4096 -np 2"; done
f=$(files $R45 | grep -i 'Q4_K_M\.' | head -1); test_one "4.5B-Q4_K_M-8-miejsc" $f "-c 16384 -np 8"
test_one "4.5B-Q4_K_M-bez-mmap" $f "-c 4096 -np 2 --no-mmap"
# największy model 7B
R7=$(curl -fsSL "https://huggingface.co/api/models?search=Bielik-7B-Instruct-v0.1&limit=20" | grep -oP '"id":"\K[^"]+' | grep -i gguf | head -1); echo "repo 7B: $R7"; files $R7
for q in Q4_K_M IQ4_XS Q4_K_S Q3_K_M; do f=$(files $R7 | grep -i "$q\." | head -1); [ -n "$f" ] || continue; get $R7 $f && test_one "7B-$q" $f "-c 4096 -np 1"; done
# 11B (czy zmieści się w mniejszym RAM w mocno ściśniętej wersji)
R11=$(curl -fsSL "https://huggingface.co/api/models?search=Bielik-11B-v2.3-Instruct&limit=20" | grep -oP '"id":"\K[^"]+' | grep -i gguf | head -1); echo "repo 11B: $R11"; files $R11 | head -30
for q in IQ3_XXS IQ3_M Q3_K_M; do f=$(files $R11 | grep -i "$q\." | head -1); [ -n "$f" ] || continue; get $R11 $f && test_one "11B-$q" $f "-c 4096 -np 1"; df -h / | tail -1; sudo rm -f $DIR/models/$f; done

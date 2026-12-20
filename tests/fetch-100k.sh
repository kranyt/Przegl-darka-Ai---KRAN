#!/bin/bash
# fetch-100k.sh <id przebiegu> <katalog> – pobiera logi zadań „noc (N)” jako odpowiedzi-NNN.txt (do tests/check-100k.py)
R=$1; D=$2; REPO=repos/kranyt/Przegl-darka-Ai---KRAN
mkdir -p "$D"
gh api --paginate "$REPO/actions/runs/$R/jobs?per_page=100" --jq '.jobs[]|select(.name|startswith("noc ("))|"\(.id) \(.name) \(.conclusion)"' | while read -r id name1 name2 concl; do
  n=$(echo "$name2" | tr -dc '0-9'); nn=$(printf %03d "$n")
  [ -s "$D/odpowiedzi-$nn.txt" ] && continue
  gh api "$REPO/actions/jobs/$id/logs" > "$D/odpowiedzi-$nn.txt" 2>/dev/null || rm -f "$D/odpowiedzi-$nn.txt"
done
ls "$D" | wc -l

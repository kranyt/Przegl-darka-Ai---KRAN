#!/usr/bin/env bash
# Buduje MangoCoast.apk bez Gradle. Wymaga: BT = katalog build-tools, PLATFORM = platforms/android-35, KEYSTORE (opcjonalnie wlasny klucz)
set -euo pipefail
cd "$(dirname "$0")"; O="${OUT:-build}"; rm -rf "$O/w"; mkdir -p "$O/w/classes" "$O/w/stage/assets/www"
cp ../game/icon-192.png res/mipmap-xxxhdpi/icon.png
(cd ../game && tar cf - --exclude=tests --exclude=sw.js .) | tar xf - -C "$O/w/stage/assets/www"
"$BT/aapt2" compile --dir res -o "$O/w/res.zip"
"$BT/aapt2" link -I "$PLATFORM/android.jar" --manifest AndroidManifest.xml -A "$O/w/stage/assets" -0 webp -0 glb -0 woff2 -0 png -o "$O/w/a.apk" "$O/w/res.zip"
javac -nowarn --release 11 -cp "$PLATFORM/android.jar" -d "$O/w/classes" $(find src -name '*.java')
"$BT/d8" --release --min-api 26 --lib "$PLATFORM/android.jar" --output "$O/w" $(find "$O/w/classes" -name '*.class')
(cd "$O/w" && zip -q a.apk classes.dex)
"$BT/zipalign" -f 4 "$O/w/a.apk" "$O/w/b.apk"
K="${KEYSTORE:-$O/debug.keystore}"
[ -f "$K" ] || keytool -genkeypair -keystore "$K" -storepass android -keypass android -alias gra -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Mango Coast Debug" 2>/dev/null
"$BT/apksigner" sign --ks "$K" --ks-pass "pass:${KEYPASS:-android}" --out "$O/MangoCoast.apk" "$O/w/b.apk"
"$BT/apksigner" verify "$O/MangoCoast.apk" && ls -la "$O/MangoCoast.apk"

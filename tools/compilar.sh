#!/usr/bin/env bash
# Compila y firma la APK con las herramientas del SDK (sin Gradle ni descargas).
set -euo pipefail
cd "$(dirname "$0")/.."
SDK="${ANDROID_HOME:-$HOME/Android/Sdk}"; BT="$SDK/build-tools/35.0.1"; JAR="$SDK/platforms/android-35/android.jar"
export JAVA_HOME="${JBR:-C:/Program Files/Android/Android Studio/jbr}"; export PATH="$JAVA_HOME/bin:$PATH"
J="$JAVA_HOME/bin"; O=build; rm -rf "$O"; mkdir -p "$O/classes" "$O/dex"
if [ ! -f firma/ecuafin.jks ]; then mkdir -p firma
  P=$(node -e "console.log(require('crypto').randomBytes(18).toString('hex'))"); printf '%s' "$P" > firma/clave.txt
  "$J/keytool" -genkeypair -keystore firma/ecuafin.jks -storepass:file firma/clave.txt -keypass:file firma/clave.txt -alias ecuafin -keyalg RSA -keysize 3072 -validity 10950 -dname "CN=ECUAFIN" >/dev/null 2>&1
fi
"$BT/aapt2" compile --dir app/res -o "$O/res.zip"
"$BT/aapt2" link -o "$O/base.apk" -I "$JAR" --java "$O/gen" --manifest app/AndroidManifest.xml -A app/assets "$O/res.zip"
"$J/javac" -Xlint:all,-options,-deprecation -encoding UTF-8 --release 11 -cp "$JAR" -d "$O/classes" app/src/com/ecuafin/finanzas/*.java "$O"/gen/com/ecuafin/finanzas/R.java
"$J/java" -cp "$BT/lib/d8.jar" com.android.tools.r8.D8 --release --min-api 26 --lib "$JAR" --output "$O/dex" "$O"/classes/com/ecuafin/finanzas/*.class
"$J/jar" uf "$O/base.apk" -C "$O/dex" classes.dex
"$BT/zipalign" -f -p 4 "$O/base.apk" "$O/alineada.apk"
"$J/java" -jar "$BT/lib/apksigner.jar" sign --ks firma/ecuafin.jks --ks-pass file:firma/clave.txt --out ECUAFIN.apk "$O/alineada.apk"
rm -f ECUAFIN.apk.idsig
"$J/java" -jar "$BT/lib/apksigner.jar" verify --verbose ECUAFIN.apk | head -5
"$BT/zipalign" -c -p 4 ECUAFIN.apk && echo "alineada"
"$BT/aapt2" dump badging ECUAFIN.apk | grep -E "^package|sdkVersion|targetSdk|uses-permission|launchable|^application:"
ls -l ECUAFIN.apk

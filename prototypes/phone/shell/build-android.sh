#!/bin/bash
# Builds the page `phone` as an Android app on one Colab machine (T4 only when no CPU machine is free), signs it here with the local debug key and stops the machine. Needs `build-iphone.sh` or `www/` first.
set -euo pipefail
cd "$(dirname "$0")"
name=cube-apk work=$(mktemp -d) tools=$(ls -d ~/Library/Android/sdk/build-tools/* | tail -1) ledger=~/.claude/skills/colab-gpu/scripts/colab_ledger.py
remote() { perl -e 'alarm shift; exec @ARGV' "$1" env DO_NOT_TRACK=1 ~/.local/bin/colab --auth adc "${@:2}" < /dev/null; }
[ -d android ] || ~/.awesome-agent/meta/heavy mise exec node@24.24.0 -- node_modules/.bin/cap add android
rm -rf android/app/src/main/assets/public && cp -R www android/app/src/main/assets/public
sed -i '' 's#Cube Shell#Cube Coach Test#g' android/app/src/main/res/values/strings.xml
grep -q neverForLocation android/app/src/main/AndroidManifest.xml || sed -i '' 's#<uses-permission android:name="android.permission.INTERNET" />#&\
    <uses-permission android:name="android.permission.BLUETOOTH_SCAN" android:usesPermissionFlags="neverForLocation" />#' android/app/src/main/AndroidManifest.xml
COPYFILE_DISABLE=1 tar -czhf "$work/src.tgz" --exclude build --exclude .gradle android node_modules/@capacitor/android node_modules/@capacitor-community/bluetooth-le/android
python3 $ledger snapshot $name:start
trap 'remote 120 stop -s $name; python3 $ledger snapshot $name:stop; rm -rf "$work"' EXIT
remote 600 new -s $name || remote 600 new -s $name --gpu T4
remote 300 upload -s $name "$work/src.tgz" /content/src.tgz
remote 120 upload -s $name colab/remote-build.sh /content/remote-build.sh
remote 120 exec -s $name -f colab/launch.py
for _ in $(seq 1 80); do
  sleep 20
  status=$(remote 90 exec -s $name -f colab/status.py 2>&1 || true)
  echo "$(date +%H:%M:%S) $(grep STATUS <<< "$status" || echo 'no answer')"
  grep -q BUILD_OK <<< "$status" && break
  if grep -q BUILD_FAILED <<< "$status"; then echo "$status"; exit 2; fi
done
mkdir -p apps
remote 300 download -s $name /content/app.apk "$work/unsigned.apk"
"$tools/zipalign" -f -P 16 4 "$work/unsigned.apk" "$work/aligned.apk"
"$tools/apksigner" sign --ks ~/.android/debug.keystore --ks-pass pass:android --out apps/cube-coach-test.apk "$work/aligned.apk"
"$tools/apksigner" verify --print-certs apps/cube-coach-test.apk | head -3
"$tools/aapt2" dump badging apps/cube-coach-test.apk | grep -E 'package|sdkVersion|targetSdk|application-label:|uses-permission'
ls -l apps/cube-coach-test.apk

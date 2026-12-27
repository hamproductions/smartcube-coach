#!/bin/bash
# Installs the built Android app in a running emulator, starts it twice and keeps pictures of what it shows.
set -euo pipefail
app=net.hamsan.cubecoach
mkdir -p shots
adb install -r "$1"
adb shell dumpsys package "$app" | grep -m1 versionName
adb logcat -c

start() {
  adb shell monkey -p "$app" -c android.intent.category.LAUNCHER 1 >/dev/null
  for _ in $(seq 1 30); do
    adb shell uiautomator dump /sdcard/view.xml >/dev/null 2>&1 || true
    if adb shell cat /sdcard/view.xml 2>/dev/null | grep -qE 'Solve|Coach'; then
      adb exec-out screencap -p > "shots/$1.png"
      echo "$1: the app shows its pages"
      return
    fi
    sleep 2
  done
  adb exec-out screencap -p > "shots/$1.png"
  adb logcat -d | tail -200 > shots/log.txt
  echo "$1: nothing on the screen after a minute"
  exit 1
}

start first-start
adb shell am force-stop "$app"
start second-start
adb shell pidof "$app"
# The browser hands the sign-in back to this address, so the app has to be the one that opens it.
adb shell "am start -W -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d 'smartcube-coach://auth?state=check'" | tee /dev/stderr | grep "$app" >/dev/null
if adb logcat -d | grep -A5 'FATAL EXCEPTION' | grep "$app"; then exit 1; fi

#!/bin/bash
# Installs the built Android app in a running emulator, starts it twice and keeps pictures of what it shows.
set -euo pipefail
app=net.hamsan.cubecoach
mkdir -p shots
# A slow emulator complains about its own home screen, right over the app. Hangs of the app itself are read from the log below.
adb shell settings put global hide_error_dialogs 1
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null
adb install -r "$1"
installed=$(adb shell dumpsys package "$app")
grep versionName <<<"$installed"
adb logcat -c

start() {
  adb shell rm -f /sdcard/view.xml
  adb shell monkey -p "$app" -c android.intent.category.LAUNCHER 1 >/dev/null
  for _ in $(seq 1 30); do
    adb shell uiautomator dump /sdcard/view.xml >/dev/null 2>&1 || true
    screen=$(adb shell cat /sdcard/view.xml 2>/dev/null || true)
    if grep -q 'Browse' <<<"$screen" && grep -q 'Menu' <<<"$screen"; then
      adb exec-out screencap -p > "shots/$1.png"
      echo "$1: the app shows its pages"
      return
    fi
    # A slow emulator's own home screen hangs now and then, and its dialog lies over the app.
    if grep -q "isn.t responding" <<<"$screen" && ! grep -q "Cube Coach isn.t" <<<"$screen"; then adb shell am force-stop com.google.android.apps.nexuslauncher; fi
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
opened=$(adb shell "am start -W -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d 'smartcube-coach://auth?state=check'")
echo "$opened"
grep -q "$app" <<<"$opened"
log=$(adb logcat -d)
if grep "ANR in $app" <<<"$log"; then exit 1; fi
if grep ">>> $app <<<" <<<"$log"; then exit 1; fi
if grep -A1 'FATAL EXCEPTION' <<<"$log" | grep "Process: $app"; then exit 1; fi

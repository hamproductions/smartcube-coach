#!/bin/bash
# build.sh <folder with the pages> <output folder>: one.app and two.app, the same shell with build 1 and 2, around the real update plugin.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd) pages=$1 out=$2 sources="$here/../../Sources/UpdatesPlugin"
bridge="$here/../../../../node_modules/@capacitor/ios/Sources/Capacitor/assets/native-bridge.js"
mkdir -p "$out/lib"
xcrun swiftc -swift-version 5 -emit-library -emit-module -module-name Capacitor "$here/Capacitor.swift" -emit-module-path "$out/lib/Capacitor.swiftmodule" -o "$out/lib/libCapacitor.dylib" -Xlinker -install_name -Xlinker @rpath/libCapacitor.dylib
xcrun swiftc -swift-version 5 -I "$out/lib" -L "$out/lib" -lCapacitor -Xlinker -rpath -Xlinker "$out/lib" "$sources/UpdateState.swift" "$sources/UpdatesPlugin.swift" "$here/main.swift" -o "$out/CubeShell"
number=1
for app in one two; do
  rm -rf "$out/$app.app"; mkdir -p "$out/$app.app/Contents/MacOS" "$out/$app.app/Contents/Resources"
  cp "$out/CubeShell" "$out/$app.app/Contents/MacOS/"
  cp -R "$pages" "$out/$app.app/Contents/Resources/public"
  cp "$bridge" "$out/$app.app/Contents/Resources/"
  plutil -create xml1 "$out/$app.app/Contents/Info.plist"
  for entry in "CFBundleIdentifier net.hamsan.cubecoach.check" "CFBundleExecutable CubeShell" "CFBundleShortVersionString 1.0.$number" "CFBundleVersion $number"; do
    plutil -insert "${entry%% *}" -string "${entry#* }" "$out/$app.app/Contents/Info.plist"
  done
  plutil -insert LSBackgroundOnly -bool true "$out/$app.app/Contents/Info.plist"
  plutil -insert NSAppTransportSecurity -json '{"NSAllowsArbitraryLoads":true}' "$out/$app.app/Contents/Info.plist"
  number=2
done

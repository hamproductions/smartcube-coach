#!/bin/bash
# Prepares the whole app for a real cube on an iPhone and compiles it without signing. Signing and installing happen in Xcode.
set -euo pipefail
cd "$(dirname "$0")"
trap '(cd ../../.. && bunx panda codegen --silent)' EXIT
(cd ../../.. && NODE_ENV=production bunx panda codegen --silent && NODE_ENV=production ~/.awesome-agent/meta/heavy bunx vite build --config prototypes/phone/shell/vite.config.ts --mode phone --logLevel warn)
cp ../shared/native/CubeBench.swift plugin/ios/
rm -rf www && cp -R dist/phone www && mv www/phone.html www/index.html
~/.awesome-agent/meta/heavy mise exec node@24.24.0 -- node_modules/.bin/cap sync ios
plist=ios/App/App/Info.plist
plutil -replace NSBluetoothAlwaysUsageDescription -string "Connects to your smart cube." $plist
plutil -replace CFBundleDisplayName -string "Cube Coach Test" $plist
~/.awesome-agent/meta/heavy ../guard.sh xcodebuild -workspace ios/App/App.xcworkspace -scheme App -configuration Release -destination 'generic/platform=iOS' \
  -derivedDataPath build CODE_SIGNING_ALLOWED=NO COMPILER_INDEX_STORE_ENABLE=NO -quiet
du -sh build/Build/Products/Release-iphoneos/App.app

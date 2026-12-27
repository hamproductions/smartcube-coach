#!/bin/bash
# Builds the measuring pages for a real iPad or iPhone as a second app, so the test app keeps its own data. Usage: build-ipad-bench.sh <team id>
set -euo pipefail
cd "$(dirname "$0")"
team=$1 project=ios/App/App.xcodeproj/project.pbxproj plist=ios/App/App/Info.plist
restore() { sed -i '' 's/net.hamsan.cubeshell.bench;/net.hamsan.cubeshell;/' $project; plutil -replace CFBundleDisplayName -string "Cube Coach Test" $plist; (cd ../../.. && bunx panda codegen --silent); }
trap restore EXIT
(cd ../../.. && NODE_ENV=production bunx panda codegen --silent)
for page in minimal real instant; do
  (cd ../../.. && NODE_ENV=production bunx vite build --config prototypes/phone/shell/vite.config.ts --mode $page --logLevel warn)
done
cp ../shared/native/CubeBench.swift plugin/ios/ && cp plugin/ios/*.swift node_modules/cube-bench/ios/
rm -rf www && cp -R dist/minimal www && mv www/minimal.html www/index.html
mise exec node@24.24.0 -- node_modules/.bin/cap sync ios
sed -i '' 's/net.hamsan.cubeshell;/net.hamsan.cubeshell.bench;/' $project
plutil -replace CFBundleDisplayName -string "Cube Bench" $plist
../guard.sh xcodebuild -workspace ios/App/App.xcworkspace -scheme App -configuration Release -destination 'generic/platform=iOS' -derivedDataPath build \
  DEVELOPMENT_TEAM=$team CODE_SIGN_STYLE=Automatic -allowProvisioningUpdates -allowProvisioningDeviceRegistration COMPILER_INDEX_STORE_ENABLE=NO -quiet
identity=$(security find-identity -v -p codesigning | awk '/Apple Development/ {print $2; exit}')
for page in minimal real instant; do
  app=apps/ipad-$page.app
  rm -rf $app && cp -R build/Build/Products/Release-iphoneos/App.app $app
  rm -rf $app/public/assets $app/public/index.html && cp -R dist/$page/. $app/public/ && mv $app/public/$page.html $app/public/index.html && cp ../shared/stream.json $app/public/
  codesign -f -s "$identity" --preserve-metadata=entitlements,identifier,flags $app
done

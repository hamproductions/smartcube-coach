#!/bin/bash
# Builds the shell as a Mac app from its iPhone code. Usage: build-mac.sh minimal|real
set -euo pipefail
cd "$(dirname "$0")"
page=$1
cp ../shared/native/CubeBench.swift plugin/ios/
bun install --silent
rm -rf www && cp -R "dist/$page" www && mv "www/$page.html" www/index.html && cp ../shared/stream.json www/
[ -d ios ] || mise exec node@24.24.0 -- node_modules/.bin/cap add ios --packagemanager CocoaPods
mise exec node@24.24.0 -- node_modules/.bin/cap sync ios
grep -q SUPPORTS_MACCATALYST ios/App/App.xcodeproj/project.pbxproj || sed -i '' 's/SDKROOT = iphoneos;/SDKROOT = iphoneos; SUPPORTS_MACCATALYST = YES;/' ios/App/App.xcodeproj/project.pbxproj
~/.awesome-agent/meta/heavy xcodebuild -workspace ios/App/App.xcworkspace -scheme App -configuration Release -destination 'generic/platform=macOS,variant=Mac Catalyst' \
  -derivedDataPath build SUPPORTS_MACCATALYST=YES ARCHS=arm64 ONLY_ACTIVE_ARCH=YES CODE_SIGN_IDENTITY=- CODE_SIGN_STYLE=Manual DEVELOPMENT_TEAM= COMPILER_INDEX_STORE_ENABLE=NO -quiet
rm -rf "apps/$page.app" && mkdir -p apps && cp -R build/Build/Products/Release-maccatalyst/App.app "apps/$page.app"
find "apps/$page.app/Contents/Frameworks" -maxdepth 1 -name "*.framework" -exec codesign -f -s - {} \; 2>/dev/null
codesign -f -s - "apps/$page.app"
du -sh "apps/$page.app"

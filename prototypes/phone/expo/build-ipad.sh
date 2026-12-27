#!/bin/bash
# Builds the Expo prototype for a real iPad or iPhone. It takes the place of the shell's bench app, because a free account allows three apps. Usage: build-ipad.sh <team id>
set -euo pipefail
cd "$(dirname "$0")"
cp ../shared/native/CubeBench.swift modules/cube-bench/ios/
[ -d node_modules ] || bun install --silent
bun prepare.ts
[ -d ios ] || CI=1 bunx expo prebuild --platform ios --no-install
sed -i '' 's/:mac_catalyst_enabled => true/:mac_catalyst_enabled => false/' ios/Podfile
export EXPO_USE_PRECOMPILED_MODULES=0
(cd ios && ../../guard.sh pod install)
sed -i '' 's/PRODUCT_BUNDLE_IDENTIFIER = "*net.hamsan.cubenative"*;/PRODUCT_BUNDLE_IDENTIFIER = net.hamsan.cubeshell.bench;/' ios/CubeNative.xcodeproj/project.pbxproj
../guard.sh xcodebuild -workspace ios/CubeNative.xcworkspace -scheme CubeNative -configuration Release -destination 'generic/platform=iOS' -derivedDataPath build \
  IPHONEOS_DEPLOYMENT_TARGET=17.0 DEVELOPMENT_TEAM=$1 CODE_SIGN_STYLE=Automatic -allowProvisioningUpdates -allowProvisioningDeviceRegistration COMPILER_INDEX_STORE_ENABLE=NO -quiet
mkdir -p apps && rm -rf apps/ipad-native.app && cp -R build/Build/Products/Release-iphoneos/CubeNative.app apps/ipad-native.app
rm -rf build
du -sh apps/ipad-native.app

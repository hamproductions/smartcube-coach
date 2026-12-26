#!/bin/bash
# Builds the Expo app as a Mac app from its iPhone code, on this machine, without EAS.
set -euo pipefail
cd "$(dirname "$0")"
cp ../shared/native/CubeBench.swift modules/cube-bench/ios/
bun prepare.ts
[ -d ios ] || CI=1 bunx expo prebuild --platform ios --no-install
sed -i '' 's/:mac_catalyst_enabled => false/:mac_catalyst_enabled => true/' ios/Podfile
(cd ios && EXPO_USE_PRECOMPILED_MODULES=0 ~/.awesome-agent/meta/heavy pod install)
# React Native 0.88 ships its Mac frameworks with the links inside replaced by copies, which cannot be signed (fixed in 0.89.1).
for framework in $(find ios/Pods -type d -path '*maccatalyst*' -name '*.framework'); do
  [ -d "$framework/Versions/Current" ] && [ ! -L "$framework/Versions/Current" ] || continue
  binary=$(basename "$framework" .framework)
  mkdir -p "$framework/Versions/A/Resources"
  for path in "$framework"/*; do
    name=$(basename "$path")
    case "$name" in Versions | Headers | Modules | Resources | "$binary") continue ;; esac
    [ -e "$framework/Versions/A/Resources/$name" ] || cp -R "$path" "$framework/Versions/A/Resources/"
    rm -rf "$path"
  done
  rm -rf "$framework/Versions/Current" && ln -s A "$framework/Versions/Current"
  for name in "$binary" Headers Modules Resources; do
    [ -e "$framework/$name" ] || continue
    [ -e "$framework/Versions/A/$name" ] || cp -R "$framework/$name" "$framework/Versions/A/$name"
    rm -rf "${framework:?}/$name" && ln -s "Versions/Current/$name" "$framework/$name"
  done
done
grep -q SUPPORTS_MACCATALYST ios/CubeNative.xcodeproj/project.pbxproj || sed -i '' 's/SDKROOT = iphoneos;/SDKROOT = iphoneos; SUPPORTS_MACCATALYST = YES;/' ios/CubeNative.xcodeproj/project.pbxproj
rm -rf build/Build/Products/Release-maccatalyst/CubeNative.app build/Build/Products/Release-maccatalyst/XCFrameworkIntermediates
export EXPO_USE_PRECOMPILED_MODULES=0; ~/.awesome-agent/meta/heavy xcodebuild -workspace ios/CubeNative.xcworkspace -scheme CubeNative -configuration Release -destination 'generic/platform=macOS,variant=Mac Catalyst' \
  -derivedDataPath build IPHONEOS_DEPLOYMENT_TARGET=17.0 SUPPORTS_MACCATALYST=YES ARCHS=arm64 ONLY_ACTIVE_ARCH=YES CODE_SIGN_IDENTITY=- CODE_SIGN_STYLE=Manual DEVELOPMENT_TEAM= COMPILER_INDEX_STORE_ENABLE=NO -quiet
mkdir -p apps && rm -rf apps/native.app && cp -R build/Build/Products/Release-maccatalyst/CubeNative.app apps/native.app
[ ! -d apps/native.app/Contents/Frameworks ] || find apps/native.app/Contents/Frameworks -maxdepth 1 -name "*.framework" -exec codesign -f -s - {} \; 2>/dev/null
codesign -f -s - apps/native.app
du -sh apps/native.app

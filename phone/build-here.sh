#!/bin/bash
# Builds all three public files on this Mac and publishes nothing: the website, the unsigned iPhone file and the signed Android file.
# Usage: build-here.sh <build number> <published cube-coach.apk> <out folder>. Run it in a clean copy of the commit that will go out.
# The Android file is the published one with the new web part, so this is only right while phone/ has no change on the native side.
set -euo pipefail
cd "$(dirname "$0")"
export BUILD_NUMBER="$1"
base=$(realpath "$2")
mkdir -p "$3"
out=$(realpath "$3")
[ -z "$(git status --porcelain)" ] || { echo "the tree is not clean"; exit 1; }
heavy=~/.awesome-agent/meta/heavy

(cd .. && VITE_BASE_PATH=/smartcube-coach/ $heavy bun run build)
rm -rf "$out/website" && cp -R ../dist "$out/website"

$heavy bun run ios
$heavy xcodebuild -workspace ios/App/App.xcworkspace -scheme App -configuration Release -destination 'generic/platform=iOS' -derivedDataPath build \
  CODE_SIGNING_ALLOWED=NO COMPILER_INDEX_STORE_ENABLE=NO -quiet
rm -rf "$out/Payload" "$out/cube-coach.ipa"
mkdir "$out/Payload"
cp -R build/Build/Products/Release-iphoneos/App.app "$out/Payload/"
rm -rf build
(cd "$out" && zip -qry cube-coach.ipa Payload)

python3 repack-android.py "$base" www "$BUILD_NUMBER" "$out/cube-coach.apk"
rm -rf "$out/android" && mkdir "$out/android" && unzip -qo "$out/cube-coach.apk" 'assets/public/*' -d "$out/android"
diff -r "$out/Payload/App.app/public" "$out/android/assets/public"
plutil -p "$out/Payload/App.app/Info.plist" | grep -E 'CFBundleVersion|ShortVersion|CFBundleIdentifier"'
rm -rf "$out/Payload" "$out/android"
git rev-parse HEAD > "$out/commit"
shasum -a 256 "$out"/cube-coach.*

#!/bin/bash
# Signs the app for one connected iPhone or iPad and installs it. Usage: install-ios.sh <team id> <device id>
set -euo pipefail
cd "$(dirname "$0")"
bun run ios
sed -i '' 's/net.hamsan.cubecoach;/net.hamsan.cubeshell;/' ios/App/App.xcodeproj/project.pbxproj
~/.awesome-agent/meta/heavy ../prototypes/phone/guard.sh xcodebuild -workspace ios/App/App.xcworkspace -scheme App -configuration Release -destination 'generic/platform=iOS' -derivedDataPath build \
  DEVELOPMENT_TEAM="$1" CODE_SIGN_STYLE=Automatic -allowProvisioningUpdates -allowProvisioningDeviceRegistration COMPILER_INDEX_STORE_ENABLE=NO -quiet
xcrun devicectl device install app --device "$2" build/Build/Products/Release-iphoneos/App.app
rm -rf build

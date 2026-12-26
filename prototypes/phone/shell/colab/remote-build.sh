#!/bin/bash
set -euxo pipefail
exec > /content/apk.log 2>&1
trap 'code=$?; [ $code -eq 0 ] && echo BUILD_OK || echo "BUILD_FAILED exit=$code"' EXIT
apt-get update -qq && apt-get install -y -qq openjdk-21-jdk-headless unzip > /dev/null
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64 ANDROID_HOME=/content/android-sdk
for tool in jlink jmod; do
  [ -f "$JAVA_HOME/bin/$tool.real" ] || mv "$JAVA_HOME/bin/$tool" "$JAVA_HOME/bin/$tool.real"
  printf '#!/bin/sh\nexec %s/bin/%s.real -J-Xlog:disable "$@"\n' "$JAVA_HOME" "$tool" > "$JAVA_HOME/bin/$tool"
  chmod +x "$JAVA_HOME/bin/$tool"
done
rm -rf "$ANDROID_HOME" && mkdir -p "$ANDROID_HOME/cmdline-tools"
curl -sSLo /content/clt.zip https://dl.google.com/android/repository/commandlinetools-linux-13114758_latest.zip
unzip -q /content/clt.zip -d "$ANDROID_HOME/cmdline-tools" && mv "$ANDROID_HOME/cmdline-tools/cmdline-tools" "$ANDROID_HOME/cmdline-tools/latest"
(yes || true) | "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" --licenses > /dev/null || true
rm -rf /content/app && mkdir -p /content/app && tar -xzf /content/src.tgz -C /content/app && cd /content/app/android
chmod +x gradlew
./gradlew assembleRelease -Dorg.gradle.jvmargs="-Xmx5g -XX:MaxMetaspaceSize=1g" --no-daemon --console=plain
cp app/build/outputs/apk/release/app-release-unsigned.apk /content/app.apk

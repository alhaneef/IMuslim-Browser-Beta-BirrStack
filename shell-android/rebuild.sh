#!/usr/bin/env bash
# rebuild.sh — IMuslim Browser Android shell (Chromium/Blink via the evergreen System WebView).
# Re-copies the freshly built web dist into the APK assets, builds the signed release APK,
# verifies the signature + package metadata, and prints size + sha256.
# BismiLLAH Ar-Rahman Ar-Raheem.
set -euo pipefail

SHELL_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$SHELL_DIR/.." && pwd)"
cd "$SHELL_DIR"

# Toolchain (user-space install; see scripts/android-toolchain-setup.sh)
export JAVA_HOME=/home/z/android-tools/jdk
export ANDROID_HOME=/home/z/android-tools/sdk
export GRADLE_USER_HOME=/home/z/android-tools/gradle-home
BUILD_TOOLS="$ANDROID_HOME/build-tools/35.0.0"

# 1. Fresh web dist (web app lives in the repo root)
if [ ! -d "$REPO_ROOT/node_modules" ]; then
  echo "[rebuild] npm ci (node_modules missing)"
  (cd "$REPO_ROOT" && npm ci)
fi
echo "[rebuild] npm run build (repo root)"
(cd "$REPO_ROOT" && npm run build)

# 2. Copy CURRENT dist into the APK assets
echo "[rebuild] copying dist -> app/src/main/assets/dist"
rm -rf app/src/main/assets/dist
mkdir -p app/src/main/assets/dist
cp -r "$REPO_ROOT/dist/." app/src/main/assets/dist/

# 3. Build + sign (minify off; signing via keystore.properties)
echo "[rebuild] gradlew --no-daemon assembleRelease"
./gradlew --no-daemon assembleRelease

APK="app/build/outputs/apk/release/app-release.apk"

# 4. Verify: v2 signature + package metadata
echo "[rebuild] apksigner verify --print-certs"
"$BUILD_TOOLS/apksigner" verify --print-certs "$APK"
echo "[rebuild] aapt dump badging (header)"
"$BUILD_TOOLS/aapt" dump badging "$APK" | head -2

# 5. Size + sha256
echo "[rebuild] APK: $(realpath "$APK")"
stat -c 'size: %s bytes' "$APK"
sha256sum "$APK"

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

# 2b. Bootstrap timing fix: window.imuslimShell must exist BEFORE the app's
#     module JS evaluates, or the app renders blank (no shell -> no boot).
#     bridge-bootstrap.js is placed next to index.html (same-origin relative
#     load under the WebViewAssetLoader https origin) and a classic <script>
#     tag is injected right after <head> so it blocks module evaluation until
#     the shim is defined — no race. Idempotent: never double-inserts.
DIST_HTML="app/src/main/assets/dist/index.html"
cp app/src/main/assets/bridge-bootstrap.js app/src/main/assets/dist/bridge-bootstrap.js
if grep -q 'src="./bridge-bootstrap.js"' "$DIST_HTML"; then
  echo "[rebuild] bridge-bootstrap.js tag already present in $DIST_HTML"
else
  echo "[rebuild] injecting <script src=\"./bridge-bootstrap.js\"> into $DIST_HTML"
  python3 - "$DIST_HTML" <<'PYEOF'
import sys

path = sys.argv[1]
with open(path, encoding="utf-8") as f:
    html = f.read()
tag = '<script src="./bridge-bootstrap.js"></script>'
if tag in html:
    print("[rebuild] bootstrap tag already in HTML; leaving untouched")
    sys.exit(0)
head = html.find("<head>")
if head < 0:
    sys.exit("FATAL: no <head> found in " + path)
injected = html[: head + len("<head>")] + "\n    " + tag + html[head + len("<head>") :]
with open(path, "w", encoding="utf-8") as f:
    f.write(injected)
print("[rebuild] injected bootstrap tag as first script in <head>")
PYEOF
fi

# 3. Build + sign (minify off; signing via keystore.properties)
echo "[rebuild] gradlew --no-daemon assembleRelease"
# 'bash ./gradlew': gradlew is committed mode 100644, so plain ./gradlew fails
# on a fresh checkout until someone remembers to chmod +x.
bash ./gradlew --no-daemon assembleRelease

APK="app/build/outputs/apk/release/app-release.apk"

# 4. Verify: v2 signature + package metadata
echo "[rebuild] apksigner verify --print-certs"
"$BUILD_TOOLS/apksigner" verify --print-certs "$APK"
echo "[rebuild] aapt dump badging (header)"
# '|| true': head -2 closes the pipe early and aapt can die of SIGPIPE —
# under pipefail that must not abort the script before the size/sha256 step.
"$BUILD_TOOLS/aapt" dump badging "$APK" 2>/dev/null | head -2 || true

# 5. Size + sha256
echo "[rebuild] APK: $(realpath "$APK")"
stat -c 'size: %s bytes' "$APK"
sha256sum "$APK"

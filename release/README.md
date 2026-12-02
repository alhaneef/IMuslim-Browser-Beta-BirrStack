# Release Artifacts — Alpha Preview 0.00002 (22 Jumada al-Akhirah 1448 AH / 02-12-2026)

Bismillah Ar-Rahman Ar-Raheem. Ash-hadu an laa ilaaha illa-Llah wahdaHu laa shareeka laHu, wa ash-hadu anna Muhammadan 'AbduHu wa Rasooluh. Laa hawla wa laa quwwata illaa biLLAH. Hasbiyallaahu laa ilaaha illaa Huwa, 'alayhi tawakkaltu wa Huwa Rabbul-'Arshil-'Azeem. SubhaanALLAH wa bihamdih, SubhaanALLAHil-'Azeem, AlhamduliLLAH, Laa ilaaha illa-ALLAH, wa ALLAHU AKBAR, walaa hawla walaa quwwata illaa biLLAH. Astaghfirullaaha wa atoobu ilayh.

This folder holds the final consumable installation artifacts of the **Alpha Preview 0.00002**, **built locally in this workspace** from commit `3762e40` on `main`, after the full gate (vitest 254/254 incl. 11 critical journeys, tsc clean, vite build green) and byte-level verification of every artifact. The same files are attached to the GitHub Releases page for direct download.

## What changed since 0.00001

- **The Android blank screen is cured at the root.** The released 0.00001 APK rendered nothing because crossorigin module scripts are CORS-blocked on a `file:///android_asset` null origin — no JavaScript ever executed. The app is now served through androidx **WebViewAssetLoader** from the real https origin `appassets.androidplatform.net` (module scripts, CSP `self`, and localStorage all work), and the bridge bootstrap is injected as a classic script before the app's module code evaluates. Remote pages still render inside the engine — this remains a real browser. versionCode 3, signed with the SAME release key, so installs **update in place** over 0.00001.
- **The desktop installables are smaller with zero feature removal**: 54 non-English locale packs stripped (en-US kept, Chromium licenses retained), maximum compression, wine-free uninstaller generation. EXE 125.9 → 117.2 MB (−6.9%); AppImage 132.0 → 103.5 MB (−21.6%). Smoke tests pass in dev and packaged layouts; every feature (spellcheck toggle, video, i18n, devtools under the dev flag) survives.
- **Mobile native feel**: tap-highlight suppression, touch-action manipulation, pressed nav states, 16px inputs (no focus zoom), overscroll containment, safe-area-aware bottom bar and content padding, viewport-fit=cover, theme-color.

## Artifacts (verified after build)

| File | Platform | Size | Engine |
| --- | --- | --- | --- |
| `IMuslim.Browser-AlphaPreview-0.00002.apk` | Android 7.0+ (minSdk 24) | 10.5 MB | Chromium (Blink) — the platform's evergreen engine, Play-updated |
| `IMuslim.Browser-AlphaPreview-0.00002-setup.exe` | Windows 10/11 x64 | 111.8 MB | Chromium 156.0.8078.109 embedded (self-contained, no WebView2) |
| `IMuslim.Browser-AlphaPreview-0.00002.AppImage` | Linux x64 | 98.7 MB | Chromium 156.0.8078.109 embedded (self-contained) |

Checksums: `SHA256SUMS-0.00002-alpha.txt` (all three files). Gecko is permanently excluded from every artifact (Surah al-Ankabut 29:41) — recorded in docs/ENGINE-ARCHITECTURE.md.

Where to get each file: the **APK** is committed in this folder and attached to the GitHub Release; the **EXE and AppImage** exceed GitHub's 100 MB per-file git limit, so they are attached to the GitHub Releases page (`v0.00002-alpha`) and pinned here by their SHA-256 — the checksums prove the exact bytes whichever copy you download.

Byte-level verification performed on the release copies:

- The EXE is a valid PE (MZ header) NSIS installer carrying the embedded Chromium runtime and the packaged web app.
- The AppImage is a valid ELF executable with the `AI\x02` type-2 magic at offset 8.
- The APK: `apksigner verify` — **v2 scheme: true**, signer certificate SHA-256 `61aac55f50a2a3967ddfdd07637b58c4ed49cb6ca8b08ad0f08d5cb5af5a6243` (byte-identical to the 0.00001 signer); `aapt dump badging` confirms `com.imuslim.browser`, versionCode 3, versionName `0.00002-alpha`, minSdk 24, targetSdk 35.
- The desktop shell passed the `IMUSLIM_SMOKE` harness in both the dev tree and the packaged layout (`SMOKE_OK`).

## Install instructions (download and install — nothing else needed)

- **Android**: copy the APK onto the device and install (allow "Install unknown apps"); it updates 0.00001 in place. First run shows the splash, the six-step onboarding (appearance, location, notifications permission, Khatm goal), then the dashboard; pages load in the built-in Chromium engine.
- **Windows**: run the setup EXE and follow the installer; no WebView2 or any other runtime is required.
- **Linux**: `chmod +x IMuslim.Browser-AlphaPreview-0.00002.AppImage && ./IMuslim.Browser-AlphaPreview-0.00002.AppImage`.

## Signing policy (honest, documented — SPEC 17.4 / free signing)

- **Android**: signed locally with the committed free release keystore (`shell-android/keystore/imuslim-release.jks`, passwords recorded in the release record) via APK Signature Scheme v2 — update-stable across releases.
- **Windows/Linux**: SHA-256-checksummed; Authenticode requires a paid certificate the owner has not yet supplied, so installers are unsigned-but-checksummed and SmartScreen may warn — stated on every release.

## Reproducibility

- Desktop: `cd shell-desktop && npm ci && npm run dist:win && npm run dist:linux` (copies the fresh `dist/` web build first; `node node_modules/electron/install.js` if the electron binary is missing).
- Android: `bash shell-android/rebuild.sh` (re-copies `dist/`, injects the bridge bootstrap tag, assembles, signs, verifies, prints sha256).

Astaghfirullaaha wa atoobu ilayh.

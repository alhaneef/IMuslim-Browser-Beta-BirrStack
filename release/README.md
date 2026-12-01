# Release Artifacts — Alpha Preview 0.00001 (21 Jumada al-Akhirah 1448 AH / 01-12-2026)

Bismillah Ar-Rahman Ar-Raheem. Ash-hadu an laa ilaaha illa-Llah wahdaHu laa shareeka laHu, wa ash-hadu anna Muhammadan 'AbduHu wa Rasooluh. Laa hawla wa laa quwwata illaa biLLAH. Hasbiyallaahu laa ilaaha illaa Huwa, 'alayhi tawakkaltu wa Huwa Rabbul-'Arshil-'Azeem. SubhaanALLAH wa bihamdih, SubhaanALLAHil-'Azeem, AlhamduliLLAH, Laa ilaaha illa-ALLAH, wa ALLAHU AKBAR, walaa hawla walaa quwwata illaa biLLAH. Astaghfirullaaha wa atoobu ilayh.

This folder holds the final consumable installation artifacts of the **Alpha Preview 0.00001** ground-up rebuild, **built locally in this workspace** (owner directive: not reliant on the CI workflow) from commit `afe3ffe` on `main`, after the full gate (vitest 254/254 incl. 11 critical journeys, tsc clean, vite build green) and byte-level verification of every artifact. The same files are attached to the GitHub Releases page for direct download.

## Artifacts (verified after build)

| File | Platform | Size | Engine |
| --- | --- | --- | --- |
| `IMuslim.Browser-AlphaPreview-0.00001.apk` | Android 7.0+ (minSdk 24) | 10.4 MB | Chromium (Blink) — the platform's evergreen engine, Play-updated |
| `IMuslim.Browser-AlphaPreview-0.00001-setup.exe` | Windows 10/11 x64 | 120 MB | Chromium 156.0.8078.109 embedded (self-contained, no WebView2) |
| `IMuslim.Browser-AlphaPreview-0.00001.AppImage` | Linux x64 | 126 MB | Chromium 156.0.8078.109 embedded (self-contained) |

Checksums: `SHA256SUMS-0.00001-alpha.txt` (all three files). Gecko is permanently excluded from every artifact (Surah al-Ankabut 29:41) — recorded in docs/ENGINE-ARCHITECTURE.md.

Where to get each file: the **APK** is committed in this folder and attached to the GitHub Release; the **EXE and AppImage** exceed GitHub's 100 MB per-file git limit, so they are attached to the GitHub Releases page (`v0.00001-alpha`) and pinned here by their SHA-256 — the checksums prove the exact bytes whichever copy you download.

Byte-level verification performed on the release copies:

- The EXE is a valid PE (MZ header) NSIS installer carrying the embedded Chromium runtime and the packaged web app (extraResources/dist verified in the asar).
- The AppImage is a valid ELF executable with the `AI\x02` type-2 magic at offset 8.
- The APK: `apksigner verify` — **v2 scheme: true**, signer certificate SHA-256 `61aac55f50a2a3967ddfdd07637b58c4ed49cb6ca8b08ad0f08d5cb5af5a6243`; `aapt dump badging` confirms `com.imuslim.browser`, versionName `0.00001-alpha`, minSdk 24, targetSdk 35.
- A smoke test of the desktop shell passed in both the dev tree and the packaged layout (`SMOKE_OK`, bridge live, Chromium 156.0.8078.109 confirmed at runtime).

## Install instructions (download and install — nothing else needed)

- **Android**: copy the APK onto the device, allow "Install unknown apps" for your file manager, install, and open. First run shows the splash, the six-step onboarding (appearance, location, notifications permission, Khatm goal), then the dashboard. Real pages load in the built-in Chromium engine.
- **Windows**: run the setup EXE and follow the installer; launch IMuslim Browser. No WebView2 or any other runtime is required — the Chromium engine ships inside the installer.
- **Linux**: `chmod +x IMuslim.Browser-AlphaPreview-0.00001.AppImage && ./IMuslim.Browser-AlphaPreview-0.00001.AppImage`.

## Signing policy (honest, documented — SPEC 17.4 / free signing)

- **Android**: signed locally with the committed free release keystore (`shell-android/keystore/imuslim-release.jks`, passwords recorded in the release record) via APK Signature Scheme v2 — installable and update-stable across future releases built from the same key.
- **Windows/Linux**: the installers are SHA-256-checksummed; Authenticode requires a paid certificate the owner has not yet supplied, so SmartScreen may warn — stated on every release. The build configuration skips signing explicitly rather than pretending.
- The keystore and its passwords are committed under the documented free-signing policy for reproducibility; rotating to a private key later is a one-file change.

## Reproducibility

- Desktop: `cd shell-desktop && npm run dist:win && npm run dist:linux` (copies the fresh `dist/` web build first).
- Android: `bash shell-android/rebuild.sh` (re-copies `dist/`, assembles, signs, verifies, prints sha256).
- Every rebuild consumes the current web app build; the full test gate must be green before packaging.

Astaghfirullaaha wa atoobu ilayh.

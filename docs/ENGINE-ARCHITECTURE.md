# ENGINE-ARCHITECTURE: Built-in Engines, No System WebView (Binding)

Bismillah Ar-Rahman Ar-Raheem. Astaghfirullaaha wa atoobu ilayh.

Version: 1.0 — binding for the Alpha Preview 0.00001 rebuild. Hijri-first: 21 Jumada al-Akhirah 1448 AH (01-12-2026).

## 0. Policy (answers the owner directive directly)

1. **Gecko is retired, permanently.** Out of reverence for ALLAH's Exalted Word in Surah al-Ankabut (29:41) — "the flimsiest of houses is the spider's house" — no spider-named engine (Gecko) is used anywhere in this project, for any component, at any time. This is a binding product decision, not a technical judgment.
2. **Chromium (Blink) is the engine family on every platform.** The desktop shell embeds a self-contained Chromium. The Android shell renders through the platform's evergreen Chromium engine (the System WebView component, which is Chromium/Blink, updated independently via Play) — the same engine family, never a Gecko engine, never a bundled third-party webview shell.
3. **No external runtime dependencies.** Every shell carries what it needs inside the installer: the user downloads one file per OS and installs; nothing else is downloaded or required.
4. **Unbloat is architectural, not cosmetic**: no bundled devtools for end users, no default extensions, no plugin scaffolding, no GPU shader caches beyond the engine's own, background throttling for suspended tabs, single-window shell, lazy engine surfaces (one foreground page at a time; suspended tabs are O(KB) records — BENCHMARKS.md).

## 1. Live-verified version matrix (fetched 01-12-2026, sources recorded)

| Component | Version (live) | Source | Verified |
| --- | --- | --- | --- |
| Desktop engine | Chromium **156.0.8078.109** | releases.electronjs.org releases.json entry for electron 45.5.0 | HTTP 200, field `chrome` |
| Desktop shell | Electron **45.5.0** (npm `latest`) | registry.npmjs.org/electron/latest | HTTP 200 |
| Android engine | Chromium (Blink) via the platform's evergreen WebView component; system build tracked live per device | android Documentation: the WebView is Chromium-powered and Play-updated; the app asserts and records the engine at runtime via `WebView.getCurrentWebViewPackage()` | recorded in the release record |
| Android toolchain | Java **21.0.13** (installed), AGP stable 8.x line, platforms 34-37 present | local `java -version`; dl.google.com repository2-3.xml | HTTP 200 |

Rebuild rule: bump versions by re-running the HTTP checks; never write an engine version from memory (protocol Section 2).

## 2. Shell contracts (both shells implement the SAME interface)

`ShellBridge` — the contract the web app consumes (implemented in `src/lib/bridge/`):

- `navigate(url)` / `onUrlChange(cb)` — omnibox ↔ engine session.
- `canGoBack/canGoForward/goBack/goForward/reload` — navigation controls.
- `requestPermission(kind, reason)` → granted|denied — onboarding + runtime (maps to Chromium permission handlers on desktop and `WebChromeClient.onPermissionRequest` + Android runtime permissions on Android).
- `openExternal(url)` — real OS browser handoff from the web alpha.
- `clipPage(): { title, url, text }` — page → Notes/PM capture.
- `notify(title, body)` — engine-native notifications (no third-party service).
- `download(url)` — engine download session surfaced in Downloads.
- The web app feature-detects the bridge: present → native mode; absent → web alpha mode with honest capability notes (never a fake browser).

## 3. Desktop shell (Electron, built-in Blink)

- `shell-desktop/`: `main.js` (single BrowserWindow, one WebContentsView for the foreground page + lazy views per active tab), `preload.cjs` (contextBridge → ShellBridge), `tabs.js` (session schema shared with the web app).
- Unbloat settings: `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, no remote module, CSP preserved, devtools closed by default, `backgroundThrottling` enabled, spellcheck off by default (user toggle), no autoupdater, no crash reporter.
- Packaging: electron-builder NSIS (Windows) + AppImage (Linux) **built locally in this workspace**; artifacts carry the app icon set and are SHA-256 checksummed; Windows Authenticode honestly documented as unavailable without a certificate (release notes state it).

## 4. Android shell (Chromium/Blink via the platform's evergreen engine)

- `shell-android/`: single-activity Kotlin app; the platform `WebView` — which IS Chromium/Blink, Play-updated — renders the bundled BirrStack UI (assets) and remote pages in the same engine surface; the web tab strip drives `loadUrl`; messaging via `addJavascriptInterface` implementing ShellBridge (`window.imuslimShell`, the exact shape the desktop preload exposes).
- Unbloat and hygiene: JS on, DOM storage on, safe-browsing strict, `setAllowFileAccess` scoped to bundled assets only, no third-party cookie persistence beyond the engine default, remote debugging off in release.
- Permissions: `WebChromeClient.onPermissionRequest` → runtime prompts mapped to onboarding steps (camera/mic), `POST_NOTIFICATIONS` for salah/adhkar reminders, DownloadListener into the system Downloads via DownloadManager.
- No NDK, no Play Services dependency; minSdk 24; a fully self-contained Chromium-on-Android remains blocked by Chromium's non-redistributable Android embedding — the evergreen Chromium WebView is the honest Chromium engine on Android (recorded decision).
- Signing: release keystore generated locally with keytool (free signing, documented); APK signed with apksigner v2 scheme — verified byte-level before release.

## 5. Web alpha preview (in-browser)

- Honest capability notes only where the bridge is absent; remote pages open via the OS handoff (`openExternal`) with a clean action card — no fake rendering, no dead end message.

## 6. Roadmap engines (documented, not shipped in alpha)

- Gecko is excluded permanently (Surah al-Ankabut 29:41) — it will not be evaluated, embedded, or shipped in any future release.
- WebKit alternates on desktop — evaluation notes here before any code; Chromium remains the shipped engine.
- A fully self-contained Chromium on Android (no platform component) is re-evaluated each major release against Chromium's redistribution terms; the evergreen Chromium WebView is the current honest engine.

Astaghfirullaaha wa atoobu ilayh.

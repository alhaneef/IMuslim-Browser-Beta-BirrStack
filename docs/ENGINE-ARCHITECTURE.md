# ENGINE-ARCHITECTURE: Built-in Engines, No System WebView (Binding)

Bismillah Ar-Rahman Ar-Raheem. Astaghfirullaaha wa atoobu ilayh.

Version: 1.0 — binding for the Alpha Preview 0.00001 rebuild. Hijri-first: 21 Jumada al-Akhirah 1448 AH (01-12-2026).

## 0. Policy (answers the owner directive directly)

1. **No system WebView is used anywhere.** The previous alpha message "This page opens in the native engine viewport of the installed app build" was the symptom of a WebView2/OS-webview architecture; that architecture is superseded.
2. **No external runtime dependencies.** Every shell carries its own engine inside the installer: the user downloads one file per OS and installs; nothing else is downloaded or required.
3. **Built-in Blink (Chromium) first, other engines supported.** Desktop embeds Chromium (Blink); Android embeds Gecko — both are real browser engines bundled in-app, each upgradeable to the other engine family in later milestones.
4. **Unbloat is architectural, not cosmetic**: no bundled devtools for end users, no default extensions, no plugin scaffolding, no GPU shader caches beyond the engine's own, background throttling for suspended tabs, single-window shell, lazy engine surfaces (one foreground page at a time; suspended tabs are O(KB) records — BENCHMARKS.md).

## 1. Live-verified version matrix (fetched 01-12-2026, sources recorded)

| Component | Version (live) | Source | Verified |
| --- | --- | --- | --- |
| Desktop engine | Chromium **156.0.8078.109** | releases.electronjs.org releases.json entry for electron 45.5.0 | HTTP 200, field `chrome` |
| Desktop shell | Electron **45.5.0** (npm `latest`) | registry.npmjs.org/electron/latest | HTTP 200 |
| Android engine | GeckoView **161.0.20261118180411** (Gecko 161) | maven.mozilla.org geckoview maven-metadata.xml `<release>` | HTTP 200 |
| Android toolchain | Java **21.0.13** (installed), AGP stable 8.x line, platforms 34-37 present | local `java -version`; dl.google.com repository2-3.xml | HTTP 200 |

Rebuild rule: bump versions by re-running the three HTTP checks; never write an engine version from memory (protocol Section 2).

## 2. Shell contracts (both shells implement the SAME interface)

`ShellBridge` — the contract the web app consumes (implemented in `src/lib/bridge/`):

- `navigate(url)` / `onUrlChange(cb)` — omnibox ↔ engine session.
- `canGoBack/canGoForward/goBack/goForward/reload` — navigation controls.
- `requestPermission(kind, reason)` → granted|denied — onboarding + runtime (maps to Chromium permission handlers / GeckoView permission delegates).
- `openExternal(url)` — real OS browser handoff from the web alpha.
- `clipPage(): { title, url, text }` — page → Notes/PM capture.
- `notify(title, body)` — engine-native notifications (no third-party service).
- `download(url)` — engine download session surfaced in Downloads.
- The web app feature-detects the bridge: present → native mode; absent → web alpha mode with honest capability notes (never a fake browser).

## 3. Desktop shell (Electron, built-in Blink)

- `shell-desktop/`: `main.js` (single BrowserWindow, one WebContentsView for the foreground page + lazy views per active tab), `preload.cjs` (contextBridge → ShellBridge), `tabs.js` (session schema shared with the web app).
- Unbloat settings: `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, no remote module, CSP preserved, devtools closed by default, `backgroundThrottling` enabled, spellcheck off by default (user toggle), no autoupdater, no crash reporter.
- Packaging: electron-builder NSIS (Windows) + AppImage (Linux) **built locally in this workspace**; artifacts carry the app icon set and are SHA-256 checksummed; Windows Authenticode honestly documented as unavailable without a certificate (release notes state it).

## 4. Android shell (GeckoView, built-in Gecko)

- `shell-android/`: single-activity Kotlin app; `GeckoSession` renders the bundled BirrStack UI (assets) and remote pages in the same engine; the web tab strip drives `loadUri`; messaging via a WebExtension channel implementing ShellBridge.
- Permissions: GeckoView `PermissionDelegate` → runtime prompts mapped to onboarding steps; downloads via `DownloadDelegate` into SAF.
- No NDK, no system WebView, no Play Services dependency; minSdk 24.
- Signing: release keystore generated locally with keytool (free signing, documented); APK signed with apksigner v2 scheme — verified byte-level before release.

## 5. Web alpha preview (in-browser)

- Honest capability notes only where the bridge is absent; remote pages open via the OS handoff (`openExternal`) with a clean action card — no fake rendering, no dead end message.

## 6. Roadmap engines (documented, not shipped in alpha)

- Gecko/WebKit alternates on desktop (WebDriver/CEF forks) — evaluation notes here before any code.
- Chromium-for-Android as a library is not publicly redistributable in sideloadable form; GeckoView is the honest self-contained Android engine today; re-evaluate each major release.

Astaghfirullaaha wa atoobu ilayh.

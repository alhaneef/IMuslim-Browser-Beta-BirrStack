# IMuslim Browser — Technical Architecture (BirrStack Edition)

Bismillah Ar-Rahman Ar-Raheem. Ash-hadu an laa ilaaha illa-Llah wahdaHu laa shareeka laHu, wa ash-hadu anna Muhammadan 'AbduHu wa Rasooluh. Laa hawla wa laa quwwata illaa biLLAH. Hasbiyallaahu laa ilaaha illaa Huwa, 'alayhi tawakkaltu wa Huwa Rabbul-'Arshil-'Azeem. SubhaanALLAH wa bihamdih, SubhaanALLAHil-'Azeem, AlhamduliLLAH, Laa ilaaha illa-ALLAH, wa ALLAHU AKBAR, walaa hawla walaa quwwata illaa biLLAH. Astaghfirullaaha wa atoobu ilayh.

---

## 1. Stack (versions verified live 2026-12-01 / 21 Jumada al-Akhirah 1448 AH)

| Layer | Technology | Version | Verification source |
| --- | --- | --- | --- |
| UI framework | BirrStack (`.birr` components) | birrstack-core 0.1.4, birrstack-compiler 0.1.2, birrstack-cli 0.1.8 | npm registry, queried live 2026-12-01 |
| Signals/runtime | birrstack-core (signals, computed, effects, router, i18n, persist, security, store, SSR, icons) | 0.1.4 | npm tarball inspected live |
| Native core | Rust + Tauri 2 | tauri-cli 2.13.0 / @tauri-apps/api 2.13.0, @tauri-apps/plugin-notification 2.8.1 | npm registry, queried live 2026-12-01 |
| Bundler | Vite | 8.4.0 | npm registry, queried live 2026-12-01 |
| Language | TypeScript | 6.0.3 pinned (7.0.2 is the current latest but is not yet accepted by the type-checking toolchain — peer-range verified) | npm registry, queried live 2026-12-01 |
| Unit tests | Vitest + jsdom | 5.1.2 / 31.0.1 | npm registry, queried live 2026-12-01 |
| Windows engine | WebView2 (Chromium) | Evergreen stable 158.0.4370.33 (released Nov. 21, 2026) | Microsoft Learn WebView2 release notes, fetched live |
| Windows 7 engine | WebView2 Runtime 109.0.1518.140 (Chromium 109) | Final Win7/8.1-compatible runtime per Microsoft announcement | Microsoft announcement + Microsoft Learn Q&A, fetched live |
| macOS/iOS engine | WKWebView (WebKit) | System engine | Apple platform |
| Linux engine | WebKitGTK | Distribution engine | Distribution |
| Android engine | System WebView (Chromium) | Updated via Play/system; floor Android 7.0 (SDK 24) per Tauri v2 platform docs | Tauri platform documentation |
| Android extensions roadmap | GeckoView (Firefox engine, WebExtensions-capable) | 157.x Gecko generation current | Mozilla GeckoView javadoc index, fetched live |

Design rationale: the in-house BirrStack framework keeps the entire UI layer on-device with fine-grained signals (no virtual-DOM overhead), the native core is Rust (small, memory-lean), and the web engines come from the platform (Tauri 2 system-webview model) so the product is genuinely multi-engine — Chromium-family on Windows/Android, WebKit-family on macOS/iOS/Linux — instead of shipping one bundled Chromium. This directly serves the 1 GB-RAM goal in `docs/SPECIFICATIONS.md` Section 14.

## 2. Architecture Decision Records

- **ADR-001 — Native core is Rust/Tauri 2**: shell window, tab webviews, suspension manager, notifications, and validated IPC live in Rust; the UI layer never touches OS capabilities directly. (Carried from the verified prior architecture.)
- **ADR-002 — BirrStack is the only UI framework**: all components are `.birr` files (template + script + scoped style) compiled by `birrstack-compiler` onto `birrstack-core`. Rationale: BirrStack is the owner's in-house framework ("all app logic on the client device" — its own ADR-002/ADR-001 topology model); signals give fine-grained updates; the runtime ships i18n, persist, forms, security, router, SSR, icons — removing the need for any second UI framework. Consequence: no Svelte/React/Vue dependencies; the prior Svelte iteration's proven domain modules (TypeScript, framework-agnostic) carry over unchanged while its view layer is migrated to `.birr`.
- **ADR-003 — Multi-engine, platform-native engines**: never bundle a full browser engine; use the platform engine per OS. Windows 7 support means the WebView2 109 generation; a capability matrix gates features that need newer engine APIs, and degradation is graceful — never a crash.
- **ADR-004 — BirrStack Class A pre-rendering for dataset routes**: topology `public: 'A'` (static, fully offline pre-rendered) for the Qur'an surah pages and Hadith collections pages via the BirrStack SSG path; the interactive shell (dashboard, browser chrome, apps) runs as Class B live-client. Dataset pages therefore open instantly, fully offline, at zero per-visit compute.
- **ADR-005 — Search is layered and index-ready**: launch with privacy shell + keyless adapters + local ranking + instant answers from bundled data (SPEC Section 5); the independent IMuslim index (crawler, indexer, ranker) is a separate roadmap service with a published crawl policy. The client's adapter interface is its integration point from day one.
- **ADR-006 — Android extension strategy**: the system WebView path launches first; GeckoView (Gecko engine, WebExtensions-native) is the roadmap path for Firefox-store extension support on Android, isolated behind the engine-capability layer so the switch is data-driven, not a rewrite.

## 3. Repository Layout

```
IMuslim-Browser-Beta-BirrStack/
  Core_Working_Protocol.md        binding protocol v2 for all agents
  README.md
  birr.config.js                  BirrStack topology (public A / app B / server none)
  vite-plugin-birr.ts             vendored BirrStack Vite plugin (attributed)
  vite.config.ts                  app build (shell + live routes)
  vite.config.ssg.ts              SSG build for pre-rendered dataset routes
  index.html                      shell host page
  docs/                           specifications, architecture, UI/UX standard,
                                  data sources, benchmarks, roadmap, worklog,
                                  BirrStack upstream improvements
  release/                        final consumable artifacts for tagged releases
  scripts/                        data pipeline, prayer-vector generation, benchmarks
  public/data/                    bundled Islamic datasets (SHA-256 integrity manifest)
  src/
    main.ts                       BirrStack mount + router registration
    App.birr                      application shell (chrome + routed outlet)
    lib/
      birr/                       vendored framework glue (attributed)
      core/                       storage, normalize, random, router glue, ipc types
      islamic/                    prayer times, hijri, qibla, khatm, salah-mode (pure TS + golden vectors)
      data/                       dataset loaders + integrity verification
      i18n/                       en + ar catalogs (BirrStack i18n)
      stores/                     signals-based stores (settings, tabs, session, khatm, salah, adhkar, pm, notes)
      ui/                         Card, Icon, Toaster, Button, Input, Modal (.birr)
      shell/                      tab strip, omnibox, navigation chrome (.birr)
      apps/                       dashboard, quran, hadith, adhkar, salah, khatm,
                                  pm, notes, search, calendar, settings (.birr)
  src-tauri/                      Rust core (shell, multi-webview, suspension, IPC, notifications)
    capabilities/                 least-privilege permission grants
  .github/workflows/              ci.yml, build.yml (platform matrix), release.yml
```

## 4. Frontend Architecture (BirrStack)

1. **Components**: `.birr` single-file components — `<template>` with `birr:if` / `birr:for` + `birr:key` / `birr:on:<event>` / `birr:class` / `{{ expr }}` bindings; `<script>` with a `setup()` returning signals, computeds, and handlers; `<style scoped>` for component CSS. The vendored Vite plugin compiles them (attribution: pattern from the in-house Quran_Hadith-BirrStack reference implementation).
2. **State**: BirrStack signals (`signal`, `computed`, `effect`, `batch`) power domain stores under `src/lib/stores/` — one store per domain (`settings`, `tabs`, `session`, `khatm`, `salah`, `adhkar`, `pm`, `notes`), each serializable through the versioned persistence layer (Section 7) with schema validation and migrations.
3. **Pure TypeScript domain modules** (`src/lib/islamic/`, `src/lib/core/`): zero UI imports, zero framework imports, fully unit-testable. The prayer-time engine, Hijri conversion, qibla bearing, and khatm plan arithmetic live here and carry golden-vector test suites. These modules are the portable core for any future native port.
4. **Data access** (`src/lib/data/`): loaders stream per-surah / per-collection files on demand (never whole-corpus at startup); every loader verifies SHA-256 against the manifest before first parse, then caches a parsed index with an LRU bound. SSG-pre-rendered routes load their data at build time (zero fetch, zero compute at visit).
5. **i18n**: BirrStack `createI18n` with typed catalogs (`en`, `ar`); RTL directionality set at the root; no raw literals in components. Hijri-first date rendering via the islamic module.
6. **Routing**: BirrStack router (`createRouter`) over internal routes (`#/dashboard`, `#/quran`, `#/hadith`, `#/adhkar`, `#/salah`, `#/khatm`, `#/pm`, `#/notes`, `#/search`, `#/calendar`, `#/settings`, `#/tab/:id`); external web pages never route inside the app UI — they load in dedicated tab webviews owned by the native core (Section 5).
7. **Security**: BirrStack security module (`sanitizeHtml`, `sanitizeUrl`, `generateCSP`) wraps every dynamic-HTML path; the shipped CSP is generated and audited; the RateLimiter module backs adapter client-side rate limiting.

## 5. Native Core (Rust / Tauri 2) Design

1. **Shell window** hosts the chrome UI webview plus N tab webviews (Tauri 2 multiwebview). The chrome never shares a webview with remote content.
2. **Tab webview policy**: per-webview isolated configuration; remote tabs get remote-capable config with strict defaults (no bridge capabilities); internal tabs get CSP-locked config pointing at bundled assets only.
3. **Suspension manager** (Rust): enforces the live-webview budget (SPEC Section 4.1); suspending a tab captures its session record via the web layer, destroys the webview, and keeps an O(KB) record; restore rebuilds the webview and replays the record.
4. **Command surface** (the only bridge): `tab_*`, `window_*`, `notify_*`, `storage_*`, `audio_*`, `download_*`, `import_*` command families, each with typed, bounds-checked arguments. No `eval`, no arbitrary-command pass-through, no shell-execution commands exist.
5. **Capabilities**: least-privilege grants declared per webview (`src-tauri/capabilities/`); the chrome webview gets notification + storage + audio + import commands; remote tabs get none of them.
6. **Notifications**: native notifications via the Tauri notification plugin only; the adhkar/salah schedulers in the web layer send content through the validated `notify_*` family.
7. **Single instance**: enforced; secondary launches focus the existing window.

## 6. Tab Lifecycle State Machine

```
created -> loading -> live -> (a) active | (b) background
background --[budget pressure or user close-keep]--> suspended (record kept)
suspended --[focus]--> loading (restore) -> live
any state --[user close]--> closed (undoable 25-deep stack)
```

1. Suspension triggers: live budget exceeded (LRU eviction), user action, low-memory OS signal (platform-permitting), private-window close.
2. A suspended tab record contains: URL, title, favicon hash, scroll offsets, history stack (bounded), draft-text snapshot (bounded to 64 KB, sanitized), per-tab zoom, pinned flag, opened-at timestamp (Hijri-first in UI). Draft snapshots are never persisted in private tabs.
3. Restore replays history position exactly; form drafts are re-injected only for same-origin URLs.

## 7. IMuslim Search Client Design

1. `SearchAdapter` interface: `id`, `name`, `endpoint builder (query) -> Request`, `responseSchema` (JSON Schema), `normalizer (raw) -> Result[]`, `rateLimit`, `timeoutMs`. Adapters are declaratively defined and schema-validated at runtime; a malformed provider response yields zero results plus a visible adapter health state — never a crash or injected markup.
2. Candidate pipeline: fan-out adapters (max 3 concurrent) -> normalize -> dedupe by normalized URL -> score (title/body term overlap, source class, freshness) -> render. Scores are deterministic and logged locally per query for transparency (clearable).
3. Islamic instant-answer layer runs before web rendering: bundled datasets answer `ayah <ref>`, `hadith <collection> <n>`, `salah <city>`, `hijri <date>` intents from on-device data with zero network.
4. The Layer 5 index service (SPEC Section 5.1) is a separate future deliverable; the client's `SearchAdapter` interface is its integration point (an `imuslim-index` adapter is spec'd, not yet implemented — no stub code ships).

## 8. Persistence Schema

1. Location: platform app-data directory; JSON files with a `schemaVersion` envelope; writes are atomic (temp file + rename) through the storage module; BirrStack `persist` adapters handle UI-state keys (theme, per-widget config) while domain stores use the versioned stores. Stores: `settings.json`, `session.json`, `khatm.json`, `pm.json`, `notes/` (one file per note + `notes.index.json`), `bookmarks.json`, `history.json` (append + compaction), `adhkar-progress.json`.
2. Migration: every store load runs versioned migrations forward-only; an unknown future schema version is refused (no silent downgrade); a corrupted store is quarantined to `<store>.corrupt-<timestamp>` and rebuilt empty with a user-visible notice.
3. Size bounds: history compaction at 50 MB; notes attachments live outside JSON; session records bounded per SPEC Section 5.2.

## 9. Testing Strategy

1. **Golden-vector unit tests** for: prayer times (test cities: Makkah, Lagos, London, Jakarta, Reykjavik midsummer, Anchorage winter; methods: MWL, ISNA, Umm al-Qura, Karachi; Asr both madhhabs), Hijri conversions (known-date vectors across the Umm al-Qura supported range, plus offset behavior), qibla bearings (known cities), khatm plan arithmetic (pace, debt, queue continuity), sanitizers (XSS payload corpus), storage migrations, search ranking determinism, import parsers (Chrome/Edge bookmarks JSON, Firefox bookmarks JSON, password CSV dialects).
2. Component tests for dashboard widgets, salah-countdown logic, and suspension records (time-fake driven, never real-clock flaky).
3. CI: `test` job (unit + component), `build-web` job (app + SSG), platform build matrix (Section 12), each gating pushes to main.

## 10. Security Layering (summary; normative detail in SPEC Section 15)

1. Remote content: separate webviews, no bridge capabilities, strict per-webview config.
2. Internal UI: CSP default-deny, bundle-only scripts, sanitized-only HTML paths, typed IPC with bounds checks.
3. Storage: atomic versioned stores; optional app-lock; notes payload encryption (Argon2id-derived key + XChaCha20-Poly1305; BirrStack `createEncryptedKV` for encrypted UI keys).
4. Supply chain: dependencies pinned; lockfile committed; dataset integrity hashes enforced at load.

## 11. BirrStack Upstream Relationship

The BirrStack npm packages (`birrstack-core`, `birrstack-compiler`, `birrstack-cli`) publish from the in-house framework repository. The upstream repository was not reachable with the working credentials at the time of this milestone (HTTP 404 via the authenticated API), so framework-level fixes needed here are vendored under `src/lib/birr/` and `vite-plugin-birr.ts` with attribution, and every needed upstream improvement is recorded in `docs/BIRRSTACK_IMPROVEMENTS.md` for consolidation back into the official framework when access is restored. No private fork of the framework is published from this repository.

## 12. CI/CD

1. Workflows: `ci.yml` (test + app build + SSG build on every push), `build.yml` (platform matrix on tag or manual dispatch: windows-latest exe/installer, ubuntu-latest AppImage/deb + Android APK, macos-latest dmg + iOS archive), `release.yml` (tagged: artifacts + SHA-256 checksums attached to the GitHub Release).
2. The Rust desktop/mobile builds run on GitHub runners (this workspace cannot install the Linux WebKitGTK development libraries). Frontend build + tests run locally on every milestone before commit, per the Core Working Protocol build gate.

Astaghfirullaaha wa atoobu ilayh.

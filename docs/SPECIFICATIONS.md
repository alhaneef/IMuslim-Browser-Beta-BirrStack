# IMuslim Browser — Comprehensive Product Specifications

Bismillah Ar-Rahman Ar-Raheem. Ash-hadu an laa ilaaha illa-Llah wahdaHu laa shareeka laHu, wa ash-hadu anna Muhammadan 'AbduHu wa Rasooluh. Laa hawla wa laa quwwata illaa biLLAH. Hasbiyallaahu laa ilaaha illaa Huwa, 'alayhi tawakkaltu wa Huwa Rabbul-'Arshil-'Azeem. SubhaanALLAH wa bihamdih, SubhaanALLAHil-'Azeem, AlhamduliLLAH, Laa ilaaha illa-ALLAH, wa ALLAHU AKBAR, walaa hawla walaa quwwata illaa biLLAH. Astaghfirullaaha wa atoobu ilayh.

This document is the authoritative product specification for IMuslim Browser — BirrStack Edition. Every implementation decision must trace back to a section of this document. Version facts and platform constraints cited here are verified against the sources listed in `docs/DATA_SOURCES.md` and live queries recorded in `docs/ARCHITECTURE.md` Section 1 as of 2026-12-01 (21 Jumada al-Akhirah 1448 AH).

---

## 1. Purpose and Vision

IMuslim Browser is a production-grade, lightweight, cross-platform web browser built from the ground up with one primary intention: seeking the Pleasure of ALLAH Exalted Be He. It serves Muslims whose life is oriented toward al-Akhirah yet who need a full-strength modern browser for work, study, and daily productivity.

The product unifies, in one fast and privacy-respecting application:

1. A complete browsing core built on native platform web engines.
2. Built-in Qur'an and Hadith applications that work fully offline.
3. An Adhkar application and a periodic Adhkar reminder system with audio recitation support.
4. A Salah time suite with customizable Iqamah times and a blocking Salah Mode.
5. A Khatm (whole-Qur'an completion) planner with a strict "Azm" enforcement mode.
6. A project management, todo, and rich notes productivity suite.
7. IMuslim Search: a privacy-first search experience engineered in-house.
8. A rich, fully customizable Islamic-first New Tab dashboard.
9. A Hijri-first calendar experience.

## 2. Product Principles

1. **Pleasure of ALLAH first**: features that protect and nourish religious practice outrank generic browser features in priority, UX prominence, and defaults.
2. **Sacred-data accuracy is sacred**: Qur'an, Hadith, and Adhkar texts are integrated only from verified authoritative datasets; the source of every dataset is recorded; text is never edited, paraphrased, or "corrected" in code.
3. **Privacy is an amanah (trust)**: no telemetry, no tracking, no profiles sold, no history leaving the device. Network access is allow-listed and HTTPS-only.
4. **Lightweight is a duty to the user**: the app must remain responsive on low-RAM hardware; suspended tabs cost megabytes, not hundreds of megabytes.
5. **Azm (resolve)**: goals set by the user are protected by the software; the Salah Mode and Azm mode are commitments, not suggestions.
6. **No gimmicks**: no gamification noise, no emojis in the interface, no dark-pattern growth tricks. The UI is calm, clean, and purposeful.
7. **Everything works offline first**: the Islamic suite must never depend on a network connection.
8. **Local rules honored**: prayer calculation methods, Asr madhhab, and Hijri calendar conventions are user-selectable, never imposed.
9. **Production-grade only**: no mocks, no dummies, no placeholders in shipped code.
10. **Honesty in claims**: performance and compatibility claims are backed by measurements recorded in `docs/BENCHMARKS.md`.

## 3. Platform and Engine Strategy

### 3.1 Engine Matrix (verified 2026-12-01)

| Platform | Engine (system webview) | Engine generation | Support floor |
| --- | --- | --- | --- |
| Windows 10/11 | WebView2 (Chromium) | Evergreen, current stable line (Edge 158.x, Nov 2026) | Windows 10 1809+ |
| Windows 7 SP1 / 8.1 | WebView2 Runtime 109.0.1518.140 (Chromium 109) | Last Win7-compatible runtime, per Microsoft announcement | Windows 7 SP1 |
| macOS | WKWebView (WebKit) | Current system engine | macOS 10.15+ |
| Linux | WebKitGTK (WebKit) | Distribution-provided | Modern distributions |
| Android | System WebView (Chromium) | Updated via Play/System updates | Android 7.0 (SDK 24), per Tauri platform requirement |
| iOS | WKWebView (WebKit) | Current system engine | iOS 13+ |

Design consequences:

1. The application is **not Chromium-locked**: Windows uses the Chromium-family WebView2 while macOS, iOS, and Linux use WebKit-family engines. Engine-specific behavior is isolated behind an engine-capability layer; features must degrade gracefully, never crash, on older engines.
2. **Windows 7 support** is provided through WebView2 Runtime 109 (the final runtime Microsoft supports on Win7/8.1). On Win7 the engine is frozen at the 109 generation by Microsoft policy; the application must therefore maintain a capability matrix and must not require engine APIs newer than a documented baseline where Win7 support is claimed.
3. **Android floor is Android 7.0 (SDK 24)**, the documented minimum for the Tauri platform; older Android versions are an explicit non-goal because the system WebView on them cannot run a modern engine generation.
4. A **"light shell" test profile** runs the UI against a reduced-capability engine simulation in CI, guarding the Win7 baseline.

### 3.2 Extension Strategy (phased, honest)

1. **Phase 1 (Windows)**: Chromium-family extensions installable through the WebView2 extension mechanism, verified per-extension before activation.
2. **Phase 2**: In-browser extension manager with permissions review, kill-switch, and per-extension network scopes.
3. **Phase 3 (roadmap)**: A documented import/adapter path for additional stores. Cross-store import of Firefox-only WebExtension APIs cannot be promised on a Chromium-family engine; the roadmap implements the WebExtensions API surface subset that is engine-neutral and states limitations openly rather than pretending full compatibility.

### 3.3 Application Shell

The shell is a native window (Rust core) hosting one or more webviews. Browser tabs are **native webviews**, each individually suspendable; internal applications (Qur'an, Salah, Notes, and so on) are routes of the bundled application UI rendered inside a webview of the same window. The shell draws its own chrome (tab strip, omnibox, navigation) so behavior is identical on every platform and every engine.

## 4. Browser Core Specification

### 4.1 Tabs and Windows

1. Unlimited logical tabs; a configurable maximum of **live webviews** at once (default 8 live tabs on low-RAM devices, 24 on >= 8 GB devices; user-adjustable). Non-live tabs retain: URL, title, favicon, scroll position, form-safety snapshot (draft text), history stack, and per-tab state — all O(KB) memory.
2. Opening a background tab beyond the live budget **suspends the least-recently-used live tab** automatically; focusing a suspended tab restores it from its persisted session record in under 500 ms (P95 target, measured).
3. Windows: multiple native windows; new window may trigger a dashboard-defined Khatm reading assignment (Section 10.4).
4. Tab operations: pin, duplicate, mute, close-others, move between windows, drag-reorder, search-open-tabs (instant, client-side), restore-closed (up to 25 entries).
5. Session: full session persisted atomically after every mutation; crash restore reopens the exact session; a corrupted session file is quarantined with its backup retained, never silently discarded.

### 4.2 Navigation and Omnibox

1. Omnibox = URL entry + IMuslim Search entry + local app launcher: typing matches URLs, history, bookmarks, apps (Qur'an, Salah, Notes, and so on), and search suggestions in one ranked list.
2. Search from the omnibox always goes through IMuslim Search (Section 5) unless the user picks another engine for a single query (Bang-style overrides: `!q`, `!w`, `!g` and custom user-defined Bangs).
3. Navigation state per tab: back/forward stacks, reload (hard reload clears cache for that origin), stop, zoom per-origin (25-500 percent), find-in-page with match count, view-source, print, reader mode for long-form text (engine-adaptive, degrades gracefully).
4. Link handling: middle-click/open-in-new-tab honored; target-blank respected; downloads never auto-open executables (Section 4.5).

### 4.3 Bookmarks and History

1. Bookmarks: folders, tags, duplicate detection, bookmark-all-tabs, import/export (HTML, JSON). Bookmarks render in the dashboard and omnibox.
2. History: full-text searchable locally; **Hijri-first day grouping** with Gregorian secondary; age-limited retention (default 90 days, user-settable or off); one-click clear range; never synced off-device.

### 4.4 Privacy Controls

1. Defaults: third-party cookies blocked, tracking-parameter stripping on copy/share (utm and equivalent parameters), referrer trimmed to origin cross-site, Do-Not-Track sendable but default-off (per current standard practice), no prefetch of unvisited links.
2. Private windows: no history, no cache persistence, no session persistence; extensions off by default inside private windows.
3. Per-site permissions: camera, microphone, location, notifications, clipboard, persistent storage — each default-deny with per-site grants.
4. Certificate errors are hard-stopped with an explicit, deliberate override flow that never applies to cached decisions silently.

### 4.5 Downloads

1. Download manager with pause/resume/cancel, integrity size check, and a mandatory user confirmation step for executable/archive types.
2. Default download folder user-settable; per-download "ask every time" mode; downloaded executables get a visible warning banner if opened from the manager.

### 4.6 Data Import from Other Browsers

1. **Scope at launch**: bookmarks, browsing history, and passwords from Google Chrome, Microsoft Edge, and Mozilla Firefox — the three sources the owner named. Import is user-initiated, per-source, per-item-type, with a preview-and-confirm step before anything is written.
2. **Mechanisms (no credential theft, ever)**: bookmarks import from the browsers' HTML export files and their native JSON/SQLite export formats; history from HTML/CSV exports; passwords from the browsers' own CSV password-export files (Chrome/Edge "Export passwords" CSV, Firefox "Export logins" CSV/JSON) — the user performs the export in the source browser and selects the file; IMuslim never reads a source browser's profile database directly.
3. **Security rules for password import**: the CSV/JSON is parsed locally in memory only, never written to disk unencrypted, never logged; imported secrets are immediately re-encrypted into the local credential store (Argon2id-derived key + XChaCha20-Poly1305); plaintext buffers are wiped after import; the file path is not retained; import requires explicit typed confirmation; imported passwords are gated behind app-lock (Section 15.4).
4. **Fidelity**: bookmarks keep folder structure (mapped to IMuslim folders), add dates, and keyword fields where the format provides them; duplicates are detected by normalized URL and skipped unless the user chooses replace; history imports carry timestamps (Hijri-first grouping applies); every import produces a summary report (read, kept, skipped-duplicate, failed with reason).
5. **Robustness**: parsers are format-versioned, size-bounded, and unit-tested against real-world export samples of each dialect (Chrome CSV quoting, Edge BOM, Firefox JSON field variants); malformed rows are skipped with a per-row reason in the report, never crashing the import.

## 5. IMuslim Search Specification (built from the ground up)

IMuslim Search is an in-house search layer, not a whitelist of other engines. It is built as layers so that each layer is testable and replaceable:

### 5.1 Layer Model

1. **Layer 1 — Privacy Shell (client)**: the query never touches IMuslim infrastructure; there are no query logs, no user identifiers, no IP retention; the client issues stateless, non-linkable requests. Result: user privacy does not depend on a server promise.
2. **Layer 2 — Provider Adapters (client)**: a pluggable adapter interface (query in, normalized results out). Shipped adapters at launch: keyless open APIs (for example Wikipedia/Wikimedia search, DuckDuckGo Instant Answer API) and user-configurable provider endpoints. Every adapter is: HTTPS-only, rate-limited client-side, timeout-bounded, schema-validated on response, and results are deduplicated and normalized into one ranking-neutral candidate set.
3. **Layer 3 — Local Ranking**: a deterministic, explainable ranker (relevance score, freshness, source-class weight) executed on-device; no behavioral profiling exists anywhere in the product. Islamic-aware boosting: queries detected as religious intent may surface Qur'an/Hadith in-app results (from the bundled verified datasets) above web results, clearly labeled.
4. **Layer 4 — Halal Filter (default off, one toggle)**: optional family-safe filtering applied at adapter level where the provider supports it and locally via category blocklists stored as data files (reviewable, versioned).
5. **Layer 5 — IMuslim Index (roadmap service, separate deliverable)**: our own crawler, indexer, and ranker for an independent index. Spec now, delivered as a service in a later milestone with its own repository, published crawl policy (robots-honoring, rate-limited, no personal data), and documented coverage targets. This document records the architecture so the client is built index-ready from day one.

### 5.2 Search UX Requirements

1. Results page: clean white-first layout, RTL-safe, favicon + URL + snippet cards, no ads, no injected affiliate content, ever.
2. Instant answers (client-side, from bundled datasets): direct Qur'an verse lookups, hadith reference lookups, salah time for the query's city, hijri date conversions.
3. Bang overrides and custom search engines fully supported; engine choice is remembered per-invocation only (no profiling).
4. Search is usable fully offline for the bundled-dataset instant answers; web adapters degrade with a clear offline state.

## 6. Qur'an Application Specification

1. **Text**: full Qur'an, Uthmani script, 6236 ayat, 114 suwar; verified dataset with source recorded; immutable in the bundle; rendered with a bundled, subset Uthmani font. Text is never generated or altered at runtime.
2. **Translations**: at launch, one verified English translation bundled; additional translations (including, for example, Indonesian, Turkish, French, Urdu) are data-pack additions with identical integrity checks.
3. **Reading modes**: continuous mushaf page mode (Madani 604-page layout preserved, page markers exact), surah/ayah flow mode, and side-by-side translation mode.
4. **Audio**: verse-range audio playback from bundled-permission recitation sources; ayah-repeat (n count), range loop, and playback-rate control; works with screen locked (platform-permitting).
5. **Navigation**: surah index with Arabic/translated names, revelation-type and ayah-count metadata, juz/hizb markers, sajdah markers; instant search across Arabic text (diacritic-insensitive) and translations.
6. **Tafsir layer**: per-ayah tafsir panel (bundled dataset, source-attributed, expandable); tafsir is displayed verbatim from the dataset with its own header identifying the work.
7. **Bookmarks and state**: per-ayah bookmarks with note-links into the Notes app; per-ayah "memorized"/"learning"/"new" states; last-read position per mode.
8. **Memorization mode**: hide-words progressive reveal (first word, every word, section), self-test flow, and assignment into the Khatm plan.
9. **Integrity**: dataset files carry SHA-256 hashes recorded in `docs/DATA_SOURCES.md`; the app verifies hashes on first run after update and refuses to render text from a file whose hash does not match.

## 7. Hadith Application Specification

1. **Collections at launch**: Sahih al-Bukhari and Sahih Muslim complete, plus al-Arba'in an-Nawawiyyah (40/42), from verified open datasets; further collections (Riyad as-Salihin, Sunan set) are data-pack milestones with identical verification.
2. **Display**: collection > book > hadith structure with the dataset's native numbering plus widely used reference numbers shown as provided by the dataset; English translation displayed alongside or below; no re-numbering invented by the app.
3. **Search**: instant, diacritic-insensitive Arabic search and English search; filters by collection and book.
4. **Random hadith**: dashboard widget and Adhkar-reminder channel may surface hadith with full reference (collection, book, number) — never without attribution.
5. **Grading**: gradings are displayed only as present in the dataset with their attribution; the app never generates its own grading opinions.

## 8. Adhkar System Specification

1. **Corpus**: Hisn al-Muslim (Fortress of the Muslim) structure: chapters with authentic adhkar, Arabic text plus translation, source-recorded dataset. Morning (adhkar as-sabah) and Evening (adhkar al-masa') sets are first-class curated sequences with per-item counters where the dhikr specifies a count.
2. **Counter mode**: large-touch counter per dhikr item with haptic/visual progress, session persistence, and completion state per day (Hijri-day keyed).
3. **Random Adhkar engine**: a scheduler surfaces authentic adhkar from the corpus through four user-selectable channels — toast, native notification, modal, and dashboard spot — at a customizable interval (default: every 45 minutes while the browser is open, quiet hours respected).
4. **Audio recitation**: continuous audio recitation of adhkar sessions (play, loop, per-item boundaries, background playback where the platform allows), from bundled-permission audio sources; user can select reciter when more than one dataset is integrated.
5. **Customization**: channel mix, interval, quiet hours, set selection (morning/evening/sleep/travel/general), per-channel enable state; all persisted with the settings schema.
6. **Respect rules**: reminders pause during Salah Mode and during a user-started Qur'an session unless overridden; modal channel is never used while the user is typing in an external page.

## 9. Salah Suite Specification

### 9.1 Prayer Time Engine

1. **Computation is local and astronomical** — no network dependency. The engine implements standard sun-position astronomy (solar declination, equation of time, hour angle for defined sun-angle thresholds) with: Fajr/Isha angle pairs, Maghrib at sunset with a user-settable offset, Asr per Shafi'i (shadow factor 1) or Hanafi (shadow factor 2), midnight and last-third calculations for tahajjud windows.
2. **Calculation methods** shipped as data-driven presets (angles, not code forks): Muslim World League, ISNA, Egyptian General Authority, Umm al-Qura Makkah, Karachi, Singapore, fixed-interval Isha (90/120 minutes), and fully custom angles. High-latitude adjustment modes: none, middle-of-the-night, one-seventh, angle-based.
3. **Precision acceptance**: within plus-or-minus 1 minute of reference computations at standard-latitude test sites, within 2 minutes above 48 degrees latitude, across the year (verified against reference vectors; see `docs/DATA_SOURCES.md`). The sole documented exception: Asr at extreme-latitude sites (above 55 degrees) during the pathological season, where the reference's closed internal convention differs from the published Meeus equation set by up to 10 minutes measured; the engine follows the published equations and the residuals are recorded in `docs/DATA_SOURCES.md`.
4. **Qibla**: great-circle bearing to the Kaaba (21.4225 N, 39.8262 E) computed locally, displayed with a compass-style rendering using device orientation where the platform exposes it (permission-gated).

### 9.2 Iqamah Customization

1. Per-masjid profiles: name, note, fixed iqamah offsets per prayer (minutes after adhan time) or absolute times; multiple profiles; one active profile; quick switching (for example between home masjid and work-area masjid).
2. Iqamah times render next to computed adhan times everywhere (dashboard, salah app, notifications) so the user always knows both.

### 9.3 Salah Mode (blocking)

1. At the user-selected trigger (computed adhan time or the custom iqamah time of the active masjid profile), the browser enters Salah Mode: a full-screen, non-dismissable modal presents pre-salah adhkar (with audio option) and prayer guidance.
2. While in Salah Mode all tabs are suspended and all UI interaction is blocked until the user confirms "I have prayed" — the only escape hatch besides confirmation is a "postpone once" action available only if the user enabled postponement in settings (default: disabled; Azm discipline).
3. Missed-trigger handling: if the app was closed at the adhan time, on next launch the Salah Mode modal appears immediately (configurable to a gentler banner for users who choose it).
4. A visible status chip in the chrome shows the next prayer and its countdown at all times.

## 10. Khatm (Qur'an Completion) and Azm Specification

### 10.1 Plan Types

1. Page-based plans over the Madani 604-page mushaf: pages-per-day, pages-per-session, or end-date-driven computed pace.
2. **Anchors (all customizable, any combination)**: morning session, evening session, every new tab opened, every new window opened, every app launch.
3. Assignment algorithm: even distribution with user-defined rest days; new-tab/new-window assignments draw the next un-read page-range from the plan queue so progress is continuous, never repeated.

### 10.2 Azm Mode (strict resolve)

1. When Azm is enabled for a plan: the assigned reading is surfaced **before** the anchor completes its purpose — a new tab shows the mushaf page-range first (dashboard-top card, not dismissable for that tab), a new window opens the mushaf page first, morning/evening anchors fire a modal.
2. Enforcement rules (user-visible, no silent forgiveness): a missed assignment creates a debt that is re-queued at the head of the queue; Azm streak counts Hijri days with zero debt; the streak is never hidden, reset, or inflated by the software.
3. Catch-up planner: optional "debt-first" mode that pauses new assignments until debt is cleared, keeping the end-date honest by recomputing pace or extending the end date with an explicit user decision.

### 10.3 Progress

1. Progress math is page-based with juz aggregation; progress appears on the dashboard (percent, pages left, projected completion by plan), in the Qur'an app, and per-day history.
2. Reading confirmation is explicit (mark pages read); accidental marks are undoable from the day's history; no time-on-page heuristics pretend to know what the user read.

## 11. New Tab Dashboard Specification

1. **Widget set**: random ayah (with reference, refresh control), random hadith (with full reference), next salah countdown card (adhan + active iqamah), adhkar-of-the-interval, khatm plan progress + today's Azm assignment, projects/tasks snapshot, todo quick-capture, hijri + gregorian date card, quick launcher (apps and favorite sites), search box (IMuslim Search).
2. Layout: responsive grid; widgets drag-reorderable, individually hideable, and size-adjustable (small/medium/large); per-widget refresh behavior configurable; configuration persists per profile.
3. The dashboard is the default new-tab content and the app home; a "minimal" preset (search + salah + date only) ships for users who want focus.
4. The random ayah/hadith widgets draw from the verified bundled datasets only, always with reference, and never repeat within a configurable window (default: no repeat within 30 draws).

## 12. Productivity Suite Specification

### 12.1 Project Management

1. Projects with: name, color, notes, status (planned/active/paused/done), hijri+gregorian due dates, task boards (list and kanban views), tasks with subtasks, priority (low/normal/high/urgent), labels, and activity log.
2. All data local-first (Section 15 storage); export to JSON/Markdown; import from JSON.
3. The dashboard snapshot widget shows active projects, today's due tasks, and overdue count — surfaced in a calm, non-anxious presentation.

### 12.2 Todos

1. Quick capture from dashboard and omnibox (`todo:` prefix), smart defaults (today), recurrence (daily/weekly/custom), hijri-day organization, completion history with streak view for recurring ibadah-adjacent todos.

### 12.3 Rich Notes

1. Markdown-based notes with live preview, notebooks, tags, instant full-text search, cross-links (`[[note]]`) and links to Qur'an ayat/hadith/bookmarks, images via local attachment, and optional password-protected notes (Argon2id-derived key + XChaCha20-Poly1305 payload; password never stored).
2. Auto-save with versioned local history (last 20 versions per note) and manual export (Markdown/HTML/JSON).

## 13. Hijri-First Calendar Specification

1. Hijri date is primary everywhere: dashboard, history, salah, khatm, notes timestamps (setting to switch primary order per user preference; default Hijri-first).
2. Conversion: Umm al-Qura calendar via platform ICU, with a user-settable day-adjustment offset (minus 2 to plus 2 days) since actual moon sighting differs by locality; conversions display both Hijri and Gregorian always.
3. Calendar view: month grid (Hijri primary), today anchor, Islamic dates annotation dataset (verified sources only, clearly labeled as conventional dates), and day view integrating salah times, khatm assignment, adhkar completion, and todos.

## 14. Performance Requirements (measured, not aspirational)

1. **Startup**: shell interactive < 2.0 s P95 on a 2013-class low-end laptop (documented hardware in BENCHMARKS.md); dashboard interactive < 2.5 s P95 same device.
2. **Memory**: suspended tab cost < 5 MB each (session record + metadata); 1000 open tabs + 8 live tabs must fit within 700 MB total app memory on a 1 GB-RAM Android-class device profile, measured in the low-resource test protocol of BENCHMARKS.md.
3. **Interaction**: tab switch to first paint of restored tab < 500 ms P95; omnibox suggestion latency < 50 ms for 10k history entries; search results first paint < 1.0 s on broadband.
4. **Footprint**: desktop installer < 30 MB (excluding platform webview runtime); mobile APK < 45 MB including bundled Islamic datasets; idle CPU < 1 percent with dashboard open.
5. Every claim above is validated per release and recorded in `docs/BENCHMARKS.md`; a regression beyond 10 percent on any headline metric blocks release.

## 15. Security and Privacy Specification

1. **CSP**: strict default-deny script policy for all bundled UI; no inline event handlers in shipped markup; no eval anywhere; remote content lives in webviews with isolated configuration, never sharing a process context with the app UI where the platform supports it.
2. **IPC surface**: the web layer reaches OS capabilities only through an explicit, versioned command interface; every command validates argument types and bounds; no wildcard exposure; capability grants per feature are enumerated in ARCHITECTURE.md.
3. **Input handling**: all user and web-derived strings entering storage or DOM as HTML pass through an allow-list sanitizer; internal render paths use text-only templates by default.
4. **Storage**: schema-versioned local stores with integrity checks; optional app-lock (OS biometric/platform API where available, else passphrase-derived key); notes encryption per Section 12.3.
5. **Network**: HTTPS-only with HTTP attempted only as an explicit user exception per-navigation; certificate transparency behavior delegated to the platform engine; no telemetry endpoints exist — the binary contains none.
6. **Secrets**: no credentials in the repository; git transport credentials live only in the local clone's remote configuration (never committed); release signing keys live only in CI secrets.
7. **Updates**: release artifacts carry SHA-256 checksums published alongside each GitHub Release; the updater (roadmap) verifies signatures before install.

## 16. Accessibility and Internationalization Specification

1. WCAG 2.2 AA as the acceptance bar: full keyboard operation, visible focus, correct roles/labels, 44 px minimum hit targets, respects OS reduced-motion and high-contrast settings, text scaling to 200 percent without loss of function.
2. Languages at launch: English and Arabic (RTL-complete); the i18n layer keys every user-facing string; locale-aware numerals option (Arabic-Indic digits in Arabic locale).
3. Arabic rendering: RTL layouts, proper Uthmani text shaping via the bundled Qur'an font, tashkeel-aware search normalization.

## 17. Release Engineering Specification

1. **Artifacts**: Windows installer (NSIS) + portable zip; Linux AppImage; macOS app (unsigned at first, notarization roadmap); Android APK; iOS via CI-built archive for TestFlight distribution.
2. **Versioning**: `MAJOR.MINOR.PATCH` with build metadata; releases tagged `vX.Y.Z`; every release's artifacts + checksums attached on the GitHub Release page.
3. **Release folder**: `release/` in the repository holds only final consumable artifacts for tagged releases when built locally, plus `release/README.md` pointing to GitHub Releases as the canonical download source.
4. **Signing (honest policy)**: Android APKs are signed in CI with a keystore supplied through repository secrets (never committed), making them installable on Android devices; if no keystore secret is configured, CI generates an ephemeral installable signing key per build and labels the artifact as such. Windows binaries ship with published SHA-256 checksums; Authenticode signing requires a paid code-signing certificate — no cost-free Authenticode authority exists — so until the owner provides a certificate, installers are unsigned-but-checksummed and Windows SmartScreen may warn; this is stated on the release page rather than hidden. iOS installation requires an Apple Developer Program account; CI produces the unsigned archive and states the requirement plainly. These are documented constraints of the platforms, not omissions.
5. **CI**: GitHub Actions matrix builds on windows-latest (exe), ubuntu-latest (apk + AppImage), macos-latest (ios + dmg); a docs job; a frontend test job; releases cut from tags only.

## 18. Acceptance Criteria (definition of done)

A milestone is done only when all of the following hold:

1. The feature works end-to-end with real data (no mock data paths remain).
2. Unit tests cover the critical logic introduced (Islamic computations, data integrity, security sanitizers).
3. The build passes locally or on CI (for platform-gated builds) and the relevant performance budget is measured where applicable.
4. Documentation and data sources are updated.
5. The milestone is committed and pushed to `origin/main` and verified by commit hash.

## 19. Explicit Non-Goals and Honest Constraints

1. The IMuslim independent web index (Layer 5) is a roadmap service; at launch, web search runs on the adapter layer. This is stated openly in-product.
2. Full Firefox-store extension compatibility on a Chromium-family engine is not promised; the extension story is scoped per Section 3.2.
3. Android versions below 7.0 and Windows versions below 7 SP1 are not supported.
4. The app does not issue religious rulings; customization options (calculation methods, offsets, iqamah) exist precisely because valid practice differs by locality and school, and the app presents options neutrally with sources.
5. On Windows 7, the engine generation is fixed by Microsoft at WebView2 109; capability-gated features are documented rather than simulated.

Astaghfirullaaha wa atoobu ilayh.

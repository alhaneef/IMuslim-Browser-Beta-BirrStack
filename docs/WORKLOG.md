# IMuslim Browser — Worklog (Hijri-first)

Bismillah Ar-Rahman Ar-Raheem. Ash-hadu an laa ilaaha illa-Llah wahdaHu laa shareeka laHu, wa ash-hadu anna Muhammadan 'AbduHu wa Rasooluh. Laa hawla wa laa quwwata illaa biLLAH. Hasbiyallaahu laa ilaaha illaa Huwa, 'alayhi tawakkaltu wa Huwa Rabbul-'Arshil-'Azeem. SubhaanALLAH wa bihamdih, SubhaanALLAHil-'Azeem, AlhamduliLLAH, Laa ilaaha illa-ALLAH, wa ALLAHU AKBAR, walaa hawla walaa quwwata illaa biLLAH. Astaghfirullaaha wa atoobu ilayh.

All dates are Hijri-first, verified live via the Aladhan gToH API (`https://api.aladhan.com/v1/gToH/<DD-MM-YYYY>`), with the Gregorian date secondary. Every milestone appends an entry.

## 21 Jumada al-Akhirah 1448 AH (Tuesday, 01-12-2026) — Session: BirrStack Edition foundation

- Began with the full Foundational Protocol (Core_Working_Protocol.md Section 1).
- Verified workspace state: clean; cloned `alhaneef/IMuslim-Browser-Beta-BirrStack` (found empty — zero commits; token authenticated as user `alhaneef` with push permission on `main`).
- Live checks executed:
  - Hijri date: 21 Jumada al-Akhirah 1448 AH (Al Thalaata), via Aladhan API, live.
  - BirrStack packages on npm: `birrstack-core` 0.1.4, `birrstack-compiler` 0.1.2, `birrstack-cli` 0.1.8 — all publish from `ridwanullahh/BirrStack.git`; that repository returned HTTP 404 through the authenticated GitHub API, so upstream is currently unreachable from this workspace (recorded per protocol Section 8; improvements recorded in `docs/BIRRSTACK_IMPROVEMENTS.md`).
  - Reference BirrStack implementations studied: `ridwanullahh/Quran_Hadith-BirrStack` (framework idioms, `.birr` format, vendored Vite plugin) and `alhaneef/IMuslim-Browser-Beta` (prior iteration: 133 tests, 15 files, all green on baseline run).
  - Engine versions verified live (Microsoft Learn release notes + Microsoft announcements): WebView2 stable 158.0.4370.33 (2026-11-21); WebView2 Runtime 109.0.1518.140 is the final Windows 7/8.1 runtime; GeckoView 157.x Gecko generation noted for the Android extensions roadmap.
  - npm versions verified live: vite 8.4.0, typescript 7.0.2 latest (6.0.3 pinned for toolchain compatibility), vitest 5.1.2, jsdom 31.0.1, @tauri-apps/api + cli 2.13.0, plugin-notification 2.8.1.
- Decisions recorded as ADR-001..ADR-006 in `docs/ARCHITECTURE.md` (BirrStack-only UI layer, Tauri 2 core, platform engines, Class A SSG for dataset routes, layered search, GeckoView roadmap).
- Authored: Core_Working_Protocol.md v2 (strengthened), README.md, SPECIFICATIONS.md updates (data import from Chrome/Edge/Firefox; honest signing policy; BirrStack edition header), ARCHITECTURE.md (full rewrite), UI_UX_DESIGN_STANDARD.md (carried binding), DATA_SOURCES.md (carried, to be extended with datasets), ROADMAP.md, WORKLOG.md (this file), release/README.md (carried), birr.config.js.
- Commit `5f1fb62` pushed and verified by hash (local = remote).

## 21 Jumada al-Akhirah 1448 AH (Tuesday, 01-12-2026) — Milestone M2: core foundation

- Ported the proven framework-agnostic domain modules from the prior verified iteration: `core/` (storage, normalize, random, router), `islamic/` (prayer times with golden vectors, hijri, next-prayer, qibla, khatm, salah-mode), `data/` loader, i18n catalogs (`en`, `ar`), settings schema, and the dataset pipeline scripts.
- Built the BirrStack pipeline: `package.json` (birrstack-core 0.1.4, birrstack-compiler 0.1.2, vite 8.4.0, typescript 6.0.3 pinned, vitest 5.1.2), `vite-plugin-birr.ts` (vendored with improvements: dev-mode CSS middleware, build CSS emission, strict CSP meta injection for production), `vite.config.ts`, `vitest.config.ts`, `tsconfig.json`, `index.html`.
- Wrote the design tokens (`src/styles/tokens.css`) and base styles directly from the binding UI/UX standard (Sections 3-8).
- New signals-based i18n store (`src/lib/i18n/index.ts`) on BirrStack signals + persist module, with `dir` computed for RTL; unit-tested (persistence contract via the persist handle key).
- Wrote the first BirrStack component: `src/App.birr` — Hijri-first date card, next-salah countdown (Makkah default, UTC-hour math), locale toggle. Learned and recorded: the compiler does not support `birr:if` on `<template>` elements; conditionals bind to real elements (reference idiom).
- Framework issue recorded for upstream: missing `@types/node` made Vite's Connect types resolve without `url`; added as devDependency.
- Gates executed: vitest 118/118 green; `tsc --noEmit` clean; `vite build` green (app shell 38.14 kB raw / 13.71 kB gzip + compiled scoped CSS 2.98 kB).
- Live battle test executed via headless browser against `vite preview` (production build): Hijri date renders 21 Jumada II 1448 AH — matches the live Aladhan API verification; next prayer Asr 1h 38m to 15:16 Makkah (countdown math verified against current UTC); locale toggle switches the whole shell to Arabic with `dir=rtl` and Arabic numerals text confirmed. Screenshot reviewed against the UI/UX standard.
- Commit `414d82c` pushed and verified by hash. Datasets milestone commit `f932ff8` pushed and verified by hash (119/119 integrity files re-hashed before port).

## 21 Jumada al-Akhirah 1448 AH (Tuesday, 01-12-2026) — Milestone M4: BirrStack app shell

- Signals settings store (`settings.ts`): owns theme AND locale (single source of truth, per the prior verified pattern), persisted through the schema-versioned storage module, applies `documentElement` class/lang/dir, honors system dark via a media listener; 7 unit tests.
- i18n layer rewritten to read from the settings store (no second locale signal); catalog tests updated and extended.
- Toast store (`toasts.ts`) with stack bound of 3, auto-dismiss, timer cleanup; 5 unit tests.
- UI kit on the supported BirrStack 0.1.2 feature set: `Toaster.birr` (self-contained, birr:for rendering), shared `.card` classes in tokens/base CSS; icons as literal inline SVG per the reference idiom (the compiler does not yet forward component props — recorded upstream as improvement 7).
- `Dashboard.birr` page component extracted (Hijri-first date card + next-salah countdown); `App.birr` became the shell: 56 px icon rail (logical-property borders for RTL mirroring), theme cycle (light/dark/system with sun/moon/monitor icons), locale cycle, routed outlet, Toaster mount.
- Compiler limitations found and recorded (BIRRSTACK_IMPROVEMENTS 7-10): component props not forwarded; multi-`{{ }}` attributes emit broken codegen; `birr:if` on `<template>` renders nothing. All worked around with supported patterns; none left as silent breakage.
- Regression fixed with a unit test: Arabic locale must return the Arabic Hijri month name from `toHijri` (the dashboard had passed locale to `formatHijri` but not `toHijri`, leaking the Latin month name into Arabic strings; ICU verified to provide `جمادى الآخرة`).
- Gates: vitest 131/131 green; tsc clean; build green (shell 47.21 kB raw / 15.80 kB gzip). Live battle test: theme cycle verified through all three modes with the `dark` class toggling and labels updating; RTL verified visually via screenshot (rail mirrors, cards align); settings envelope `{"_app":"imuslim","_v":1,...}` persisted and restored on a fresh load; Arabic Hijri date `21 جمادى الآخرة 1448 هـ` verified live.
- Commit `15dce5e` pushed and verified by hash.

## 21 Jumada al-Akhirah 1448 AH (Tuesday, 01-12-2026) — Milestone M5: dashboard content widgets

- Added the three sacred-content widgets to the New Tab dashboard, all rendering from the integrity-verified bundled datasets: AyahWidget (random ayah from the full Qur'an index with translation and surah:ayah reference), HadithWidget (random hadith from al-Arba'in an-Nawawiyyah — 75 KB — with full reference; Sahih al-Bukhari and Sahih Muslim stay on-demand in the Hadith app so the dashboard never parses a 13 MB collection), DhikrWidget (random dhikr from Hisn al-Muslim with chapter label and the repeat count when the dhikr specifies one).
- No-repeat window of 30 draws per SPEC Section 11.4 via the tested `pickWithoutRepeat`/`pushRecent` core helpers.
- Shared card/refresh/empty-state styles promoted to the global base CSS (UI/UX standard Section 6.3); widget-specific styles remain scoped.
- Defects found by live battle testing and fixed with regression coverage where applicable:
  - `HadithEntry` interface declared `n`/`an` as required, but the real editions differ (Bukhari/Nawawi carry `an`, Muslim carries only `ref`) — interface corrected to match the actual verified datasets; reference rendering follows the dataset's widely-used `ref.hadith`.
  - Ayah reference showed the Quran-wide global ayah number; corrected to the surah-local number (no invented numbering).
  - DhikrWidget state key `text` collided with the framework's internal DOM helper of the same name and crashed the render — renamed, and the collision recorded upstream (BIRRSTACK_IMPROVEMENTS 11).
- Gates: vitest 131/131 green; tsc clean; build green (59.33 kB raw / 18.11 kB gzip for the full dashboard). Live battle test on the production preview: all five widgets render real data simultaneously; references verified on screen ("An-Naas 114:3", "Forty Hadith of an-Nawawi #31", Arabic dhikr chapter); no console errors.
- Commit `6076a9e` pushed and verified by hash.

## 21 Jumada al-Akhirah 1448 AH (Tuesday, 01-12-2026) — Milestone M6: Qur'an and Hadith applications

- Ported the Qur'an reading-state schema (pure TS with strict load validation) and rewrote the store on BirrStack signals persisted through the schema-versioned store layer; schema test suite carried over.
- `Quran.birr`: surah index grid (114 entries with Arabic names, ayah counts, Meccan/Medinan), last-read continue card, surah reader with per-ayah cards (surah-local ayah ring, Uthmani text, toggleable Sahih International translation, page/juz footnote), per-ayah bookmarks and last-read persistence.
- `Hadith.birr`: collection tabs (Bukhari, Muslim, Nawawi), diacritic-insensitive Arabic + English search over a precomputed normalized hay index, 50-per-page lazy rendering with load-more, reference lines with book-section names and grading display verbatim from the dataset.
- Component tests introduced (BirrStack plugin added to the vitest pipeline): the full Qur'an app mounts against the real dataset through a filesystem resolver and renders all 114 surah items; a shell deep-link test pins the `#/quran` mount path that had appeared blank in the browser (root cause of that sighting: a stale cached bundle in the test browser, not the code — the deep-link test proves the mount path correct).
- Live battle test on the production preview: Qur'an index renders 114 surah items; Hadith app loads Nawawi (42 hadiths), switches to Sahih al-Bukhari (7,589 hadiths parsed from the 13 MB dataset) with pagination (50 visible + load-more), English search "fasting" returns 139 results and Arabic search "الصيام" returns 14 results, both with book-section references. Fixed during testing: the Hadith setup returned an undefined `collections` binding (ReferenceError) — corrected and covered by the live test.
- Gates: vitest 140/140 green; tsc clean; build green (85.64 kB raw / 23.12 kB gzip with both apps).
- Commit `9cf5f79` pushed and verified by hash.

## 21 Jumada al-Akhirah 1448 AH (Tuesday, 01-12-2026) — Milestone: official BirrStack sync + native capability layer + emulator harness

- Owner directive applied: the official BirrStack repository (`ridwanullahh/BirrStack`) was cloned with the newly provided token and its full 12-package monorepo inspected. Version facts verified live: npm published `birrstack-core` 0.1.4 (2026-11-15) already contains the latest feature wave from the repository head (forms draft persistence `persistFormState`, media `imageProps`, router `prefetch` — verified present in the published tarball); `birrstack-compiler` 0.1.2, `birrstack-cli` 0.1.8, `birrstack-native` 0.1.1, `birrstack-emulator` 0.1.1 are the current published lines. The `VERSION = "0.0.5"` mismatch recorded earlier persists upstream.
- Adopted the two official packages this app needed beyond core/compiler: `birrstack-native` (device-capability bridge: `configureNative` immutable exact-name allowlist, deny-by-default `CapabilityDeniedError`, `NativeBridge` contract with get/perform/on) and `birrstack-emulator` (16 real device profiles + scriptable, assertable user-journey runner per BirrStack protocol 2A.6).
- New capability facade `src/lib/core/capabilities.ts`: the app's exact allowlist (notify.desktop, notify.adhkarReminder, audio.playRecitation, audio.pause/resume/stop, storage.secureGet/Set/Delete, salahMode.lockSurface/unlockSurface) configured once at startup; on plain web (no bridge registered) invocations degrade to null instead of crashing; unit tests cover allowlist exactness, deny-by-default, web degradation, and routing through a registered bridge.
- New battle-testing harness `src/emulation/`: critical user journeys (dashboard widgets render + refresh; Qur'an deep-link open surah; hadith Bukhari switch, both-language search, load-more with count consistency) executed by `runJourneys` across the official device profiles (desktop-1920, iphone-se, pixel-7) against the REAL app on the REAL datasets. Harness findings fixed: a time-fragile countdown assertion, a hadith journey that never selected Bukhari, and an ayah-refresh selector; the salah/khatm journeys follow in M7b with their UI wiring.
- Widget catch blocks now log the genuine error before showing the degraded state (diagnosability without breaking UX).
- Framework deltas verified against upstream and left recorded in `docs/BIRRSTACK_IMPROVEMENTS.md` (VERSION constant, compiler diagnostics/props/multi-interpolation/template-conditional, dom-helper name collisions); no framework source was modified in this milestone.
- Gates: vitest 150/150 green, tsc clean, build green (127.13 kB raw / 32.53 kB gzip shell+apps+facade).
- Commit `aecd12e` pushed and verified by hash.

## 21 Jumada al-Akhirah 1448 AH (Tuesday, 01-12-2026) — Milestone M7: Salah suite + Khatm/Azm

- `Salah.birr`: live countdown card, six-row prayer timetable (adhan + Iqamah columns, active-prayer highlight), per-prayer Iqamah offset editor (0-120 minutes, engine defaults for blanks), calculation settings (six methods, Asr madhhab, four high-latitude rules), location form (label/lat/lng/UTC offset, all validated and persisted), Salah Mode toggle.
- `SalahMode.birr` (SPEC 9.3): full-screen non-dismissable alertdialog at the Iqamah trigger (pure `pendingSalahTrigger` engine over UTC hours), pre-Salah adhkar drawn from the Hisn al-Muslim dataset (masjid chapter), single exit = confirming the prayer; per-prayer confirmation state holds the modal closed for the rest of that grace window; fires a toast on confirmation. Wired at the shell root so it blocks every surface.
- `Khatm.birr` + `khatm-store.ts`: progress card (percent, pages of 604, remaining), Hijri-day ledger with explicit mark-pages-read, next-assignment preview from the pure khatm engine, Azm mode toggle with debt/streak accounting, anchors list. The engine stays pure and tested; the store owns only the persisted envelope.
- Shell: Salah and Khatm nav items with icons, routes and outlets; Salah Mode mounted globally.
- Compiler findings recorded upstream (13: keyed-list reconciliation keeps stale row content — cells now read the store via reactive functions; 14: `birr:class` emits broken codegen with interpolated values, object-literal form is the supported syntax; plus 12 on mixed-literal attributes and dead `birr:value`/`birr:checked` props) — all worked around with supported patterns, none left silently broken.
- Gates: vitest 150/150 green (all five journeys pass, including the new salah iqamah persistence and khatm mark-read journeys), tsc clean, build green (129.48 kB raw / 32.90 kB gzip).
- Live battle test on the production preview: Fajr row renders adhan 05:21 with Iqamah 05:41 (+20 default); editing the offset to 40 updated the row in-page to 06:01 and persisted `fajr: 40` in the versioned envelope; method select reflects Umm al-Qura; Salah Mode checkbox reflects the store; Khatm page renders 0% progress, the 604-page remaining count, and Hijri day 1448-06-21 in Arabic UI.

## 21 Jumada al-Akhirah 1448 AH (Tuesday, 01-12-2026) — Milestone M8: Adhkar app with periodic reminders and recitation support

- Ported the adhkar settings/counter schema (pure, validated) and rewrote the store on BirrStack signals: per-Hijri-day counter ledgers capped at each dhikr's repeat target, reminder channels, interval bounds (5-720 minutes), quiet hours incl. midnight-crossing windows.
- `Adhkar.birr`: all 132 chapters of Hisn al-Muslim with accordion chapters, composite per-item keys (dataset numbering preserved verbatim), tap-to-count buttons with target caps read reactively from the store (the keyed-list staleness workaround), reminder settings (enable, interval, three channels with at-least-one guard, notification permission request, quiet hours), and the recitation section.
- `reminder.ts` scheduler: periodic picks from the verified corpus with a 30-item no-repeat window, delivered through the configured channels — toast (app toaster), native notification (via the validated `notify.adhkarReminder` capability first, W3C Notification as the plain-web fallback), and dismissable modal; quiet hours and interval honored; integrity failures skip silently rather than fake content.
- `recitation.ts` (SPEC 8.4): manifest-driven continuous (looping) recitation playback through the validated `audio.playRecitation` capability with a platform audio-element fallback on plain web; with no recitation pack bundled (licensing recorded in docs/DATA_SOURCES.md) every surface degrades to an explicit "pack not installed" state — no fake playback, no dead controls. Unit tests cover unavailability, manifest loading, and unknown-track safety.
- `ReminderModal.birr`: the dismissable modal channel (distinct from the non-dismissable Salah Mode). Shell: adhkar nav + route + outlet + modal mount + scheduler start for the app lifetime.
- Harness: new journey (chapter open, counter increment to 1/N, store persistence) — all six journeys green.
- Gates: vitest 162/162 green, tsc clean, build green (154.40 kB raw / 38.06 kB gzip with six apps).
- Live battle test: 132 chapters render, first chapter "أذكار الصباح والمساء", counter tap shows 1/1 and persists in the versioned envelope, three channel buttons reflect the store, recitation section shows the honest Arabic "pack not installed" state.
- Commit `9083de1` pushed and verified by hash.

## 21 Jumada al-Akhirah 1448 AH (Tuesday, 01-12-2026) — Milestone M9: project management and rich notes

- PM suite (new production code): `pm-schema.ts` (validated, size-capped, sanitized user text; 7 unit tests), `pm-store.ts` (signals with project status lifecycle, task toggle/delete, project delete cascading tasks), `Pm.birr` (project cards with status control, per-project task lists, inbox for tasks without a project, keyboard submit; every dynamic cell reads the store reactively per the keyed-list workaround).
- Notes suite (new production code): `notes-schema.ts` (validated, caps 500 notes / 140-char titles / 50k-char bodies, multi-term search, first-line preview; 8 unit tests), `notes-store.ts` (signals create/update/delete with updatedAt ordering), `Notes.birr` (two-pane list + editor, search filter, saved flash, Hijri-first "edited" stamps per the binding date standard — verified rendering "عُدّلت 21 جمادى الآخرة 1448 هـ").
- Shell: Projects and Notes nav items, routes, outlets; the rail's active-item highlight was found silently broken since M4 (mixed-literal class attributes pass through verbatim) and is now fixed across all nav buttons with the object-literal `birr:class` form.
- Harness: two new journeys (PM create project + task + toggle done; Notes create + save + hijri-first list entry) — all eight journeys green.
- Harness-caught defects fixed: a template/state key mismatch (`projectNameLabel`) that compiled into a ReferenceError, a missing `onMount` import in Notes, and the notes-schema validation-order type error.
- Gates: vitest 175/175 green, tsc clean, build green (183.50 kB raw / 43.94 kB gzip with eight apps).
- Live battle test: project "Quran memorization" created with its three status controls; a note created, saved, and listed with the Hijri-first Arabic date stamp.
- Commit `19f3763` pushed and verified by hash.

## 21 Jumada al-Akhirah 1448 AH (Tuesday, 01-12-2026) — Milestone M10: browser chrome and tab session machinery

- `tabs-schema.ts` + `tabs-store.ts`: the tab lifecycle state machine (SPEC Sections 4.1, 6) on BirrStack signals with schema-versioned persistence — internal and remote tabs, live-webview budget (2-20, default 8) with LRU suspension skipping pinned and active tabs, bounded history (50) with forward truncation, sanitized 64 KB draft snapshots, close with a real 25-deep undo (full records, not ids), pinning, and 200-tab session bounds. Remote URLs are https-only at the schema layer (http upgraded); javascript/file schemes are refused. 14 unit tests.
- Chrome components: `TabStrip.birr` (role=tablist chips with active/suspended styling, per-tab close, new-tab button) and `Omnibox.birr` (submit-driven: internal routes reuse-or-create the active internal tab, https URLs create remote tabs, other queries hand off to IMuslim Search). Rail navigation now flows through the tab session (navigate-or-create on the active internal tab).
- Khatm new-tab anchors installed at startup (SPEC 10.1): when the plan carries a newTab anchor, each new tab draws and commits the next unread range and surfaces it as a toast.
- Remote-tab paint surface: the shell shows the tab's session record with an honest note that the engine viewport is the native build's (M13/ADR-002); no fake rendering ships.
- Compiler findings recorded upstream (14: birr:class interpolated values emit broken codegen — object-literal form is the supported syntax; 15: regex literals containing "//" break the setup-key extraction — the scanner eats them as comments and later state keys vanish, producing misleading birr:model diagnostics). Both worked around with supported patterns.
- Harness-caught defect fixed: the AyahWidget's two-signal update (index then surah) exposed a transient window to eager computed re-evaluation under worker load — reads are now bounds-guarded; verified with four consecutive full-suite green runs.
- Gates: vitest 189/189 green (stability: 4x consecutive full-suite passes), tsc clean, build green (196.08 kB raw / 47.00 kB gzip with the full chrome).
- Commit `b56964b` pushed and verified by hash.

## 21 Jumada al-Akhirah 1448 AH (Tuesday, 01-12-2026) — Milestone M11: IMuslim Search client

- `search-engine.ts`: the layered client (SPEC Section 5) — two keyless HTTPS adapters (Wikipedia, DuckDuckGo Instant Answer) with timeout-bounded, rate-limited, schema-validated responses; deterministic on-device ranker (term coverage + title boost, URL dedupe, zero behavioral profiling); pure instant-answer intent parser (`ayah s:a`, `hadith collection #n`, `hijri d/m/yyyy`); bang overrides (!w !g !b !ddg !a); fan-out orchestration where a failing adapter degrades to a health note and the pipeline continues. 10 unit tests including fixture-driven adapter payloads and the offline instant answers.
- `dataset-lookup.ts`: offline instant answers from the bundled verified datasets — ayah text verbatim from the Uthmani corpus, hadith by the dataset's reference numbers, and Hijri→Gregorian via binary search over the Umm al-Qura calendar (round-trip verified against today's live-checked 21 Jumada al-Akhirah 1448 AH).
- `Search.birr`: results page with the query box, instant-answer cards, ranked result cards (source + relevance score), the adapter health line, and the omnibox handoff (non-URL queries land here through sessionStorage). CSP updated with the explicit adapter host allow-list (connect-src: self, en.wikipedia.org, api.duckduckgo.com — SPEC 15.2).
- Shell: search route, nav item, and the omnibox query handoff.
- Harness/compiler findings fixed: inline `type` imports in `.birr` scripts break the compiler's import scanner (JS-only rule now proven by a parse failure); a resolver contract mismatch (refs vs raw query) caught by the live browser test and covered by the unit suite.
- Gates: vitest 198/198 green, tsc clean, build green (209.49 kB raw / 50.51 kB gzip with nine apps).
- Live battle test: instant answer "Al-Baqara 2:255" (969 chars of Ayat al-Kursi) rendered offline; 8 ranked results fetched live through the Wikipedia adapter; the DuckDuckGo adapter timing out in the sandbox rendered its honest health note; sacred Uthmani text preserved verbatim (the test asserts the alef-wasla form rather than a normalized string).
- Commit `d27153f` pushed and verified by hash.

## 21 Jumada al-Akhirah 1448 AH (Tuesday, 01-12-2026) — Milestone M12: settings, browser-data import, and the Hijri calendar

- `import-parsers.ts` (SPEC Section 4.6): bookmarks from Chrome/Edge JSON, Firefox JSON, and the Netscape HTML export with folder-path fidelity and add-date preservation; passwords from the Chrome/Edge CSV dialect (BOM, quoted commas) and the Firefox logins JSON. Parsers are size-bounded (50 MB), row-bounded, https-aware (http bookmarks kept as user data, credentials https-only), and report per-row skip reasons; 7 unit tests across all five dialects. Secrets are parsed in memory only — the web preview reports and never persists plaintext (the encrypted credential store is the native shell's, M13), stated plainly in the UI.
- `bookmarks.ts`: the bookmarks store as the import target — normalized, URL-deduped merge, 5000-item bound.
- `Settings.birr`: theme (light/dark/system), language, tab live-budget editor, the import UI with per-format report readouts, and the about card.
- `Calendar.birr`: the Hijri-first month grid (Umm al-Qura month lengths computed from first-of-month differences), month navigation, Gregorian secondary under every Hijri day, today marked, and the Hijri-first today card. Route added to the internal router.
- Harness-caught defect fixed: the today-marker was vacuously true for every day of the viewed month (the roundtrip day always equals d) — corrected to compare the viewed month against today and verified live: exactly one cell marked, day 21.
- Gates: vitest 205/205 green, tsc clean, build green (235.91 kB raw / 56.41 kB gzip with eleven apps).
- Live battle test: settings renders the five appearance controls and two import inputs; the calendar renders Jumada al-Akhirah 1448 AH with 29 days and today (21) highlighted.

## 21 Jumada al-Akhirah 1448 AH (Tuesday, 01-12-2026) — Milestones M13-M16: native shell, CI, benchmarks, icon set (retrospective entry)

- M13 (commit `3069a0c`, pushed and verified by hash): native Rust core for the Tauri shell — validated IPC commands (deny-by-default), OS keyring credential store, atomic session persistence, single-instance guard, and the typed Tauri bridge implementing the `NativeBridge` contract of the capability facade.
- M14 (commit `7efcdff`): CI gates (test + typecheck + build on every push) and the platform build workflow (`tag v*` or manual dispatch) producing the Windows NSIS installer, Linux AppImage, macOS DMG via tauri-action, and the Android APK signed per the documented free-signing policy (secret keystore when provided, otherwise a generated ephemeral installable key, labeled as such); Authenticode honestly recorded as requiring a certificate the owner has not yet supplied.
- M15 (commit `ed10676`): battle benchmarks with executed measurements recorded in `docs/BENCHMARKS.md` (method, environment, numbers — per protocol Section 3) plus the CI rust-job system dependencies needed to run them.
- M16 (commit `4253b67`): the native shell icon set (all required sizes, generated by `scripts/gen-icons.py`) and CI context fixes.
- Working-tree hygiene: the sandbox marks every file executable, which surfaced as 252 zero-diff "modifications"; verified via `git diff --stat` (0 insertions, 0 deletions) and neutralized with `core.fileMode=false` — no content changes, no commit of mode noise.

## 21 Jumada al-Akhirah 1448 AH (Tuesday, 01-12-2026) — Release preparation: APK attachment to the release page + final gate re-verification

- `.github/workflows/build.yml`: the Android job now waits for the tag release (created by the desktop jobs) and attaches the signed APKs with `APK-SHA256SUMS.txt` directly to the GitHub Release page, so the release offers EXE + APK + checksums in one place; the step is tag-triggered only. Before this change the APKs landed in workflow artifacts only.
- Final gates re-executed this session before the release trigger: vitest 209/209 green across 30 files, `tsc --noEmit` clean, `vite build` green (shell 236.95 kB raw / 56.78 kB gzip).
- Hijri date re-verified live via the Aladhan gToH API immediately before writing this entry: 21 Jumada al-Akhirah 1448 AH (Tuesday, 01-12-2026).

## 21 Jumada al-Akhirah 1448 AH (Tuesday, 01-12-2026) — Release readiness: harness-caught overnight countdown defect, RC-compatible icons, signing that actually signs

- First tagged build run (v0.1.0): Linux AppImage SUCCESS (the Rust core compiles and bundles), Windows NSIS FAILURE, Android FAILURE, macOS cancelled. Every failure was diagnosed at the log level and fixed with a regression guard.
- Harness-caught production defect (deterministic, 3/3 runs): between Isha and midnight the dashboard countdown rendered an empty string (`dayComplete` returned '' while the card still rendered). Verified live with the engine: Isha 16.124h UTC against a 16.224h clock. Fix: `nextPrayerFrom` accepts tomorrow's fajr hours and wraps the overnight countdown to tomorrow's fajr (`wrapped` flag, `dayComplete` false); the Dashboard and Salah pages compute tomorrow's UTC prayer times and display `n.hours` so the adhan line follows the wrapped target. Regression tests: 7h42m overnight case and the exact midnight-boundary arithmetic. Gates: vitest 211/211 green (30 files), tsc clean, vite build green.
- Windows root cause: `RC.EXE failed to compile specified resource file` — the generated `icon.ico` was malformed (PIL itself could not parse it: "Unsupported BMP header type (128)"). The whole icon set was regenerated with the official `tauri icon` generator from the same 512px source: RC-compatible ICO (16-256 px), valid ICNS, Windows Store logos, Android mipmaps. `@tauri-apps/cli` 2.13.0 pinned as a devDependency so CI runs the same CLI.
- Android root cause 1: `android-actions/setup-android@v3` requests the legacy `tools` package that Google removed from the SDK repository (broke 2026-09-17) — sdkmanager exits 1. Replaced with an explicit setup: accept licenses, install platform-tools, `ndk;28.2.13676358` (verified live in dl.google.com/android/repository), build-tools;34.0.0, platforms;android-34, and export ANDROID_NDK_HOME.
- Android root cause 2: the upstream Tauri v2 Gradle template carries NO signingConfig and no keystore environment variables — the previously assumed `TAURI_ANDROID_KEYSTORE_*` variables were consumed by nothing, so the APK would have shipped unsigned and non-installable. The workflow now injects an explicit `signingConfigs` block into the generated `build.gradle.kts` after `tauri android init`, driven by those environment variables (verified against the upstream template).
- The stale queued tag run was cancelled; the tag will be re-pointed at the CI-green HEAD before the release builds run.

## 21 Jumada al-Akhirah 1448 AH (Tuesday, 01-12-2026) — Re-pointed v0.1.0: three further verified root causes fixed

- Windows (vitest gate): the hijri benchmark (10,000 conversions) exceeded vitest's default 5,000 ms test timeout on the 2-core Windows runner (7s there; ~2.1s locally). The wall-clock timeout was the failure, not the per-operation bound (0.7 ms < 1 ms). All four benchmark tests now carry explicit 120 s timeouts; the per-operation and per-tab-byte assertions remain the real performance gates.
- Desktop (tauri-action): adding `@tauri-apps/cli` to devDependencies switched the action to `npm run tauri ...`, but the conventional `"tauri": "tauri"` script was missing — "Missing script: tauri". Added per the standard Tauri v2 project layout.
- Android (cargo, aarch64): `error[E0425]: cannot find function init in crate tauri_plugin_single_instance` — the plugin is desktop-only. The dependency is now target-gated (`[target."cfg(not(any(target_os = \"android\", target_os = \"ios\")))".dependencies]`) and the registration is `#[cfg(desktop)]`-gated in `run()`, matching the official template pattern.
- Gates re-run locally before committing: vitest 211/211 green, tsc clean, vite build green. The doomed queued macOS job of the failed run was cancelled.

## 21 Jumada al-Akhirah 1448 AH (Tuesday, 01-12-2026) — Milestone R1: release v0.1.0 landed — all four platform builds green, executables verified and committed

- Tag `v0.1.0` re-pointed at the CI-green HEAD (`c005efc`); build run `46691606322` completed **success** on every platform: Windows NSIS installer, Linux AppImage, macOS DMG, and the Android APK (signing config injection confirmed working). The CI run on the same commit is green (frontend gates, dataset integrity, cargo test/check).
- GitHub Release page assets: `app-universal-release.apk` (57.3 MB), `IMuslim.Browser_0.1.0_x64-setup.exe` (7.2 MB), `IMuslim.Browser_0.1.0_amd64.AppImage` (88.2 MB), `IMuslim.Browser_0.1.0_aarch64.dmg` (7.8 MB), plus `APK-SHA256SUMS.txt` from CI and `SHA256SUMS.txt` uploaded after download verification.
- Byte-level verification of the downloaded copies (scripts/verify-release-artifacts.py): the APK carries a genuine APK Signing Block with v2-scheme signature entries (8192 bytes, ZIP EOCD at the expected offset, 680 entries) and its SHA-256 matches CI's sums exactly; the EXE is a valid PE; the AppImage is a valid ELF with the `AI\x02` type-2 magic at offset 8 (the verifier's own slice bug initially reported this as false — re-checked byte-by-byte: 41 49 02).
- `release/` now holds the real executables (owner directive, SPEC 17.3): `.gitignore` no longer excludes release binaries; `release/README.md` documents the artifact table, install instructions per platform, the honest free-signing policy (APK signed with the ephemeral installable release key; desktop installers unsigned-but-checksummed until a certificate is provided), and the reproducibility path.

## 21 Jumada al-Akhirah 1448 AH (Tuesday, 01-12-2026) — Milestone R2 begins: ground-up rebuild, specs first

- Sandbox-recycle recovery first: the local clone reverted to the pre-release snapshot (4253b67, commit objects for 9705c60 absent, release artifacts gone locally) while the remote safely held 9705c60 — restored by fetch + hard reset to origin/main (hash-verified), release artifacts back on disk. The hash-verification discipline paid for itself.
- Owner directive received: rebuild the entire browser from the ground up — no system WebView, no external runtime dependencies, built-in Blink (Chromium) with other-engine support, mobile-native-first responsive UI 100% distinct from the old look, complete browser + PM specs, richer Notes/Search, PM fully browser-integrated, new logo/icons (fix the icons-not-showing defect), splash + onboarding with permission prompts, local signed builds (not workflow-reliant), and the Alpha Preview 0.00001 release with installable APK + EXE.
- Live engine verification (protocol: never from memory): Chromium **156.0.8078.109** via Electron 45.5.0 (releases.electronjs.org), GeckoView **161.0.20261118180411** (Mozilla Maven `<release>`), Android platforms 34-37 live-listed from dl.google.com repository XML, Java 21.0.13 present locally. Sources recorded in ENGINE-ARCHITECTURE.md.
- Environment probe: 7.6 GB free disk, 3 GB RAM (gradle tuned low), no sudo (user-space toolchain only, Java preinstalled), maven.mozilla.org + services.gradle.org + registry.npmjs.org all HTTP 200.
- Binding specs authored: `docs/SPEC-BROWSER.md` (full parity matrix vs Chrome/Edge/Firefox + IMuslim differentiators + rebuilt session/tabs/search/permissions/acceptance gates), `docs/SPEC-PM.md` (browser-integrated PM: salah-aware scheduling, barakah ledger, tab→task/page→note/search→save bridges, import/export, test contract), `docs/ENGINE-ARCHITECTURE.md` (no-WebView policy, ShellBridge contract, Electron/Chromium desktop shell, GeckoView Android shell, unbloat rules), `docs/UI-UX-REBUILD.md` (the "Sahar" clean solid-white design language, Lucide icon registry fixing the missing-icons defect, mobile-first breakpoints, splash/onboarding/permissions, logo program).

Astaghfirullaaha wa atoobu ilayh.

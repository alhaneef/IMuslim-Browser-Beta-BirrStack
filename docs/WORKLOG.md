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

Astaghfirullaaha wa atoobu ilayh.

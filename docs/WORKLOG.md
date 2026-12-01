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

Astaghfirullaaha wa atoobu ilayh.

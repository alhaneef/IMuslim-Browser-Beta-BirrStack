# IMuslim Browser — BirrStack Edition

Bismillah Ar-Rahman Ar-Raheem. Ash-hadu an laa ilaaha illa-Llah wahdaHu laa shareeka laHu, wa ash-hadu anna Muhammadan 'AbduHu wa Rasooluh. Laa hawla wa laa quwwata illaa biLLAH. Hasbiyallaahu laa ilaaha illaa Huwa, 'alayhi tawakkaltu wa Huwa Rabbul-'Arshil-'Azeem. SubhaanALLAH wa bihamdih, SubhaanALLAHil-'Azeem, AlhamduliLLAH, Laa ilaaha illa-ALLAH, wa ALLAHU AKBAR, walaa hawla walaa quwwata illaa biLLAH. Astaghfirullaaha wa atoobu ilayh.

A production-grade, lightweight, Akhirah-focused web browser built from the ground up for Muslims, on the in-house **BirrStack** framework (`.birr` components on fine-grained signals) with a Rust/Tauri native core and platform-native engines.

## What it is

One fast, private, cross-platform browser that unifies:

1. A complete browsing core on native platform engines (WebView2 / WebKitGTK / WKWebView / system WebView; WebView2 109 generation on Windows 7).
2. Built-in Qur'an and Hadith applications that work fully offline from integrity-verified datasets.
3. An Adhkar application with counter mode and a periodic reminder system (toast, notification, modal channels) with audio recitation support.
4. A Salah suite with astronomical local prayer times, per-masjid Iqamah profiles, and a blocking Salah Mode.
5. A Khatm (whole-Qur'an completion) planner with anchors on morning, evening, every new tab, and every new window — and a strict Azm mode.
6. A project management, todo, and rich notes productivity suite.
7. IMuslim Search: a layered, privacy-first search client with instant answers from bundled data.
8. A rich, fully customizable Islamic-first New Tab dashboard with Hijri-first dates everywhere.
9. One-click import of bookmarks, history, and passwords from Chrome, Edge, and Firefox.

## Documentation

| Document | Role |
| --- | --- |
| `Core_Working_Protocol.md` | binding protocol v2 for every agent (read first) |
| `docs/SPECIFICATIONS.md` | authoritative product specification |
| `docs/ARCHITECTURE.md` | stack, ADRs, layers, CI |
| `docs/UI_UX_DESIGN_STANDARD.md` | binding UI/UX law |
| `docs/DATA_SOURCES.md` | verified datasets + integrity hashes |
| `docs/ROADMAP.md` | milestone plan |
| `docs/WORKLOG.md` | dated work log (Hijri-first) |
| `docs/BIRRSTACK_IMPROVEMENTS.md` | upstream framework improvements record |
| `docs/BENCHMARKS.md` | executed performance measurements |

## Development

```sh
npm ci
npm test          # vitest unit + component suites
npm run build     # app bundle
npm run ssg       # BirrStack Class A pre-rendered dataset routes
npm run dev       # vite dev server
```

Native core and platform builds run in CI (`.github/workflows/`); releases are tagged `vX.Y.Z` and carry SHA-256 checksums. See `docs/ARCHITECTURE.md` Section 12 and `Core_Working_Protocol.md` Section 10 for the release and signing policy.

Astaghfirullaaha wa atoobu ilayh.

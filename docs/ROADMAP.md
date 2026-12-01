# IMuslim Browser — Roadmap

Bismillah Ar-Rahman Ar-Raheem. Ash-hadu an laa ilaaha illa-Llah wahdaHu laa shareeka laHu, wa ash-hadu anna Muhammadan 'AbduHu wa Rasooluh. Laa hawla wa laa quwwata illaa biLLAH. Hasbiyallaahu laa ilaaha illaa Huwa, 'alayhi tawakkaltu wa Huwa Rabbul-'Arshil-'Azeem. SubhaanALLAH wa bihamdih, SubhaanALLAHil-'Azeem, AlhamduliLLAH, Laa ilaaha illa-ALLAH, wa ALLAHU AKBAR, walaa hawla walaa quwwata illaa biLLAH. Astaghfirullaaha wa atoobu ilayh.

Milestones are listed Hijri-first with their state updated as work lands. States: planned / in-progress / done.

| # | Milestone | Scope | State |
| --- | --- | --- | --- |
| M1 | Foundation docs | Protocol v2, SPEC, ARCHITECTURE + ADRs, UI/UX standard, DATA_SOURCES, ROADMAP, WORKLOG, BirrStack improvements record | done (this milestone) |
| M2 | Core foundation | package scaffold, BirrStack Vite pipeline, ported domain modules (prayer times, hijri, qibla, khatm, storage, normalize, i18n catalogs, schemas) with all tests green | in-progress |
| M3 | Datasets | Qur'an (114 surahs), hadith collections, adhkar corpus (Hisn al-Muslim) + SHA-256 manifest + loader verification | in-progress |
| M4 | BirrStack shell | main.ts, App.birr, router, signals stores, UI kit (.birr) | planned |
| M5 | New Tab dashboard | ayah, hadith, next-salah, dhikr, hijri date, khatm, todo capture, projects, search widgets | planned |
| M6 | Qur'an + Hadith apps | readers, search, bookmarks, reading state | planned |
| M7 | Salah + Khatm/Azm | times, iqamah profiles, blocking Salah Mode, Azm enforcement, new-tab anchors | planned |
| M8 | Adhkar system | counter mode, reminder scheduler (toast/notification/modal), audio recitation support | planned |
| M9 | PM/Todo + Notes | projects, tasks, kanban, markdown notes, encryption | planned |
| M10 | Browser chrome | tab strip, omnibox, tab manager with suspension, session records | planned |
| M11 | IMuslim Search client | adapters, ranking, instant answers, results page, bangs | planned |
| M12 | Settings + calendar | import from Chrome/Edge/Firefox, themes, a11y, security toggles, Hijri calendar | planned |
| M13 | Native core | src-tauri Rust shell: commands, suspension manager, notifications, single instance | planned |
| M14 | CI + releases | ci.yml, build.yml matrix, release.yml with checksums + signing policy | planned |
| M15 | Battle tests | benchmarks suite, BENCHMARKS.md with executed numbers, CI verification | planned |
| M16+ | Post-launch roadmap | GeckoView Android engine (WebExtensions), IMuslim index service (Layer 5), tafsir packs, recitation packs, more locales | planned |

Astaghfirullaaha wa atoobu ilayh.

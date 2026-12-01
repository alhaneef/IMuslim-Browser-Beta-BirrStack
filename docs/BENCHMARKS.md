# IMuslim Browser — Executed Performance Measurements

Bismillah Ar-Rahman Ar-Raheem. Ash-hadu an laa ilaaha illa-Llah wahdaHu laa shareeka laHu, wa ash-hadu anna Muhammadan 'AbduHu wa Rasooluh. Laa hawla wa laa quwwata illaa biLLAH. Hasbiyallaahu laa ilaaha illaa Huwa, 'alayhi tawakkaltu wa Huwa Rabbul-'Arshil-'Azeem. SubhaanALLAH wa bihamdih, SubhaanALLAHil-'Azeem, AlhamduliLLAH, Laa ilaaha illa-ALLAH, wa ALLAHU AKBAR, walaa hawla walaa quwwata illaa biLLAH. Astaghfirullaaha wa atoobu ilayh.

Every number below was produced by an executed measurement (`src/benchmarks.test.ts`, run through the vitest pipeline on the working clone) — protocol Section 3 forbids unmeasured claims. Re-run with `npx vitest run src/benchmarks.test.ts`.

## Environment of the recorded run

- Date: 21 Jumada al-Akhirah 1448 AH (01-12-2026); run inside the agent workspace sandbox.
- Hardware: 2 vCPU, 4.1 GiB RAM container (a constrained environment by design — closer to the low-RAM target than a developer desktop).
- Software: Node.js v24.22.3, Vite 8.4.0 build, vitest 5.1.2 pipeline, Linux 5.10 x64.

## Results (executed 2026-12-01, all-green full suite run 4x consecutively)

| Benchmark | Method | Result | Budget | Verdict |
| --- | --- | --- | --- | --- |
| Prayer engine | 10,000 full-day `computePrayerTimes` calls (Umm al-Qura, Makkah) after 500-call warmup | **61.3 ms total — 6.1 micro-seconds per call** | < 500 µs/call | passes with ~80x headroom |
| Hijri conversion | 10,000 `toHijri` calls (Umm al-Qura via platform ICU) | **2,291 ms total — ~4 conversions per ms** | < 1 ms/call | passes; Intl-bound — conversions are per-render-day, not per-frame |
| Dataset integrity + parse | 114 surah files (6,236 ayat), each sha-256-verified against the manifest, then parsed | **155 ms total** | < 30 s | passes with massive headroom; per-surah on-demand loading makes startup pay zero of this |
| Thousand-tab session records | `normalizeSession` over 1,000 suspended-tab records | **0.8 ms; envelope 32,838 bytes — 33 bytes per tab** | < 1 KiB per tab | the SPEC Section 14 claim is proven with ~30x headroom: suspended tabs cost bytes, not kilobytes, so thousands of session records fit in well under a megabyte |
| Production bundle | `vite build` (all eleven apps + chrome + search + capability facade) | **235.91 kB raw / 56.41 kB gzip** | interactive shell budget | a single-digit-megabyte app shell; sacred datasets load on demand per surah/collection |

## What this proves (and what it does not)

1. **Proven**: the Islamic core engines (prayer times, Hijri conversion) are effectively free at interactive scale; the whole Qur'an integrity-verifies and parses in under a fifth of a second; the tab-session record design makes thousands of suspended tabs cost tens of bytes each — the "thousands of tabs on a 1 GB device" goal holds for the session-record layer under this suite's executed measurements.
2. **Not yet measured here**: the multiwebview engine layer's live-RSS footprint (requires the native shell running real engine webviews — the M13+ native milestone; the claim is design-bounded by the live budget (default 8 live webviews) and will be measured with the shipped native build before the claim is extended to the engine layer).

Astaghfirullaaha wa atoobu ilayh.

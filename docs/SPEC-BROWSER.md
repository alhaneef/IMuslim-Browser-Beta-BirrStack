# SPEC-BROWSER: IMuslim Browser — Complete Browser Specification (Ground-Up Rebuild)

Bismillah Ar-Rahman Ar-Raheem. Astaghfirullaaha wa atoobu ilayh.

Version: 2.0 — supersedes the shell scope of SPECIFICATIONS.md Sections 1-3. Status: binding for the Alpha Preview 0.00001 rebuild. Dates are Hijri-first (21 Jumada al-Akhirah 1448 AH / 01-12-2026).

## 0. Product thesis

IMuslim Browser is a Shariah-oriented browser whose differentiation is not a skin over a generic engine but the tight integration of worship, knowledge, and productivity into every browser primitive. Every feature below exists in the mainstream browsers named for parity; the IMuslim column defines the differentiator that makes the feature 100x more valuable for the target user.

## 1. Parity matrix (all features of Edge, Firefox, Chrome — live-verified against current public behavior)

| Capability | Chrome | Edge | Firefox | IMuslim differentiator |
| --- | --- | --- | --- | --- |
| Multi-tab browsing with tab strip, drag reorder, pin, duplicate, mute | yes | yes | yes | Tab strip doubles as Khatm anchor: new-tab shows next Qur'an range (SPEC 10) |
| Omnibox with search + URL + calculator + site actions | yes | yes | yes | Shariah intent parsing (ayah/hadith/hijri), bangs, offline instant answers |
| Bookmarks with folders, import/export HTML | yes | yes | yes | Bookmarks carry salah-aware "read later by time-of-day" hints |
| History with search, grouped by day, delete ranges | yes | yes | yes | Hijri-day grouping first; privacy rule: no history in Salah Mode |
| Downloads with pause/resume, file picking | yes | yes | yes | Same, plus a "clean download" sanitizer note (no trackers in URL fragments) |
| Password manager, autofill, OS keyring | yes | yes | yes | OS keyring store (M13 core), zero-cloud, zero-telemetry |
| Site permissions (notifications, camera, mic, location) | yes | yes | yes | Prompts surfaced during onboarding, managed later in Settings > Permissions |
| Private/incognito windows | yes | yes | yes | "Istikfar mode": closing the window triggers a dhikr card, never a data trail |
| Extensions (store-hosted) | WebStore | Add-ons | AMO | Manifest V2/V3 loader in the native shell (roadmap M-R3; alpha: no third-party store) |
| Profiles with separate data | yes | yes | yes | Profiles = "contexts": personal, family, masjid device |
| Zoom per site, fullscreen, PDF viewer, find-in-page | yes | yes | yes | Find-in-page also searches the opened Qur'an/Hadith datasets |
| Dark/light/system theme | yes | yes | yes | Plus a "Masjid" high-contrast white theme (the default, see UI-UX spec) |
| Split view / vertical tabs | Edge yes | Edge yes | yes | Vertical tabs default on desktop; split view reserved for native M-R3 |
| Reading list / reader mode | Edge/Chrome RL | Edge/Chrome RL | yes | Reader mode strips to text and can clip into Notes (SPEC-NOTES 4) |
| PWA install, protocol handlers | yes | yes | yes | Unchanged |
| DevTools | yes | yes | yes | Native shell inherits engine devtools (alpha: desktop only) |
| Sync across devices | yes | yes | yes | Roadmap: end-to-end encrypted, key never leaves device; alpha: import/export file |

## 2. Non-goals (alpha)

- No telemetry, analytics, or crash reporting services of any kind. No third-party accounts.
- No bundled third-party store extensions in alpha; the loader ships in M-R3 with a vetted allow-list.
- No cloud sync in alpha (file import/export instead).

## 3. Architecture (ground-up rebuild, binding)

- **Shells own engines, not WebViews** (ENGINE-ARCHITECTURE.md is binding):
  - Desktop shell: Electron 45.5.0 embedding **Chromium 156.0.8078.109** — pages render in a real built-in Blink, zero system-webview dependency, zero external runtime installs.
  - Android shell: **GeckoView 161.0.20261118180411** — a self-contained Gecko engine embedded in the app; the system WebView is never used.
  - The Islamic app suite (BirrStack UI) renders inside the engine surface of each shell; the omnibox, tab state, permissions, and downloads flow through the shell bridge (IPC on desktop, Gecko WebExtension-style messaging on Android).
- **Web app layer** (`src/`): BirrStack UI — fully rebuilt per UI-UX-REBUILD.md; mobile-native-first, responsive on every screen.
- **Legacy note**: the previous Tauri/WebView2 shell (src-tauri/) is superseded by this architecture; it remains only as a compatibility build target until CI is repointed (M-R2).

## 4. Session and tabs (rebuild specifics)

- Tab model unchanged in spirit (M8/M9 stores): records O(KB), live-budget suspension, undo stack — now driven by BOTH shells through one session schema (`tabs-schema.ts`).
- Suspended tabs render the new lightweight card wall (UI-UX 6), not hidden documents: with 1000 tabs the web layer allocates ~33 KB of session records (benchmarked, BENCHMARKS.md) — the engine surfaces are created lazily per foreground tab only.
- Crash-safe persistence: atomic session file (desktop) + Android SharedPreferences/JSON mirror.

## 5. Browser-integrated productivity (new subsystem, binding for this rebuild)

- **Tab → Task**: context action on any tab records a PM task with URL, title, and a due option (SPEC-PM 6.1).
- **Page → Note (clip)**: selection clip or full-page text capture into the rich Notes app with source URL and Hijri capture date (SPEC-NOTES).
- **Page → Project attachment**: attach the live page to a PM project as reference material.
- **Session plans**: a PM feature that schedules browsing sessions between salah windows; Salah Mode (M5) pauses the plan timer.
- **Search handoff**: omnibox non-URL queries route to IMuslim Search (Section 6), whose results can be saved as tasks or notes.

## 6. IMuslim Search (rebuild scope)

- Ranking pipeline (deterministic, on-device) extended with: domain authority tiers, freshness weighting for dated results, query intent classes (navigation/informational/sacred-text).
- Result page UI: instant-answer cards, grouped result cards with favicon-class marks, health line, related ayah/hadith side card when intent matches — modern clean-white UI per UI-UX 9.
- Adapters remain keyless and CSP-allow-listed; health degradation is kept and surfaced honestly.

## 7. Permissions model (onboarding-managed)

- Onboarding requests, in order: notifications (adhkar + salah reminders), downloads location (Android SAF), camera/microphone (only when a site requests; explicit per-site grant), location (only if the user opts into masjid search).
- Every grant is revocable in Settings > Permissions with the live state of the underlying OS grant.
- The desktop bridge exposes permission handlers; the Android shell maps GeckoView permission delegates.

## 8. Acceptance gates for this rebuild (protocol Section 3 applies)

- All existing 211+ tests updated and green; new journeys: onboarding, permission prompt, tab→task clip, note clip, search result save.
- Journey suite proves: mobile viewport (390px) renders bottom navigation, 768px renders rail, dashboard cards reflow, and no horizontal scroll at any named width.
- Every release artifact byte-verified (signing block, PE header, AppImage magic, checksums) before landing in release/.

Astaghfirullaaha wa atoobu ilayh.

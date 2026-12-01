# UI-UX-REBUILD: The New Design Language (Binding, Ground-Up)

Bismillah Ar-Rahman Ar-Raheem. Astaghfirullaaha wa atoobu ilayh.

Version: 2.0 — replaces UI_UX_DESIGN_STANDARD.md as the binding visual system for the Alpha Preview 0.00001 rebuild. Hijri-first: 21 Jumada al-Akhirah 1448 AH (01-12-2026). The old look is deliberately discarded: nothing visual carries over.

## 1. Identity: "Sahar" (the pre-dawn light)

A calm, clean, solid-white system with a single accent family and hairline structure — the opposite of glassmorphism, gradients, and shadow stacks. Recognizable at a glance, 100% distinct from any mainstream browser or from the previous alpha.

- **Canvas**: pure solid white `#FFFFFF` everywhere; alternate surface is a barely-there warm gray `#FAFAF8` for grouped sections only. No gray-on-gray panels, no cards floating on tinted backgrounds.
- **Structure**: 1px hairlines `#ECECEA` and generous whitespace do the work shadows used to do. Elevation = border + space, never blur.
- **Ink**: near-black `#17181A` primary text; `#6B6D71` secondary; nothing lighter than `#9A9C9F` on white (a11y floor 4.5:1).
- **Accent (the only color)**: deep Medina green `#0E7A4A`, with pressed `#0B5F3A` and soft fill `#E9F5EF`. A single warm gold `#B7791F` is reserved for sacred references (ayah/hadith citation marks). Everything else is ink and hairline.
- **Dark and system themes remain supported** (token-mapped), but white is the default and the identity.

## 2. Typography

- Latin: system stack (`ui-sans-serif, -apple-system, Segoe UI, Roboto, Inter`) — no webfont download (unbloat + offline).
- Arabic: system Arabic stack; sacred text uses the bundled Uthmani dataset rendering with `line-height: 2.1` and the gold citation mark.
- Scale (mobile-first): `--fs-xs 12px, --fs-s 14px, --fs-m 16px, --fs-l 19px, --fs-xl 23px, --fs-display clamp(28px, 6vw, 40px)`. Weights: 400/600/700 only.

## 3. Spacing, radii, motion

- Space scale `--sp-1..8`: 4/8/12/16/24/32/48/64. Mobile page padding 16, desktop 32.
- Radii: `--r-s 8px` (controls), `--r-m 14px` (cards), `--r-l 22px` (sheets/modals). No pill-everything; no 0-radius tables.
- Motion: 140ms ease-out for state, 240ms ease-out for enter, 320ms sheet slide. One motion language, transform/opacity only, `prefers-reduced-motion` respected everywhere.

## 4. Responsive layout (mobile-native-first)

- Breakpoints: `<=640px` phone (single column, bottom navigation bar, 48px touch targets, sheets slide from bottom), `641-1024px` tablet (rail collapses to icons), `>1024px` desktop (full rail + tab strip).
- The navigation rail becomes a fixed bottom bar on phones (5 items + More sheet) — thumb-reachable, active indicator = 3px green bar above the icon.
- Tab strip on phones lives in the More sheet as a full-height tab manager; on desktop it stays under the toolbar.
- No horizontal scroll at 320/360/390/768/1024/1440 — enforced by journey tests at named widths.
- Tables wrap in horizontal-scroll containers; forms are single-column on phones.

## 5. Iconography (fixes "app icons not showing")

- One library: **Lucide** (MIT) consumed at build time (`lucide-static` SVG sources inlined into a typed `src/lib/ui/icons.ts` registry that compiles to inline SVG elements). No runtime icon fetch, no emoji anywhere (protocol), no missing glyphs.
- Icon grid 24px, stroke 1.75px, round caps; nav icons 24px, inline icons 16-20px.
- Every nav item, app, button, and empty-state renders from the registry with `aria-hidden` + label text — the registry test asserts every registered id resolves (the missing-icon bug class is dead).

## 6. Components (rebuild kit, all in `src/lib/ui/`)

- `Surface` (white panel, hairline), `Card` (flat, hover raises border tone only), `Button` (solid green / quiet / hairline), `Field` (hairline input, focus ring green 2px), `Sheet` (bottom on mobile, side on desktop), `Tabs`, `List`/`ListItem`, `Badge` (status dots), `Toast`, `Progress`, `EmptyState` (icon + one line + action), `Modal` (dialog semantics).
- Suspended-tab wall: 2-4 column grid of text-only cards (title, host, khatm anchor chip) — cheap to render by the thousands.
- Salah Mode lock: full-screen white veil, green ring timer, adhkar line — calm, not alarmist.

## 7. Splash, onboarding, permissions (fully functional)

- **Splash**: white full-screen, the new mark (crescent+book SVG) drawing in 600ms over the app name and "Alpha Preview 0.00001", then hand-off (never longer than 900ms total).
- **Onboarding** (first run, skippable, resumable): 1) Bismillah + purpose, 2) theme/language/mobility pick, 3) location for prayer times (with manual masjid fallback), 4) notifications for salah/adhkar (bridge request), 5) khatm goal + Azm choice, 6) done card that lands on the dashboard. Every answer persists through the settings store; every permission request goes through ShellBridge and is recorded with granted/denied state.
- **Settings > Permissions**: live list of notification/storage/location/camera/mic with grant state and re-request actions (bridge-backed; web alpha shows the honest "needs native shell" state, not a fake toggle).

## 8. Logo and app icons

- New mark: geometric crescent embracing an open book (pure geometry, single stroke weight, works at 16px), wordmark "IMuslim" in weight 700.
- Sources: `assets/brand/logo.svg` + `mark.svg` (hand-authored, stored in repo); generator script emits every size: PNG 16-512, `.ico` (16/24/32/48/64/256 via tauri icon format), `.icns`, Android mipmaps, Electron build icons. All consumers re-pointed to the new set.

## 9. Screen-by-screen rebuilds (binding)

- Dashboard: five sacred widgets + PM "next up" — one white column on mobile, 12-col grid on desktop; refresh is a quiet icon action with a state change, never a spinner wall.
- Qur'an: reader-first (text 22px, ayah-per-line, gold marks), index as clean list with search; audio affordance reserved.
- Hadith/Adhkar/Salah/Calendar/Search/Notes/Projects/Tasks/Settings: all rebuilt on the kit; Search gets the modern results page (UI §6 of SPEC-BROWSER).
- Every screen passes: keyboard-only navigation, visible focus (2px green ring), aria roles on landmarks, and the journey suite.

Astaghfirullaaha wa atoobu ilayh.

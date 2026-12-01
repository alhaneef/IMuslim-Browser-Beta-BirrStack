# IMuslim Browser — UI/UX Design Standard (Binding)

Bismillah Ar-Rahman Ar-Raheem. Ash-hadu an laa ilaaha illa-Llah wahdaHu laa shareeka laHu, wa ash-hadu anna Muhammadan 'AbduHu wa Rasooluh. Laa hawla wa laa quwwata illaa biLLAH. Hasbiyallaahu laa ilaaha illaa Huwa, 'alayhi tawakkaltu wa Huwa Rabbul-'Arshil-'Azeem. SubhaanALLAH wa bihamdih, SubhaanALLAHil-'Azeem, AlhamduliLLAH, Laa ilaaha illa-ALLAH, wa ALLAHU AKBAR, walaa hawla walaa quwwata illaa biLLAH. Astaghfirullaaha wa atoobu ilayh.

This standard binds every screen, component, and pixel of IMuslim Browser. No implementation may deviate from it. Deviations found in review are defects, not preferences.

---

## 1. Character of the Product

Calm, clean, purposeful, and respectful. The interface must feel like a well-kept study, not a carnival: white-first light theme, generous whitespace, restrained color, no emojis anywhere, no decorative noise, no dark-pattern flows. Sacred content (Qur'an, hadith, adhkar) is typeset with extra care and never mixed into playful layouts.

## 2. No-Emoji Rule

No emojis and no emoji-glyph icons anywhere: not in UI text, not in notifications, not in code, not in documents, not in commit messages. Icons are inline SVG only, from the app icon set: 24 px grid, 1.5 px stroke, currentColor, round caps and joins. Notification payloads are plain text.

## 3. Color System

### 3.1 Light Theme (default, white-first)

| Token | Value | Use |
| --- | --- | --- |
| `--surface-0` | `#FFFFFF` | page background |
| `--surface-1` | `#F7F8FA` | cards, wells |
| `--surface-2` | `#EFF1F4` | pressed, subtle fills |
| `--border-1` | `#E4E7EC` | hairlines, card borders |
| `--text-1` | `#0E1116` | primary text |
| `--text-2` | `#4B5563` | secondary text |
| `--text-3` | `#8B93A1` | tertiary/hints |
| `--accent` | `#0E7A5F` | primary actions, active states (calm emerald — Islamic identity, not neon) |
| `--accent-soft` | `#E7F3EF` | accent backgrounds |
| `--danger` | `#B3261E` | destructive |
| `--warning` | `#8A5A00` | warnings |
| `--info` | `#155E9C` | informational |

### 3.2 Dark Theme

Surfaces: `#0F1115` (0), `#171A21` (1), `#1F242E` (2); borders `#2A303C`; text `#E9ECF2` / `#9AA3B2` / `#6B7484`; accent lifts to `#2FA37F`; danger `#E2574C`; warning `#D19A2F`; info `#4C9FD8`. Dark is an intentional palette, never an inverted light.

### 3.3 System Theme

Follows the OS setting with a responsive switch; transitions between themes are instant (no cross-fade flash).

### 3.4 Contrast

All text/background pairs meet WCAG 2.2 AA (4.5:1 body, 3:1 large text and UI strokes). Accent-on-white passes AA at text sizes; never place `--text-3` on `--surface-2` for meaningful text.

## 4. Typography

1. Latin: system UI stack (`system-ui, -apple-system, Segoe UI, Roboto, sans-serif`) — zero webfont bytes for the shell. Arabic: system Arabic stack (`Segoe UI Arabic, Geeza Pro, Noto Naskh Arabic, system-ui`) — zero webfont bytes except the Qur'an.
2. **Qur'an only**: a bundled, subset Uthmani font is loaded for mushaf text (one weight, woff2, subset to used range). It is never used for UI chrome.
3. Scale (fluid, clamp-based): display `clamp(1.75rem, 3vw, 2.5rem)`; title `clamp(1.25rem, 2vw, 1.625rem)`; body `1rem`; secondary `0.875rem`; caption `0.75rem`. Line-height: 1.6 body, 1.7 Qur'an text, 1.35 headings.
4. Arabic-first content sets `dir="rtl"` at the container; mixed Latin identifiers (URLs, paths) render LTR inline via `unicode-bidi: isolate`.

## 5. Layout and Spacing

1. Spacing on a 4 px grid: 4, 8, 12, 16, 24, 32, 48, 64. Container gutters 24 px desktop, 16 px mobile.
2. Shell: left rail (56 px icon rail, expandable) + content; RTL mirrors automatically. Tab strip: 36 px rows, 8 px radius, active tab `--surface-1` with accent underline bar.
3. Dashboard grid: CSS grid, 12 columns desktop, 1 column < 640 px; widget cards radius 12 px, `--surface-1`, `--border-1` hairline, no heavy shadows (shadow only on floating layers: menus, modals, toasts).
4. Breakpoints: 640 / 1024 / 1440. No fixed page widths anywhere; the app must be flawless at 375 px and at 2560 px.

## 6. Components

1. **Buttons**: primary (accent fill, white text), secondary (border, `--text-1`), ghost (text-only), destructive (danger fill). Heights 36/40/44; radius 8; states hover/active/focus-visible/disabled all defined; focus ring 2 px accent offset 2 px.
2. **Inputs**: 40 px height, radius 8, `--surface-0` on `--border-1` border, focus ring accent; labels always visible (never placeholder-as-label); error text `--danger` with icon.
3. **Cards**: radius 12, hairline border, 16 px padding (24 px large), optional 8 px header row.
4. **Modals**: overlay `rgba(6,8,12,0.55)`, panel radius 16, max-width 560 (Salah Mode and Azm modals: full-screen, Section 9), focus trapped, ESC closes unless explicitly non-dismissable by spec (Salah Mode is non-dismissable per SPEC Section 9.3).
5. **Toasts**: bottom-inline (RTL-aware), 4 s default, stacked max 3, action button allowed, plain text only.
6. **Lists/tables**: 44 px row minimum; zebra off; hover `--surface-1`; sticky headers in scrollable tables; tables scroll horizontally inside their container on narrow screens.
7. **Empty states**: one-line explanation + one action; never blank, never apologetic filler text.

## 7. Motion

1. Durations: 120 ms (state), 180 ms (enter/exit), 240 ms (large surfaces); easing `cubic-bezier(0.2, 0, 0, 1)`.
2. Honors `prefers-reduced-motion`: all non-essential animation disabled, transitions to opacity-only.
3. No parallax, no springy bounces, no attention-seeking loops.

## 8. Accessibility (WCAG 2.2 AA)

1. Every interactive element reachable and operable by keyboard; logical tab order; skip-to-content link on dashboard.
2. ARIA roles/labels on all non-trivial controls; icon-only buttons always have accessible names.
3. Hit targets >= 44 px (>= 24 px allowed only for dense secondary chrome with keyboard equivalents).
4. Focus always visible; never removed. Modals trap focus and restore on close.
5. Live regions (`aria-live=polite`) for toasts and countdown updates; Salah Mode uses `role=alertdialog`.
6. Respects OS high-contrast and reduced-motion; text zoom to 200 percent keeps all functions usable.

## 9. Sacred Content Typography (Qur'an, hadith, adhkar)

1. Qur'an mushaf text: the bundled Uthmani font, size user-adjustable 18-40 px, line-height 1.7, max measure 60-70 characters per line in flow mode; page mode preserves exact Madani page composition.
2. Ayah numbers render in decorative rings (SVG, not emoji glyphs); verse markers never break a word.
3. Hadith/adhkar: Arabic text at least 1.25x the size of its translation, translation visually secondary (`--text-2`), reference line in caption size with a subtle top hairline.
4. Sacred content never sits beside advertising, badges, or playful illustration; its area is quiet by rule.

## 10. RTL and Localization Rules

1. All layouts mirror in RTL via logical properties (`margin-inline`, `padding-inline-start`); no left/right physical hacks.
2. Icons with directional meaning (arrows) flip in RTL; icons without direction do not.
3. Strings come only from the i18n catalogs; interpolations are ICU-message-formatted; date rendering is Hijri-first with Gregorian secondary per settings.
4. In Arabic locale, numerals may switch to Arabic-Indic digits (setting; default Arabic-Indic for sacred-content references, Latin digits elsewhere for clarity).

## 11. Iconography

Inline SVG, 24 px grid, 1.5 px stroke, round caps/joins, `currentColor`, no fills except solid-status glyphs; consistent corner radius language; names are semantic (`prayer-times`, `quran-book`, `dhikr-beads`, `notebook`, `search`, `shield`). A glyph may not mix stroke weights. Emojis are forbidden (Section 2).

## 12. Copy Rules

1. Tone: respectful, precise, brief. Sentence case for English; proper Arabic orthography for Arabic.
2. Every sacred reference (surah:ayah, collection/number) is mandatory wherever sacred text appears — no exceptions.
3. Error messages state what happened and the one useful next action; never blame the user; never joke.

Astaghfirullaaha wa atoobu ilayh.

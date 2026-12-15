# Redesign v2 · Step 1 brief: tokens and shared components

ADR 0116 (accepted 14 Dec 2026). Plan: `docs/plans/redesign-v2.md`. Frames (approved 14 Dec 2026):
`screens/frames/redesign-v2/HomeV2*.html`, `PlayerV2*.html`, `MenuV3*.html`, `FiqhUnavailableV2.html`. Styles: the `.v2-*`
block at the end of `screens/screens.css`. Component table: `quran-app-design-system.html#v2`.

Scope: **tokens and `src/shared/ui` components only.** No screen changes, no data changes, **no new packages** (a new
native package forces a store build). Gradients use the style prop `backgroundImage: \`linear-gradient(...)\`` exactly as
`src/features/reader/components/ReaderTopFade.tsx` does (and its test shows how to assert it). Rings use
`react-native-svg` (installed).

## 1. Tokens (`packages/design-tokens/src/colors.ts` + line 3 of `quran-app-design-system.html`)

Add to `ColorTokens` (with a one-line doc comment «Redesign v2 (ADR 0116)») and to all three themes. The HTML `<style>` on
line 3 must get the same kebab-case custom properties in `:root,[data-theme=light]`, `[data-theme=sepia]` and
`[data-theme=dark]`, or `npm run check:html -w @quran/design-tokens` fails.

| token | light | sepia | dark |
| --- | --- | --- | --- |
| `cardStroke` | `#eddfb9` | `#e3cf9f` | `#2a3a34` |
| `cardGradientEnd` | `#f5ead0` | `#f1e2c0` | `#172421` |
| `goldBright` | `#d9b565` | `#d4ae5c` | `#e6c77e` |
| `iconTileStart` | `#2e6e5b` | `#2e6e5b` | `#2c6a57` |
| `iconTileEnd` | `#163a30` | `#163a30` | `#132f28` |
| `iconTileInk` | `#fffdf8` | `#fffdf8` | `#fffdf8` |
| `heroDayTop` | `#163a30` | `#163a30` | `#163a30` |
| `heroDayMid` | `#4a7d5f` | `#4a7d5f` | `#4a7d5f` |
| `heroDayBottom` | `#1f4a3e` | `#1f4a3e` | `#1f4a3e` |
| `heroNightTop` | `#0d1b22` | `#0d1b22` | `#0d1b22` |
| `heroNightMid` | `#1d4a4a` | `#1d4a4a` | `#1d4a4a` |
| `heroNightBottom` | `#16332f` | `#16332f` | `#16332f` |
| `heroInk` | `#fffdf8` | `#fffdf8` | `#fffdf8` |
| `heroAccent` | `#f2d58e` | `#f2d58e` | `#f2d58e` |
| `playGoldStart` | `#f2d58e` | `#f2d58e` | `#f2d58e` |
| `playGoldEnd` | `#c9a961` | `#c9a961` | `#c9a961` |

## 2. Components (`apps/mobile/src/shared/ui/`, one file each, each with a colocated test)

Read `.agents/skills/apple-design/SKILL.md` first. Colours only through `useTheme()`; no raw hex. Text through `UiText`
(per-weight family, never `fontWeight`). Touch targets ≥ 44. RTL by layout direction (no `Platform.isPad`, no left/right
for content; use start/end). Export each from `src/shared/ui/index.ts`.

1. `V2Card` — props `{ variant?: 'plain' | 'gold'; children; style?; onPress?; accessibilityLabel? }`. surfaceRaised,
   1 pt `cardStroke`, radius 24, padding 16. `gold`: vertical gradient surfaceRaised → `cardGradientEnd`. Pressable when
   `onPress` (role `button`).
2. `V2IconTile` — `{ icon: IconName; size?: 44 }`. Diagonal gradient `iconTileStart → iconTileEnd`, radius 14, icon
   `iconTileInk` 22 pt.
3. `V2Tile` — `{ icon; title; subtitle; onPress; testID? }`. Row: `V2IconTile` at the start, title (15 semibold) and
   subtitle (13 regular inkMuted; HIG minimum, the frame's 10–11 pt is raised) , chevron at the end. Card look as `V2Card`,
   radius 20, min height 68. Role `button`, label «title، subtitle».
4. `V2ProgressBar` — `{ progress: number (0–1); tone?: 'gold' | 'brand'; height?: 5 }`. Track `cardStroke`, fill
   gradient `goldBright → gold` (gold) or brand; fills from the **start** edge (right in Arabic). Role `progressbar` with
   `accessibilityValue {min:0,max:100,now}`.
5. `V2Ring` — `{ progress; size; stroke; track?; fill?; children? }` (react-native-svg circle, starts at 12 o'clock,
   centre content via children). Reuse the maths of `features/home/components/DailyProgressRing.tsx` if it fits; do not
   change that file.
6. `V2PillButton` — `{ label; onPress; icon? }` brand background, onBrand label 15 semibold, chevron after the label
   (flips in RTL), min height 44, radius pill.
7. `V2SectionHeader` — `{ title; actionLabel?; onAction? }` title Amiri bold 20 at the start, gold action 15 at the end.
8. `V2GroupTitle` — `{ title; tone: 'gold' | 'green' | 'blue' | 'rose' | 'neutral' }` 6 pt dot + title 15 semibold in
   the tone's ink (`tileGoldInk` etc.; dark uses the dark tile inks). Role `header`.
9. `V2ListGroup` + `V2ListRow` — group: surfaceRaised, 1 pt `cardStroke`, radius 24, hairline dividers between rows.
   Row `{ icon; title; subtitle?; tone; onPress; trailing?; testID? }`: 40 pt icon square radius 12 in the tone's tile
   colour and ink, title 15 medium, subtitle 13 inkMuted, chevron. Min height 56, role `button`.
10. `PrayerTimelineChip` — `{ prayer: 'fajr'|'dhuhr'|'asr'|'maghrib'|'isha'; label; time; state: 'done'|'next'|'later' }`.
    36 pt chip radius 12: done = `heroAccent` fill; next = white fill, 2 pt `heroAccent` border; later = white 10% with
    white 30% border. Label 13 / time 13 semibold in `heroInk` (opacities per the frame). Icon via the existing `Icon` component (read `Icon.tsx` for how names map per platform)
    (fajr `sunrise`/`wb_twilight`, dhuhr `sun.max`/`light_mode`, asr `sun.min`/`wb_sunny`, maghrib
    `sunset`/`wb_twilight`, isha `moon.stars`/`dark_mode`); check names exist in expo-symbols and Material Symbols.
    Accessibility label «{label} {time}» plus «، القادمة» or «، انقضت» from i18n.

## 3. i18n

Add only the accessibility suffixes under `ui.prayerTimeline.next` / `ui.prayerTimeline.past` in `ar.json` and `en.json`.

## 4. Tests and gates

Each component test covers: default render, each variant, press callback, Arabic and English (RTL/LTR), role/label/state,
and no raw hex (follow `src/shared/ui/Card.test.tsx`). Run from `apps/mobile` in **PowerShell** (Git Bash gives false
failures): `npm run lint; npx tsc --noEmit; npx jest src/shared/ui`. Then from the repo root
`npm run check:html -w @quran/design-tokens` and `npx jest` in `packages/design-tokens` if it has tests.

Report: files changed, gate output (real), anything you could not do.

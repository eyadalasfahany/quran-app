# Redesign v2 · Phase B brief: section passes (one section per run)

ADR 0116 decision 11 (whole app approved in advance, 14 Dec 2026). Runs after Phase A (tokens + shared components).
The orchestrator names one **section** per run from the table below. The v2 system: `screens/frames/redesign-v2/*.html`,
the `.v2*` block at the end of `screens/screens.css`, and the `V2*` components in `apps/mobile/src/shared/ui/`.
The section's existing frames in `screens/frames/<folder>/` stay the reference for **layout and content**; styling
follows the v2 system.

| section | code (`apps/mobile/src/features/…`) | frames (`screens/frames/…`) |
| --- | --- | --- |
| reader | `reader/**` chrome only | `core/Mushaf*`, `core/AyahSheet*`, `core/ReaderSettings*`, `reading/*`, `tablet-reader/*` |
| azkar | `azkar/**`, `sibha/**`, `duas/**` | `azkar/*`, `home/Sibha*`, `duas/*` |
| hadith | `hadith/**` | `hadith/*`, `hadith-daily/*` |
| salah | `salah/**`, `prayer-guide/**` | `salah/*`, `prayer-guide/*` |
| knowledge | `seerah/**`, `names/**`, `hijri/**`, `moon/**` | `seerah/*`, `names/*`, `hijri/*`, `moon/*` |
| fiqh | `fiqh/**` (look only) | `fiqh/*` |
| rest | `settings/**`, `my-quran/**`, `khatma/**`, `search/**`, `downloads/**`, `daily-goals/**`, `reminders/**`, `library/**`, `suggestions/**`, `whats-new/**`, `app-update/**` | `khatma-account/*`, `states/*`, `loading/*`, `entry-points/*`, `admin/*`, `expanded/*` |

## What to change in the section

1. **One-off surfaces become v2 components.** Any feature component that draws its own card, row, tile, header, chip,
   pill button, progress bar or ring with local styles: replace the styling with the matching `V2*` / Phase A shared
   component (or its exact values when the shape is special). Cards radius 24 with the `line` border; list groups with
   tone dots (`V2GroupTitle`: worship gold, Quran green, knowledge blue, calendar rose, app neutral, the same tones the
   Menu uses for that feature); progress = `V2ProgressBar` / `V2Ring`.
2. **Screen titles** Amiri bold (through `ScreenHeader`); section titles `V2SectionHeader` / `V2GroupTitle`.
3. **Hero screens** (a screen whose frame has a coloured top card: Salah's next prayer, Sibha's counter, Hijri month
   header, Moon phase, Hadith daily, Seerah map header): use the hero palette (`heroDay*` / `heroNight*` gradient by
   prayer phase for Salah; `iconTileStart → iconTileEnd` brand gradient for the others), `heroInk` text and `heroAccent`
   for the key number, as Home's hero does (`src/features/home/components/HomeHero.tsx`).
4. **Icon squares** in lists and tiles: `V2IconTile` (brand gradient) for primary entries, tone squares
   (`v2ToneColors`) in grouped lists.
5. **Sheets and dialogs**: radius 28 top, grabber, `SheetHeader` (Amiri), pill actions.

## Never change

Quran text and its renderers (`QuranText`, mushaf page drawing, `NowPlayingAyah` text, ayah markers, cartouches,
rosettes, the Madinah SVG mushaf), hadith/tafsir/dhikr/dua/seerah text, fiqh answer and quote rules, data, queries,
stores, schema, routes, notification scheduling, behaviour, testIDs, spoken labels. No new package. No raw hex/rgba in
components. Never branch on device model (`useWindowClass()` only). iOS and Android code paths both get the change
(platform files `*.ios.tsx` / `*.android.tsx` included): the developer tests iOS on a device.

## Gates

Each touched component keeps its colocated test, updated for the new look (render, variants, RTL/LTR, roles).
From `apps/mobile` in **PowerShell**: `npm run lint; npx tsc --noEmit; npx jest src/features/<section folders>`; then
the full `npx jest` once. Report files, real output, any place the old frame's layout conflicts with the v2 style.

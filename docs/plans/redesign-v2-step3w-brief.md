# Redesign v2 · Widgets brief (iOS and Android)

ADR 0116 decision 7. Frames (approved 14 Dec 2026): `screens/frames/redesign-v2/WidgetsV2.html` and
`WidgetsV2Dark.html` (small Misbaha, small next prayer, medium next prayer with five chips, medium progress, medium
continue reading, medium azkar). Ships in the **next store build** (widgets are native; OTA never reaches them). No new
package, no change to what the snapshot contains (`Snapshot.swift`, `src/features/widgets/snapshot/**`), no Quran or
dhikr text in any widget (as today). Lock-screen widgets stay in the system style: do not touch them.

## Shared

- `packages/design-tokens/scripts/gen-swift.mjs`: add the v2 tokens the widgets need to the generated palette:
  `cardStroke`, `cardGradientEnd`, `goldBright`, `iconTileStart`, `iconTileEnd`, `heroDayTop`, `heroDayMid`,
  `heroDayBottom`, `heroNightTop`, `heroNightMid`, `heroNightBottom`, `heroInk`, `heroAccent`, `tileGold`, `tileGoldInk`.
  Regenerate `apps/mobile/targets/_shared/Tokens.swift` with the package's script (find it in
  `packages/design-tokens/package.json`; never hand-edit the generated file) and add the same keys to `TaybahPalette`
  (`WidgetHelpers.swift`) and to `WidgetPalette` / `paletteFor` in `src/features/widgets/android/theme.ts`.

## Each widget (iOS `targets/widget/_shared/WidgetViews.swift`, Android `src/features/widgets/android/*Widget.tsx`)

Corner radius 24 (was 22), padding 14. Every piece of content appears **once** (no band repeating a title).
- **Misbaha (small):** gold card (`surfaceRaised → cardGradientEnd` vertical gradient, 1 pt `cardStroke`); title
  «المسبحة» 12 muted at the top start; a 104 pt ring (track `tileGold`, fill `gold` light / `goldBright` dark, 8 pt) with
  the count (Amiri bold) and «من target» inside; a 40 pt brand circle with «+» at the bottom start (keep the tap intent
  `MisbahaTapIntent` and its Android click action).
- **Next prayer (small):** day sky gradient (`heroDayTop → heroDayMid → heroDayBottom`; night colours from Maghrib to
  Fajr, the same rule as Home's hero), `mosque` art at 55% bottom end (iOS: an asset in `Assets.xcassets` exported from
  `design-assets/home-v2/mosque.svg` as a PDF/SVG vector, preserved vector; Android: the library's SVG support), caption
  «الصلاة القادمة» `heroAccent`, prayer name Amiri 30 `heroInk`, time 12, and a glass foot «متبقي · time left».
- **Next prayer (medium):** the same sky, header (name + time + time left), and five prayer chips in Fajr…Isha order
  with done / next / later states (as `PrayerTimelineChip`; reuse `prayer-dots` data on Android and `PrayerTimeline.swift`
  on iOS).
- **Progress (medium):** plain card; 96 pt ring (track `tileGold`, fill `brand`, 9 pt) with the percent; title «تقدّم اليوم»
  Amiri 18 and up to three rows with a 16 pt check (filled brand when done).
- **Continue reading (medium):** gold card; eyebrow «تابع القراءة» `gold`, surah Amiri 26, «الآية · صفحة» 12 muted, a
  `goldBright → gold` progress bar if the snapshot already carries a fraction; the tilted page shape on the end side with
  no text in it.
- **Azkar (medium):** plain card; title «الأذكار» Amiri 17 and three scene tiles (morning light gold, evening night,
  after-prayer green, as the frame) each with its name; the percent chip only where the snapshot already has progress.

## Checks

- Android: `npx jest src/features/widgets` (PowerShell) and the existing widget preview screen, if any, on the emulator;
  screenshot each widget in light and dark and compare with the frames.
- iOS: Swift cannot be compiled on this Windows machine. Keep the Swift change small and mirror the existing view code's
  style; the developer builds it on the Mac (`npx expo prebuild` + Xcode, or the next EAS build) and checks it in the
  widget gallery against the frames. Report every line you could not verify.
- `npm run lint; npx tsc --noEmit` and `npm run check:html -w @quran/design-tokens` (0 mismatches).

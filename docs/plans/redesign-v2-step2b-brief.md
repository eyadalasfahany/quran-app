# Redesign v2 · Step 2b brief: Home

ADR 0116. Frames (approved 14 Dec 2026): `screens/frames/redesign-v2/HomeV2.html` (Asr, light), `HomeV2Isha`,
`HomeV2Fajr`, `HomeV2Dark`, `HomeV2IshaDark`. Styles: the `.v2*` block at the end of `screens/screens.css` (sizes,
radii, colours: read it). Depends on step 1 (`V2*` components, v2 tokens). Render a frame to compare:
`py -3 packages/design-tokens/scripts/frame-shot.py HomeV2 out.png`.

**Data rule:** no data, query, store or schema change. Every block keeps its current hook and its current show/hide
condition (Azkar, Hadith, Duas availability, wird, stale banner, discover card, Hijri pill). Only the look changes.
**Not in this step:** «آية اليوم» (the ayah card at the end of the frame): choosing an ayah per day needs the
developer's approval of the selection rule. Leave it out entirely.

## 1. Art (no new package)

New `src/features/home/art/home-v2-art.ts`: one exported string constant per SVG used below, the file's bytes copied
unchanged from `design-assets/home-v2/` (write a throwaway script to generate it; do not hand-edit the paths; add a
header comment naming the source folder). Files: `sky-asr`, `sky-night`, `mosque`, `mosque-door`, `mosque-lit`,
`moon-hero`, `adhkar-scene-morning`, `adhkar-scene-evening`, `adhkar-scene-after`, `adhkar-moon`, `tile-ornament`,
`page-ornament`, `reciter-cover`. Render with `SvgXml` from `react-native-svg`, like
`src/features/seerah/components/SeerahBackdrop.tsx`, always `aria`-hidden (`accessibilityElementsHidden`,
`importantForAccessibility="no-hide-descendants"`). Icons inside cards use the existing `Icon` component, not art.

## 2. Hero (new components in `src/features/home/components/`, each with a test)

- `HomeHero` — props `{ greeting; placeLine?; onSearch; children }`. Full-bleed (ignores the page gutter), top padding =
  safe-area top + 14, horizontal 20, bottom 150; vertical gradient by phase: `day` = `heroDayTop → heroDayMid →
  heroDayBottom`, `night` = `heroNightTop → heroNightMid → heroNightBottom` (stops as `.v2-hero.asr/.night`), and a
  140 pt bottom fade into `surfacePage`. Greeting Amiri bold 30 `heroInk`; place line 13 `heroInk` 70%. Search is a 44
  pt glass circle (white 14% fill, white 30% border) with the existing search icon; it keeps `testID="home-search"`.
  Phase: `night` from Maghrib until Fajr, else `day` (from `useTodayTimes`).
- `HomeHeroNextPrayer` — the row under the greeting: 44 pt glass square with the prayer's icon in `heroAccent`, caption
  «الصلاة القادمة · time» 13, prayer name Amiri bold 26, and at the end «متبقي» 13 + countdown `hh:mm:ss` 20 semibold
  `heroAccent` (tabular digits, locale digits). Pressable, opens Salah (same handler as today's card), role `button`,
  label as today's `NextPrayerCard` label. Own 1 s tick via `useNow(1000)` so only this row re-renders. No location:
  show today's «noLocation» text and the same press.
- `HomeSunPath` — 138 pt tall, decorative (hidden from a11y): the sky art (`sky-asr` by day, `sky-night` at night),
  `mosque` (+ `mosque-door` by day, `mosque-lit` at night), and on the arc a dot whose position is the fraction of the
  time between sunrise and Maghrib by day (Maghrib → next Fajr at night, moon art instead of the dot). Labels «الشروق
  time» and «المغرب time» at the arc ends (13 pt, not 10). Positions: follow the frame; compute the arc point with simple
  trigonometry in a pure helper `sun-path.ts` with its own unit test.
- `HomePrayerTimeline` — glass panel (white 10% fill, white 50% border, radius 22) with 5 `PrayerTimelineChip`s (step 1)
  in Fajr…Isha order, a 2 pt track and a `goldBright` elapsed segment growing from the start edge to the current
  prayer. State per prayer: `done` before now, `next` for the next one, `later` after. Role `list`, label
  «مواقيت الصلاة اليوم». Hidden when there is no location.

## 3. Body (restyle existing components in place; keep their props and tests, update tests for the new look)

The body overlaps the hero by 130 pt (negative top margin), gap 12, gutter 20.

- `ContinueReadingCard` → `V2Card variant="gold"`: eyebrow «تابع القراءة» 13 `gold`, surah Amiri bold 26, «الآية · صفحة»
  13 muted, then `V2PillButton` «متابعة القراءة». The mini page illustration on the end side uses `page-ornament` and the
  surah name only (no Quran text in it: the frame's tiny text is decorative and is dropped). Khatma bar: only if the card
  already receives khatma progress today; otherwise leave it out (no new data).
- `DailyProgressCard` → `V2Card`: header Amiri 20 + «تعديل» link, `V2Ring` (72, stroke 8, `goldBright→gold`) with the
  percent, rows with an 18 pt gold-outlined check circle. Keep the empty state and the continue-Azkar row behaviour
  (today's `ContinueAzkarHomeCard` content moves inside this card under a hairline, as in the frame, only when it shows
  today).
- `HomeTileRow`/`HomeTile` → a 2-column grid of `V2Tile` (gap 10) with `tile-ornament` art at the end corner. Tiles:
  the same list and conditions as today (the frame's six are an example); subtitles from new i18n keys below.
- `SelectedAzkarSection` → `V2SectionHeader` «أذكار مختارة» + «عرض الكل», then a horizontal rail (gap 12) of scene cards
  160 × 200 radius 24: morning (`adhkar-scene-morning`, light gold gradient, ink text), evening (`adhkar-scene-evening`
  + `adhkar-moon`, night gradient, light text), after-prayer (`adhkar-scene-after`, green gradient). Pick the scene from
  the item's category the way the section already identifies morning/evening/after-prayer; any other category uses the
  after-prayer scene. Progress ring 40 pt top corner when the item has progress; «ابدأ» chip otherwise.
- `RecentListensSection`/`RecentListenRow` → header «آخر ما استمعت إليه», each row a `V2Card` radius 22: 64 pt
  `reciter-cover` art with the reciter letter, name 15 semibold, surah 13 muted, play button 46 pt `brand` circle (keep
  the existing play/pause/starting logic and labels).
- `StaleContentBanner`, `HomeDatePill`, `DiscoverHomeCard`, `HomeWirdCard`, `RecentAzkarSection`: keep, unchanged, in
  their current order inside the body (the Hijri date moves into the hero's place line instead of its pill when the
  calendar is available: `placeLine` = city name (from `usePrayerLocation().cityName` in the UI language, if any) and
  the Hijri date joined with « · »; then remove the `HomeDatePill` from Home but keep the component).
- Delete `HomeNextPrayer` usage from Home (the hero replaces it); keep the component files (the widget preview and tests
  may use them: grep first, delete only if unused, with their tests).

## 4. i18n (ar + en)

`home.hero.nextPrayer` «الصلاة القادمة» / "Next prayer"; `home.hero.remaining` «متبقي» / "Left";
`home.hero.timeline` «مواقيت الصلاة اليوم» / "Today's prayer times"; `home.hero.sunrise` «الشروق» / "Sunrise";
`home.tiles.sub.surahs` «١١٤ سورة» / "114 surahs" (use i18n number formatting, not a literal); `home.tiles.sub.hadith`
«الكتب الستة وغيرها» / "Collections"; `home.tiles.sub.azkar` «أذكار اليوم» / "Today's azkar"; `home.tiles.sub.duas`
«أدعية مأثورة» / "Duas"; `home.tiles.sub.misbaha` «عدّاد التسبيح» / "Tasbih counter"; `home.tiles.sub.saved`
«العلامات والمحفوظات» / "Bookmarks and saved"; `home.tiles.sub.reciters` «القرّاء والتلاوات» / "Reciters";
`home.continue.button` «متابعة القراءة» / "Continue reading"; `home.azkarRail.start` «ابدأ» / "Start".
Reuse existing keys where one already says the same thing (grep `home.` first).

## 5. Responsiveness

Gutter from `theme.size.gutterHome` (v2 20 at compact); the body caps at the content column (`ContentColumn`) on
medium/expanded so cards don't stretch; the hero stays full-bleed. The tile grid stays 2 columns at compact, 3 at
medium/expanded (`useWindowClass()`; never a device check). Landscape phone (rail): same as medium.

## 6. Tests and gates

Each new component: render, day/night, RTL/LTR, a11y role/label, press. Pure helpers (`sun-path.ts`, timeline state)
get unit tests with fixed dates. `HomeScreen.test.tsx`: update for the hero; every show/hide condition still covered.
From `apps/mobile` in **PowerShell**: `npm run lint; npx tsc --noEmit; npx jest src/features/home src/shared/ui`.
Report files, real gate output, deviations.

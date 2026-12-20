# Worship guides — step 3 brief: separate screens, no parent tab row (ADR 0121, revised)

Work only in `C:/tbw` (branch `feat/worship-guides`). Do not commit. Do not touch `design/` or `screens/`.
Never run a shell command that waits on stdin (bare `cat`). Write no Quran, dua, hadith or ruling text.

Developer, 17 Dec 2026: no parent tab row. Each guide is its own screen with its own Menu row: «كيفية الصلاة»
(exactly as on `main`), «كيفية الحج», «كيفية العمرة», «كيفية الصيام». Frames: `screens/frames/prayer-guide/
WorshipGuideHajj.html`, `WorshipGuideUmrah.html`, `WorshipGuideSiyam.html` (no tab row), and the Menu rows in
`screens/frames/redesign-v2/MenuV3.html`.

## 1. Put the prayer guide back as it was on `main`

- `git checkout origin/main -- apps/mobile/src/features/prayer-guide/screens/PrayerGuideScreen.tsx apps/mobile/src/features/prayer-guide/screens/PrayerGuideScreen.test.tsx apps/mobile/app/prayer-guide/index.tsx`
  (restores the screen, its test and the route).
- Delete `apps/mobile/src/features/prayer-guide/screens/PrayerGuidePanel.tsx` and `PrayerGuidePanel.test.tsx`.
- Keep `PrayerGuideTopBar`'s optional `title` prop and `PrayerGuideStepStrip`'s optional `label` prop (and their
  tests); both are used by the new screens.
- `apps/mobile/app/_layout.tsx`: replace the `worship-guide/index` line with
  `<Stack.Screen name="worship-guide/[guide]" options={pushOptions} />`.

## 2. One screen per guide

- Delete `apps/mobile/app/worship-guide/index.tsx`, `src/features/worship-guide/components/WorshipGuideTabBar.tsx`
  (+ test) and `src/features/worship-guide/data/tabs.ts` (+ test).
- `src/features/worship-guide/data/guides.ts` (+ test): `export const WORSHIP_GUIDES = ['hajj', 'umrah', 'siyam'] as
  const;` and `parseWorshipGuide(value: string | string[] | undefined): GuideTab | null` (first array element; null
  when not one of the three). Use the existing `GuideTab` type from `steps.ts` (keep its name).
- `apps/mobile/app/worship-guide/[guide].tsx`: `const { guide } = useLocalSearchParams<{ guide?: string }>();` →
  `parseWorshipGuide(guide)`; null → `<Redirect href="/(tabs)/menu" />` (check the real Menu tab href in
  `core/navigation/go-back.ts` `MENU_TAB` and use that), else `<WorshipGuideScreen guide={…} />`.
- `WorshipStepPanel`: remove the `tabBar` prop and the `View` that held it (the step strip now sits right under the top
  bar, `marginTop: theme.space[2]` on the strip's wrapper if needed to match the old prayer guide's spacing under its
  top bar). Top bar title `t(\`worshipGuide.titles.${tab}\`)`. Strip label
  `t('prayerGuide.stepsLabel', { part: t(\`worshipGuide.names.${tab}\`) })` (e.g. «خطوات الحج»).
- `WorshipGuideScreen`: props `{ guide: GuideTab }`; state `index` (0); `<Screen testID={\`screen-worship-guide-${guide}\`}>`,
  `ContentColumn gutter={0}`, `View flex 1 paddingTop space[2]`, then `WorshipStepPanel` with `onClose={() =>
  goBackOr(MENU_TAB)}`. Rewrite its test (title per guide, starts at step 1, close).
- Update `WorshipStepPanel.test.tsx` for the removed `tabBar` and the new title and strip label.

## 3. Menu

`src/features/menu/menu-icons.ts`: add `hajjGuide: { ios: 'building.columns', android: 'mosque' }`,
`umrahGuide: { ios: 'arrow.triangle.2.circlepath', android: 'autorenew' }`, `siyamGuide: { ios: 'moon.stars',
android: 'nightlight' }` (check the Android names exist in the icon set the other entries use; pick the closest
existing name if not, and say which).

`MenuScreen.tsx` (العبادة section): the prayer-guide row goes back to `main` exactly (`router.push('/prayer-guide')`,
`menu.prayerGuide.*`). Right after it, three `V2ListRow`s, tone `gold`, pushing `/worship-guide/hajj`, `/umrah`,
`/siyam`, testIDs `menu-card-hajj-guide`, `menu-card-umrah-guide`, `menu-card-siyam-guide`, title/subtitle
`menu.hajjGuide.*`, `menu.umrahGuide.*`, `menu.siyamGuide.*`. Update `MenuScreen.test.tsx`: restore the main
expectations for the prayer-guide row, extend the order assertion
(`…'menu-card-prayer-guide', 'menu-card-hajj-guide', 'menu-card-umrah-guide', 'menu-card-siyam-guide', 'menu-card-azkar-favorites'…`)
and add one press test per new row.

## 4. i18n (`ar.json`, `en.json`)

- Restore `menu.prayerGuide` exactly as on `main` (`git show origin/main:apps/mobile/src/core/i18n/locales/ar.json`).
- Remove `menu.worshipGuide`, `worshipGuide.title`, `worshipGuide.tabs`.
- Add in `menu`:
  - `"hajjGuide": { "title": "كيفية الحج", "subtitle": "مناسك الحج خطوة بخطوة" }` / `{ "title": "How to perform Hajj", "subtitle": "The rites of Hajj, step by step" }`
  - `"umrahGuide": { "title": "كيفية العمرة", "subtitle": "مناسك العمرة خطوة بخطوة" }` / `{ "title": "How to perform Umrah", "subtitle": "The rites of Umrah, step by step" }`
  - `"siyamGuide": { "title": "كيفية الصيام", "subtitle": "الصيام خطوة بخطوة" }` / `{ "title": "How to fast", "subtitle": "Fasting, step by step" }`
- Add in `worshipGuide`:
  - `"titles": { "hajj": "كيفية الحج", "umrah": "كيفية العمرة", "siyam": "كيفية الصيام" }` / `{ "hajj": "How to perform Hajj", "umrah": "How to perform Umrah", "siyam": "How to fast" }`
  - `"names": { "hajj": "الحج", "umrah": "العمرة", "siyam": "الصيام" }` / `{ "hajj": "Hajj", "umrah": "Umrah", "siyam": "Fasting" }`
- Grep for any other use of removed keys before removing them.

## Gates (from `apps/mobile`)

`git diff origin/main -- src/features/prayer-guide/screens apps/mobile/app/prayer-guide` must be empty (run from
repo root). Then `npm run lint && npx tsc --noEmit && npm test`. Report files changed, commands and real output.

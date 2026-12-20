# Worship guides — step 1 brief: route, tab bar, Salah tab (ADR 0121)

> **Superseded (17 Dec 2026):** built, then replaced by the step 3 brief (developer chose separate screens, no tab row).

Work only in `C:/tbw` (branch `feat/worship-guides`). Do not commit. Do not touch `design/` or `screens/`.
Frame: `screens/frames/prayer-guide/WorshipGuideTabs.html` (read it). Salah content must not change.

## Goal

`/worship-guide?tab=salah|hajj|umrah|siyam` shows the top bar «دليل العبادات», a four-tab row (صلاة · حج · عمرة · صيام),
and the selected tab's panel. In this step only the صلاة panel exists; حج, عمرة and صيام render a placeholder panel
(`WorshipGuideComingPanel`, see below) that step 2 replaces. `/prayer-guide` redirects to `/worship-guide?tab=salah`.

## Files

1. `apps/mobile/src/features/worship-guide/data/tabs.ts` (+ `tabs.test.ts`)
   - `export const WORSHIP_TABS = ['salah', 'hajj', 'umrah', 'siyam'] as const;`
   - `export type WorshipTab = (typeof WORSHIP_TABS)[number];`
   - `export function parseWorshipTab(value: string | string[] | undefined): WorshipTab` → the value if it is one of
     the tabs (first element for arrays), else `'salah'`. Test: each tab, unknown, undefined, array.

2. `apps/mobile/src/features/worship-guide/components/WorshipGuideTabBar.tsx` (+ test)
   - Props `{ value: WorshipTab; onChange: (tab: WorshipTab) => void; testID?: string }` (default testID
     `worship-guide-tabs`).
   - A row with `accessibilityRole="tablist"`, `accessibilityLabel={t('worshipGuide.tabs.label')}`; four `Pressable`s,
     `accessibilityRole="tab"`, `accessibilityState={{ selected }}`, label `t('worshipGuide.tabs.<tab>')`,
     testID `${testID}-<tab>`, minHeight 40 (track padding 4 so touch area ≥ 44).
   - Look (frame): track `theme.colors` glass fill (use what `FloatingTabBar` uses for its glass track, and a
     `hairline`/stroke border), radius pill, padding 4, gap 4. Selected tab: `brandSurface` fill, on-brand text,
     weight 600; others transparent, muted text, weight 500. Font size 15 (`UiText` variant that matches 15, e.g.
     `subhead`). Haptic `selectionAsync` on change like `SegmentedControl`; pressing the selected tab does nothing.
   - Order follows layout direction (start edge first): no manual reversing.
   - Tests: renders four tabs with labels; selected state; onChange called with key; not called for the selected
     tab; tablist role and label; renders under RTL and LTR (see other components' tests for the RTL helper).

3. `apps/mobile/src/features/prayer-guide/components/PrayerGuideTopBar.tsx`: add an optional `title?: string` prop
   (default `t('prayerGuide.title')`). Update its test with one case for `title`.

4. `apps/mobile/src/features/prayer-guide/screens/PrayerGuidePanel.tsx` (+ test): move the body of
   `PrayerGuideScreen` here **without changing behaviour**. Props:
   `{ position: GuidePosition; onPositionChange: (p: GuidePosition) => void; onClose: () => void; tabBar: ReactNode }`.
   It renders exactly what the screen renders inside `ContentColumn` today, with two changes: the top bar gets
   `title={t('worshipGuide.title')}`, and `tabBar` renders between the top bar and the الوضوء/الصلاة/أحكام
   `SegmentedControl` (inside the same padded `View`, above the control, same gap). State (`position`) is lifted to
   the props; the `prefetchGuideImages` and scroll-to-top effects stay in the panel.
   Move `PrayerGuideScreen.test.tsx` to `PrayerGuidePanel.test.tsx`, render the panel through a tiny stateful harness
   in the test, keep every existing case passing, and add a case that `tabBar` is rendered.
   Delete `PrayerGuideScreen.tsx` (and its test) once nothing imports it.

5. `apps/mobile/src/features/worship-guide/components/WorshipGuideComingPanel.tsx` (+ test): temporary for step 2.
   Renders `PrayerGuideTopBar` (`title=t('worshipGuide.title')`, `showProgress={false}`, `onClose`) and `tabBar` under
   it, nothing else. Props `{ onClose: () => void; tabBar: ReactNode }`.

6. `apps/mobile/src/features/worship-guide/screens/WorshipGuideScreen.tsx` (+ test)
   - Props `{ initialTab: WorshipTab }`. State: `tab`, and `salahPosition: GuidePosition` (initial `{ part: 'wudu',
     index: 0 }`) kept while the screen is open (switching tabs and back returns to the same step).
   - `<Screen testID="screen-worship-guide"><ContentColumn gutter={0}><View style={{ flex: 1, paddingTop:
     theme.space[2] }}>` then `PrayerGuidePanel` for salah, else `WorshipGuideComingPanel`. Both get
     `tabBar={<WorshipGuideTabBar value={tab} onChange={setTab} />}` and `onClose={() => goBackOr(MENU_TAB)}`.
     (Copy the `Screen`/`ContentColumn`/`View` wrapper from the old screen; remove it from the panel.)
   - Tests: opens on `initialTab`; tab switch shows the other panel; salah keeps its step after switching away and
     back; close calls `goBackOr`.

7. Routes
   - `apps/mobile/app/worship-guide/index.tsx`: `const { tab } = useLocalSearchParams<{ tab?: string }>();` →
     `<WorshipGuideScreen initialTab={parseWorshipTab(tab)} />`.
   - `apps/mobile/app/prayer-guide/index.tsx`: `<Redirect href="/worship-guide?tab=salah" />` (expo-router).
   - `apps/mobile/app/_layout.tsx`: add `<Stack.Screen name="worship-guide/index" options={pushOptions} />` next to
     the prayer-guide one (keep that one).

8. Menu: `src/features/menu/screens/MenuScreen.tsx` row pushes `'/worship-guide'`, title/subtitle
   `t('menu.worshipGuide.title')` / `t('menu.worshipGuide.subtitle')`; keep testID `menu-card-prayer-guide`. Update
   `MenuScreen.test.tsx` expectation to `/worship-guide`. Leave `whats-new/destination.ts` on `/prayer-guide`
   (redirect handles it).

## i18n (`src/core/i18n/locales/ar.json` and `en.json`, top level, next to `prayerGuide`)

```json
"worshipGuide": {
  "title": "دليل العبادات" / "Worship guide",
  "tabs": {
    "label": "العبادة" / "Worship",
    "salah": "صلاة" / "Prayer",
    "hajj": "حج" / "Hajj",
    "umrah": "عمرة" / "Umrah",
    "siyam": "صيام" / "Fasting"
  }
}
```
and in `menu`: `"worshipGuide": { "title": "دليل العبادات", "subtitle": "الصلاة والحج والعمرة والصيام" }` /
`{ "title": "Worship guide", "subtitle": "Prayer, Hajj, Umrah and fasting" }`. Keep `menu.prayerGuide` (other code
may use it; grep first, remove only if unused). No hard-coded strings.

## Gates (from `apps/mobile`)

`npm run lint && npx tsc --noEmit && npx jest src/features/worship-guide src/features/prayer-guide src/features/menu`
then the full `npm test`. Report files changed, the commands and their real output.

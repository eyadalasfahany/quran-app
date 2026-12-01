# Step 16 A — Mushaf immersive: tap toggles the controls, long-press opens the ayah (ADR 0104)

Scope: mobile only. No spread pages or paging yet (that is step 16 B). Frames: `screens/frames/core/MushafImmersive.html` (controls hidden), `MushafImmersiveControls.html` (controls shown). Read ADR 0104 first.

## Behaviour

- Mushaf mode opens with the controls **hidden**: no toolbar, no mini player, status bar hidden, Android navigation bar hidden.
- A tap on the page (an ayah or not) toggles the controls. A hand scroll hides them.
- A long-press on an ayah opens its sheet (unchanged: `onOpenAyahActions`).
- With VoiceOver or TalkBack on, the controls are always shown and an activate on an ayah still opens its sheet (unchanged accessibility layer).
- The page never moves when the controls show or hide: the list's insets are constant in Mushaf mode.
- Reading and Focus are unchanged. Leaving Mushaf and coming back starts hidden again. Not saved.

## Files

### 1. `src/features/reader/useMushafControls.ts` (new; replaces `useMushafFullscreen.ts`)

```ts
export function useMushafControls(mode: ReaderMode): { hidden: boolean; toggle: () => void; hide: () => void };
```
- State `shown` starts `false`. When `mode` changes, reset `shown` to `false` during render (the same `activeMode` pattern as the old hook).
- `useScreenReaderEnabled()` (from `@/shared/useScreenReaderEnabled`): when true, `hidden` is false.
- `hidden = mode === 'mushaf' && !shown && !screenReader`.
- Effect: while `hidden`, `setAndroidNavigationBarHidden(true)`; cleanup sets it `false` (copy from the old hook). No BackHandler: Android back leaves the reader as normal (ADR 0104 item 6).
- Delete `useMushafFullscreen.ts` and `useMushafFullscreen.test.tsx`. Write `useMushafControls.test.tsx`: starts hidden in mushaf; not hidden in reading/focus; toggle shows then hides; hide hides; mode change resets to hidden; screen reader on → never hidden; nav bar hidden/shown calls (mock `./android-navigation-bar` as the old test did).

### 2. `src/features/reader/components/MushafSvgPage.tsx`

- New optional prop `onTapPage?: () => void`.
- The visual `Pressable` (`testID …-press`): `onPress` → if `onTapPage` is given, call `onTapPage()` for any tap (hit or not); otherwise the old behaviour. `onLongPress` unchanged.
- The screen-reader regions (`…-ayah-${key}`) are unchanged.
- Tests in `MushafSvgPage.test.tsx`: with `onTapPage`, a press on an ayah calls `onTapPage` and not `onSelectVerseKey`; a press off any region calls `onTapPage`; a long-press calls `onOpenAyahActions`; the screen-reader region press still calls `onSelectVerseKey`. Without `onTapPage`, the old behaviour stays (keep existing tests).

### 3. `src/features/reader/MushafSvgList.tsx`

- Add `onTapPage?: () => void` to `MushafSvgListProps`, pass it to `MushafSvgPage`, and add it to `renderPage`'s dependency array. (`MushafSvgContainer` spreads props through; check it compiles.)

### 4. Tanzil fallback: `HafsMushafList.tsx` → its page component → `components/HafsMushafPage.tsx`

- Thread `onTapPage?: () => void` the same way the list passes `onSelectVerseKey` today (follow the chain through whatever component sits between).
- In `HafsMushafPage`, read `useScreenReaderEnabled()`. For the ayah `Text` `onPress` and the `AyahEndMark` `onPress`: when `onTapPage` is given and the screen reader is off, call `onTapPage()`; otherwise the old handlers. `onLongPress` unchanged.
- Tests in `HafsMushafPage.test.tsx` mirroring item 2 (mock `@/shared/useScreenReaderEnabled` for the screen-reader case).

### 5. `src/features/reader/components/ReaderToolbar.tsx`

- Remove the full screen button: `ENTER_FULLSCREEN`, the `onEnterFullscreen` prop, `fullscreenButton`, and its comment. Remove the tests that use `reader-fullscreen` / `onEnterFullscreen` from `ReaderToolbar.test.tsx`; keep the rest passing.

### 6. Delete `components/MushafFullscreenExit.tsx` and `components/MushafFullscreenExit.test.tsx`.

### 7. `src/features/reader/screens/ReaderScreen.tsx`

- Replace `useMushafFullscreen(mode)` with `const controls = useMushafControls(mode);` and update the comment to cite ADR 0104.
- Delete `enterFullscreen` and the `MushafFullscreenExit` import and usage.
- `toolbar` prop: if `controls.hidden` → `<StatusBar hidden />` (from `expo-status-bar`); else if `focus` → `FocusChrome` as now; else `ReaderToolbar` as now without `onEnterFullscreen`.
- `miniPlayer`: `showMiniBar && !controls.hidden ? <MiniPlayer variant="reader" /> : undefined`.
- `mushafShared`:
  - `topInset: insets.top` (constant: the page starts under the safe area, the toolbar floats over it when shown).
  - `contentBottomInset: insets.bottom` (constant).
  - `onTapPage: controls.toggle`.
  - `onUserScrollStart`: also call `controls.hide()`.
- Everything else (resume pill, khatma pill, tour tips, side panel) unchanged.

### 8. Copy (`src/core/i18n/locales/ar.json`, `en.json`)

- Remove `reader.toolbar.enterFullscreen` and `reader.toolbar.exitFullscreen` (check nothing else uses them: `grep -rn "Fullscreen" src app`).
- `discover.tour.readerMushaf`:
  - ar: «عرض المصحف: الصفحات كما في المصحف المطبوع. اسحب لتقليبها، واضغط لإظهار الأدوات، واضغط مطولًا على آية لخياراتها.»
  - en: "Mushaf view: the pages as in the printed Mushaf. Swipe to turn them, tap to show the controls, and touch and hold an ayah for its options."
- `discover.tour.tafsir`:
  - ar: «اضغط على أي آية (أو اضغط عليها مطولًا في المصحف)، ثم اختر «التفسير» لتقرأ تفسيرها.»
  - en: "Tap any ayah (touch and hold it in the Mushaf), then choose Tafsir to read its tafsir."
- If a test snapshots these strings, update it.

## Gates (run from `apps/mobile`; never two jest runs at once)

```bash
pkill -f jest; npm run lint && npx tsc --noEmit
npx jest src/features/reader src/features/discover --maxWorkers=2
```
Report the exact pass/fail counts. Do not run the full suite, do not commit, do not touch the simulator.

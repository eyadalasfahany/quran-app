# Step C — screen, route and the ayah sheet's choice (ayah share as image)

Repo: `C:/tbs` (git worktree, branch `feat/ayah-share-image`). Work only inside `C:/tbs/apps/mobile`. Do not commit, switch branches or install packages. Steps A and B are done: read `src/features/reader/share/**` first. Frames: `C:/tbs/screens/frames/core/AyahShareImage.html`, `AyahShareImageLimit.html`, `AyahShareChoice.html`. ADR `docs/adr/0120-ayah-share-as-image.md`.

Rules: screens only compose components (no one-off styled UI in a screen beyond layout Views with gaps). Every string from `t()`. Quran text is never altered.

## 1. `src/features/reader/share/screens/AyahShareScreen.tsx`

`export function AyahShareScreen({ verseKey, testID = 'ayah-share' }: { verseKey: string; testID?: string })`

Data (synchronous, as other reader code does; see `AyahPanelContent.tsx` for how it gets `executor` and handles `null`):
- `executor = openContentDb().executor` (`@/core/db/content/open`); `verse = getVerseByKey(executor, verseKey)`; `chapter = getChapter(executor, verse.chapterId)`; `surahVerses = getVersesBySurah(executor, verse.chapterId)` (memoised on chapter id). If anything is missing, render `null` inside the sheet frame (no crash).
- `locale = useLocale()` (`@/core/i18n/useLocale`), `surahName = chapterDisplayName(chapter, locale)`.

State: `range` (`initialRange(verse.verseNumber)`), `fitMaxEnd: number | null` (null), `background` (`readShareBackground()`), `mark` (`readShareMark()`), `busy` (false), `failed` (false).

Derived:
- `selected = surahVerses.filter(v => v.verseNumber >= range.start && v.verseNumber <= range.end)`; `text = ayahImageText(selected)`.
- `caption = shareCaption(t, surahName, range, locale)`; `markText = mark ? t('reader.share.mark') : null`; `captionDirection = locale === 'ar' ? 'rtl' : 'ltr'`; `palette = shareCardPalettes[background]`.
- Capture width `captureWidth = IMAGE_WIDTH / PixelRatio.get()` (points, so the PNG is 1080 px wide).
- `fit = useAyahImageFit(\`${text}|${markText ?? ''}\`, captureWidth)`.
- When `fit.overflow` and `range.end > range.start`: set `fitMaxEnd = range.end - 1` and `range.end - 1` (do it in render with a guard, like the `synced` pattern, or in the step handler — no effect loops). A single ayah that overflows is shared at the smallest size.
- `aspect = (fit.heightPx ?? MIN_IMAGE_HEIGHT) / IMAGE_WIDTH`.
- `limit = endLimit(range, chapter.versesCount, fitMaxEnd)`; note message: `failed ? t('reader.share.failed') : limit === 'count' ? t('reader.share.limitCount') : limit === 'fit' ? t('reader.share.limitFit') : null`.

Handlers:
- `onStep('start', d)`: `setRange(stepStart(range, d, versesCount))`, `setFitMaxEnd(null)`, `setFailed(false)`.
- `onStep('end', d)`: `setRange(stepEnd(range, d, versesCount, fitMaxEnd))`, `setFailed(false)`.
- background / mark: set state and `saveShareBackground` / `saveShareMark`.
- `onShare`: if `busy || fit.measuring` return; `setBusy(true)`; try `uri = await captureAyahImage(captureRef, shareFileName(chapter.id, range.start, range.end))`, then `await shareAyahImage(uri, t('reader.share.imageTitle'))`; catch → `setFailed(true)` and `AccessibilityInfo.announceForAccessibility(t('reader.share.failed'))`; finally `setBusy(false)`.

Layout (frame `AyahShareImage`, top to bottom, gap 12–14 as in the frame, horizontal padding as `HijriAdjustSheet`):
- `SheetFrame` (`../../components/SheetFrame`) → `SheetHeader` (`@/shared/ui`) `title={t('reader.share.imageTitle')}`, `subtitle={caption}`, `closeLabel={t('reader.share.close')}`, `onClose={() => sheet?.close()}` with `sheet = useSheet()`.
- `SheetScrollView` (`../../components/SheetScrollView`) holding:
  - `AyahSharePreview` with `height = Math.max(220, Math.min(460, windowHeight - 400))` (`useWindowDimensions`), `aspect`, `label={t('reader.share.previewLabel', { caption })}`, card props `{ text, caption, mark: markText, palette, fontSize: fit.fontSize, captionDirection }`.
  - `ShareBackgroundPicker`, `ShareMarkToggle`, `AyahRangeRow` (with `canStep(range, versesCount, fitMaxEnd)`), `AyahShareNote`.
  - `Button` (`@/shared/ui`) variant primary, `stretch`, `icon={{ ios: 'square.and.arrow.up', android: 'share' }}`, `label={t('reader.share.shareButton')}`, `disabled={busy || fit.measuring}`, testID `${testID}-share`.
- The capture card, outside the scroll view: a `View` with `position: 'absolute'`, `left: -10000`, `top: 0`, `pointerEvents="none"`, `importantForAccessibility="no-hide-descendants"`, `accessibilityElementsHidden`, containing `<AyahShareCard ref={captureRef} width={captureWidth} onLayout={fit.onLayout} … same props … testID={\`${testID}-capture\`} />`. It must stay mounted and opaque (no `opacity: 0`): it is what gets captured.

## 2. Route `app/ayah-share/[verseKey].tsx`

Copy `app/reader-settings.tsx`'s shape: `Stack.Screen options={sheetScreenOptions}`, `SheetHost initialDetent="full"`, `<AyahShareScreen verseKey={routeVerseKey(params.verseKey)} />` (same `routeVerseKey` helper as `app/ayah/[verseKey].tsx`). Register it in `app/_layout.tsx` next to `ayah/[verseKey]`: `<Stack.Screen name="ayah-share/[verseKey]" options={sheetScreenOptions} />`.

## 3. `AyahActionsPanel.tsx`: the share choice

In `src/features/reader/panels/AyahActionsPanel.tsx`:
- New state `choosingShare` (false). The share tile's `onPress` sets it true (instead of sharing at once).
- Render `<ShareChoiceDialog visible={choosingShare} subtitle={reference} onCancel={…false} onShareText={…} onShareImage={…} testID={\`${testID}-share-choice\`} />`.
- `onShareText`: close the dialog, then the existing `Share.share({ message: shareText })` (unchanged text).
- `onShareImage`: close the dialog; key = `verseKey ?? idToVerseKey(openContentDb().executor, verseId)`; if defined, `router.push({ pathname: '/ayah-share/[verseKey]', params: { verseKey: key } })` (`router` from `expo-router`).
- Reset `choosingShare` to false when `verseId` changes (inside the existing `synced` block).
Update `AyahActionsPanel.test.tsx`: the existing «shares the same text» test now presses share, then `${testID}-share-choice-text`, and still expects the exact same `Share.share` message; add a test that the image option pushes `/ayah-share/[verseKey]` with the verse key (mock `expo-router` as other tests do: `grep -rn "jest.mock('expo-router'" src | head`); add a test that cancel closes the dialog without sharing.

## 4. Screen and route tests

`AyahShareScreen.test.tsx` (colocated): mock `openContentDb` / data functions as other screen tests do (`grep -rn "jest.mock('@/core/db/content/open'" src | head`), and mock `../capture-ayah-image`. Cover: the preview label and header subtitle show the caption; the start and end steppers change the caption («الآيات ١٣–١٤»); the 10-ayah limit shows `limitCount` and disables «+»; changing the background saves it (`readShareBackground()` after); toggling the mark saves it and hides the mark text on the card; pressing share calls `captureAyahImage` then `shareAyahImage` with the file name `taybah-3-13.png`; a capture error shows `failed`; the capture card's text equals the stored texts joined (byte for byte); English caption in English. Fire a layout event on `${testID}-capture` (height fitting 1920 px) so `measuring` ends before pressing share.

## Gates (from `C:/tbs/apps/mobile`)

`npx jest src/features/reader app/` then `npx tsc --noEmit` then `npm run lint`. Report files changed, real final output lines, anything you could not do or did differently.

## Notes from steps A and B

- The card's `ref` prop and `captureAyahImage`'s parameter are typed `CardRef` (`capture-ayah-image.ts`). Create the screen's ref so it is a `CardRef` (look at what `CardRef` resolves to, e.g. `useRef<…>(null)` with the type Skia's `makeImageFromView` expects); no `any`.
- Tests in this folder use the `view` returned by `renderUi` and wrap each press or layout event in `await act(async () => …)` (RNTL `screen` was unreliable here). Follow the step B tests in `src/features/reader/share/components/*.test.tsx`.
- `useAyahImageFit` lives in `src/features/reader/share/useAyahImageFit.ts`; attach its `onLayout` to the capture card only.

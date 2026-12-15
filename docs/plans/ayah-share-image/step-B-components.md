# Step B — UI components (ayah share as image)

Repo: `C:/tbs` (git worktree, branch `feat/ayah-share-image`). Work only inside `C:/tbs/apps/mobile`. Do not commit, switch branches or install packages. ADR `docs/adr/0120-ayah-share-as-image.md`. Step A is done: read `src/features/reader/share/*.ts` before you start.

**The frames are the spec.** Open and read them: `C:/tbs/screens/frames/core/AyahShareImage.html`, `AyahShareImageLimit.html`, `AyahShareImageCard.html`, `AyahShareImagePalettes.html`, `AyahShareChoice.html`. Match their sizes, gaps, radii and colours with theme tokens (`useTheme()` → `theme.colors.*`, `theme.space[n]`, `theme.radius.*`). Where no token matches a frame number, use a named local constant with a comment naming the frame (as `src/shared/ui/HighlightRow.tsx` does).

Rules (CLAUDE.md "Frontend rule"): each component in its own file with a colocated `ComponentName.test.tsx` covering render, variants and props, interaction, RTL, and its accessibility role and label. No hard-coded user text: every string comes from `t('reader.share.…')` (keys exist from step A). Quran text is never altered: the card renders the `text` prop as given. Read `.agents/skills/apple-design/SKILL.md` first (44 pt targets, accessibility).

Put components in `src/features/reader/share/components/`, except where said.

## 1. `ConfirmDialog` gets `hideActions` (shared/ui)

`src/shared/ui/ConfirmDialog.tsx`: add an optional prop `hideActions?: boolean` (default false). When true the `ConfirmDialogActions` block is not rendered (the content draws its own buttons). `confirmLabel` and `onConfirm` stay required in the type; the share dialog passes them anyway. Add a test in `ConfirmDialog.test.tsx` that `hideActions` hides both buttons.

## 2. `ShareChoiceDialog.tsx`

Frame `AyahShareChoice`. Props: `{ visible: boolean; subtitle: string; onShareText: () => void; onShareImage: () => void; onCancel: () => void; testID?: string }` (default testID `share-choice`).
Built on `ConfirmDialog` with `title={t('reader.share.choiceTitle')}`, `message={subtitle}`, `hideActions`, `confirmLabel={t('reader.share.cancel')}`, `onConfirm={onCancel}`, `onCancel={onCancel}`. Children: two full-width option rows and a text cancel button:
- each option: `Pressable`, `accessibilityRole="button"`, min height 52, radius `tile` (16), 1 pt border `colors.line`, background `surfaceRaised`, row with a 22 pt `Icon` (text: `{ ios: 'text.alignright', android: 'notes' }`; image: `{ ios: 'photo', android: 'image' }`) and the label (`UiText` body, weight 500), gap 12, horizontal padding 16; 10 pt between rows. Test IDs `${testID}-text`, `${testID}-image`.
- cancel: `Pressable` button, min height 48, label `t('reader.share.cancel')` in `brand` colour, weight 600, centred. Test ID `${testID}-cancel`.
Tests: renders title, subtitle and three buttons; each press calls its callback; labels in Arabic and English.

## 3. `AyahShareCard.tsx`

Frame `AyahShareImageCard`. The image itself; the preview and the captured image are both this component.
```ts
props: {
  width: number;            // layout points; scale s = width / IMAGE_WIDTH
  text: string;             // ayahImageText(...) — rendered exactly as given
  caption: string;
  mark: string | null;      // «بواسطة تطبيق طيبة», or null when the switch is off
  palette: ShareCardPalette;
  fontSize: number;         // Quran text size in image px (one of QURAN_TEXT_SIZES)
  captionDirection: 'rtl' | 'ltr';
  onLayout?: (e: LayoutChangeEvent) => void;   // on the root view
  ref?: Ref<View>;          // React 19 ref prop on the root view. The screen captures it with captureAyahImage, whose parameter type is `CardRef` (step A, capture-ayah-image.ts): make the screen's `useRef` compatible with both; if `Ref<View>` and `CardRef` clash in tsc, type this prop from `CardRef` instead and say so.
  accessibilityLabel?: string;
  testID?: string;          // default 'ayah-share-card'
}
```
All lengths are image px from `ayah-image-fit.ts` times s (use `toPoints`). Root `View`: `collapsable={false}`, width, `minHeight: toPoints(MIN_IMAGE_HEIGHT)`, padding X `CARD_PADDING_X`, top `CARD_PADDING_TOP + (mark ? MARK_CLEARANCE : 0)`, bottom `CARD_PADDING_BOTTOM`, `alignItems/justifyContent: 'center'`, gap `CARD_GAP`. Background: `palette.background[0]`; when the palette has two colours also `backgroundImage: \`linear-gradient(160deg, ${a}, ${b})\`` (React Native 0.88 style). No border radius (the image is square-cornered; the preview rounds it, see 4).
- mark (only when not null): absolutely positioned, `top: MARK_TOP`, left 0, right 0, centred, `uiFontFamilies[500]` (`@/core/theme/fonts`), size `MARK_SIZE`, colour `palette.caption`, opacity 0.85, `writingDirection: captionDirection`, `allowFontScaling={false}`.
- ayat: RN `Text`, `fontFamily: quranFontFamily`, size `fontSize`, `lineHeight: fontSize * QURAN_LINE_HEIGHT`, colour `palette.ink`, `textAlign: 'center'`, `writingDirection: 'rtl'`, `allowFontScaling={false}`, testID `${testID}-text`.
- rule: View `RULE_WIDTH × max(1, RULE_HEIGHT·s)`, colour `palette.rule`.
- caption: `uiFontFamilies[500]`, size `CAPTION_SIZE`, colour `palette.caption`, `writingDirection: captionDirection`, `allowFontScaling={false}`, testID `${testID}-caption`.
Accessibility: root `accessible`, `accessibilityRole="image"`, `accessibilityLabel` from props.
Tests: the text prop is rendered unchanged (byte for byte); caption; mark shown/hidden; the gradient style only for peach; sizes scale with width (e.g. width 540 → caption fontSize 15); role and label.

## 4. `AyahSharePreview.tsx`

Frame `AyahShareImage` (the rounded `surface` box holding the card with a soft shadow). Props: `{ height: number; aspect: number; cardProps: Omit<AyahShareCardProps, 'width' | 'ref' | 'onLayout'>; label: string; testID?: string }` (`aspect` = card height ÷ width; export the card's props type from AyahShareCard). The box: full width, the given height, background `surface`, radius `lg` (20), padding 12, centred content; measure its width with `onLayout`. Card width = `min(boxWidth − 24, (height − 24) / aspect)`, at least 0; render nothing until the width is known. Wrap the card in a View with radius `24 · s` (`overflow: 'hidden'`) and `boxShadow: '0 6px 18px rgba(19, 35, 31, 0.18)'` outside it. The box is `accessible`, role `image`, `accessibilityLabel={label}`; the card inside is hidden from accessibility.
Tests: card width from width-bound and height-bound boxes; label and role.

## 5. `ShareBackgroundPicker.tsx`

Frame `AyahShareImage` («الخلفية» row). Props `{ value: ShareCardBackgroundKey; onChange: (key) => void; testID?: string }` (default `share-background`). A muted 13/600 label `t('reader.share.background')` above a row with `accessibilityRole="radiogroup"` and the same label, `justifyContent: 'space-between'`. Six `Pressable`s in `shareCardBackgroundKeys` order, each 44 × 44, `accessibilityRole="radio"`, `accessibilityState={{ checked }}`, `accessibilityLabel={t(\`reader.share.bg.${key}\`)}`, testID `${testID}-${key}`; inside, a 36 pt circle with the palette background (gradient for peach as in 3), a hairline border `rgba(19, 35, 31, 0.14)`; the selected one has `boxShadow: \`0 0 0 3px ${surfaceRaised}, 0 0 0 5px ${brand}\``. Model it on `src/shared/ui/HighlightRow.tsx` + `HighlightSwatch.tsx`.
Tests: six radios in order, checked state, press calls onChange with the key, labels in both languages.

## 6. `ShareMarkToggle.tsx`

Frame row «إضافة «بواسطة تطبيق طيبة»». Props `{ value: boolean; onChange: (v: boolean) => void; testID?: string }` (default `share-mark`). A View with background `surface`, radius `tile`, horizontal padding 14 holding `ToggleRow` (`@/shared/ui`) with `title={t('reader.share.markToggle')}`. Tests: renders title, switch value, toggling calls onChange, role switch.

## 7. `AyahRangeStepper.tsx` and `AyahRangeRow.tsx`

Frame `AyahShareImage` bottom row. `AyahRangeStepper` props `{ label: string; name: string; value: number; onDecrease?: () => void; onIncrease?: () => void; testID?: string }` (undefined callback = that button disabled). `flex: 1`, row, background `surface`, radius `tile`, padding 4 (6 on the end side), gap 4: the muted 14/500 short label (flex 1, start padding 8), a «−» button, the value (17/600, `formatNumber(value, locale)`, min width 30, centred, `accessibilityLiveRegion="polite"`), a «+» button. Buttons 40 × 44, radius `md` (14), background `fillSecondary` (disabled: `surface`-like dimmed `inkMuted` glyph at 0.4 opacity), `accessibilityRole="button"`, `accessibilityState={{ disabled }}`, labels `t('reader.share.decrease', { label: name })` / `t('reader.share.increase', { label: name })`, testIDs `${testID}-decrease`, `${testID}-value`, `${testID}-increase`. Use `Icon` glyphs `{ ios: 'minus', android: 'remove' }` / `{ ios: 'plus', android: 'add' }` at 20 pt.
`AyahRangeRow` props `{ start: number; end: number; can: { startDown; startUp; endDown; endUp }; onStep: (which: 'start' | 'end', delta: -1 | 1) => void; testID?: string }` (default `share-range`): two steppers side by side with gap 8; start uses `t('reader.share.from')` / name `t('reader.share.fromLabel')`, end uses `to` / `toLabel`; testIDs `${testID}-start`, `${testID}-end`.
Tests: value shown in Arabic digits in Arabic and Latin in English; disabled buttons don't call; presses call onStep with the right args; RTL renders.

## 8. `AyahShareNote.tsx`

Props `{ message: string | null; testID?: string }`. Null renders nothing; otherwise centred muted caption text (13), `accessibilityLiveRegion="polite"`, `accessibilityRole="text"`. Tests.

## 9. `useAyahImageFit.ts` (hook, in `src/features/reader/share/`)

```ts
/** Steps the Quran text size down until the captured card fits MAX_IMAGE_HEIGHT (ADR 0120 item 4). */
export function useAyahImageFit(contentKey: string, width: number): {
  fontSize: number;       // current QURAN_TEXT_SIZES entry
  heightPx: number | null; // last measured card height in image px
  measuring: boolean;     // true until a layout at this size fits, or the smallest size has been measured
  overflow: boolean;      // true when even the smallest size is too tall
  onLayout: (e: LayoutChangeEvent) => void;
};
```
State resets to the largest size when `contentKey` changes (store the key in state and compare during render, as `AyahActionsPanel` does with `synced`, no effect). onLayout: `px = toImagePx(e.nativeEvent.layout.height, width)`; if `fitsImage(px)` → done at this size; else `nextTextSize` → step down (still measuring) or, at the smallest, `overflow: true`, done. Tests with `renderHook` and fake layout events.

## Gates (from `C:/tbs/apps/mobile`)

`npx jest src/features/reader/share src/shared/ui/ConfirmDialog` then `npx tsc --noEmit` then `npx eslint src/features/reader/share src/shared/ui/ConfirmDialog.tsx src/shared/ui/ConfirmDialog.test.tsx`. Report files changed, real final output lines, and anything you could not do or did differently (and why).

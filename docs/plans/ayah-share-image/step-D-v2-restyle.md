# Step D: restyle share-as-image to Redesign v2 (ADR 0120 item 11)

Worktree `C:/tbs`, branch `feat/ayah-share-image`. App: `apps/mobile`. Do not commit. Do not run `npm install`/`expo install`
(no new package). Behaviour, range rules, the text rule, image sizes, prefs keys and the capture/share code do **not** change.

Approved frames (open the HTML to read exact values): `screens/frames/core/AyahShareChoice.html`, `AyahShareImage.html`,
`AyahShareImageLimit.html`, `AyahShareImageCard.html`, `AyahShareImageCardEnglish.html`, `AyahShareImagePalettes.html`.
ADR: `docs/adr/0120-ayah-share-as-image.md` item 11 (the palette table there is the source of the colours below).

Every changed component keeps its colocated test, updated for the change (render, variants, interaction, RTL,
accessibility role and label). Screens only compose components.

## D1. Tokens: `packages/design-tokens/src/colors.ts`

Replace the `ShareCardPalette` type and `shareCardPalettes` values (keys and order unchanged, `defaultShareCardBackground`
stays `'green'`):

```ts
export type ShareCardPalette = {
  /** One colour, or [from, to] for a gradient at `angle` degrees. */
  background: readonly [string] | readonly [string, string];
  angle: number;
  /** Optional 1 pt edge drawn inside the card (light backgrounds). */
  stroke: string | null;
  ink: string;       // ayah text
  accent: string;    // «﴿N﴾» marks and the divider
  caption: string;
  chip: string;      // «بواسطة تطبيق طيبة» pill fill
  chipLine: string;  // pill border
  chipInk: string;   // pill text
  art: 'pattern' | 'ornament' | 'none';
};
```

| key | background | angle | stroke | ink | accent | caption | chip | chipLine | chipInk | art |
|---|---|---|---|---|---|---|---|---|---|---|
| white | ['#fffdf8'] | 0 | '#eddfb9' | '#13231f' | '#a07c33' | '#5b6a64' | 'rgba(243, 227, 181, 0.55)' | 'rgba(160, 124, 51, 0.35)' | '#7e5f1e' | 'ornament' |
| black | ['#1d1f1e', '#050606'] | 160 | null | '#f7f3ea' | '#e6c77e' | '#b9b6ad' | 'rgba(255, 255, 255, 0.06)' | 'rgba(230, 199, 126, 0.35)' | '#e6c77e' | 'pattern' |
| green | ['#2c6a57', '#112c25'] | 138 | null | '#fffdf8' | '#e6c77e' | '#d9e2dd' | '#295e4f' | 'rgba(255, 255, 255, 0.2)' | '#e6c77e' | 'pattern' |
| navy | ['#2a3d66', '#111a30'] | 150 | null | '#f7f3ea' | '#e6c77e' | '#c9d1e0' | 'rgba(255, 255, 255, 0.07)' | 'rgba(255, 255, 255, 0.2)' | '#e6c77e' | 'pattern' |
| cream | ['#fffdf8', '#f5ead0'] | 180 | '#f3e3b5' | '#1f4d40' | '#a07c33' | '#5b6a64' | 'rgba(230, 199, 126, 0.35)' | 'rgba(160, 124, 51, 0.3)' | '#7e5f1e' | 'ornament' |
| peach | ['#f4c3a4', '#e08f69'] | 160 | null | '#2e1a12' | '#7a4126' | '#5a3424' | 'rgba(255, 253, 248, 0.35)' | 'rgba(122, 65, 38, 0.3)' | '#5a3424' | 'none' |

The gradient stops sit at 0% and 71% for green (the player card: `linear-gradient(138deg, #2c6a57 0%, #112c25 71%)`),
75% for black and navy, 100% for the others: add `stops?: readonly [number, number]` (percent) with
green `[0, 71]`, black `[0, 75]`, navy `[0, 75]`; absent means `[0, 100]`.
`rule` is removed (now `accent`). Update any tokens test/snapshot in `packages/design-tokens` that covers these.

## D2. `share/share-style.ts`

- `paletteBackground(palette)`: single colour → `{ backgroundColor }`; gradient →
  `{ backgroundColor: first, backgroundImage: 'linear-gradient(<angle>deg, <first> <s0>%, <second> <s1>%)' }`
  using `palette.angle` and `palette.stops ?? [0, 100]`. Plus `borderColor/borderWidth: 1` **only on the swatch**, not here.
- `SWATCH_HAIRLINE` stays. Replace `PREVIEW_SHADOW` with `'0 20px 40px -12px rgba(19, 35, 31, 0.32)'` (frame).
- Add `SWATCH_RING = '#a07c33'` (gold ring on the chosen swatch; frame: `0 0 0 3px #fffdf8, 0 0 0 5px #a07c33`).

## D3. `share/ayah-image-text.ts`

Add (keep `ayahImageText` as is; it is still the accessibility text and what the fit measures):

```ts
export type AyahImagePart = { text: string; marker: string };
/** Each ayah exactly as stored and its « ﴿N﴾» marker, so the marker can take the accent colour. Text never altered. */
export function ayahImageParts(verses: readonly ShareVerse[]): AyahImagePart[]
// → verses.map(v => ({ text: v.textUthmani, marker: `﴿${formatNumber(v.verseNumber, 'ar')}﴾` }))
```

Test: joining parts as `${text} ${marker}` with `' '` between ayat equals `ayahImageText` for the same verses (byte equal).

## D4. `share/ayah-image-fit.ts`

Add image-px constants (1080 scale, frame AyahShareImageCard): `MARK_PAD_X = 24`, `MARK_PAD_Y = 8`, `MARK_BORDER = 2`,
`DIVIDER_LINE_WIDTH = 84`, `DIVIDER_LINE_HEIGHT = 2.5`, `DIVIDER_DIAMOND = 16`, `DIVIDER_GAP = 22`, `ORNAMENT_SIZE = 430`,
`ORNAMENT_OFFSET = -140`, `PATTERN_WIDTH = 1240`, `PATTERN_OFFSET = -80`, `PATTERN_TILE_TOP = 940` (second pattern copy for
images taller than 1100 px). Remove `RULE_WIDTH`/`RULE_HEIGHT` if nothing uses them. `MARK_CLEARANCE` must still clear the
pill: set it to `MARK_SIZE * 1.5 + 2 * MARK_PAD_Y + 2 * MARK_BORDER + 44` rounded, and keep the fit tests passing (update
expected numbers only where they follow from this constant).

## D5. New `share/components/AyahShareArt.tsx` (+ test)

Decorative layer behind the card content, absolute, `pointerEvents="none"`, `accessibilityElementsHidden`,
`importantForAccessibility="no-hide-descendants"`. Props `{ art: ShareCardPalette['art']; width: number; height: number; testID? }`
(width/height in points; scale lengths with `toPoints(px, width)`).
- `'pattern'`: `SvgXml xml={PLAYER_PATTERN_SVG}` (import from `@/features/audio/art/player-v2-art`) at left/top
  `PATTERN_OFFSET`, width `PATTERN_WIDTH`, height `PATTERN_WIDTH * 341.566 / 411.566`; a second copy at top
  `PATTERN_TILE_TOP` when the card is taller than `toPoints(1100, width)`.
- `'ornament'`: `SvgXml xml={ayahOrnament}` (from `@/features/home/art/home-v2-art`) twice, `ORNAMENT_SIZE` square:
  one at left/top `ORNAMENT_OFFSET`, one at right/bottom `ORNAMENT_OFFSET`.
- `'none'`: renders nothing.
Look at `features/audio/components/PlayerAyahCard.tsx` for the same SvgXml use. Test each art value (testIDs `-pattern`,
`-ornament`), and that it is hidden from accessibility.

## D6. `share/components/AyahShareCard.tsx`

Same props, plus `parts: AyahImagePart[]` (the screen passes `ayahImageParts(selected)`; `text` stays for the label).
- Root: `overflow: 'hidden'`, background from `paletteBackground`, and when `palette.stroke` is set
  `borderColor: palette.stroke, borderWidth: 1`. Track its laid-out height (onLayout) to pass to `AyahShareArt`.
- First child: `<AyahShareArt art={palette.art} …/>`.
- Mark: a pill, absolutely centred (`alignSelf: 'center'` in an absolute full-width row) at `top: px(MARK_TOP)`:
  fill `chip`, border `px(MARK_BORDER)` `chipLine`, radius 999, padding `px(MARK_PAD_Y)`/`px(MARK_PAD_X)`, text
  `uiFontFamilies[500]` `px(MARK_SIZE)` `chipInk`, `writingDirection: captionDirection`, no opacity.
- Ayat: one `<Text>` (ink, Quran font, size, line height as today) whose children are, for each part,
  `part.text`, `' '`, then a nested `<Text style={{ color: palette.accent }}>{part.marker}</Text>`, with `' '` between
  ayat. **The part text is rendered exactly as given; never split, trim or restyle inside it.** testID `${testID}-text`
  stays on the outer Text.
- Divider (replaces the rule): a row, gap `px(DIVIDER_GAP)`, `opacity: 0.6`: line (`DIVIDER_LINE_WIDTH` ×
  `max(0.5, DIVIDER_LINE_HEIGHT)`), a square `DIVIDER_DIAMOND` rotated 45°, line; all `palette.accent`.
  testID `${testID}-divider`.
- Caption: as today.
Tests: text children byte-equal to the stored ayat; marker colour is `accent`; pill shows/hides with `mark`; stroke only
for white/cream; art layer present; caption direction.

## D7. Controls

- `ShareBackgroundPicker`: wrap the row in `V2Card` (`style={{ padding: 6 }}` → padding 6 / 8 like the frame: use
  `paddingVertical: 6, paddingHorizontal: 8`), title above it becomes `<V2GroupTitle tone="gold" title={t('reader.share.background')} />`.
  Swatch 34 pt inside the 44 pt target; selected ring `0 0 0 3px ${surfaceRaised}, 0 0 0 5px ${SWATCH_RING}`.
- `ShareMarkToggle`: the `ToggleRow` inside a `V2Card` with `paddingVertical: 0, paddingHorizontal: 14`, min height 52.
- `AyahRangeRow`: one `V2Card` (`padding: 0`, `flexDirection: 'row'`) holding the two steppers with a 1 pt vertical
  divider between (`cardStroke` colour via `useContrastColors()`, margin 10 top/bottom).
- `AyahRangeStepper`: no own background; padding 8 / 10; label `variant="footnote"`-sized 13 muted weight 500 (use the
  nearest UiText variant with 13 pt; if none, `caption` and note it); buttons 44 × 44 **round** (radius 22), fill
  `surfaceRaised`, 1 pt `cardStroke` border; disabled: fill `surface`, icon at 0.4 opacity as today.
- `AyahSharePreview`: remove the grey box background; keep sizing logic; card radius 20 pt in preview with the new
  `PREVIEW_SHADOW`.
- Share button in `AyahShareScreen`: replace `Button` with `V2PillButton fullWidth chevron={false} icon={SHARE_ICON}`;
  keep disabled behaviour (if `V2PillButton` has no `disabled`, add an optional `disabled?: boolean` prop to it with
  `accessibilityState` and 0.5 opacity, plus a test in `V2PillButton.test.tsx`).
- `AyahShareScreen`: sheet content gap 12, bottom padding 20 (frame). Pass `parts`. No other logic changes.

## D8. Choice: `ShareChoiceSheet` replaces `ShareChoiceDialog`

New `share/components/ShareChoiceSheet.tsx` (+ test), same props as `ShareChoiceDialog` (`visible, subtitle, onShareText,
onShareImage, onCancel, testID='share-choice'`). Build it like `features/discover/components/DiscoverWidgetSheet.tsx`
(RN `Modal` transparent, `MODAL_ORIENTATIONS`, scrim `Pressable` that calls `onCancel`, `useSlideUp` animated panel,
`onRequestClose={onCancel}`, `accessibilityViewIsModal`, `maxWidth: SHEET_CARD_MAX_WIDTH`). Panel: `surfaceRaised`,
radius 28 on all corners, 8 pt from the screen edges and bottom (plus the bottom safe-area inset), padding 10 / 18 / 22,
gap 14. Content: grabber (40 × 5, radius 3, `lineStrong`); `SheetHeader` with title `reader.share.choiceTitle`, subtitle,
close button (`reader.share.close`) calling `onCancel`; then `V2ListGroup` with two `V2ListRow`s, tone `green`:
- `TEXT_ICON`, title `reader.share.asText`, subtitle `reader.share.asTextHint`, `onPress={onShareText}`, testID `${testID}-text`
- `IMAGE_ICON`, title `reader.share.asImage`, subtitle `reader.share.asImageHint`, `onPress={onShareImage}`, testID `${testID}-image`

`AyahActionsPanel.tsx` uses `ShareChoiceSheet` instead of `ShareChoiceDialog` (same props). Delete `ShareChoiceDialog.tsx`,
`ShareChoiceOption.tsx` and their tests. Revert the `hideActions` prop in `src/shared/ui/ConfirmDialog.tsx` and its two
tests (back to `main`'s version: `git diff main -- src/shared/ui/ConfirmDialog.tsx src/shared/ui/ConfirmDialog.test.tsx`
shows exactly what to remove). Update `AyahActionsPanel.test.tsx` for the new testIDs only if they changed.

Strings (`ar.json` / `en.json`, under `reader.share`): add
`asTextHint`: «نص الآية مع اسم السورة ورقمها» / "The ayah's text with the surah name and number";
`asImageHint`: «اختر الآيات والخلفية، ثم شارك الصورة» / "Pick the ayat and background, then share the image".
Remove `cancel` if nothing uses it any more (run the i18n tests; keep ar/en keys identical).

## Gates (from `apps/mobile`)

`npx tsc --noEmit`, `npm run lint`, `npx jest src/features/reader src/shared/ui src/features/home src/features/audio`,
`npx jest packages`-level tokens tests if any (`npm test -w @quran/design-tokens` if it exists). Report each command's
real output. Do not run the full suite twice in parallel.

# Step 13 — Tab intro sheet in the Redesign v2 look (ADR 0119, ADR 0116)

Approved frames (developer, 15 Dec 2026): `screens/frames/redesign-v2/TabIntroV2{Home,Mushaf,MyQuran,Listen,Menu}.html`.
Reference code that already draws a v2 sheet: `apps/mobile/src/features/discover/components/DiscoverWidgetSheet.tsx`.
Work in `C:/tbo/apps/mobile`. Do not commit. Do not touch behaviour (gate, state, dismiss, swipe, focus, Reduce Motion).

## What changes (look only)

| Part | Now | v2 (frame) |
|---|---|---|
| Header | 48 pt brand-tint circle above the title | `V2IconTile` (44, the default) **beside** the title in a row, gap `theme.space[3]`, `alignItems: 'center'` |
| Title | `displaySm` 24/32 | `displayMd` with `{ fontSize: 24, lineHeight: 32 }`, `flex: 1` (as DiscoverWidgetSheet) |
| Line | `subhead` muted | unchanged (`subhead`, muted), now below the header row |
| Rows | loose list, gap 16, 36 pt tint circles | inside `V2ListGroup` (hairlines between rows); each row a 40 pt square, radius 12, in its **tone**'s tile and ink |
| Button | `Button` primary, 52 / radius 26 | `V2PillButton` with `fullWidth` and `chevron={false}`, same `testID` (`${testID}-ok`) |
| Sheet gaps | 20 | 14 between blocks (frame `gap:14px`) — a local const `SHEET_GAP = 14` |
| Compact sheet edge | top hairline `colors.line` | no top border (frame has none); keep radius `theme.radius.xl` (28) |
| Bottom padding (compact) | 34 + safe area | `Math.max(40, insets.bottom + theme.space[4])` |

Keep: Modal, scrim (`theme.colors.scrim`, label = okLabel), grabber (36×5, `colors.lineStrong`), `role="dialog"`,
`accessibilityViewIsModal`, title focus in `onShow`, pan to dismiss (compact only), slide/fade, centred card ≤ 480 pt in
wider windows, `boxShadow: theme.shadows.glass`, all testIDs that exist today.

## Files

1. `src/features/onboarding/tab-intros.ts`
   - `TabIntroRowDef` gains `tone: V2Tone` (import `type V2Tone` from `@/shared/ui/v2-tone`).
   - `tabIntro(...)`'s `rows` argument becomes `readonly [[IconName, V2Tone], [IconName, V2Tone], [IconName, V2Tone]]`
     (or an equivalent shape you find clearer), keeping the current icons. Tones, in row order (from the frames):
     - home: green, neutral, gold
     - mushaf: green, blue, neutral
     - my-quran: gold, rose, neutral
     - listen: green, blue, neutral
     - menu: gold, gold, blue
   - Update `tab-intros.test.ts`: every row has a tone from the five; assert the home row tones exactly.
2. `src/features/onboarding/components/TabIntroRow.tsx`
   - New required prop `tone: V2Tone`. Colours from `v2ToneColors(theme.colors, tone)`.
   - Layout as `V2ListRow` (`src/shared/ui/V2ListRow.tsx`) minus press and chevron: `flexDirection: 'row'`,
     `alignItems: 'center'`, `gap: theme.space[3]`, `minHeight: 60`, `paddingHorizontal: theme.space[4]`,
     `paddingVertical: 10`. Square 40×40, radius 12, `backgroundColor: tile`, icon 22 in `ink`, hidden from
     accessibility (`accessibilityElementsHidden`, `importantForAccessibility="no-hide-descendants"`), testID
     `${testID}-icon` when testID is given. Text column `flex: 1, minWidth: 0, gap: 2`: title `subhead` weight 500,
     line `caption` muted.
   - Stays one accessible element: `accessible`, `accessibilityRole="text"`, label `title + spokenComma(locale) + line`
     (`spokenComma` from `@/shared/ui/v2-tone`, `useLocale` from `@/core/i18n`) — replaces today's hard-coded `", "`.
   - Update `TabIntroRow.test.tsx`: tone colours on the square for two tones (read `v2ToneColors` with the test theme),
     the label in Arabic uses «، », icon square hidden, no button role. Keep the existing RTL/LTR and render tests.
3. `src/features/onboarding/components/TabIntroSheet.tsx`
   - `rows` items gain `tone: V2Tone`; pass it to `TabIntroRow`.
   - Header, title, rows group, button, gaps, border, padding as in the table. Remove the badge constants, `Button`
     import, `TINT_OPACITY`, `CARD_GAP`, `HEADER_GAP`, `ROWS_GAP`, `BUTTON_*` that are no longer used.
   - The rows container keeps `role="list"` and `testID={`${testID}-rows`}`: wrap `V2ListGroup` in it, or pass the
     testID to `V2ListGroup` and give it the role through a wrapping `View` — whichever keeps the existing test ids.
   - Update the header comment to cite `screens/frames/redesign-v2/TabIntroV2Home`.
   - Update `TabIntroSheet.test.tsx`: the header has a `v2-icon-tile`; rows sit in a list group with 2 dividers
     (`v2-list-divider`) for 3 rows; the ok button is the pill (role button, label okLabel); no top border on the
     compact sheet. Keep every existing behaviour test (dismiss by button, scrim, back, swipe, focus, card width,
     Reduce Motion, RTL).
4. `src/features/onboarding/components/TabIntroGate.tsx`: pass `tone: row.tone` in the rows map. Its test needs no
   change unless types demand it.

## Gates (run all, paste the real tail of each)

```
cd C:/tbo/apps/mobile
npm run lint
npx tsc --noEmit
npx jest src/features/onboarding src/shared/ui
```

Report: files changed, each gate's output tail, anything you could not do.

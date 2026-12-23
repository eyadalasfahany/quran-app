# Brief: `TabIntroRow` and `TabIntroSheet` (plan step 6, ADR 0119)

Work only in `C:/tbo/apps/mobile/src/features/onboarding/components/` (git worktree `C:/tbo`, branch `feat/tab-onboarding`).
Do not commit. Do not edit any other file (another agent is editing i18n, storage and the onboarding state right now).
Read first: `docs/adr/0119-onboarding-by-tab.md` §2 and §7, the frame `screens/frames/onboarding/TabIntroHome.html`
(the sheet part: everything inside `role="dialog"`), `.agents/skills/apple-design/SKILL.md`, and these patterns to copy:
`src/features/whats-new/components/WhatsNewDialog.tsx` (Modal, scrim, `useSlideUp`, title focus for VoiceOver/TalkBack,
`MODAL_ORIENTATIONS`, Android `onRequestClose`, `onHidden`), `WhatsNewItemRow.tsx` and its test,
`OnboardingTourTile.tsx` (brand-tint badge), `src/features/audio/components/MiniPlayerCapsule.tsx` (a `Gesture.Pan`).

Both components take **already translated strings** as props; they call no `t()` for content.

## `TabIntroRow.tsx` + `TabIntroRow.test.tsx`

Props: `{ icon: IconName; title: string; line: string; testID?: string }`.
Row: `flexDirection: 'row'`, `alignItems: 'flex-start'`, gap 14. Badge 36×36 circle, brand at 0.10 opacity under the
icon (same technique as `OnboardingTourTile`), `Icon` in `theme.colors.brand`, glyph 20. Text column gap 2: title 15/22
weight 600, line 13/18 muted (pick the `UiText` variants/weights `WhatsNewItemRow` uses for the same sizes).
One accessible element, `accessibilityRole="text"`, label `` `${title}, ${line}` ``. RTL comes from the layout direction (no `row-reverse`).

## `TabIntroSheet.tsx` + `TabIntroSheet.test.tsx`

Props:
```ts
{
  visible: boolean;
  icon: IconName;
  title: string;
  line: string;
  rows: readonly { icon: IconName; title: string; line: string }[];
  okLabel: string;
  onDismiss(): void;    // «حسنًا», scrim tap, Android back, swipe down: all call this once
  onHidden?(): void;    // after the exit animation (iOS onDismiss; Android when visible turns false), like WhatsNewDialog
  testID?: string;      // default 'tab-intro-sheet'
}
```

Layout (values from the frame; colours and radii from `useTheme()` / `useContrastColors()` tokens, never hex):
- `Modal transparent animationType="none"`, `supportedOrientations={MODAL_ORIENTATIONS}`, `onRequestClose={onDismiss}`.
- Scrim: full screen `Pressable`, the same scrim colour WhatsNewDialog uses; press -> `onDismiss`; `accessibilityLabel` = `okLabel`, role button.
- Card, `role="dialog"`, `accessibilityViewIsModal`, entering/exiting from `useSlideUp()` (it already fades under Reduce Motion).
  - `useWidthClass()` (see `src/features/reader/components/SheetHost.tsx` for the import) `=== 'compact'`: anchored to the
    bottom, full width, top corners `theme.radius.xl` (28), hairline top border `colors.line`, background
    `theme.colors.surfaceRaised`, padding 10 top / 20 sides / 34 + safe-area bottom, gap 20. Grabber on top: copy the
    grabber `View` from `src/features/fiqh/components/FiqhCitationSheet.tsx` (tokens `theme.size.grabber*`, hidden from accessibility).
  - Otherwise (medium/expanded width, landscape phone): centred card, width `min(480, window − 48)`, all corners `theme.radius.xl`, same padding (bottom 24), no grabber.
- Header column, `alignItems: 'flex-start'`, gap 10: badge 48 (glyph 24, same tint technique), title (Amiri 24 bold: the
  `UiText` display variant used for 24 pt titles; `accessibilityRole="header"`, receives focus on show like WhatsNewDialog),
  `line` 15/22 muted.
- Rows: a `View` gap 16 with one `TabIntroRow` per row (`testID` `${testID}-row-${i}`).
- Button: full width, min height 52, radius 26, brand fill, label `okLabel` 17 weight 600 — use the shared `Button`
  from `@/shared/ui` with its primary variant if its size matches; otherwise `ConfirmDialogButton`. `testID` `${testID}-ok`.
- Swipe down (compact only): `GestureDetector` with `Gesture.Pan()` on the card; translateY follows a downward drag
  (clamped ≥ 0); release past 80 pt or velocityY > 800 -> `onDismiss` (via `runOnJS`/`scheduleOnRN`, whichever the codebase uses); else spring back.
  If this gets complicated, skip it, keep the grabber, and say so in your report.

## Tests (React Native Testing Library, follow `WhatsNewItemRow.test.tsx` / `WhatsNewDialog.test.tsx` setup)

TabIntroRow: renders title and line; accessibility role `text` and combined label; icon prop passed; testID; RTL and LTR render.
TabIntroSheet: hidden when `visible` false; shows title, line, three rows; «حسنًا» press calls `onDismiss` once; scrim
press calls `onDismiss`; Android back (`onRequestClose`) calls `onDismiss`; dialog role and header role present; compact
vs wide (mock the width class) shows / hides the grabber; Reduce Motion path renders (mock `useReducedMotion` true); RTL and LTR.

## Gates (from `C:/tbo/apps/mobile`)

`npx eslint src/features/onboarding/components && npx tsc --noEmit && npx jest src/features/onboarding/components`
(`tsc` may show errors from the other agent's in-progress files; report only errors in your files.)
Report: files changed, commands with the last lines of real output, anything skipped or changed.

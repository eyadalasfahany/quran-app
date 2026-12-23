# Redesign v2 · Step 2f brief: «الاستماع» back in the tab bar beside the chat button

ADR 0116 decision 10. Frames: every v2 frame's tab dock (five tabs + the chat circle). Runs after step 2a.

## Change

- `src/core/layout/useListenInTabBar.ts`: Listen is in the bar everywhere **except** on the native iOS bar that draws the
  chat as its own circle (`useNativeSeparateTab() !== null`, i.e. compact iOS 26.1+ windows), where iOS may move a sixth
  tab into «More». So: `return rail || useNativeSeparateTab() === null;` (read `useNativeSeparateTab` first and keep the
  hook rules: call both hooks unconditionally). Update its comment (ADR 0116 decision 10) and its tests: rail → true;
  no native circle → true; native circle → false.
- `app/(main)/_layout.tsx`: no logic change expected (it already reads `useListenInTabBar()`); update the doc comment.
- The floating bar now holds five items plus the circle on Android: check `FLOATING_TAB_BAR` widths in
  `src/core/layout/tab-bar-clearance.ts` still give each item at least 44 pt on a 360 pt wide window
  (360 − 2×16 side − 64 circle − 8 gap − 2×6 padding − 4×4 gap) / 5 ≈ 46 pt. If any label truncates in the Arabic or
  English test render, reduce nothing; report it.
- Revert the test expectations step 2a changed for Listen (router test: Android bar back to five tabs; the five
  `/listen` href expectations back to the Listen tab) except where a test runs the iOS 26.1+ native-circle layout.

## Gates

From `apps/mobile` in **PowerShell**: `npm run lint; npx tsc --noEmit; npx jest`. Report files, real output, deviations.
Then the orchestrator checks on the iPhone 17 simulator whether iOS 26 shows five tabs plus the circle without «More»;
if it does, the exception is removed in a follow-up.

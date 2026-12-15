# Brief: `TabIntroGate`, mount in the tabs, remove the tour (plan steps 7–8, ADR 0119)

Work only in `C:/tbo/apps/mobile` (git worktree, branch `feat/tab-onboarding`). Do not commit.
Read first: `docs/adr/0119-onboarding-by-tab.md` (§1, §5, §6), then the files this builds on (already in the worktree):
`src/features/onboarding/tab-intro-state.ts`, `tab-intros.ts`, `components/TabIntroSheet.tsx`,
`src/features/whats-new/store.ts` (`useAppPopupStore`: `forceUpdateChecked`, `forceUpdateVisible`, `whatsNewVisible`),
`src/features/whats-new/use-whats-new.ts`, `src/features/discover/hooks/useDiscover.ts` (`useDiscoverState().tourStep`).

## A. Popup store: the intro and «What's new» never show together

1. `store.ts`: add `tabIntroVisible: boolean` + `setTabIntroVisible` (default false). Test in `store.test.ts`.
2. `use-whats-new.ts`: in the effect that moves `pending` to `shown`, also return early when `popups.tabIntroVisible`;
   subscribe to `tabIntroVisible` with a selector and add it to the deps (so «What's new» shows once the intro closes).
   Add a case to `use-whats-new.test.tsx`: pending announcement + `tabIntroVisible` true -> not shown; set false -> shown.

## B. `src/features/onboarding/components/TabIntroGate.tsx` + `TabIntroGate.test.tsx`

`export function TabIntroGate({ id }: { id: TabIntroId })`:
- `const [seen, setSeen] = useState(() => hasSeenTabIntro(id))`.
- `const focused = useIsFocused()` from `expo-router`.
- Blocked while: `!forceUpdateChecked || forceUpdateVisible || whatsNewVisible || useDiscoverState().tourStep !== null`.
- `open` state: becomes true when `!seen && focused && !blocked`; once open it stays open until dismissed (latched), even if focus or blockers change.
- Effect: `setTabIntroVisible(open)`; on unmount, `setTabIntroVisible(false)`.
- Renders `<TabIntroSheet visible={open} … />` with `TAB_INTROS[id]` strings via `t()`, `okLabel={t('onboarding.tabIntro.ok')}`,
  `testID={`tab-intro-${id}`}`. `onDismiss`: `markTabIntroSeen(id)`, `setSeen(true)`, `setOpen(false)`.
- Returns `null` when `seen` and not open (no Modal mounted for seen tabs).

Tests (mock `expo-router`'s `useIsFocused`; set the zustand store and MMKV directly; reset both in `beforeEach`):
- unseen + focused + not blocked -> sheet shows the tab's title and three rows (ar and en)
- «حسنًا» -> `hasSeenTabIntro(id)` true, sheet gone; re-render/remount -> never shows again
- already seen in storage -> renders nothing
- not focused -> nothing; becomes focused -> shows
- each blocker alone (force update not checked, force update visible, What's new visible, Discover tour step set) -> nothing; blocker cleared -> shows
- `tabIntroVisible` true while open and false after dismiss and on unmount
- each of the five ids renders its own title (table test)

## C. Mount the gate in each tab root route (route files only; screens stay unchanged)

Render `<TabIntroGate id="…" />` next to the screen (wrap in a fragment):
`app/(main)/(home)/index.tsx` -> `home`; `app/(main)/(mushaf)/index.tsx` -> `mushaf`; `app/(main)/(my-quran)/index.tsx` -> `my-quran`;
`app/(main)/(listen)/index.tsx` -> `listen`; `app/listen/index.tsx` -> `listen` (the Listen screen pushed when fiqh is on);
`app/(main)/(menu)/index.tsx` -> `menu`. Update or add the route tests if those folders have any.

## D. Remove the whole-app tour from first launch

- Delete `app/(onboarding)/tour.tsx`, `src/features/onboarding/screens/OnboardingTourScreen.tsx` + test,
  `src/features/onboarding/components/OnboardingTourTile.tsx` + test.
- Remove `onboarding.tour` from `ar.json` and `en.json` (first grep `onboarding.tour.` and `onboarding.tour"` across `src` and `app`; keep any key still used elsewhere and report it).
- `OnboardingLanguageScreen.tsx`: continue goes to `/(onboarding)/script`. `OnboardingScriptScreen.tsx`: back goes to `/(onboarding)/language`.
- Steps are now 3: Language 1, Script 2, Reciter 3. Rename the i18n key `onboarding.stepOfFour` to `onboarding.stepOf` (same text) in both locales and every use; pass `total: 3`.
  `OnboardingFooter` `step` type `1 | 2 | 3`; `src/shared/ui/OnboardingStepIndicator.tsx` draws 3 dots (frames: `screens/frames/onboarding/OnboardLanguage.html` line with `aria-label="الخطوة ١ من ٣"`). Update their tests.
- Update the screen tests that expected the tour route. Grep the repo (`C:/tbo`, excluding node_modules and `design/`) for `onboarding/tour`, `onboarding-tour` and `OnboardingTour` (Maestro flows included) and fix what you find.

## Gates (from `C:/tbo/apps/mobile`)

`npm run lint && npx tsc --noEmit && npm test`
Report: files changed/deleted, commands with the last lines of real output (test totals), anything you could not do or changed.

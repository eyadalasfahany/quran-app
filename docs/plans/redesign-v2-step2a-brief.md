# Redesign v2 · Step 2a brief: chat button always shown, unavailable state

ADR 0116 decision 4 (supersedes the ADR 0107 gate). Frame: `screens/frames/redesign-v2/FiqhUnavailableV2.html`
(approved 14 Dec 2026). Depends on step 1 (`V2IconTile` in `src/shared/ui`).

The tab bar's look already matches v2 (64 pt glass capsule, 16 pt sides, `glassSelected` pill, 64 pt circle 8 pt from
the bar): **do not restyle `FloatingTabBar`, `FloatingTabBarItem` or `FloatingTabAccessory`.** Which items the bar holds
stays as today when the circle shows (developer: «keep items with chat as is now»).

## 1. Always show the fiqh circle

- `apps/mobile/app/(main)/_layout.tsx`: `fiqhShown` becomes the constant `true`: delete the `useFiqhStatusStore` read and
  its import, and inline `true` where `fiqhShown` was used (keep the logic readable; remove dead branches only where the
  condition is now constant). Keep `useFiqhStatusRefresh()`: the store still drives the screen's state.
  Update the doc comment: the circle always shows (ADR 0116 decision 4).
- `src/core/layout/useListenInTabBar.ts`: `fiqhShown` is always true, so `useListenInTabBar()` returns `rail`. Remove
  the store import; update its comment and `useListenInTabBar.test.ts` (rail true → true, rail false → false; no store
  cases left).
- Any test that set `enabled` to hide or show the circle in `_layout` tests: update to the new behaviour (the circle is
  always present). Search: `grep -rn "fiqh-tab\|setEnabled\|enabled:" src app --include=*.test.tsx`.

## 2. Unavailable state instead of the redirect

- New `src/features/fiqh/components/FiqhUnavailable.tsx` + `FiqhUnavailable.test.tsx`: props `{ onRetry: () => void;
  retrying?: boolean }`. Centred column (the frame): `V2IconTile` 72 pt (radius 22) with the `chat` / `text.bubble`
  icon (same names as `FIQH_ICON` in `_layout.tsx`), title (Amiri bold 26, `accessibilityRole="header"`), body 15 muted,
  then a `Button` (existing, primary) «حاول مرة أخرى». Spacing 14 between items, horizontal padding 32, and bottom room
  for the tab bar using the existing clearance helper (`tab-bar-clearance.ts`, see how other tab screens pad).
- `app/(main)/(fiqh)/index.tsx`: when `enabled` is false render `<FiqhUnavailable onRetry={…} />` inside the same screen
  wrapper `FiqhAskScreen` uses (read it; use `Screen` if that is what it uses), instead of `<Redirect>`. `onRetry` calls
  `getFiqhStatus()` from `features/fiqh/api/fiqh-api` and, when it returns a boolean, `setEnabled(result)`; `retrying`
  is true while the call runs (the button shows its busy/disabled state if `Button` supports one; otherwise disabled).
- Previous questions stay where they are: nothing is deleted while unavailable.

## 3. i18n (ar + en, under the top-level `fiqh` block of `src/core/i18n/locales/*.json`)

| key | ar | en |
| --- | --- | --- |
| `fiqh.unavailable.title` | مساعد الفقه غير متاح الآن | The fiqh assistant isn't available now |
| `fiqh.unavailable.body` | يعود المساعد حين يُفعَّل على الخادم. أسئلتك السابقة محفوظة. | It comes back when it is turned on again. Your earlier questions are kept. |
| `fiqh.unavailable.retry` | حاول مرة أخرى | Try again |

## 4. Docs

- `docs/adr/0107-fiqh-assistant-production.md` already carries the «Superseded 14 Dec 2026» note: leave it.

## 5. Tests and gates

`FiqhUnavailable.test.tsx`: render (title, body, button), retry press calls `onRetry`, `retrying` disables the button,
Arabic and English, header role. Route test (create `app/(main)/(fiqh)/index.test.tsx` if none exists, following another
route test's mocks): enabled → `FiqhAskScreen`; disabled → unavailable state, no redirect; retry success flips to the ask
screen.

From `apps/mobile` in **PowerShell**: `npm run lint; npx tsc --noEmit; npx jest src/features/fiqh src/core/layout app`.
Report files, real gate output, deviations.

# Mobile app (Expo SDK 58, TypeScript)

Spec: `docs/technical-spec.md` §4 (structure and responsive layout), §6 (SQLite), §7 hop 3 (content sync), §11 (user sync), §12 (reader, audio, search), §14 (device matrix).

## Structure

- `app/` holds Expo Router routes only. Routes stay thin: read params, render a feature screen.
- `src/core/` holds api, db, sync, layout, theme, i18n, storage, telemetry.
- `src/features/<feature>/` holds `components/`, `hooks/`, `data/` (repositories) and `store.ts` only when needed.
- `src/shared/ui/` holds design-system components, built from `quran-app-design-system.html` and `screens/` (ADR 0010, 0075) when a phase first needs them.
- Colors, spacing, radii and type come from `@quran/design-tokens`, which is transcribed from the HTML design system. No raw hex values in components. Read them through `useTheme()` from `src/core/theme`.
- Text styles set the per-weight family (`IBMPlexSansArabic-Bold`) and never `fontWeight`; on Android a weight on top of a bold face can fake-bold it.
- Motion follows spec §12 ("Motion").
  - Tabs are native components with system motion on iOS in tall windows. Android draws the floating tab bar from `#Main` with `expo-router/ui` headless tabs (ADR 0033). In a short window both platforms draw the vertical tab rail with the same headless tabs (ADR 0036). The full player is a transparent modal with its own slide-up and drag-to-dismiss, built like the reader sheets (developer, 29 Oct 2026). Reader sheets are custom cards in a transparent modal (ADR 0013).
  - Custom motion uses `src/core/theme/motion.ts`:
    - `timing('instant' | 'fast' | 'standard' | 'slow')` for opacity and color.
    - `spring()` for position, size and drag release.
    - `useSlideUp()` for custom overlays; it fades when Reduce Motion is on.
  - No raw durations in components.
  - Glass never fades; switch its style, and without animation when Reduce Motion is on.
- Jest uses `react-native-reanimated/jest/resolver`, so tests import the real Reanimated; mock only `useReducedMotion` when a test needs it.
- The UI font is IBM Plex Sans Arabic in `assets/fonts/IBMPlexSansArabic/` (OFL, licence alongside). Load only the weights the design uses.
- Interface copy lives in `src/core/i18n/locales` (`ar.json`, `en.json`). Arabic is the default for now, whatever the device language; English is used only when the reader has saved it. The choice is the MMKV key `locale`. Switching calls `I18nManager.allowRTL` and `forceRTL`, then reloads (`DevSettings.reload` in dev, `Updates.reloadAsync` in a release build). `allowRTL(false)` is required for English, because `forceRTL(false)` does not force LTR on an Arabic device. On iOS, `setLocale` and startup (`ensureDirection`) also write `AppleLanguages` to `[locale]` via `Settings.set` (`src/core/i18n/app-language.ts`), so UIKit's native chrome (the tab bar order) mirrors with the saved language; UIKit reads that only at process launch, so it takes effect on the next cold start. UIKit can only pick a language that has an lproj folder, so every language needs an entry in `locales` in `app.config.ts`. Natural text alignment follows that launch-time language and lags an in-app switch, so interface text never relies on it: `UiText` defaults to `textAlign: 'left'` (React Native flips it under RTL), and the search fields set `'left'` in LTR, and on iOS under RTL use `inputTextAlignment` (`arabicTextDirection`), because iOS's natural alignment follows the system language and drew the placeholder on the left on English-language phones. Arabic content in an English screen uses `arabicTextDirection` (`src/shared/ui/textStyles.ts`) so it stays right-aligned and RTL.
- API base URL comes from `EXPO_PUBLIC_API_URL` in `apps/mobile/.env` (copy `.env.example`): `http://localhost:8000` on iOS simulators, `http://10.0.2.2:8000` on Android emulators.
- API types come from `@quran/api-contract`. Never hand-write a type for an API payload. Type route paths with `satisfies keyof paths`, so a renamed route fails `tsc`.

## Components and screens (rule)

- **Confirmations:** an in-app confirmation uses `ConfirmDialog` (`src/shared/ui`), not `Alert.alert`, so it follows the app theme and reading direction (developer, 1 Nov 2026; ADR 0034).
- **Components:** every UI component lives in its own file:
  - Design-system pieces in `src/shared/ui/<ComponentName>.tsx`.
  - Feature pieces in `src/features/<feature>/components/<ComponentName>.tsx`.
- **Tests:** each component has its own colocated test, `<ComponentName>.test.tsx` (React Native Testing Library). It covers:
  - Render with default props, and each variant.
  - Interaction: presses and callbacks.
  - RTL: render under Arabic and English.
  - Accessibility: role, label and state.
  - Theme tokens: no raw hex values.
- **Screens:** screens (`app/` routes and `src/features/<feature>/screens/`) only compose components and wire data. Layout containers are fine; one-off styled UI blocks inside a screen are not. Extract them into a component with its own test.
- **Design:** all UI follows the `apple-design` skill (`.agents/skills/apple-design/SKILL.md`, Apple HIG), as interpreted by spec §12.
  - Read it before building UI, and check against it before done.
  - That means 44 pt touch targets, Dynamic Type, contrast, RTL mirroring, Reduce Motion and Reduce Transparency, and VoiceOver and TalkBack labels.
- **Review against the HTML:** every review compares the built UI with its frame in `screens/frames/<section>/<FrameId>.html` and the tokens in `quran-app-design-system.html`. It must be identical unless the developer has approved a difference (an ADR or the step brief). A mismatch fails the review. The reviewer also views the frame at `design/<stack>/<Screen>/index.html`; its derived variants are drafts, and a mismatch with one is a question for the developer (ADR 0087). New or changed designs are drawn in `screens/frames/`, rebuilt into `design/`, and never hand-edited there.
- **Visual check:** the review also screenshots the running app on the **iPhone 17 simulator** (`xcrun simctl io booted screenshot`) and compares it with the frame rendered at 390 × 844 by `packages/design-tokens/scripts/frame-shot.py <frame-id> <out.png>`. Tests and style values alone don't pass a UI review.
- **Delegation:** implementation goes to a subagent on the cheapest available model (Haiku); the orchestrating agent briefs it and reviews the diff.
- **Existing gap:** `Sidebar` and `SidebarItem` (Phase 0) are tested through `__tests__/sidebar-glass.test.tsx` and the router test, not by colocated per-component tests. Add those the next time either component changes.

## Where state lives

| State | Home |
| --- | --- |
| Quran text, layouts, tafsir, timings | `content.db` via feature repositories (Drizzle) |
| Bookmarks, highlights, notes, khatma, settings, outbox | `user.db`, Drizzle `useLiveQuery` |
| Hadith collections (ADR 0042) | `content.db` via feature repositories; saved hadith and last-read place in `user.db` |
| Account, online lookups, deferred HadeethEnc browsing | TanStack Query |
| Player queue, active ayah and word, repeat | Zustand `playerStore` |
| Last-read verse and page, onboarding flags, theme | MMKV (read before the DB opens) |
| Auth token | `expo-secure-store` |

`content.db` can be deleted and rebuilt at any time. Never write personal data to it.

## Responsive layout (phones, iPad, foldables)

- Use `useWindowClass()` → `compact` (< 600), `medium` (600–839), `expanded` (≥ 840). Never `Platform.isPad`, never device names. A one-step resize stays in the current class until the width clears the boundary by 16; a jump across both boundaries takes the new class immediately.
- Compact and medium, tall windows: native bottom tabs on iOS and the floating bar on Android (ADR 0033). A short window (under 480 pt high, a landscape phone) shows the five tabs as a vertical rail on the start edge, on both platforms (ADR 0036, developer 1 Nov 2026). `tabBarMode(platform, short)` picks the implementation. Screens clear the rail on the start side (`TabRailContext`), not the bottom. Expanded: the same tabs with the bar hidden, plus `Sidebar` (300 pt, from the expanded-window drawing). The sidebar navigates the same routes, so the active tab survives the switch. iOS 26's adaptable sidebar is not used; its breakpoint is not 840, and Android tablets share this sidebar.
- `useGlass()` is true only when Liquid Glass is available and Reduce Transparency is off. Otherwise a glass surface is solid `glassFallback` with a `line` hairline.
- Compact: sheets. Medium: centered column, large sheets. Expanded: one centered scrolling column, never two columns of content (ADR 0140 §11); a side panel opens only on a tap in Azkar and Seerah.
- Ayah actions, tafsir and word meanings are a bottom sheet on every window, full width from 600 up (`SheetHost` `fullWidth`, ADR 0146). Every other sheet is a centred card as wide as the content column (`CONTENT_COLUMN_MAX_WIDTH`, 720). A landscape phone keeps the 560 card for all.
- Reading and Focus columns cap at about 720 pt. Mushaf page width is the reader's column minus the safe-area insets and gutters, no 600 cap (ADR 0090 amendment, item 7). Page zoom (`mushafZoom`, 100% to 300%) re-wraps the page's word shapes into centred lines on that same width; it never scrolls sideways (ADR 0090 amendment, items 9 and 15).
- Any resize, rotation, fold or unfold must keep the top visible verse via `useReadingAnchor`.
- No orientation locks. iPad declares all four orientations.

## Quran rendering rules

- Quran text renders only in its Quran font, exactly as stored. Never ellipsize, truncate or reflow an ayah into the UI font.
- Each ayah's accessibility label is its Imla'i text plus the ayah number.
- Audio follows the layout direction (ADR 0012), so it mirrors between Arabic and English. In Arabic, progress bars fill from the right with elapsed time on the right, and next ayah sits on the left with its glyph pointing left. In English all of it mirrors. The play glyph never flips: it points right in both languages (ADR 0029), and every play control shows pause while its audio plays (ADR 0025).

## Dependencies and checks

- Add Expo-managed packages with `npx expo install`. Expo's pinned version wins over npm's latest. Dev tools still go in `devDependencies` (`npx expo install` drops `--dev` here).
- React and `react-dom` are pinned by `overrides` in the root `package.json`, so npm workspaces can't hoist a second React. Update them there whenever an SDK upgrade moves React.
- `app.config.ts` reads `APP_VARIANT` (`development` by default, set per profile in `eas.json`) to choose the bundle ID and scheme.
- Budgets: cold start to last-read ayah < 1.5 s on a mid-range Android, audio start < 1 s, 60 fps scrolling, search < 150 ms.
- Run: `npm run lint && npx tsc --noEmit && npm test && npx expo-doctor`.
- Every user-facing flow is checked in Arabic and English, and on compact and expanded windows.

## Releasing (developer, 6 Nov 2026)

- **OTA by default.** Ship JavaScript, asset and copy changes with an EAS Update (`expo-updates`). Don't make a new store build for them. Publish from `apps/mobile` with the production variables set:

  ```bash
  APP_VARIANT=production EXPO_PUBLIC_API_URL=https://app.taybah-app.com \
    npx eas-cli update --channel production --environment production --message "<what changed>"
  ```

  `eas update` doesn't read the `env` block of the `production` profile in `eas.json`. Without these two variables it bundles the dev config (the `.dev` bundle ID, no API URL), and its runtime version matches no store build. Check that the runtime versions it prints equal the store builds' fingerprints.
- **A store build is needed only when the native layer changes:**
  - a package installed or upgraded with `npx expo install` or npm
  - a config plugin added or changed
  - a native field in `app.config.ts`: permissions, entitlements, `ios` or `android` keys, `plugins`
  - an Expo SDK upgrade
- **Why:** `runtimeVersion` uses the `fingerprint` policy. An update reaches only the store builds with the same fingerprint, and the rest never see it. Check before publishing: `npx eas-cli fingerprint:compare` against the latest production build. If it differs, make a build instead.
- **Version:** an OTA update keeps the store version (`version` in `app.config.ts`). Bump it only with a store build.
- **Before publishing**, run the mobile checks (`npm run lint && npx tsc --noEmit && npm test`).
- **Local store builds:** always prefix with `EAS_NO_VCS=1`, e.g. `EAS_NO_VCS=1 EAS_PROJECT_ROOT=../.. npx eas-cli build --platform all --profile production --auto-submit`. Without it EAS packs through Git and uploads `.git` despite `.easignore`; `EAS_PROJECT_ROOT=../..` keeps the workspace root in the upload (developer, 17 Dec 2026).
- **Store release:** bump `version`, add `infra/store-release/release-notes/<version>/{ar,en}.txt`, push tag `mobile-v<version>`. `mobile.yml` runs the checks, builds both apps, sets What's New on both stores and sends them for review (ADR 0079, `docs/runbooks/store-release.md`).

## Text fields and pop-ups (22 Dec 2026)

- **Every text field stays above the keyboard.** Put its screen or sheet in `KeyboardAvoider` (`@/shared/ui`), or use `KeyboardAwareScrollView`; `SheetHost` already has one. The app draws edge to edge, so Android never shrinks the window by itself. Do not use React Native's `KeyboardAvoidingView` directly.
- **Never leave a screen, push a screen or open another pop-up while a `Modal` is still closing.** On iOS the second one is dropped, or an invisible layer stays over the app and takes every touch (nothing scrolls until a restart). Act in `onHidden` (`useModalHidden`, `ConfirmDialog.onHidden`), and take the pop-up slot (`useAppPopupStore`) until then. The same holds for a route shown as a transparent modal (the player, the sheets): a pop-up that opens by itself also waits for `useRouteSettled` (`@/core/layout`), so it never opens while the player or a sheet is still being removed. `useRouteSettled` also waits for every open sheet and dialog, including one opened inside a screen (`useModalsSettled`, `@/core/layout/open-modals`). A new `Modal` must count itself with `useModalHidden` or `useModalPresence`. `ModalSheet` runs `closeThen` and `onClose` only after it has gone, so they may push a screen or unmount it.

# Redesign v2 · Phase A brief: the v2 look for every screen at once (tokens + shared components)

ADR 0116 decision 11 (developer, 14 Dec 2026: every screen gets the v2 look, approved in advance). The v2 system is
defined by `screens/frames/redesign-v2/*.html` and the `.v2*` block at the end of `screens/screens.css`. This phase
changes the shared layer only, so every screen that composes it changes together. Screen layouts, routes, data,
behaviour and Quran text do not change.

## 1. Tokens (`packages/design-tokens/src/colors.ts` + line 3 of `quran-app-design-system.html`, in step)

| token | light | sepia | dark |
| --- | --- | --- | --- |
| `surfacePage` | `#f7f3ea` (was `#fbf8f1`) | `#f1e6cf` (was `#f4ead5`) | `#0e1715` (was `#121d1a`) |
| `line` | `#eddfb9` (was `#e7dfcc`) | `#e3cf9f` (was `#e0d0b0`) | unchanged `#2a3a34` |

The high-contrast overrides (`line`, `lineStrong` …) stay as they are. Then regenerate the Swift tokens with the
package's script (see `packages/design-tokens/package.json`) and run `npm run check:html -w @quran/design-tokens`
(0 mismatches). Any test that asserts the old hex values: update it to read the token, not a new literal.

## 2. Shared components (`apps/mobile/src/shared/ui/`), keep every prop, role, label and testID

Restyle to the v2 component they correspond to (reuse the `V2*` components or their exact values):
- `Card` → `V2Card` look: radius 24, 1 pt `line` border, `surfaceRaised`, the v2 soft shadow (`theme.shadows` entry
  closest to `0 8px 20px -8px` gold 7%; add a `card` shadow token to the design tokens if none is close, in both files).
- `ListRow` → `V2ListRow` look: min 56, 16/14 padding, optional 40 pt icon square radius 12 (`fillSecondary` + `brand`
  ink when the caller gives no tone), title 15 medium, subtitle 13 muted, chevron 16. Grouped lists (where a screen
  stacks `ListRow`s inside a `Card`) get hairline `line` dividers inset to the title.
- `Button` → primary = brand pill (radius full, min 44, 15 semibold), secondary = `surfaceRaised` pill with 1 pt `line`
  border and brand label, destructive keeps `danger`. Sizes unchanged.
- `IconButton` → 44 pt round, `surfaceRaised` + 1 pt `line` (variant `plain` keeps no background).
- `Chip` → `.v2-chip`: pill, `highlightGold` 80% fill, `goldInk` label 13 medium; selected = brand fill, onBrand label.
- `SegmentedControl` → track `fillSecondary` pill, selected segment `segmentSelected` pill with the soft shadow, label
  brand when selected.
- `ScreenHeader` / `SheetHeader` → title Amiri bold (ScreenHeader 28/36, SheetHeader 22), actions as the new
  `IconButton`; «تم»-style text actions in `gold`.
- `SearchField` / `SearchBar` / `SearchButton` → pill field, `surfaceRaised`, 1 pt `line`, 44 min.
- `EmptyState` → 72 pt `V2IconTile` (size 72) in place of the bare 48 pt icon; title Amiri 22.
- `ToggleRow`, `HighlightRow`, `DownloadRow`, `SearchResultRow`, `SearchCategoryRow`, `ActionTile`,
  `OnboardingRadioCard`: follow the row / tile looks above.
- `ConfirmDialog*`: radius 28 surface, Amiri title, pill buttons.
- `Screen` background `surfacePage` (the token change does it; check nothing hard-codes `surface` for the page).
Do not change: `QuranText`, `AyahMarker`, `AyahEndMark`, `SurahCartouche`, `Rosette`, `NumberMedallion`, the splash
and logo files, `GlassSurface`, the tab bar components.

## 3. Tests and gates

Update each touched component's own test for the new look; screen tests that assert old style values must be updated
to the new tokens, never weakened. From `apps/mobile` in **PowerShell**: `npm run lint; npx tsc --noEmit; npx jest`
(full). Report files, real output, deviations. Then the orchestrator screenshots a sample of screens on the Android
emulator in light, sepia and dark.

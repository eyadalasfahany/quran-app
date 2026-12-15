# Redesign v2 · Step 2g brief: onboarding and the app tour

ADR 0116 decision 7. Frames (approved 14 Dec 2026) in `screens/frames/redesign-v2/`: `OnboardV2Language` (+`Dark`),
`OnboardV2Tour`, `OnboardV2Script`, `OnboardV2Reciter`, `DiscoverV2` (+`Dark`), `DiscoverV2Cards`, `DiscoverV2Tip`,
`DiscoverV2WidgetSheet`. Depends on step 1. Restyle only: same steps, order, words (except the one tour row below),
stores, routes and `testID`s. No package, no data change, no Quran text.

## Onboarding (`src/features/onboarding/**`, `src/shared/ui/Onboarding*`)

- `OnboardingLanguageScreen`: top hero like `HomeHero`'s day gradient (`heroDay*` tokens) with «طيبة» Amiri bold 56 in
  `heroAccent`, the Arabic and English taglines, the `mosque` art at 50% (reuse `src/features/home/art/home-v2-art.ts`
  from step 2b; if 2b has not run, copy only `mosque` into it the same way), and the bottom fade into `surfacePage`.
  Below it, «لغة التطبيق · App language» (Amiri 20) and the two choices.
- `OnboardingRadioCard` (shared): v2 look: radius 20, min 64, selected = `cardGradientEnd` gradient + 1.5 pt
  `goldBright` border + filled brand check circle 22; unselected = `surfaceRaised` + `cardStroke` + outlined circle. Keep
  its props and roles (`radio`, checked).
- `OnboardingStepIndicator` (shared): dots 6 pt, the current one a 20 × 6 brand pill, others `cardStroke`; keep its label.
- `OnboardingFooter`: indicator, then a full-width 52 pt brand pill button (`V2PillButton` if it can stretch; otherwise
  give it a `fullWidth` prop with a test).
- `OnboardingTopBar`: 44 pt round back button (`surfaceRaised` + `cardStroke`) and «تخطي» 15 `gold`.
- `OnboardingTourScreen` / `OnboardingTourTile`: one `V2ListGroup` of non-pressable rows (`role="list"` / `listitem`)
  with the tone squares of the frame (green Quran, listening; gold prayer, azkar, duas; blue hadith, seerah, fiqh; rose
  calendar; neutral khatma, tools). Add the row «اسأل في الفقه» — «إجابات المذاهب الأربعة بنصوص موثّقة من كتبها»
  (icon as `FIQH_ICON` in `app/(main)/_layout.tsx`) after السيرة.
- `OnboardingScriptScreen` / `MushafPreviewCard`: the radio cards with a 44 pt `V2IconTile` (mushaf icon) at the start.
  Keep the preview image if the screen shows one today.
- `OnboardingReciterScreen` / `OnboardingReciterRow`: radio card with a 44 pt round letter avatar (green tone tile/ink)
  and the style as a gold chip; a separate 48 pt round preview button (keep its label and behaviour). The last step's
  button reads «ابدأ» only if a key for it already exists; otherwise keep the current label and report it.

## App tour (`src/features/discover/**`)

- `DiscoverScreen`: back button + title Amiri 28; a gold `V2Card` with `V2Ring` 64 showing «done/total» and a line;
  groups as `V2GroupTitle` + `V2ListGroup` (Quran groups green, worship gold, app neutral). `DiscoverRow`: tick =
  filled brand circle 24 with a check when done (title muted), outlined `goldBright` circle when not; `DiscoverNewBadge`
  = rose chip «جديد».
- `DiscoverCard` / `DiscoverHomeCard` (Home): `V2Card` with a 44 ring, Amiri title, count; up to three rows; actions
  «إخفاء» (muted) and «عرض الكل» (gold). New-features state uses the gold variant; `DiscoverDoneState` = gold card with
  a 52 pt `V2IconTile` check, «أحسنت», line and a «تم» pill.
- `DiscoverTipCard` (+ close and text buttons): brand gradient card (`iconTileStart → iconTileEnd`), radius 22, text
  `heroInk`, step line `heroAccent` 13 semibold, «التالي» a `heroAccent` pill with ink text, «تخطي» `heroInk` 75%,
  close 44 pt. The arrow points at the target from whichever side it is placed today (keep the placement logic).
- `DiscoverWidgetSheet`: header with a 44 `V2IconTile`, Amiri 24 title, body, then the iPhone and Android steps each in
  a plain `V2Card` with numbered gold circles (`tileGold`/`tileGoldInk`), and a full-width «تم» pill.

## i18n (ar + en)

`onboarding.tour.fiqh.title` «اسأل في الفقه» / "Ask about fiqh"; `onboarding.tour.fiqh.body` «إجابات المذاهب الأربعة
بنصوص موثّقة من كتبها» / "Answers from the four schools, quoted from their books". Reuse every other existing key.

## Gates

Update each touched component's test for the new look (render, roles, RTL/LTR). From `apps/mobile` in **PowerShell**:
`npm run lint; npx tsc --noEmit; npx jest src/features/onboarding src/features/discover src/shared/ui`. Report files,
real output, deviations from the brief and from the frames.

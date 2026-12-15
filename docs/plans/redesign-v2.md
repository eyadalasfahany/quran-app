# Redesign v2: the new look across the whole app

ADR 0116. Figma reference: file `nwU9tRr75v8RrHunlKaA9U`, page «Screens», the frames outside the numbered sections
(Home · Immersive ×6, Now Playing · Long ayah ×2, Menu ×2). Flow per section (ADR 0087): draw frames in
`screens/frames/` with «(بانتظار الموافقة)» → rebuild `design/` → developer approves → Haiku implements from a brief →
review against frame and simulator screenshot → OTA (store build only if the fingerprint changes).

## Where things stand

- 15 Dec 2026: **Handoff closeout (Windows):** Home tiles equal-height + one-line titles; Menu calendar moved after تابع
  (frames «بانتظار الموافقة»); Home hero glow/idle pulse + scroll parallax (Reduce Motion gated); Y bugs (MenuGrid no
  empty pad, dead default-tafsir row removed, Android pause filled, Qibla ش cleared, `__DEV__` test reminder);
  sheet frames radius 28 + FiqhAsk/ChatEmpty/ChatAnswer/Progress V2 frames drawn; website package A (omit Fiqh, soften
  hadith, keep 9/17); `build-assets.py` regenerated WebPs (AR hero+azkar raw updated; other slides still older);
  Widgets help + pin preview checked on emulator (home-screen pin still needs a manual place). **Still Mac-only:**
  iPhone 17 frame-shot comparison, full EN/AR website recapture, Listen-vs-More tab check.
- 14 Dec 2026: Figma reviewed and compared with `core/Main`, `core/Player`, `menu/MenuSectionsDark`, `menu-cards/MenuV2Dark`.
  Developer decisions recorded in ADR 0116 (accepted 14 Dec 2026).
- 14 Dec 2026: **steps 1 and 2 drawn, awaiting approval.** Frames in `screens/frames/redesign-v2/` (section «التصميم الجديد v2»
  in `screens/index.html`): `HomeV2` (Asr), `HomeV2Isha`, `HomeV2Fajr`, `HomeV2Dark`, `HomeV2IshaDark`, `PlayerV2`,
  `PlayerV2Light`, `PlayerV2More`, `MenuV3`, `MenuV3Light`, `FiqhUnavailableV2`. Shared styles once in `screens/screens.css`
  (`.v2-*`), Figma art in `design-assets/home-v2/`, `player-v2/`, `tabbar-v2/`, component table in
  `quran-app-design-system.html#v2`. `design/` rebuilt; review at `design/redesign-v2/<Frame>/index.html`.
  The build keeps the v2 frames' colour pairs in their own map (`OWN_MAP_PREFIXES`), so they don't change other screens'
  derived dark variants.
- Choices made while drawing (developer to confirm): app font stays IBM Plex Sans Arabic (Figma: Noto Sans Arabic);
  «آية اليوم» shows the whole ayah (the Figma shows part of 13:28; ayat are never truncated); the new Menu keeps
  «التذكيرات» and the moon line (in the calendar card) that today's Menu has; the prayer card leaves the Menu.
- 14 Dec 2026: **steps 1 and 2 frames approved** by the developer («okay continue all»); captions now read «موافَق».
- 14 Dec 2026: **widgets drawn, awaiting approval**: `WidgetsV2`, `WidgetsV2Dark` (small Misbaha, small and medium next
  prayer, medium progress, continue reading, azkar). The developer's screenshots of the doubled widget band (header and
  target text drawn twice) show the layout fixed in `98cb71fb` (7 Dec), which came after the 1.0.5 store build: widgets
  are native, so OTA never reaches them. The fix and the v2 widgets ship together in the next store build.
- 14 Dec 2026: step 1 brief written (`docs/plans/redesign-v2-step1-brief.md`): new tokens (`cardStroke`, `goldBright`,
  icon-tile and hero gradients…) in `colors.ts` and the design-system HTML, and the `V2*` shared components. Gradients use
  the RN `backgroundImage` style (as `ReaderTopFade`), so no new package and no store build. Sent to the Haiku implementer.
- 14 Dec 2026: **onboarding and app tour added to the redesign** (developer). Drawn, awaiting approval:
  `OnboardV2Language` (+ `Dark`), `OnboardV2Tour`, `OnboardV2Script`, `OnboardV2Reciter`, `DiscoverV2` (+ `Dark`),
  `DiscoverV2Cards` (Home card: in progress, new features, done), `DiscoverV2Tip` (in-screen tip), `DiscoverV2WidgetSheet`.
  Same steps, words and order as today; the tour list adds «اسأل في الفقه», since the chat button is now always shown.
- 14 Dec 2026: the developer reports the Figma file changed and some section details are missing. Re-review blocked:
  the Figma MCP Starter plan's call limit was reached. Earlier exports cover only Home, Player and Menu.
- 14 Dec 2026: **all frames approved** («yes all approved and apply all»): widgets, onboarding and app tour; and the
  open choices decided (ADR 0116 decisions 7–10): «آية اليوم» chosen by date across the whole Quran, the reciter heart
  (local `reciter_favorites` table), «الاستماع» back in the bar beside the chat (except compact iOS 26.1+ until a
  simulator check).
- 14 Dec 2026: **step 1 done** (tokens + `V2*` components, reviewed) and **step 2a done** (chat always shown,
  unavailable state). Step 2b (Home) in progress.
- **Queue** (one at a time, they share the i18n files): 2b Home → 2e «آية اليوم» → 2c Player + «•••» + heart → 2d Menu →
  2f Listen in the bar → 2g onboarding and tour → widgets (store build) → step 11 website (screenshots from the running
  app). Briefs: `docs/plans/redesign-v2-step*.md`.
- 14 Dec 2026: **whole app approved in advance** (ADR 0116 decision 11). Order after the queue above: **Phase A**
  (tokens + every shared component, brief `redesign-v2-phaseA-global-brief.md`) → section passes for screen-specific
  components (steps 3–9 below) → website (step 11) → **test pass**: full Jest, lint, tsc, `composer qa`, the Android
  emulators (Pixel 8, Taybah_Small, Taybah_Fold, Taybah_Tablet) in light/sepia/dark, Arabic/English, every screen,
  notifications and widgets; iOS on the developer's Mac (no iOS simulator on Windows).
- Figma re-review pending (developer reports changes; MCP call limit reached): apply the differences as a follow-up.
## What the new look is (from the Figma)

- **Cards:** cream/gold gradient surfaces in light (`#fffdf8 → soft gold`), deep green-black in dark, 24px radius,
  thin warm stroke; subtle star/girih line ornament in corners.
- **Icon tiles:** solid brand-green rounded square with a light glyph (light theme); tinted square per group in dark
  (gold = worship, green = Quran, blue = knowledge, pink = calendar).
- **Section groups:** coloured dot + title, then one grouped list card with dividers and chevrons (Menu).
- **Progress:** gold gradient bars and rings; ring with percentage in the centre.
- **Primary button:** brand-green pill with chevron (e.g. «متابعة القراءة»).
- **Hero:** full-bleed gradient sky by prayer time (day green, night blue with stars), arc with sun/moon, mosque
  silhouette, prayer timeline with icon chips; the next prayer is the white chip.
- **Tab bar:** glass bar (`glass-fill`, `glass-stroke`, `Glass/Regular` blur + shadow), pill selection
  (`glass-selected`), labels `UI/Label` Noto Sans Arabic Medium 12/16. Items unchanged (ADR 0116 decision 3).
- Tokens unchanged; new component-level values go into `quran-app-design-system.html` first.

## Steps

Each step: frames → approval → brief → implement → review. Tick with date when done; never delete ticked items.

1. [ ] **Visual language** — add the v2 components to `quran-app-design-system.html`: card (light/dark), icon tile
   (4 accents), grouped list, section header with dot, progress bar and ring, primary pill button, glass tab bar and
   chat button, hero sky (3 times of day). Code: shared components in `apps/mobile/src/shared/ui/` with tests.
2. [ ] **Home, Player, Menu, tab bar** (Figma covers these):
   - `core/Main` → Home v2 (Asr, Isha, Fajr; light, dark), plus `HomeNextPrayerNoLocation`, `HomeDailyProgressEmpty`,
     `states/HomeDark|HomeEnglish|HomeAndroid`, `loading/LoadingHome`, `expanded/ExpandedHome*`.
   - `core/Player` → long-ayah player (dark, light), `PlayerReciters`, `PlayerReciterDownloading`,
     `loading/PlayerBuffering`, plus a new «•••» sheet with speed and ayah range (ADR 0116 decision 5).
   - `menu/*`, `menu-cards/*` → Menu v2 (dark, light, English); the prayer card leaves the Menu (now in Home).
   - Tab bar + chat button restyled; chat always shown, unavailable state on `fiqh/FiqhError` style (ADR 0116 decision 4).
3. [ ] **Reader**: `core/Mushaf*`, `AyahSheet*`, `ReaderSettings*`, `reading/*`, `tablet-reader/*` (chrome only; page
   rendering untouched).
4. [ ] **Azkar, Sibha, Duas**: `azkar/*`, `home/Sibha*`, `home/HomeAzkar*`, `duas/*`.
5. [ ] **Hadith**: `hadith/*`, `hadith-daily/*`.
6. [ ] **Salah and prayer guide**: `salah/*`, `prayer-guide/*`.
7. [ ] **Seerah, Names, Hijri, Moon**: `seerah/*`, `names/*`, `hijri/*`, `moon/*`.
8. [ ] **Fiqh chat**: `fiqh/*` (look only; answer rules unchanged).
9. [ ] **The rest**: `entry-points/*`, `onboarding/*`, `khatma-account/*`, `states/*`, `loading/*`, `home/WhatsNew*`,
   `home/DailyGoalsSheet`, settings and search screens.
10. [ ] **Widgets and watch**: `widgets/*` (native; store build, so batched last).
11. [ ] **Website** (`website/`, developer 14 Dec 2026): restyle the site to the v2 look (cards, gold accents, prayer-sky
    hero), list every app feature, and replace the screenshots with ones from the approved v2 frames (rendered by
    `frame-shot.py`, later from the shipped app). Runs after step 2 is approved, so the screenshots show approved designs.
12. [ ] **Every window and platform** (developer, 14 Dec 2026: «make sure the responsiveness, ios and android»): each step
    draws or checks compact, medium, expanded and landscape (derived variants in `design/` first; hand-drawn where the layout
    changes, e.g. Home on an iPad), and its review runs on iOS (iPhone 17 simulator, iPad) and Android (phone emulator,
    tablet or foldable). Sepia is checked with every step.

## Risks

- Home hero art (mosque, sky) must be vector or a shared asset in `design-assets/`, never base64 in a frame.
- Larger Home: keep the hero cheap to render (no per-frame animation of stars when Reduce Motion is on).
- Moving the Menu's prayer card to Home changes reminders/permissions entry points; check no-location and denied states.

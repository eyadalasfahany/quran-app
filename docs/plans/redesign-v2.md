# Redesign v2: the new look across the whole app

ADR 0116. Figma reference: file `nwU9tRr75v8RrHunlKaA9U`, page «Screens», the frames outside the numbered sections
(Home · Immersive ×6, Now Playing · Long ayah ×2, Menu ×2). Flow per section (ADR 0087): draw frames in
`screens/frames/` with «(بانتظار الموافقة)» → rebuild `design/` → developer approves → Haiku implements from a brief →
review against frame and simulator screenshot → OTA (store build only if the fingerprint changes).

## Where things stand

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
- **Next:** developer approval of the v2 frames → briefs for step 1 (shared components) and step 2 (screens) → Haiku
  implementation → review on the iPhone 17 simulator and the Android emulator → OTA. Then step 3.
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

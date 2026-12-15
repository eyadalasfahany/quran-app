# ADR 0116: Redesign v2 (the "Immersive" look) across the whole app

Date: 14 Dec 2026 · Status: **Accepted** (developer, 14 Dec 2026; each section's frames still need approval) ·
Amends ADR 0010 (design source), ADR 0107 (fiqh tab visibility). Flow: ADR 0087. Plan: `docs/plans/redesign-v2.md`.

## Context

The developer drew a new look in Figma (file `nwU9tRr75v8RrHunlKaA9U`, page «Screens», frames outside the numbered
sections): Home · Immersive (Asr, Isha and Fajr skies, light and dark), Now Playing · Long ayah (dark, light) and Menu
(dark, light). The colour tokens are unchanged (`brand #1f4d40` / `#8cc5af`, `inkMuted`, glass fill and stroke match
`packages/design-tokens/src/colors.ts`). What changes is components and layout. Developer, 14 Dec 2026: «apply this new
design in all the application … update all the application screens».

## Decisions

1. **Scope: every screen, section by section** (developer, 14 Dec 2026). Shared tokens and components first, then
   Home, Player, Menu and the tab bar, then one feature section at a time. Each section follows ADR 0087: frames →
   approval → code → review → OTA.
2. **Figma is the reference for the new look; `screens/` stays the source of truth** (ADR 0010 unchanged in that
   respect). Every Figma frame is redrawn as an HTML frame in `screens/frames/`; screens Figma does not cover are
   restyled from the same components and approved before code.
3. **Tab bar: keep today's items, restyle them** (developer, 14 Dec 2026: «keep items with chat as is now but update the
   UI to new design»). The five tabs stay (الرئيسية, المصحف, مصحفي, الاستماع, القائمة) with the chat (fiqh) button as
   its own round button beside the bar. Only the look changes (Figma's glass bar, pill selection, new icons).
4. **The chat button is always shown** (developer, 14 Dec 2026). This replaces ADR 0107's "the tab follows the API":
   the app still reads `GET /api/v1/fiqh/status`, but `enabled: false` (or an older API without the route) now shows the
   chat screen's unavailable state instead of hiding the button.
5. **Player: playback speed and ayah-range repeat move into the «•••» menu** (developer, 14 Dec 2026). The new player
   shows slider, sleep timer, previous, play/pause, next and repeat inside one card, plus a reciter card with «تغيير».
6. **Quran text in the new cards is real text**: the Home page thumbnail, the player's long-ayah card and «آية اليوم» render
   the device's Quran text through the existing renderers, never an image or retyped string (non-negotiable 1).
7. **Widgets, onboarding and the app tour are part of the redesign** (developer, 14 Dec 2026, frames `WidgetsV2*`,
   `OnboardV2*`, `DiscoverV2*` approved). Widgets are native, so they ship in the next store build, which also carries the
   fix for the doubled widget band (`98cb71fb`). Onboarding keeps its four steps; the tour list adds «اسأل في الفقه». *Amended by ADR 0119 (15 Dec 2026): first launch is three steps (language, script, reciter) with no tour; each tab shows a one-time intro sheet instead.*
8. **«آية اليوم» on Home** (developer, 14 Dec 2026: «apply all»). The ayah is chosen by date, not by hand: day *n* since
   a fixed epoch shows the ayah at index *n* mod 6,236 in mushaf order, the same for every user on the same local date.
   No ayah is hand-picked and nothing is generated (non-negotiable 6); the text comes from the device's Quran text. Revisit
   if the developer prefers a fixed list.
9. **Reciter favourites (the heart in the player)** (developer, 14 Dec 2026). A new local-only table `reciter_favorites`
   in `user.db` (ADR 0027: no sync columns, no outbox), the same shape as `names_favorites`.
10. **«الاستماع» stays in the tab bar beside the chat button** (developer, 14 Dec 2026, as the approved frames show),
    superseding the 6 Dec 2026 rule that moved it to `/listen`. Exception: on compact iOS 26.1+ the native bar draws the
    chat as a separate circle, and iOS may move a sixth tab into «More» there; Listen keeps its `/listen` route on that
    layout until a simulator check shows the native bar holds five tabs plus the circle.
11. **Every screen gets the v2 look, approved in advance** (developer, 14 Dec 2026: «complete all screens and apply these
    changes in all screens … I need to redesign all and approved for all»). The v2 frames in
    `screens/frames/redesign-v2/` define the system (tokens, cards, rows, buttons, headers, sheets, hero). Screens without
    a v2 frame keep their approved layout and frame in `screens/`, and take the v2 tokens and shared components. This is
    an approved difference from those older frames' colours, radii and component styling (CLAUDE.md «Review against the
    HTML»): reviews compare layout and content with the old frame and styling with the v2 system. Quran text, data and
    behaviour do not change. The website follows (step 11), then every screen, feature, widget and notification is tested
    on Android (emulators on this machine) and on iOS (the developer's Mac: no iOS simulator on Windows).

## Consequences

- Many frames change; `design/` is rebuilt after each section (ADR 0087), so commits are large but generated.
- ADR 0107's visibility rule is superseded by decision 4; the status endpoint stays.
- No new package is planned; if an illustration needs one, the content plan's version table is checked first.
- Open: the no-location state of the new prayer hero, English and Android variants, iPad/expanded layouts of Home and
  Menu (drawn in their sections, approved before code).

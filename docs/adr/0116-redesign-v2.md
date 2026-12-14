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

## Consequences

- Many frames change; `design/` is rebuilt after each section (ADR 0087), so commits are large but generated.
- ADR 0107's visibility rule is superseded by decision 4; the status endpoint stays.
- No new package is planned; if an illustration needs one, the content plan's version table is checked first.
- Open: the no-location state of the new prayer hero, English and Android variants, iPad/expanded layouts of Home and
  Menu (drawn in their sections, approved before code).

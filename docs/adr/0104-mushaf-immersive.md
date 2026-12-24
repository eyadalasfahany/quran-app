# 0104 — Mushaf immersive: full-height pages, tap for controls, long-press for the ayah

Date: 2026-12-01 · Status: accepted (developer, 1 Dec 2026) · Supersedes ADR 0071 · Amends spec §12 and ADR 0090 (item 18) · Frames `MushafImmersive`, `MushafImmersiveControls` (replace `MushafFullscreenEnter`, `MushafFullscreen`)

## Context

The developer asked for the Mushaf to take the full height of the screen, with a tap showing the buttons and the player, and an ayah opening its sheet. A width-fit printed page is about 590 pt tall on an iPhone 17, in a viewport of about 780 pt, so it scrolls with half of the next page showing. ADR 0071 hid the controls behind a button and kept a tap for the ayah.

## Decision

Answers from the developer, 1 Dec 2026:

1. **Always on.** Mushaf mode opens with the controls hidden: no toolbar, no player bar, no status bar, and no Android navigation bar. The full screen button and its exit button are removed.
2. **A tap toggles the controls.** A tap anywhere on the page, including on an ayah, shows the toolbar and the player bar. A second tap hides them. A hand scroll hides them too. They float over the page, and the page never moves when they show or hide.
3. **A long-press opens the ayah.** A long-press on an ayah highlights it and opens its sheet (or the side panel on an expanded window), as a tap did before. A screen reader's activate still opens the sheet. While VoiceOver or TalkBack is on, the controls stay shown.
4. **Full height.** Where the pack has word data (zoom is available), at 100% zoom, and when the window is taller than the width-fit page:
   - each page fills the viewport (the window inside the top and bottom safe area insets, so no text goes under the Dynamic Island or the home indicator);
   - the glyphs keep their width-fit size, and the space between the 15 lines grows evenly (`spreadPage`, ADR 0090 item 18);
   - the pages scroll freely, with the page divider (page and juz) between them as before. *Amended by the developer, 1 Dec 2026: the first draft snapped one page at a time with no dividers; the developer asked for free scrolling and the dividers.*

   Pages 1 and 2 are centred, not spread. *A landscape phone also opens its lines a little: ADR 0143.* Elsewhere (zoom above 100%, a landscape phone, an iPad portrait whose width-fit page is taller than the window, a pack without word data, the Tanzil fallback), the page scrolls as before. The rule follows the geometry, never the device or the orientation. **Horizontal book paging** (`mushafPageTurn: horizontal`, ADR 0115) is a separate branch: one page per viewport width with `pagingEnabled`, still with no sideways pan inside a page.
5. **Audio.** It keeps playing with the controls hidden. The return pill still shows when the recited ayah is off screen, and the follow keeps the recited line in view as before.
6. **Android back** leaves the reader as on any screen: the hidden controls are the normal state, not a mode to exit.
7. **Not saved.** Each reader opens with the controls hidden. Reading and Focus are unchanged.

## Consequences

- The `reader.toolbar.enterFullscreen` and `exitFullscreen` strings, `MushafFullscreenExit` and the toolbar's full screen button are removed. `useMushafFullscreen` becomes the controls' shown or hidden state.
- A long-press is less discoverable than a tap. The Discover tip for Mushaf says so.
- Shipped as an EAS update (1 Dec 2026): the 1.0.5 store builds already carry Skia, and the iOS and Android fingerprints matched the local project.
- A touch on an ayah washes it after a short press delay, so the reader sees which ayah a long-press will open (developer, 1 Dec 2026).

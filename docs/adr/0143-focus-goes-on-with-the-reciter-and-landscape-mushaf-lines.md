# 0143 — Focus goes on with the reciter, and the Mushaf's lines open on a landscape phone

Date: 2026-12-24 · Status: accepted (developer, 24 Dec 2026) · Amends ADR 0037 (rule 1, in Focus only) and ADR 0104 item 4

## Context

- «in focus mode, when the reciter goes to the next ayah it doesn't get highlighted automatically». Next and Previous in Focus move the recitation, and they also paused the following. The recited ayah was then the one on the stage, so the return pill did not show, and nothing turned the following back on. The same happened after a small drag of the stage. Turning the page by one ayah left Focus behind from the ayah after.
- «increase the space between lines a bit when on landscape on mobile phones», on the Mushaf page, not in Reading or Focus.

## Decision

1. **Focus.** Focus shows one ayah. While following is paused, it starts again when the recitation leaves the ayah on the stage, or reaches it. An ayah the reader turned to on their own, away from the recitation, stays until the return pill or a play command, as ADR 0037 says. Mushaf and Reading are unchanged.
2. **A pause keeps the ayah.** Focus keeps the last followed ayah when the player pauses or buffers, instead of going back to an older one.
3. **Mushaf in a short window** (under 480 pt high, ADR 0036), at 100% zoom, with a pack that has word data: each page is drawn 12% taller (`SHORT_WINDOW_PAGE_STRETCH`) through `spreadPage`. The glyphs and the page width do not change; only the space between the lines grows, and the page scrolls. Pages 1 and 2 are centred, not spread, as in portrait.

## Consequences

- Taps, highlights, tajweed colours and the recited word use the spread layout's geometry, as the full-height portrait page does.
- An iPad and a portrait phone are unchanged.
- The 12% is one constant, to be adjusted after the developer sees it on a phone.

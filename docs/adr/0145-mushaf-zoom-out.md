# 0145 — Zooming the Mushaf page out, and a retry for missing word meanings

Date: 2026-12-24 · Status: accepted (developer, 24 Dec 2026) · Amends ADR 0090 items 7, 9 and 15, and ADR 0123

## Context

The printed page takes the full width of the window (ADR 0090 item 7). On an iPad in landscape that shows about six lines at a time, and 100% was the smallest zoom. The developer asked to be able to zoom out.

The «معاني الكلمات» tab also showed its loading lines for ever when its pack was not on the device and could not be downloaded.

## Decision

1. **The zoom goes down to 50%**, in the same 25% steps, by pinch or in the reader settings. 100% stays the default.
2. **Only where the full-width page is taller than the window**: an iPad, an unfolded foldable, a landscape phone. A portrait phone already shows the whole page, so 100% stays its smallest. The window's size decides (`minMushafZoom`), never the device. A smaller stored zoom is kept and draws at that window's smallest.
3. **Under 100% the page is the printed page, narrower and centred.** Its lines are neither re-wrapped nor spread apart. A page shorter than the window is centred in the window's height.
4. **A riwayah without word data stays at 100%**, as for zooming in (ADR 0090 item 10).
5. **Word meanings:** opening the tab without the pack starts a content sync, with the loading lines. If the sync ends without the pack, the tab says so and offers «إعادة المحاولة».

## Consequences

- At 50% an 11-inch iPad in landscape shows about twelve of the page's fifteen lines.
- The zoom is one stored value for every window, as before.

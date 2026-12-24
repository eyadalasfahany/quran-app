# 0146 — The ayah sheet opens from the bottom, full width, on an iPad

Date: 2026-12-24 · Status: accepted (developer, 24 Dec 2026) · Replaces the reader's side panel (spec §4, ADR 0010 tablet frames) · Amends ADR 0013, 0020, 0050 and 0139 item 9 for this sheet only

## Context

On an expanded window (840 pt and up) the ayah options, tafsir and word meanings opened in a 380 pt side panel. The developer asked for the sheet to open from the bottom and take the full width, so the tafsir and the meanings can be read: the panel's column was too narrow, and the tafsir chips filled most of it.

## Decision

1. **One sheet on every window.** Tapping an ayah opens the `/ayah` route's sheet, as on a phone: half the height, then full. Switching to the tafsir or the word meanings lifts it to full.
2. **Full width** on every tall window, medium and expanded. A landscape phone keeps the 560 card (ADR 0036). Every other sheet: see the amendment below.
3. **No side panel in the reader.** The panel, its overlay with the scrim, the docked strip and the toolbar's panel button are removed. The page always has the whole window.
4. **The previous and next bar** is no wider than on a 560 card, so it covers less of the text.

## Consequences

- The page is covered while the sheet is open; it can't be read beside the tafsir.
- The tafsirs are one scrolling row, as on a phone.
- The side panels in Azkar and Seerah are unchanged.
- The `tablet-reader` frames in `screens/` are redrawn with the sheet.

## Amendment, 24 Dec 2026: other sheets match the content column

The developer found the other sheets too narrow on an iPad, and full width too wide. Every sheet without `fullWidth` is now a centred card as wide as the screens' content column (`CONTENT_COLUMN_MAX_WIDTH`, 720) instead of 560. The ayah sheet stays full width, and a landscape phone keeps the 560 card. This replaces the 560 width of ADR 0013 and ADR 0139 item 9 on tall windows.

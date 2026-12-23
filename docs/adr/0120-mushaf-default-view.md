# 0120 — New readers start in the Mushaf

Date: 2026-12-16 · Status: accepted (developer, 16 Dec 2026) · Amends ADR 0090 (Madinah SVG Mushaf), the line «Reading mode is the default on first launch».

## Context

The reader has three views: Mushaf (the Madinah page), Reading (flowing ayahs from the bundled Tanzil text) and Focus. A new install opened in Reading, chosen in ADR 0090 so that a fresh install with no internet could still read: the Mushaf pages are a downloaded pack, and Reading works offline from the bundled text. The developer asked that new readers start in the Mushaf instead (16 Dec 2026).

## Decision

1. **The default view is Mushaf.** `DEFAULT_READER_MODE` (`reader/anchor/reading-anchor.ts`) and `defaultReaderSettings().mode` (`reader/settings-model.ts`) are `'mushaf'`.
2. **Only new readers are affected.** The default applies only when no mode is saved. Anyone who has opened the reader has a saved mode (the reading anchor and the reader settings both store it), so their view does not change.
3. **Before the pack is installed** the Mushaf view shows `MushafDownloadCard`. The selected riwayah's pack already starts downloading at app start (`ensureSelectedMushafDownloaded`, ADR 0090 amendment items 5 and 13), so an online reader usually finds it ready or in progress. Reading stays one tap away in the reader's settings.

## Consequences

- An offline fresh install opens the reader on the download card rather than on text until it has a connection. This is the cost of the change; ADR 0090's offline note is updated.
- Tests that drive Reading-mode UI now set Reading explicitly.

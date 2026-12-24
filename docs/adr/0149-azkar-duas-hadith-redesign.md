# 0149 — Azkar, Duas and Hadith in the v2 look

Date: 2026-12-24 · Status: accepted (developer, 24 Dec 2026) · Extends ADR 0116 · Replaces the layouts of ADR 0031 (Azkar home and reader), ADR 0092 decision 1 (Duas home as one grid) and ADR 0042's hadith screens; replaces the hadith font choice of 8 Nov 2026

## Context

The Mushaf index, the 99 Names and the Misbaha have the calm scene (sky, arch, hills). Azkar, Duas and Hadith only took its colours. Hadith text was drawn in IBM Plex Sans Arabic, an interface face, and the developer found it hard to read. The frames `Azkar*V2`, `Dua*V2`, `Duas*V2` and `Hadith*V2` in `screens/frames/redesign-v2/` were approved on 24 Dec 2026, with the iPad to be kept in mind.

## Decision

1. **Index pages take the arch scene:** Azkar home, Duas home, the hadith index, a collection's books and a book's chapters. The arch keeps its size on every window, a phone in landscape included, and may push the list down.
2. **What the arch holds.** Azkar: the session in progress with «متابعة»; with none, this time of day's session with «ابدأ»; when that one is done, a check and no button. Duas: the title. Hadith index: the cover of the last collection read, its hadith number and «أكمل القراءة» (from `hadith_reading_position`, so nothing new is stored); with nothing read, three covers and the title. Collection and chapters: the book's cover, name and counts.
3. **Lists look like the 99 Names:** arch-numbered cards under one «شبكة / قائمة» switch, remembered for Azkar, Duas and Hadith separately. The five daily Azkar stay a list, and their arch outline fills with gold. Chapters stay a list, because their titles are long and are never cut.
4. **Duas home has three groups:** القرآن الكريم, كتب الحديث, المواضيع. «أدعيتي» is the first card. The HadeethEnc groups open the topics grid.
5. **Inside pages** use a short band of the same scenery, with no arch behind the text. Text sits on a card with its actions. The Azkar counter is a gold ring.
6. **Text:** hadith, dhikr and dua text is Amiri at 27 over 56 (`readerText`), previews 21 over 42 (`readerPreview`). Amiri is already in the app: no font is added and the app does not grow. The hadith reader gains the text-size control. Quran text keeps its own font, size and renderer.
7. **iPad, foldables and tablets** follow the window class, never the device:

   | | Compact | Medium | Expanded |
   |---|---|---|---|
   | Card grid | 2 columns | 3 | 4, in the 960 pt column |
   | «قائمة» | 1 | 1 | 2 |
   | Long-title lists and readers | content column, 720 pt | same | same |

   The scene runs to the window's edges behind the tab rail. The arch grows with the window and its text stays in its middle. The Azkar details panel beside the reader stays.

## Consequences

- `IndexHero`, `IndexCard`, `ArchNumberBadge` (was `SurahNumberBadge`) and `HomeArt` move to `shared/ui`. The Mushaf index, the 99 Names, Home and the Misbaha look the same.
- Religious text, counts, sources, audio, reminders, routes and stored data do not change. JavaScript only, so it is expected to ship as an EAS Update (compare fingerprints first).
- The older `azkar/`, `duas/` and hadith collection frames of these screens are superseded once the screens are built.

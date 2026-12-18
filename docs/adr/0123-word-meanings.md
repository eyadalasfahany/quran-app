# 0123 — Word meanings tab: «الميسر في غريب القرآن الكريم»

Date: 2026-12-17 · Status: accepted · Amends ADR 0014 (no word meanings), spec §6, §7, §12, the content plan

## Context

ADR 0014 removed QF's word-by-word *translations* (English and other languages) and their word chips. The developer asked (17 Dec 2026) for «معاني الكلمات» as a third tab of the ayah sheet, next to the actions and the tafsir: the Arabic meanings of the unusual words of the ayah, written by scholars, the way a tafsir explains them.

The research (17 Dec 2026) found:

- **QF** has no Arabic word-meaning book, only word-by-word translations.
- **QUL** lists «الميسر في الغريب» and «السراج», with the licence "not yet confirmed".
- **Itqan (Fanar)** publishes «الميسر في غريب القرآن الكريم» by the King Fahd Complex as asset 145, CC BY-NC-ND, open access. Every entry comes with its word range in the ayah.

## Decision

1. **ADR 0014 stays for translations.** Arabic explanations of Quran words by scholars are allowed, the same as tafsir. Taybah generates no meaning of its own (non-negotiable #6).
2. **Source:** Itqan's package `muyassar-of-ghareeb-al-quran` 1.2.0. It is committed byte for byte as `apps/api/database/data/word-meanings/muyassar-of-ghareeb-al-quran-1.2.0.csv`, with `SOURCE.md` (URL, sha256, licence).
3. **Delivery:** the API imports the file into its own content group `word_meanings` (MySQL rows, then a pack built by `content:ensure-packs`), the same path as prayer fiqh (ADR 0111). The web start runs the import, so pushing to main publishes it. The app auto-selects the pack, like Names and prayer fiqh.
4. **Text is never altered:** each line is split only at its `﴿…﴾: ` frame into the quoted word and the meaning. A test proves that the parts rebuild the source line byte for byte.
5. **Word positions:** Itqan's word numbers equal the app's `words.position`, measured over all 11,364 entries (`SOURCE.md`). No mapping table is needed. An import test checks every range against the ayah's word count.
6. **The tab:** «الخيارات · التفسير · معاني الكلمات».
   - It has the same layout as the tafsir tab: the ayah card on top, with the explained words highlighted (gold tint), and the ayah stepper.
   - Under the card, one entry per word, in source order: the word in gold, then its meaning in the tafsir's body font and size.
   - An ayah with no entries says so.
   - The credit line names the Complex and Itqan.
   - The developer waived a design frame for this tab (17 Dec 2026). It reuses the tafsir tab's parts and tokens.
7. **Licence:** BY means credit wherever the text shows. NC: the app stays free. ND: entries are shown whole and unchanged.

## Consequences

- One more small auto-downloaded pack, about 1.2 MB of source text.
- The 76 entries whose quoted word drops a leading wāw keep their source text. Their range still covers the whole word, so the highlight shows the whole word.
- Two entries span two ayahs. They show in their first ayah, and the highlight covers only the words of the ayah on screen.
- A later word-by-word book (Itqan asset 188, every word) would be a second resource in the same group.

## Amendment, 18 Dec 2026: entry words from the app's own Quran text

8. **The word above each meaning comes from the app's `words` at the entry's range**, joined by single spaces: the same characters as the ayah card above it.
   - **Why:** the book quotes each word in the King Fahd Complex's encoding, made for the Complex's own font. Drawn in Amiri Quran, some of its marks broke apart on the developer's phone (tanween and small marks).
   - **What doesn't change:** the meaning stays byte for byte as the book wrote it, and the stored quote is kept unchanged. The quote still shows when a word of the range is missing on the device.
   - **Screen readers** read the Imla'i spelling of those words.

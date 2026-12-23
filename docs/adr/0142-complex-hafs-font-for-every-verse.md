# 0142 — Every Quran verse is drawn in the King Fahd Complex's Hafs font

Date: 2026-12-23 · Status: **accepted** (developer, 23 Dec 2026: «every single mention of a Quran verse to be replaced with our new font»; «everything should be as it is for the mapping. We just only want to add the new fonts») · Changes ADR 0090 decision 3 (Amiri Quran is the only Quran font) and ADR 0048 decision 3 (the Complex's Hafs font is rejected). ADR 0100 (other riwayat's text in Reading and Focus) follows it. Plan: `docs/plans/complex-hafs-font.md`.

## Context

- The developer wants the Complex's Uthmanic font, published on Itqan's Fanar, wherever a verse shows.
- ADR 0048 rejected that font because it draws Tanzil's text wrongly. That is still true of the raw text: Tanzil writes some marks on other codepoints than the font expects. For example, the silent-letter circle (U+06DF) came out as a black disc.
- The Complex publishes its own Hafs text for the font. Using it would have meant re-mapping word positions, recitation timings, word meanings and tajweed runs. The developer chose to keep all of those as they are.

## Decision

1. **Font:** `uthmanic_hafs_v20.ttf` (Fanar package `unicode-uthmanic-font-hafs-narration` 1.0.0), bundled unmodified, 0.8 MB. It is never subset or converted, because its licence forbids changing it.
2. **The stored text stays Tanzil's**, byte for byte: databases, search, copy, share as text, word positions, audio timings and tajweed offsets are untouched, and the checksum still guards them.
3. **A glyph map at draw time** (`src/shared/ui/quran-glyphs.ts`) puts the font's own codepoints in place of Tanzil's. It is drawing only: never stored, copied, shared as text, or read by a screen reader. It always returns the same number of characters with the spaces in the same places, so every word index and tajweed offset still points at the same letter.

   | Tanzil | Drawn as | Why |
   |---|---|---|
   | U+0652 sukun | U+06E1 | the font's sukun |
   | U+06DF small high circle | U+0652 | the font's circle over a silent letter |
   | U+06EB, U+06E3 | U+06EC, U+06DC | the ishmam dot (12:11) and the small seen (52:37) |
   | tanween before idgham or ikhfa | U+0657, U+065E, U+0656 | the Mushaf's sequential tanween |
   | tanween with a small meem | a single vowel, meem kept | the Mushaf's iqlab |
   | lam, tatweel, hamza, fatha, alef | alef with hamza and madda | the Mushaf's lam-alef |
   | U+0654 in 2:72 | U+0621 | the Complex's spelling |

4. **One place applies it:** the shared `QuranText`, plus the two drawing paths that split an ayah themselves (`RecitedWords`, and the Skia paragraph of tajweed-coloured ayahs) and the share image. A test fails if the font is used anywhere else.
5. **Everywhere means:** Reading, Focus, the Mushaf text fallback, ayah of the day, continue reading, now playing, share as image, tafsir and word-meaning sheets, search results, Azkar, Duas, Names and the prayer guide.
6. **Amiri stays** for surah names, titles and widgets. Amiri Quran stays for the ornate brackets and the number inside them, which the new font does not have.
7. **Other riwayat are not bundled.** Reading and Focus show Hafs text for every riwayah today. The Warsh, Qalun and Shu'bah fonts belong with those riwayat's own texts; drawing Hafs words in the Warsh font would show a reading that is not Warsh. The developer approved adding those texts next (23 Dec 2026, ADR 0100).
8. **Credits:** the Complex's and Itqan's rows on the Sources screen and the website name the font.

## Evidence (HarfBuzz, all 6,236 ayahs, 23 Dec 2026)

- No missing glyph and no broken mark after the map (before it: 2,241 ayahs with broken marks).
- Tanween: 6,885 of 6,885 inside ayahs match the Complex's own text.
- Words compared shape by shape with the Complex's text, leaving out pause marks and the last tanween of an ayah: 77,357 of 77,405 identical (99.94%). The other 48 are spelling variants between the two texts (for example a hamza written on or under its yeh). 15:7, 27:20 and 36:22 were not compared, because the two texts split their words differently.
- Word by word: all 82,011 tokens keep their index and length. Tajweed: all 84,576 colour runs stay on a visible letter.
- Deepest ink 0.569 em under the baseline, inside the font's 0.586 em descender.

## Consequences

- Known differences from the Complex's printed text: pause marks follow Tanzil's edition, and the last tanween of an ayah keeps the plain form, because its print form depends on the next ayah.
- Fanar lists the font under CC BY-NC-ND, and its embedded licence allows free use, copying and distribution but no modification or sale. The app has to stay free.
- Verses quoted inside tafsir, hadith and fiqh prose keep the author's text and the interface font.
- The frames in `screens/` still draw Amiri Quran. The font is an approved difference until they are redrawn.
- Shaping was checked with HarfBuzz and Chrome. **iOS (CoreText) and an Android phone still need a look before release.**

## Amendment, 23 Dec 2026: tajweed colours inside «لله»

The font draws the lam, lam and heh of «لله» as one glyph (feature `calt`). A tajweed run that starts or ends inside it would colour part of that glyph, so the colour spilled onto the heh. Where a run cuts it, the coloured ayah draws those letters with `calt` off. The choice depends on the text and the runs only, never on the recited word, so a word keeps its width when it is recited.

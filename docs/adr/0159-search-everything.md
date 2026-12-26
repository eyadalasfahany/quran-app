# 0159 — «الكل»: one search for the whole app

Date: 2026-12-26 · Status: **accepted** (developer, 26 Dec 2026: build the plan, keep it fast, no new native library). Plan
`docs/plans/global-search.md`. Frame `SearchAll`. Changes the search section of the spec (§12) and ADR 0031, 0042 §8 on scopes.

## Decision

1. Search opens on a new first chip, «الكل». One query shows every section that has a match, three rows each, in a fixed order; «عرض الكل» opens that
   section with the same words. A new chip «الحج والعمرة» searches the guides and booklets. The other chips stay.
2. Newly searched: the Hajj, Umrah and fasting guides with their answers, the text booklets, How to pray (step names), Seerah (event titles), and the app's own pages.
3. **Attached letters.** A word is also found behind و، ف، ب، ل، ك and ال, in the Quran and hadith too: «عرفات» finds «بعرفات». Roots are not searched.
   Order: whole words as typed, then words that start with them, then words behind an attached letter; so «الحمد لله» gives 1:2 first and «الحج» gives الحج before الحجر.
4. **Speed.**
   - Hadith queries, in «الكل» and in both hadith searches, run on a second, read-only connection off the main thread, one at a time; only the
     newest query waits. In «الكل» they start from two letters. Ranking one letter over 38,000 hadiths took 185 ms on a desktop.
   - The guides' text is prepared once per run, in small slices after the screen opens.
   - No section waits for the hadith query. The first results wait up to 120 ms for each other, so a quick search is drawn once; a later section goes to its fixed place.
   - A keystroke redraws the field, not the results.
5. No package, no native change, no schema change: released by OTA. Nothing typed leaves the device.

6. **Entry points** (developer, 26 Dec 2026): the search buttons on Home and in القائمة open this search. The القرآن tab keeps its own search field, unchanged.

## Consequences

- Word matches grow in the existing Quran and hadith searches as well, so «عرض الكل» shows the same results.
- The three booklets published as pictures are found by title and author only.
- Tafsir, the Seerah's full text and fiqh answers are left out for now.

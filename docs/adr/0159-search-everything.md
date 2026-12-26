# 0159 — «الكل»: one search for the whole app

Date: 2026-12-26 · Status: **accepted** (developer, 26 Dec 2026: build the plan, keep it fast, no new native library). Plan
`docs/plans/global-search.md`. Frame `SearchAll`. Changes the search section of the spec (§12) and ADR 0031, 0042 §8 on scopes.

## Decision

1. Search opens on a new first chip, «الكل». One query shows every section that has a match, three rows each, in a fixed order; «عرض الكل» opens that
   section with the same words. A new chip «الحج والعمرة» searches the guides and booklets. The other chips stay.
2. Newly searched: the Hajj, Umrah and fasting guides with their answers, the text booklets, How to pray (step names), Seerah (event titles), and the app's own pages.
3. **Attached letters.** A word is also found behind و، ف، ب، ل، ك and ال, in the Quran and hadith too: «عرفات» finds «بعرفات». Roots are not searched.
4. **Speed.**
   - The hadith query runs on a second, read-only connection off the main thread, from two letters up, one at a time, newest words first.
     Ranking one letter over 38,000 hadiths took 185 ms on a desktop, far more on a phone; a real word took 1–7 ms.
   - The guides' text is prepared once per run, in small slices after the screen opens.
   - Sections appear as they are ready and never push past one already shown.
5. No package, no native change, no schema change: released by OTA. Nothing typed leaves the device.

## Consequences

- Word matches grow in the existing Quran and hadith searches as well, so «عرض الكل» shows the same results.
- The three booklets published as pictures are found by title and author only.
- Tafsir, the Seerah's full text and fiqh answers are left out for now.

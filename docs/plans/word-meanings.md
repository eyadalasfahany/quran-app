# Word meanings tab («معاني الكلمات»), ADR 0123

Asked by the developer on 17 Dec 2026: a third tab in the ayah sheet, next to the options and the tafsir. It has the same layout as the tafsir tab: the ayah on top with the explained words highlighted, and under it each word in gold with its meaning in the tafsir font. No design frame (developer waiver, 17 Dec 2026).

## Source and research (17 Dec 2026)

- **QF:** no Arabic word-meaning book, only word-by-word translations (ADR 0014 keeps those out).
- **QUL:** «الميسر في الغريب» and «السراج», licence "not yet confirmed", so not used.
- **Itqan:** asset 145, «الميسر في غريب القرآن الكريم» (King Fahd Complex), CC BY-NC-ND, open access.
  - Every entry has a word range, so the words can be highlighted.
  - Version 1.2.0 downloads through `packages/resolve` with no key.
  - Details and checksum: `apps/api/database/data/word-meanings/SOURCE.md`.
- **Word numbers:**
  - 11,361 of 11,364 quoted words equal our `words` at their range, measured after removing marks.
  - The other 3 are spelling variants on the right word.
  - So Itqan's numbers are our `words.position`.
- Possible later addition: Itqan asset 188, a meaning for every word (Dar Alnafais, CC BY-NC-ND).

## Steps

- [x] Research sources and licences; measure the word mapping (17 Dec 2026)
- [x] ADR 0123, content plan row, source file + SOURCE.md (17 Dec 2026)
- [x] API: `word_meanings` group, migrations, importer, `word-meanings:import`, pack table, web start, tests (18 Dec 2026)
- [x] App: content.db table, auto-selected pack, `meanings` tab, `WordMeaningsPanel`, i18n, tests (18 Dec 2026)
- [x] Review of the diff (beyond the tests), checks, push to main (bd7906a0), pack live on the server (resource 74 v1, 11,364 entries), OTA (iOS 78e0f9b3, Android 8dcecc59) (18 Dec 2026)

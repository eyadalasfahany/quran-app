# Build brief: «الكل», the whole-app search (plan `global-search.md`, ADR 0159, frame `SearchAll`)

Mobile only. **No new package, no native change, no schema migration, no API change.** Reuse shared UI. Run `export PATH=/usr/local/bin:$PATH` first (Node 26).
Do not commit, push, publish or upload. Never edit locale content, texts, or anything under `data/books`, `sourceTexts.ts`, `questionTexts.ts`.
Everything below lives in `apps/mobile/src` unless a path says otherwise. Every new file has a colocated test.

## 1. Word forms: `features/search/wordForms.ts`

`wordForms(token: string): string[]` (token already normalised), first item is always the token itself, no duplicates:
- token starts with «ال» and has more than 4 letters, `b` = the rest: `ال b, وال b, فال b, بال b, كال b, لل b, وبال b, ولل b`.
- any other token of 2+ Arabic letters: `t, ال t, وال t, فال t, بال t, كال t, لل t`, and when it has 3+ letters also `و t, ف t, ب t, ل t, ك t`.
- one letter, digits, or Latin: `[t]`.

`buildFtsMatch(tokens)` (`ftsQuery.ts`) uses them: each token becomes `("f1"* OR "f2"* …)`, or `"t"*` when there is only one form; tokens joined
with ` AND `. Keep the quote escaping. `matchedWordPositions` (`highlight.ts`) and hadith `highlightRanges` (`hadith/data/text-map.ts`)
must highlight a word that starts with **any** form of a token, so a hit is always highlighted. All callers get this (Quran, hadith). Update the
tests that pin the old MATCH string; do not weaken any other test. If a results test changes for another reason, report it, don't edit it.

## 2. Background reads: `core/db/content/search-connection.ts`

`readContentAsync<T>(sql, params): Promise<T[]>`: one lazily opened second connection to `content.db`,
`openDatabaseAsync('content.db', { useNewConnection: true })` + `getAllAsync` (runs off the JS thread; WAL is already on). `PRAGMA query_only = ON` after open.
On an open failure forget the promise so the next call retries, and reject. Export `CONTENT_DATABASE` from `open.ts` rather than repeating the name.

## 3. Guide index: `features/search/all/guideIndex.ts`

Entries `{ kind: 'step'|'question'|'topicBook'|'chapter'|'book'|'prayerStep', title, subtitle, text, href }`, built from data already in the bundle:
- each worship step (hajj, umrah, siyam): title = its i18n title, text = its quote passages. Skip pure repeats.
- each question in `QUESTION_TEXTS`: title i18n, text = passages. Open it in the first guide that lists it (topics, else a step).
- each booklet: title and author; each chapter of the four text booklets: title joined, text = its string runs (verse runs skipped).
- each prayer-guide step (wudu, salah, nafl): title.
Normalise with `normalizeForSearch`, lower-case Latin. **Never block:** the index is built in slices of at most ~20 000 characters, yielding with
`setTimeout(0)` between them, started when the search screen has mounted (after interactions), once per app run and per language. A search before it is ready awaits it.
Load each booklet JSON (`book.load()`) inside its own slice, not at import.

`searchGuides(index, tokens, limit)`: every token must match; a word matches when it starts with any `wordForms` form. Test cheaply first with
`includes(token without ال)`, then check the word start (character before is a space or the start). Title matches first, then text matches, each in guide order.
A hit carries `title`, `subtitle`, `href`, a `snippet` cut from the **original** text (about 8 words each side of the first match, `…` where cut, never altered inside), and the
highlight range in the snippet. Map back with `mapMatchToOriginal`/`snippetAround` from `azkar/data` when they fit; else extend them.

## 4. App pages: `features/search/all/appPages.ts`

About 25 pages: `{ id, titleKey, href, words }` with titles from existing i18n keys (menu titles) and `words` in a new i18n key
`search.pages.<id>` (space-separated words, Arabic and English lists in both files). Pages: qibla, prayer times, azkar, duas, tasbih, hadith, names, seerah, prayer
guide, hajj, umrah, fasting, zakat, zakat al-fitr, khatma/wird, reminders, hijri calendar, moon, mosques, quiz, rewards, muhasaba, listen,
downloads, widgets, settings, sources, suggestions. Copy each href from `MenuScreen.tsx`/routes. Match on title or words by word start.

## 5. Engine: `features/search/all/searchAll.ts` + hook `useSearchAll.ts`

Groups, in this order, max 3 rows each: `places` (surah names, verse key, page/juz numbers: from `searchQuran`), `pages`, `quran`, `hadith`, `guides`, `azkar`, `duas`, `names`, `seerah`.
Each group: `{ id, hits, more: boolean }` (ask for 4, show 3).
- `hadith`: 2+ letters only. Ids by `readContentAsync` with the same SQL and bm25 order as `searchHadith`; then load those 3 rows with the existing `loadHit` (export it).
  Refactor so the SQL is written once.
- `quran`: the existing `searchQuran` (fast, 6 236 rows), `limit: 3`; only when the query is 2+ letters or a place/number.
- `azkar`, `duas`, `names`: the existing functions with small limits, each only when its content is available. `seerah`: event titles, normalised once per app run (section text is out).
- `guides`: §3.
Hook: `useSearchAll(query, enabled)` → `{ groups, pending }`. Runs each group as its own task, yielding to the UI thread between groups (`setTimeout(0)`), publishing groups as they arrive but
never reordering ones already shown (a later group slots in at its fixed place). Newest query wins: a stale query's remaining tasks are not run and its results are dropped. **One hadith query in
flight at a time**: while one runs, keep only the newest waiting query. Keep the previous results on screen until the first group of the new query arrives (no flash). A failing group is left out, never an error screen.
`pending` stays true until every group has answered; «no results» shows only when `pending` is false and there are no groups.

## 6. UI

- `SearchScope` gains `'all'`, first and the session default. `SearchScopeChips`: one horizontally scrolling row (no wrap), as in the frame, 44 pt touch height; order: الكل، القرآن، الحديث، الأذكار، الأدعية، الحج والعمرة.
- New scope `'guides'` («الحج والعمرة»): §3 results as a FlashList, up to 50, same row.
- `components/SearchAllResults.tsx`: a FlashList of groups. `components/SearchAllGroup.tsx`: heading (goldInk caption 600) and «عرض الكل» (brand, 44 pt target, a11y label «عرض الكل، الحديث») only when `more` and the group has its own chip
  (quran, hadith, azkar, duas, guides); it selects that scope and keeps the query. `components/SearchAllRow.tsx`: V2 list row: muted caption, then the text with the match in brand 600 (hadith/guides/azkar/duas),
  chevron `mirrorInRtl`. Quran rows draw with the existing `UthmaniHighlightText`: a window of whole words around the first match (4 before, 6 after, «…» where cut); words themselves unchanged. Surah rows and place rows reuse the existing components.
- Tap opens the exact place: `/read/<key>`, `hadithHref.reader`, `azkarHref.entry`, the dua's href, `namesHref.detail`, `seerahHref.event`, the guide href, the page href.
- Deep links: `/worship-guide/<guide>?step=<id>` opens on that step; `?question=<id>` opens «الأحكام» (or the step that has it) with that question open and scrolled to; `/prayer-guide?part=<part>&step=<id>`. A bad value is ignored. Parsers live beside
  `parseWorshipGuide`, tested.
- Idle state of «الكل»: `RecentSearches` + `SearchIdleHint` (`search.allIdleHint`). Its commits go to the shared recents. No results: `SearchMessage`.
- Placeholder «ابحث في كل التطبيق». Strings in both locales. The screen only composes; move «الكل» state into the hook/components rather than growing `SearchScreen.tsx`.
- Typing must not re-render the result list: results depend on the debounced query only.

## 7. Speed test: `features/search/all/searchAll.perf.test.ts`

On the test content db plus the real bundled guides: the sliced index build never holds the thread more than 30 ms in one slice on this machine, and a guides search takes under 10 ms once ready (median of 20). Print the numbers.

## 8. Tests that must exist

Word forms (عرفات finds «بِعَرَفَاتٍ»; الطواف finds «والطواف», «للطواف»; حج finds «الحج»); stale query dropped; one hadith query in flight; group order fixed when groups arrive late; failing group left out; «عرض الكل» switches scope and keeps the words;
every group's tap target; deep links; chips order and roles; Arabic and English, RTL and LTR; idle and no-results; content not installed (hadith, azkar, duas, names, seerah absent).

## Gates

`npx tsc --noEmit`, `npm run lint`, `npx jest src/features/search src/features/hadith src/features/worship-guide src/features/prayer-guide src/features/home src/core --maxWorkers=3`. Report files, counts, speed numbers and every deviation.

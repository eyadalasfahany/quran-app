# Worship guides — step 6 brief: «الكتيبات» (ADR 0158)

Work in `apps/mobile` on the current branch. **Do not commit, push, publish or upload.** Done already, do not edit:
`features/worship-guide/data/{books.ts,bookModel.ts,books/*.json}`, both locale files, `tools/`, `screens/`, `design/`,
`design-assets/`, `docs/`. Never write Quran, hadith, dua or ruling text; tests use `'FIXTURE …'`. Theme tokens only, no raw
colours. Every component in its own file with a colocated test (render, props, interaction, RTL and English, role and
label). Reuse `shared/ui` and the `prayer-guide` components. Frames (match them): `screens/frames/prayer-guide/`
`WorshipGuideBooks`, `WorshipBook`, `WorshipBookChapter`, `WorshipBookPages`. Strings: `worshipGuide.books.*`,
`worshipGuide.parts.books`. Titles in the UI: `t('worshipGuide.books.titles.<id>')`; authors `…authors.<author>`.
The app draws no gradient at the top of these screens (the guide screen has none today).

## Data (`features/worship-guide/data/`)

1. `bookLookup.ts`: `parseWorshipBook(value: unknown): WorshipBook | null` (by id), `booksOf(guide: GuideTab)` in
   catalogue order.
2. `bookVerses.ts`: `bookVerseKey(place)`; `resolveBookVerses(db: SqlExecutor, blocks, notes): ReadonlyMap<string, string>`
   for every `{ q }` run, through `getQuranSegmentTextsBatch` (`@/features/azkar/data/content-repository`), verses joined
   with one space. Segment: `{ kind:'quran', quranSurah, quranVerseFrom, quranVerseTo, wordFrom, wordTo }`. Never trim or
   change the text. Do not query on every render (`useMemo`); get the db as `SearchScreen` does (`useContentDb`, `openContentDb`).
3. `bookPages.ts`: page pictures from `https://audio.taybah-app.com/guide/books/v1/<bookId>/<NN>.webp` (NN two digits from
   01), kept in `Paths.document/worship-books/v1/<bookId>/`, with the `.part`-then-move, in-flight sharing and
   cached-lookup of `prayer-guide/data/images.ts`. Do not copy that file's download code: move the shared part to
   `src/core/files/remote-image-cache.ts` (`createRemoteImageCache({ baseUrl, directory })` → `cached(path)`, `ensure(path)`),
   and make `prayer-guide/data/images.ts` use it with its public functions, paths and behaviour unchanged (its tests pass
   untouched).
4. Tests: every book has title and author strings in both locales; each of `hajj`, `umrah` has books, `siyam` none; every
   text book loads, has chapters, every `[first, last]` notes range is in order and together they cover all notes; no text run
   is empty of characters, holds ﴿ ﴾, or a private-use character; every `q` place resolves against the real seed if other tests
   already open it (look for how azkar or reader tests open `assets/db/tanzil-seed.db`), else skip that one and say so.

## Components (`features/worship-guide/components/`)

5. `WorshipBookRow` `{ book, onPress }`: cover (`Image`, 56 × 79, radius 8, hairline line), title (subhead 500), author
   (caption muted), kind (caption, gold ink: `kindText` or `kindPages`), chevron mirrored in RTL (as `V2ListRow` does). One button,
   label = title, author, kind.
6. `WorshipBookCard` `{ book }`: the source card of `WorshipBook`: cover 88 wide, the full `book.title` (always Arabic, RTL),
   author, the copied note (`copiedText` + `versesNote`, or `copiedPages`), then `WorshipBookPdfButton` and a text link
   `openPage` (role link, 44 pt).
7. `WorshipBookPdfButton` `{ url }`: the brand pill (reuse `V2PillButton` or `Button`, whichever matches) labelled `openPdf`, role
   link, `Linking.openURL(url)`; a failed open is caught.
8. `WorshipBookText` `{ blocks, verses }`: per block a View; consecutive runs in order: a string run is `UiText` body, line height 30,
   `arabicTextDirection`, drawn trimmed of its outer spaces only (a run that is only spaces is skipped); a verse run is a
   centred `QuranText variant="quranReading"` in `ORNATE_OPEN … ORNATE_CLOSE`, as in `DhikrText`. `k: 's'` is semibold.
   A verse that does not resolve draws nothing. gap `theme.space[3]`. Text selectable.
9. `WorshipBookNotes` `{ notes, first, verses }`: `PrayerGuideSectionLabel` `notes`, then each note as caption, muted, with
   its number `(n)` in the source's Western digits, line height 22. Nothing when there are none.
10. `ZoomablePage` `{ uri, label, width, height, onZoomChange(zoomed: boolean), resetKey }`: the picture, `contain`. **Pinch** (1× to 4×,
    about the fingers), **drag** only while zoomed (enabled only then, so the pager still swipes), **double tap** toggles 1× and
    2.5×. Bounds clamped so the picture never leaves the frame; below 1× springs back. `react-native-gesture-handler` 3 hooks as in
    `seerah/components/SeerahMap.tsx` and `map-view-values.ts` (reuse its functions if they fit; do not edit seerah). Pure maths in
    `zoom-values.ts` with tests. Reduce Motion: no spring. role image, label.
11. `WorshipBookPage` `{ bookId, page, total, width, height, active, onZoomChange }`: loading spinner, `ZoomablePage` when ready, or
    `pageOffline` with a `retry` button. Label `pageLabel`.

## Screens and routes

12. `WorshipBooksPanel` `{ tab }`: ScrollView (padding as `WorshipRulingsPanel`), `intro`, a `V2ListGroup` (full dividers) of rows.
    Opens `/worship-guide/book/<id>`.
13. `WorshipGuideScreen`: third part `books` (`parts.books`) after rulings, when `booksOf(guide)` is not empty.
14. `WorshipBookScreen` `{ book }`: a pages book renders `WorshipBookPagesScreen`; a text book shows a top bar (back, title), the card, then
    `contents` and the numbered chapters (last line of `chapter.title`, or `opening` when empty), each opening
    `/worship-guide/book/<id>/<index>`. A book with one chapter shows, instead of the contents, one `read` row.
15. `WorshipBookChapterScreen` `{ book, index }`: top bar with `position`; ScrollView keyed by chapter: earlier title lines in gold caption,
    the last as title, text, notes; bottom `PrayerGuideNav` (`nextLabel` nextChapter, `previousLabel` previousChapter), its last chapter
    says «تم» and goes back to the book. Moving between chapters changes state in the screen, not the route stack.
16. `WorshipBookPagesScreen` `{ book }`: top bar with `position`; a horizontal paging `FlatList` of `WorshipBookPage` (`initialNumToRender` 1,
    `windowSize` 3, `getItemLayout`, `scrollEnabled` false while a page is zoomed; the zoom resets when the page changes; keeps the
    page when the window resizes; right-to-left order, page 1 first, in both languages: books are Arabic). Under it `zoomHint`,
    `copiedPages` in caption, the PDF button. In a short window (landscape) hide the hint and the note.
    Accessible: `increment`/`decrement` actions change the page. Prefetch the next two pages.
17. Top bar: extend `PrayerGuideTopBar` with optional `leading: 'close' | 'back'` (default close; back uses the shared back icon and
    label) and optional `progressLabel`; no second bar component.
18. Routes `app/worship-guide/book/[book]/index.tsx` and `[chapter].tsx`: parse params, `Redirect` to `MENU_TAB` when unknown or out of range;
    register in `app/_layout.tsx` as `worship-guide/[guide]` is (check the route names and any route-list test).

All sizes: `ContentColumn`, `useScreenInsets`, `useWindowDimensions` for the page size; never a device name.

## Gates

`npx tsc --noEmit`, `npm run lint`, `npx jest src/features/worship-guide src/features/prayer-guide src/core/i18n src/core/files __tests__`
(run the last with `--maxWorkers=2`). Report files changed, test counts, results, and every deviation.

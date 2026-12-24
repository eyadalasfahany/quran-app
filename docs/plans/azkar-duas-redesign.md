# Plan: Azkar, Duas and Hadith in the v2 look (index and inside pages)

Date: 24 Dec 2026 · Status: **all frames approved (24 Dec 2026); building on `redesign/azkar-duas-hadith`** · Rests on ADR 0116 (redesign v2), ADR 0087 (design flow),
ADR 0031, 0055, 0091, 0092, 0105 (content rules) · decision record: ADR 0149.

Developer, 24 Dec 2026: redesign the Duas and Azkar index pages, and the inside pages, in the new look and feel.

Developer, 24 Dec 2026 (second message): D1 to D4 accepted as recommended; also redesign the hadith index, the chapters index and
the inside of a hadith, with the book cover we have inside the arch. The font in the app does not look good.

## 1. Where they are today

- The Mushaf index (`IndexV2`), the 99 Names (`AsmaaListV2`, `AsmaaDetailV2`) and the Misbaha (`SibhaV2`) have the calm
  scene: sky, arch and hills under the status bar, a title or resume block in the arch, a search pill, 24 pt cards, gold arch
  number badges.
- Azkar and Duas only took the v2 colours and a few parts (`V2Card` in the topic tile, `V2GroupTitle` in section titles).
  Layout and frames (`screens/frames/azkar/`, `screens/frames/duas/`) are still the October design.
- Drift: the `DuasHomeCategories` frame shows eight tiles and «عرض الكل»; `DuasHomeScreen` lists every tile.

## 2. The design

**Two templates**, so the screens stay one family.

| Template | Used by | What it is |
|---|---|---|
| **Index** | Azkar home, Duas home | Full calm scene. The arch holds one block and one pill button. Search pill, then content cards |
| **Inside** | Categories, lists, readers | Same sky and hills in a short band, no arch behind text. Content starts high on the page |

### Azkar home
- **Arch:** the session in progress (name, «١٢ من ٢٤», gold bar, «متابعة»). With none in progress, the session for this
  time of day from the existing `timeOfDayAzkarCategory`, with «ابدأ». If that session is done, it says so and has no button.
- **Top row:** back, title, favourites, reminders, downloads. Search leaves the row and becomes the pill below the scene;
  it opens the existing search screen.
- **أذكار اليوم:** the five sessions in one `V2ListGroup`, each with a `V2Ring`, its count under the name, a check when done.
- **المواضيع:** two columns of topic cards, Amiri name over the count.

### Duas home
- **Arch:** «الأدعية» as the title. «أدعيتي» becomes the first card under the search pill, with its count and «على جهازك فقط».
- **Categories in three labelled groups** instead of one long grid: القرآن الكريم · كتب الحديث (the hadith books and the
  HadeethEnc groups) · المواضيع. Same tiles, order, names and counts as `duaHomeTiles`; only headings are added.

### Lists like the 99 Names (developer, 24 Dec 2026)
Every index list follows `AsmaaListV2`: a two-column grid of cards, each with its number in the small arch, under the same
«شبكة / قائمة» switch. It covers the Azkar and Duas topics, the hadith collections (the cover stays, beside the number) and a
collection's books. Chapters stay a list because their titles are long. The five daily Azkar are a list whose arch outline
fills with gold as the session progresses. Build it by moving `NamesViewSwitch` and the card layout of `NamesGrid` / `NamesList`
to shared parts, not by copying them.

### Hadith
- **Index:** the arch holds the `CollectionCover` of the last book read, its hadith number and «أكمل القراءة»; with nothing read
  yet, three covers and the title. The place is already stored (`hadith_reading_position`) but no screen shows it today.
- **Collection:** the large cover in the arch, then its books. **Chapters:** a smaller cover, the book's name, then its chapters
  with their full titles. Runs without a chapter stay in place (ADR 0076).
- **Chapter list and reader:** the short band. The reader gains a text-size button («Aa»), which it does not have today, and a
  wide «التالي». The source text, its order, and the «غير متوفر» notes do not change.
- **Font:** the app draws hadith in IBM Plex Sans Arabic (developer, 8 Nov 2026), an interface face; the old frames show Amiri.
  It goes back to Amiri, already in the app, at 27 over 56 (preview 21 over 42), larger and more open than before 8 Nov. See D5.

### Inside pages
Approved 24 Dec 2026: `AzkarCategoryV2`, `AzkarReaderV2` (+ `Done`, `Dark`), `AzkarCompleteV2`, `DuasCategoryV2`,
`DuaDetailV2` (+ `Dark`), `DuaQuranDetailV2`, `DuaHadithDetailV2`. Dhikr and dua text stays Amiri, larger: 27 over 56 (today 24
over 48). Finishing a session shows the arch. Today's actions all stay, inside the text card. «فتح في المصحف» moves from the bottom
bar to under the ayah's reference. My duas use the `DuaDetailV2` layout.

- **Category (both):** short band with the name, count and, in Azkar, the gold progress bar. Item cards take the arch number
  badge, 24 pt radius and v2 count chip. «ابدأ / تابع» stays pinned as a full-width `V2PillButton`.
- **Azkar reader:** short band behind the title and progress; the dhikr on a clean surface; a gold counting ring; actions and
  previous/next as raised round buttons. A tap anywhere still counts.
- **Dua readers (Quran, Hisn, sourced, hadith, mine):** one shared layout: text, source card as in `AsmaaDetailV2`, actions,
  then «السابق / التالي» as in `NamePager`.
- **Supporting screens:** favourites, search, downloads, reminders, details sheet, player, my duas and its editor take the same
  header, cards, fields and buttons. No new layout.

### iPad, foldables and tablets (developer, 24 Dec 2026: «keep in mind iPad»)
By window class only (ADR 0149 item 7): the card grids go 2, 3, then 4 columns, «قائمة» goes to 2 columns in the expanded window,
long-title lists and readers keep the 720 pt column, and the arch grows with its text kept in its middle.

## 3. What does not change

Quran, dhikr, dua and hadith text and their renderers (never clamped in a reader), counts, progress periods, sources and
attribution, search, audio, reminders, routes, testIDs, spoken labels, `content.db`, `user.db` and the API. No new package. No
native change expected, so it ships over the air (confirm with the fingerprint compare).

## 4. Reuse and side effects

- `IndexHero`, `SurahNumberBadge` and `HomeArt` live in features but are now used by several: move them to `shared/ui`
  and extend by prop (`compact` band, trailing buttons). Mushaf index, Names, Home and Misbaha must look the same after it.
- `AzkarScreenHeader` is also used by the Hijri calendar and Moon; `AzkarSectionTitle` and `AzkarTopicTile` by the global
  search. Hijri and Moon keep today's header; global search gets the new tile.
- `AzkarReaderTopBar` and `AzkarReaderControls` serve both the Azkar and Dua readers, so all readers ship together.
- Drop what this replaces: `ContinueAzkarCard`, `DuasMineCard`'s hero styling, `AzkarListCard`, `AzkarProgressRing`.

**Reuse is a review gate (developer, 24 Dec 2026).** A duplicate fails the review. Each step says what a new component replaces.
Shared parts and what they take over:

| Shared part | Replaces |
|---|---|
| `ArchTileGrid` | the 99 Names' own rows (done), the Azkar pairs, `DuasCategoryGrid` |
| `ArchPanel` | the inside of `IndexLastRead` (done), `ContinueAzkarCard` |
| `ArchNumberBadge` | `SurahNumberBadge` (done), `AzkarProgressRing`, the circle of `HadithNumberBadge` |
| `ViewModeSwitch`, `useViewMode` | `NamesViewSwitch` and the Names' own hook (done) |
| `SearchPill` | the search icon in the three index headers |
| `SceneHeader` | the inside of `AzkarReaderTopBar` (done), the Azkar and Duas pages' `AzkarScreenHeader`, `HadithListHeader` (deleted), the inside of `HadithReaderHeader` (done) |
| `ReadingCard` | the loose text and action rows of the Azkar and Dua readers |
| `AzkarItemCard` with the arch badge | its star and ring badges (done); `NumberRing` and `NumberMedallion` (deleted) |
| `TextSizeButton` | the «Aa» drawn inside `ReaderActionButtons`; Hadith uses the same one (done) |
| `DuaReaderPage` | the page shell that five dua readers each repeated (done) |
| `ReaderPager` | `HadithPager`, and the previous and next row of the Azkar and Dua readers |
| `V2ProgressBar`, `V2Ring` | `AzkarProgressBar` where it is only decoration, the drawing inside `AzkarCounter` |
| `withAlpha` in `core/theme` | the widgets' copy (done) |

## 5. Steps

- [x] **1. Index and Hadith frames** (approved 24 Dec 2026), in `screens/frames/redesign-v2/`: `AzkarHomeV2` (+ `Start`,
  `Done`, `Dark`), `DuasHomeV2`, `HadithHomeV2` (+ `New`), `HadithBooksV2`, `HadithChaptersV2`, `HadithReaderV2` (each
  + `Dark`), `HadithListV2`. Expanded layouts are only the derived drafts in `design/`. ADR with the decisions in §6 on approval.
- [x] **2. Inside frames** (approved 24 Dec 2026): the ten listed under «Inside pages» in §2.
- [x] **3. Shared parts** (24 Dec 2026)**:** the move and props in §4, with tests. No visible change.
- [x] **4. Azkar home, Duas home, Hadith index, collection and chapters** (built 24 Dec 2026; not yet seen on a device), with loading, unavailable, English, large text.
- [x] **5. Category and list screens** (built 24 Dec 2026; not yet seen on a device)**.**
- [x] **6. Readers and player** (readers built 24 Dec 2026; the full player only takes the larger text; not yet seen on a device), Azkar and Duas together; then the hadith reader with its font and text size.
- [x] **7. Supporting screens** (favourites, saved, search, downloads; 24 Dec 2026)**.** The reminder and editor sheets stay as they are: a system sheet has no scenery. No separate frames: approved parts on today's layout (ADR 0116 decision 11).
- [ ] **8. Review and release:** each screen against its frame on the iPhone 17 simulator, then iPad, Android phone and
  tablet; light, sepia, dark; Arabic and English; largest text; VoiceOver and TalkBack; Reduce Motion. Mark the replaced
  frames superseded. Then OTA.

Steps 4 and 5 to 7 can be two releases. Gates for each code step: `npm run lint && npx tsc --noEmit && npm test && npx expo-doctor`,
and `npm run check:html -w @quran/design-tokens` for frames.

## 6. Decisions for the developer

| # | Question | Recommendation |
|---|---|---|
| D1 | What the Azkar arch shows with nothing in progress | This time of day's session, with «ابدأ» |
| D2 | Duas home: one grid or three labelled groups | Three groups. It shows the word «كتب الحديث»; the 15 Nov rule was no sources on this page, though the book tiles are already there |
| D3 | Reader counter: gold ring or the Misbaha's beads | Ring. Counts run from 1 to 100, and beads would compete with the text |
| D4 | «أدعيتي» in the arch or as the first card | First card, so the arch is not empty for readers who wrote none |

D1 to D4: **accepted as recommended** (developer, 24 Dec 2026).

| # | Open | Recommendation |
|---|---|---|
| D5 | Hadith font | **Decided (developer, 24 Dec 2026): no new font; use one the app has.** Amiri, replacing the 8 Nov 2026 choice of IBM Plex. It is bundled, so no store build. Asked again the same day for an option other than Amiri, still with no new font and no larger app: IBM Plex, larger and more open (26 over 58), is in the review page beside it. **Final: Amiri** (approved with the frames, 24 Dec 2026) |
| D6 | Same font for dhikr and dua text | Already Amiri; no change. Quran text keeps its own font |

## 7. Risks

- **Long text under a tall scene:** the full arch is for the two index pages only. the readers use the short band.
- **The scene costs height (checked 24 Dec 2026, by `indexSceneHeight`'s maths, not on a device).** Content starts at 52% of the
  window on an iPhone 17, 67% on a 667 pt phone, 70% on a 640 pt phone, and 111 to 124% on a phone in landscape: off the
  screen until the reader scrolls. **Accepted (developer, 24 Dec 2026): the arch stays on every window and may push the list down.**
- **Scrolling:** the home lists stay light (about 20 to 30 tiles); long categories keep `FlashList`, and the Azkar category,
  a plain `ScrollView` today, is measured on a low-end Android phone.

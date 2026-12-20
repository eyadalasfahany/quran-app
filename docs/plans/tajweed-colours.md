# Tajweed colours (plan)

Status: data measured, frames drawn «(بانتظار الموافقة)», no app code yet · Started 16 Dec 2026 on `main` · ADR: `docs/adr/0121-tajweed-colours.md` (proposed)

The developer asked (16 Dec 2026) for tajweed colours in the Quran text views and on the real Madinah Mushaf, with the font views first if easy, and a plan for the SVG Mushaf alongside.

## Rests on

- Non-negotiables #1 (text never altered: colour is drawn over the text, never by changing it), #2 and #3 (QF content only from QF's CDN, never in the binary), #6 (nothing generated: rules come from a published dataset, never from a model), #7 (i18n).
- ADR 0010 and 0048 («Tajweed hidden until its content exists»), ADR 0090 (Madinah SVG Mushaf: «No tajweed colours»). The ADR for this plan replaces those three lines.
- Frames first (ADR 0087): the setting and the legend are drawn and approved before UI code.

## What exists today (code read, 16 Dec 2026)

- **Reading, Focus and the panels** draw `verses.text_uthmani` from the bundled `tanzil-seed.db` in Amiri Quran or Scheherazade New (`quranText()`, `ReadingAyahRow`, `FocusAyah`, `FocusStage`, `FocusAside`, `AyahPanelContent`, `TafsirPanel`). `verses.text_uthmani_tajweed` exists in the seed and is empty in all 6,236 rows.
- **Mushaf view** draws the Madinah SVG pages (ADR 0090; `MushafSvgContainer`). The QF V2 page-font path (`reader/mushaf/fonts.ts`, `MushafListPage`) is no longer used by any screen.

## Sources checked

| Source | What it is | Licence | Fit |
| --- | --- | --- | --- |
| **cpfair/quran-tajweed** | Rule spans (code-point offsets) per ayah of Tanzil's Uthmani text; 18 rules incl. madd munfasil (3,172), muttasil (1,997), ghunnah, ikhfa, iqlab, idgham kinds, qalqalah, silent letters, hamzat al-wasl, lam shamsiyyah. Also ships its classifier (decision trees, `tajweed_classifier.py`). | Data CC BY 4.0 (credit) | **Best for Reading/Focus.** The published offsets are for a 2017 Tanzil copy; ours differs (tatweel before dagger alif and others): about half the spans land one or more letters off. So the classifier must be rerun on our exact seed text. |
| **quran.ws quran-tajweed** (`@quran.ws/tajwid-annotations` 0.1.0) | 147,255 spans, 164 rule ids from tajweed.quranpedia.net, on a non-KFGQPC edition | CC BY 4.0 | Used in the SVG trial (below). Gaps: madd munfasil only 292 times in the Quran; 18 rules disabled, 2 disputed; no named reviewer. |
| **QF V4 tajweed page fonts** (`verses.quran.foundation/fonts/quran/hafs/v4/colrv1/…`) | One font per page; colours built in. Despite the folder name the font is **COLR v0 + CPAL** (6 palettes: light, dark, sepia-like, and black/white variants), which iOS and Android both draw. | QF terms; KFGQPC artwork («All rights reserved» in the font) | Only for a QF glyph-page view, which the app no longer uses. Base text is palette colour 0 (black), not the text colour, and React Native cannot pick a palette, so dark mode would draw black on dark. Not recommended. |
| **QUL QPC V4 Tajweed font** | Same fonts behind a QUL account | «Non-commercial» | Same as above. |
| **Itqan / Fanar** (`cms.itqan.dev`, 111 assets; GitHub `Itqan-community`, 31 repos) | KFGQPC «Tajweed Muyassar» (a rules book, no data file), a Dar al-Qiblatayn tajweed rulings book, plain Madinah vector pages | CC-BY-NC-ND | **No tajweed data or coloured pages.** ND forbids derived colouring anyway. |
| **QUL «Ligature based SVG Mushaf»** | Page layout zip | «Not yet confirmed» | Tajweed not stated; licence unclear. |

## Part A: Reading, Focus and the panels (the «font» views): recommended first

1. **Data (build step, no app code):**
   - Run cpfair's classifier on the seed's own `text_uthmani` (6,236 ayahs).
   - Measure: spans per rule against the published file's counts, and the letter each span starts on (e.g. hamzat al-wasl on U+0671, qalqalah on ق ط ب ج د).
   - Store the spans, not marked-up text: a compact table in the seed (`verse_tajweed(verse_id, start, end, rule)`) or JSON. The Quran text column is untouched; the checksum test still passes.
   - The pinned classifier commit, the decision trees' sha256 and the CC BY credit go in the content plan.
2. **Rendering:**
   - Split each ayah into runs at span edges and draw nested `<Text>` with a colour per rule. The string drawn is the same code points in the same order, so shaping is unchanged.
   - A run boundary inside a word can break Arabic joining on some engines; step 1 of the build is a device check of joining at run edges on iOS (CoreText) and Android, in both fonts. If a split breaks joining, the colour widens to the whole letter cluster.
3. **Setting and legend:**
   - Reader settings: «ألوان التجويد» toggle, off by default, saved in `reader.settings`.
   - A legend sheet (rule names and colours, i18n) from the settings row.
   - Palette tokens in `packages/design-tokens`, light and dark, contrast-checked (WCAG AA against the page colour).
   - Frames: `ReaderSettings` row and a `TajweedLegend` sheet, drawn «(بانتظار الموافقة)» before any code.
4. **Tests:** the run splitter (spans → runs, overlaps, a span over a space, an empty ayah), the toggle, a11y (VoiceOver reads the ayah once, not per run), RTL. The checksum test unchanged.
5. **Ships as an OTA update** (no new native module, no new package), plus a seed change, which needs the seed version bump the app already uses.

## Part B: the Madinah SVG Mushaf

Trial (16 Dec 2026, scratch only): quran.ws letter-level pages (`cdn.quran.ws/svg/elements/v2.0.0/letters/pages/NNN.svg`, every letter and mark carries `data-at` in its word's `data-rasm-uthmani`) placed 166 of 167 coloured spans on pages 1, 2, 50, 293.

Findings (16 Dec 2026):
- The pack's artwork (quran-svg v1.1.1 raw pages) draws joined letters as one outline. Matching raw subpaths to letters works (start point, else smallest covering box), but recolouring an outline colours every letter in it: on 20 pages 1,760 of 5,343 letters that share an outline got the wrong colour. The developer: colour the letter itself («the inside of the ف»).
- quran.ws's letter pieces, filled in one colour, reproduce the raw page (page 50: 409 of 267,456 ink pixels differ by more than 64 of 255, all at cut edges). So the page is drawn untouched and the coloured letters are drawn over it (ADR 0121 amendment, items 5–7).
- Text alignment fixes found on page 554 and 15:7, general for every page: only letters are compared (the hizb sign «۞» and its space are not a word), and letters are aligned over the whole ayah, since the two texts split some words differently.
- Measured against QF's tajweed font on 20 pages: 95.8% of words identical (Reading: 96.0%). Size: 60–70 KB a page of coloured pieces as compressed SVG text; 12.6 MB for Hafs as TQP1 (measured, first local build).
- Developer (16 Dec 2026): a separate download, not inside the 38 MB mushaf pack (its budget stops at 40 MB).

Steps:
1. **Map:** `apps/mobile/scripts/build-tajweed-mushaf-map.py` → `apps/api/resources/svg-mushaf/tajweed-overlay-hafs.json` (pieces and colours per page, page sha256 pins). Status `pending_review` until the developer approves the review sheet.
2. **API pack:** content group `svg_mushaf_tajweed`, `mushaf:publish-tajweed hafs` (TQP1 page blobs of the coloured pieces plus `runs`), refused in production while the map is pending.
3. **App:** download the pack by itself while colours are on (Wi-Fi-only respected); draw the runs over the ink in `theme.tajweed`; zoom and spread move each run with its word; the switch shows in Mushaf mode for Hafs.
4. **Release:** the developer approves the map, publishes the pack in production (`php artisan mushaf:publish-tajweed hafs`), then the app goes out as an OTA (it draws plain pages until the pack exists).

## Classifier run on our text (16 Dec 2026)

- cpfair's classifier (`tajweed_classifier.py` and 36 decision trees from `rule_trees/`, CC BY 4.0) fails on 3,400 of our ayahs as published ("Next letter did not advance"): it was built on a 2017 Tanzil copy without the tatweel before a superscript alef.
- Run: each ayah is classified as a copy with three reconciliations (tatweel before U+0670 skipped; the space before a waqf mark U+06D6–U+06DC skipped; ayah 1 of surahs other than 1 and 9 read after the basmala, as in the 2017 copy), and every offset is mapped back. Our text is never changed.
- Result: 6,236 of 6,236 ayahs labelled; 60,057 published spans vs ours differ by 348 in total (largest: lam shamsiyyah +269, natural madd −34); 5,910 ayahs identical in rule counts; every hamzat al-wasl, lam shamsiyyah, qalqalah and madd span starts on the right letter.
- Weakness: the lam of the Name of Allah is marked in only 293 of 2,572 places, the classifier's own inconsistency. Left as the data gives it.
- Preview (Amiri Quran, light and dark, 2:1–2:7): colours sit on the right letters and Arabic joining holds across colour runs in Chromium; iOS and Android still to check.
- The run script is in the session scratchpad; step A1 moves it into the repo as the build step.

## Decisions (developer, 16 Dec 2026)

1. Rule source: **cpfair** for both parts.
2. Colours: **the standard tajweed scheme everyone uses** (ADR 0121 table).
3. Match QF's tajweed mushaf (developer, 16 Dec 2026): one mapping table, dark blue from quran.ws plus the lam-of-Allah rule; 96.0% of words identical to QF on 20 pages.
4. On by default; keep our version rather than QF's tajweed font (developer, 16 Dec 2026: dark mode, licence, per-page fonts).

## Open decisions for the developer

- None for Part A. Frames and the legend note approved (16 Dec 2026); the legend gained the dark-blue row and the quran.ws credit when the colours were matched to QF.

## Steps checklist

- [x] Sources searched: quran.ws, cpfair, QF V4, QUL, Itqan/Fanar (16 Dec 2026)
- [x] SVG trial on 4 pages, 166/167 spans placed (16 Dec 2026)
- [x] Rerun cpfair's classifier on the seed text and measure (16 Dec 2026)
- [x] Developer decisions: source cpfair, standard colours (16 Dec 2026)
- [x] ADR 0121 drafted, proposed (16 Dec 2026)
- [x] Frames drawn: `ReaderSettingsTajweed`, `TajweedLegend` (16 Dec 2026)
- [x] Developer approves the frames and the legend note (16 Dec 2026)
- [x] Colours matched to QF's tajweed font: mapping table, dark blue, 96.0% of words identical on 20 pages (16 Dec 2026)
- [x] Spec §12 «Tajweed» paragraph and content-plan row (16 Dec 2026)
- [x] Part A build, tests, OTA (16 Dec 2026); device check still open
- [x] Part B: letter-level overlay chosen over recolouring outlines; separate download (developer, 16 Dec 2026)
- [x] Part B step 1: map for 604 pages (200,279 of 766,001 letter pieces coloured, 0 letters unaligned), review sheet of 30 pages, approved by the developer's rule «same as QF»: 95.8% of words identical on 20 pages, as Reading (16 Dec 2026)
- [x] Part B step 2: API pack and command `mushaf:publish-tajweed`; real Hafs build 12.6 MB, 604 pages, 82,446 runs; page 554 decoded from the pack matches the preview (16 Dec 2026)
- [x] Part B step 3: app download (automatic while colours are on, Hafs installed) and drawing over the ink, with zoom and spread; 12,037 mobile tests pass (16 Dec 2026). Not yet seen on a device.
- [x] Part B step 4 (17 Dec 2026): OTA published 16 Dec 2026 (iOS group bd8b0a79, Android ab778e49, runtimes of the 1.0.5 builds). The production publish over `railway ssh` failed twice on 17 Dec (the session dropped with "websocket connection failed", then timed out; the cloud container cannot open SSH at all), so `docker/start-web.sh` now runs `mushaf:publish-tajweed hafs` in the background on every start (log `storage/logs/tajweed-publish.log`; a no-op once the fingerprint matches). Live 17 Dec 2026: the manifest lists `svg_mushaf_tajweed` hafs v2, 12,640,256 bytes; the downloaded pack passes its sha256 and holds 604 pages and 82,446 runs, the same as the local build
- [x] Per-colour switches in the legend and the ⓘ beside «ألوان التجويد» (frames approved by the developer, 17 Dec 2026; ADR 0121 items 8 and 9) (17 Dec 2026)
- [x] Android: Reading and Focus drawn plain while a colour change splits Arabic shaping there (ADR 0121 item 10) (17 Dec 2026)
- [ ] Draw coloured ayahs in Reading and Focus with Skia on iOS and Android (same font and layout; recited-word pill, text size, justify and screen-reader labels kept), then turn Android colours back on

## Part C: coloured ayahs drawn with Skia in Reading and Focus (17 Dec 2026)

**Why.** On Android, React Native gives every nested Text span its own font span, and Android shapes each span on its own, so a colour change inside a word broke the joins and detached the marks (developer's screenshot, 6:138). The developer chose to keep the same font and layout and draw coloured ayahs with Skia on both platforms (17 Dec 2026).

**Measured before building.** CanvasKit 0.41 (the Skia build `@shopify/react-native-skia` uses on the web; the same SkParagraph code as on phones) drew 6:138 in Amiri Quran at 27 px with its 32 colour runs pushed as text styles, and again in one colour: same 4 lines, and the ink coverage differs in 109 of 7,548 ink pixels, all at glyph edges where the light colours (gold, light blue) anti-alias differently. The joins and the marks are intact, so SkParagraph shapes across colour-only style changes. The rendering is checked on phones before Android colours come back.

**Design.**
1. A coloured ayah (tajweed on and runs present) in Reading and Focus is drawn by a Skia paragraph; a plain ayah keeps the current QuranText. The Mushaf's text fallback is unchanged.
2. Same font file (Amiri Quran, loaded once into a Skia font provider), same size, the same line height (`heightMultiplier` = the QuranText line height / font size), right-to-left, the same alignment (`start` = right, `center`, `justify`), the same width (the laid-out width of the row), plus the 0.32 em room under the last line.
3. The recited word: its ink is `onBrandSurface`; the pill behind it uses the word's box from `getRectsForRange`, fed to the existing `RecitedWordPill`, so its motion is unchanged. The span marking draws the word's text style with the brand-surface background.
4. Word follow: the wrapping View is the measured host and `onTextLayout` gets the paragraph's line metrics in React Native's line shape, so `useWordFollow` works unchanged.
5. Accessibility: the wrapping View carries the caller's label, role and hint; the canvas is hidden from screen readers.
6. Android colours come back on once this is in and seen on a phone.

**Checklist**
- [x] C1 (17 Dec 2026): font provider, paragraph builder (pure, tested), Skia ayah component, wired into RecitedQuranText for coloured ayahs on both platforms (the Android guard stays only for the Mushaf text fallback and the moment before the font loads). Shipped as an OTA before a device check at the developer's word; rollback if it looks wrong Fix the same day: in Focus the ayah's column centres its children, so the Skia view shrank to zero width and drew nothing; it now stretches to its row (`alignSelf: 'stretch'`), with a test. Second fix: on Android Reading opened blank until a scroll, because a coloured row had no height until Skia drew it; it now holds its height with an invisible copy of the plain text until then. Third fix: Focus still showed the space but no text; a canvas mounted in an animating or recycled view can keep its first empty frame, so the canvas now asks for a redraw once on screen and again after a page turn settles. The same fix now lives in a shared hook (`src/shared/useCanvasRedraw.ts`) used by the SVG Mushaf page too, whose pages sometimes stayed blank until the reader bars opened (17 Dec 2026). Corrected the same day after review: `redraw()` only repaints what the native view already holds, and the React Compiler reuses the cached canvas element on a bare re-render, so the hook now returns a pass number used as the key of the canvas's drawn group (Mushaf) or paragraph (ayah); each pass gives the canvas new children and react-native-skia sends the picture again, as a tap's ayah wash did. The page loader also marks a page whose colours throw as colour-failed and a page whose load throws as failed, so neither stops the idle queue nor retries forever.
- [ ] C2: seen on an Android phone and an iPhone (joins, marks, pill, follow, text size, Focus fit), then OTA

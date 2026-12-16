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

## Part B: the Madinah SVG Mushaf (plan only)

Trial (16 Dec 2026, scratch only): quran.ws letter-level pages (`cdn.quran.ws/svg/elements/v2.0.0/letters/pages/NNN.svg`, every letter and mark carries `data-at` in its word's `data-rasm-uthmani`). A letter matcher paired the annotation edition with the page text (measured differences: positional vs open tanween, U+06E1 vs U+0652 sukoon, U+0652 vs U+06DF rounded zero, dotted vs dotless final yaa, U+06E4 small high madda) and placed 166 of 167 coloured spans on pages 1, 2, 50, 293. The one miss is a word written with hamza on tatweel in one edition.

Findings (16 Dec 2026, after Part A's data was built):
- The pack's artwork is quran-svg v1.1.1's raw page (`mushafs/hafs/kfqc/svg/NNN.svg`): about 28 compound paths per page, one per line or ornament. It has no letters; word boxes and word contours were measured from its subpaths (ADR 0090).
- The quran.ws letter pages are a different drawing of the same page: one glyph path per letter and mark (1,295 on page 50), in font units with their own transforms. They are not the pack's subpaths.
- So colouring the Mushaf needs a geometry match: each pack subpath (already assigned to a word in `word_contours`) to the letter glyph that covers it on the letter page, then the letter to its colour run in `tajweed.db` (`verse_colours`, the same runs Reading uses, via the text match already built for the trial).

Steps:
1. **Match subpaths to letters** (pipeline, local stack): for each page, transform the letter page's glyphs into the raw page's coordinates and assign each raw subpath to the glyph with the largest overlap; report per page the subpaths left unassigned. Gate: every subpath of a coloured letter assigned on all 604 pages, and a review sheet for the developer (the printed page beside the coloured one on 30 pages), as for the word contours.
2. **Pack field:** a per-page list of (subpath run → colour index), built by `mushaf:build-word-boxes`'s sibling step and published in the pack, approved by digest like the contours. The artwork is never edited; colour is a fill.
3. **App:** the Skia page draws the coloured subpath runs as separate paths with the tajweed token of the theme, under the same «ألوان التجويد» setting; zoom re-wrap carries the colours with each word's contours.
4. **Release:** a pack republish in production (runbook), then an OTA for the app side. Hafs first; other riwayat have no tajweed data.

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
- [ ] Part A build, tests, device check, OTA
- [ ] Part B steps 1–4 (geometry match on the local stack, pack field, Skia fill, republish)

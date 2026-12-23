# Fiqh answers: tappable verses and hadith

**Status: plan, 8 Dec 2026. Nothing built.** ADR draft: `docs/adr/0113-fiqh-quote-links.md` (Proposed). Tracked in the build-log checklist item «Tappable verses and hadith in answers» (`docs/plans/fiqh-agent-buildlog.md`, «Status and next steps»; not ticked).

## 0. Developer decisions this plan rests on (fixed, not reopened)

- 7 Dec 2026: «add the clickable part of quran and hadith in our plan». 8 Dec 2026: «ok start the plan and implement».
- **8 Dec 2026: the agent never searches the Quran or the hadith collections for evidence of its own. Choosing evidence is for scholars.** A link is made only on text that a scholar's book or fatwa, as quoted in the answer, already contains. No match = plain text, never a guess. No generated religious content.
- Never game a score; everything works for any source and passage; thresholds are measured from the corpora themselves; research first, with cited sources (`spikes/fiqh-rag/CLAUDE.md`, root `CLAUDE.md` «Fiqh RAG spike»).

What a link is, in one sentence: a pointer from a span of text that is already in a shown quote to the same words in the app's own Quran text or hadith collections. It adds no claim, so it stays inside the 2 Dec 2026 exception to non-negotiable 6 (every claim is a quote checked by code); the developer confirms that reading in ADR 0113.

## 1. Rests on (files read)

| What | Where |
|---|---|
| Spike rules, never game a score, any source and passage | `/home/user/quran-app/CLAUDE.md` («Fiqh RAG spike»), `spikes/fiqh-rag/CLAUDE.md`, `docs/plans/fiqh-agent-onboarding.md` §2, §5, §10 |
| The checklist item and the 8 Dec decision | `docs/plans/fiqh-agent-buildlog.md` (checklist, «Tappable verses and hadith in answers») |
| Hadith side of the idea, written before the nine collections shipped | `docs/plans/hadith-musnad-ahmad.md` §9b |
| The nineteen collections, numbers, the «N (2)» rule | ADR 0112 and its 8 Dec amendment; `apps/api/config/hadith.php` (`collections`, `openiti_collections`, `data_files`); `apps/api/app/Domains/Hadith/Services/OpenItiCollectionPlanner.php` (label = `N` or `N (k)`) |
| Offsets pattern to copy | ADR 0110 (`focus`: `{start, end}`, Unicode code points into `quote`, end exclusive); `spikes/fiqh-rag/core/answer_focus.py`; `apps/api/app/Domains/Fiqh/Services/FiqhRunParser.php` (`focus()`); `apps/mobile/src/features/fiqh/utils/quoteFocus.ts`; `FiqhRevealText.tsx` |
| The matcher already measured | `spikes/fiqh-rag/measure_dalil.py`; build log «Daleel in passages: research and a local measurement (7 Dec 2026)» |
| Design flow | ADR 0087; sibling frames `screens/frames/fiqh/FiqhChatAnswer.html`, `FiqhChatAnswerFocus.html`; existing download sheet frame `HadithCollDownload` (cited in `HadithDownloadSheet.tsx`) |
| Deploy | `spikes/fiqh-rag/Dockerfile` (copies `core/` and four scripts; «No source text in the image»), `docs/plans/fiqh-go-live-tasks.md` (volume at `/app/.cache`, sources in R2 `private-bucket`) |

## 2. Facts verified in code (they shape the design)

1. **Quotes are exact slices.** `core/quote_check.py` checks a quote letter for letter against a passage (whitespace may differ in the check only); `core/context.py` locates a quote with `joined.text.find(quote)`. A widened quote is a slice of the *joined* text of a passage and its section neighbours (`core/section_neighbours.py`: `prev.text + prev.gap_after + p.text + p.gap_after + next.text`; `joined()` returns `parts` as `(passage, start, end)`). `with_context` keeps `shown[passage_id] = joined passage` but **not** `parts`, so a neighbour's links cannot be placed today without a small change (step 9).
2. **`core/normalize.py` and `measure_dalil.py` normalise identically.** The same tashkeel/tatweel character class and the same fold map (alef forms, ى→ي, ة→ه, ؤ→و, ئ→ي); `norm_words` only adds a split on non-letters. One shared normaliser is possible; a test must prove it (step 2).
3. **`measure_dalil.py` is not enough as it stands** and the new matcher must differ in three ways:
   - It keeps one reference per n-gram (`setdefault` / `owner.setdefault`), so repeated verses and parallel narrations lose their other owners.
   - Its hadith `runs()` merges consecutive n-grams that are each in the index, **without checking they follow each other inside the same hadith**, so a run can glue pieces of different hadith. The new matcher requires the next word to be the next word of the same hadith.
   - Its hadith side reads the OpenITI books as paragraphs numbered by a counter (`athar_units`), not by the app's hadith numbers, and from `data/athar/` copies that were not checked against the app's pinned files. A link needs the app's own number, so the nine OpenITI collections come from `apps/api/database/data/hadith/openiti/*.json` (fields `hadith_number`, `occurrence`, `text_ar`; ahmad.json: 27,750 entries).
4. **Thresholds in the log and in the code disagree.** The build log says runs shared by more than 30 hadith are dropped; `measure_dalil.py` has `MAX_HADITH_SPREAD = 100`. Both were set by hand in a probe. This plan replaces both with measured values (§6) and records the discrepancy.
5. **The ten fawazahmed0 copies in `spikes/fiqh-rag/data/hadith/` are the pinned ones**: the sha256 of each of the ten `ara-*.json` files appears in `apps/api/config/hadith.php` (`files`). (`data/` is git-ignored.) None of the ten repeats a number; Bukhari (26 entries), Ibn Majah (2), Nasai (7) and Tirmidhi (42) carry fractional numbers such as «402.2», so the app's stored string for them must come from the importer's rule (`FawazHadithSource::numberText`), not from `str(float)`. Step 3 proves it against the API database.
6. **What the app receives for a hadith.** `hadith_entries.hadith_number` is text, never numeric (migration `2026_11_01_120004`). For the OpenITI books a repeated number is stored as `N (k)` (planner line 368: `$number.' ('.$occurrence.')'`) and a sub-number as `N/1`. `hadithHref.reader(slug, number)` URL-encodes it, the route `app/hadith/[collection]/hadith/[number].tsx` passes it as text, and `getHadith()` matches `hadith_number` exactly (merged spans via `findCoveringHadithNumber`). So «N (2)» works in the app; the limit in ADR 0112's amendment is only the API detail route, which the app does not use. **`docs/plans/hadith-musnad-ahmad.md` line 89 (repeat = `N`, same number, several rows) is older than the code and the ADR amendment; the code wins.**
7. **Hadith and Quran offsets are Unicode code points everywhere** (Python `str` indexes; PHP `mb_strlen`; app `Array.from`). Arabic is in the BMP, but the tests include a code point outside it so the counting is proved, not assumed.
8. **`readHref` is a private function, copied in two screens** (`apps/mobile/src/features/library/screens/IndexScreen.tsx:32`, `.../search/screens/SearchScreen.tsx:61`; both return `/read/${verseKey}`). A third copy is a DRY breach; step 14 extracts one.
9. **Passage text will change** when the open checklist item «Book footnote numbers» (hide `(1)` markers) is done. Offsets then shift. The links file therefore carries each passage's length and a short hash and is ignored for a passage whose text no longer matches (§5.2).
10. **The spec has no fiqh section** (one passing mention at `docs/technical-spec.md` line 946). The fiqh contract lives in ADR 0106, 0107, 0110 and the plans. So there is no spec edit; the ADR and the OpenAPI export carry the contract.

## 3. Research (cited, to be re-read before step 5)

Already in the build log (7 Dec 2026), with the sources:
- IslamicEval 2025 subtask 1A (find Quran and hadith spans in Arabic text): rule-based F1 0.67 with hadith much weaker than Quran (0.39 vs 0.67); a plain database lookup 0.35; LLM systems 0.86–0.90, self-reported. https://aclanthology.org/2025.arabicnlp-sharedtasks.74.pdf, https://preview.aclanthology.org/ingest-emnlp/2025.arabicnlp-sharedtasks.71.pdf, https://preview.aclanthology.org/ingest-emnlp/2025.arabicnlp-sharedtasks.69.pdf; task overview https://aclanthology.org/2025.arabicnlp-sharedtasks.67 and https://sites.google.com/view/islamiceval-2025.
- KITAB (OpenITI's text-reuse project): how many words make a quotation is its hardest question, and verbatim Quran quotations are often passed over as stock formulae. https://kitab-project.org/about/our-projects, https://kitab-project.org/Introducing-KITAB-Transform/.
- Too short an n-gram gives false matches, too long misses quotations. https://arxiv.org/html/2512.23504v1.

New, 8 Dec 2026 (search results read as abstracts and snippets only; the full texts are step 5's reading list):
- Orthography: Uthmani script carries marks plain Arabic lacks, above all U+0670 (superscript alef); a normaliser that ignores it fails on Uthmani input, and systems usually convert to a plain form and then match exactly (Tayan et al., PLOS ONE 2018, https://pmc.ncbi.nlm.nih.gov/articles/PMC6010264; Uthmani-to-standard word mapping, https://arxiv.org/pdf/2609.14967). **Consequence:** our normaliser already drops U+0670 and the tashkeel range, so books in plain script match Tanzil's simple text. A book that spells a verse the Uthmani way (e.g. a long alef written as a dagger) will miss, and this is a recall loss that the build report counts; it is not patched with a hand list of words (rule: any source).
- IslamicEval participants split long verses into shorter segments to match quotations that cover part of a verse (6,236 → 6,910 segments, https://preview.aclanthology.org/ingest-emnlp/2025.arabicnlp-sharedtasks.74.pdf, per the search snippet). **Consequence:** our unit is the matched word run, not the whole verse; a link opens the ayah that contains the run.
- Pipeline shape the community uses: exact normalised lookup first, fuzzy only after (build log, same sources). Fuzzy matching is **out of scope** here because a fuzzy hit is a guess, which the 8 Dec decision forbids.

**Step 5 starts by reading the three IslamicEval papers (.74, .71, .69) and the KITAB pages in full and writing the method note in the build log**, because the numbers above come from abstracts.

## 4. Design

```
BUILD (once per library version, on the developer's machine; no API, no model)
  passages.jsonl (413,077 passages) --+
  Tanzil simple text -----------------+--> build_links.py --> links/passage_links.sqlite + manifest.json
  10 fawaz hadith + 9 OpenITI files --+        (core/quran_matcher.py, core/hadith_matcher.py)

ANSWER TIME (no API, no model)
  shown quote --> core/quote_links.py: passage links (+ neighbours' links when the quote was widened)
              --> keep a link only if it lies wholly inside the quote, re-based to quote offsets
              --> payload quote["links"] = [...]  ([] when none)
  Laravel: validate, drop bad links (never the quote) --> app: tappable spans
```

### 4.1 Matching, per stored passage (offline)

- **Search copy only.** Words come from `core/normalize.py` (extended or wrapped, step 2) with their **span in the original passage text** (first letter to the last letter plus the marks that follow it), so a link covers exactly the words as the book prints them, tashkeel included. The shown text never changes.
- **Quran.** Corpus = Tanzil simple 1.1 (`packages/quran-text-check/data/tanzil-quran-simple-1.1.txt`, the app's bundled seed, 6,236 ayat). One word stream across the Quran with an ayah label per word. A passage word run is a link when it matches `N_QURAN` or more consecutive Quran words (value measured, §6).
  - **A run that spans two ayat** is split at the ayah boundary: one link per ayah, each covering its own words. A tail shorter than the threshold is kept when the whole run passed it (the tail is part of a verified quotation). The Opus sample is stratified so split runs are judged on their own.
  - **A run whose words appear identically in several ayat** (a repeated refrain) is **not linked**: the matcher cannot know which one the author meant, and a guess is forbidden. The build report counts them. (Open question 2.)
- **Hadith.** Corpus = the app's nineteen collections: the ten fawazahmed0 files (`hadith.php` order) and the nine OpenITI data files. The unit is one hadith's text (it contains the isnad). A passage run is a link when it matches `N_HADITH` or more consecutive words **of one hadith**, after these filters, all measured (§6):
  - n-grams that are also Quran words are left to the Quran side (existing rule);
  - formula and isnad filter: an n-gram found in more than `MAX_HADITH_SPREAD` hadith, or in more than `MAX_LIBRARY_SHARE` of library passages, is dropped.
- **Which hadith wins** when the same run is in several (the same hadith in Bukhari and Muslim): a fixed order, the app's `HADITH_COLLECTION_ORDER` (`apps/mobile/src/features/hadith/constants.ts`, same as `config('hadith.collections')`), then the order of the entry in its collection's data file. **Alternates are not carried** in the file or the payload; the build report counts how many links had alternates, per collection, so the developer sees how often the choice mattered. (Open question 2.)
- **No overlaps.** Links in one passage never overlap: an ayah link beats a hadith link on the same words; among hadith the longer run wins.
- **No delimiters.** The build-log item mentions `{…}` and `«…»`. Those are not used: books do not mark quotations the same way, and the rule is that adding a source must not need a hand rule. Delimiters may only be used later as extra evidence, measured.

### 4.2 Answer time (`core/quote_links.py`)

For each shown quote the joined/own passage text is the one `core/answer_focus.py::passages_of` already finds (`shown[passage_id]` else the passage). Then:
1. Locate the quote in that text by exact `find` (the same rule `context_blocks` uses). If it is not found exactly, or it occurs more than once with different link sets, **no links** for that quote.
2. Gather the passage's links, and the neighbours' links shifted by their `parts` offset (step 9 keeps `parts` in `shown`).
3. Keep a link only when `quote_start <= link.start and link.end <= quote_end`; re-base: `start - quote_start`, `end - quote_start`. A link cut by the quote's edge is dropped (the words are not wholly in the quote, so the tap would promise more than the reader sees).
4. Skip a passage whose stored `n` or `h` does not match its text (a changed library): no links, one counter in the run report.

No API call, no model, no network. Fatwa passages go through the same code (no neighbours).

### 4.3 Data shapes (exact)

**Links store** `spikes/fiqh-rag/links/passage_links.sqlite` (read-only at run time; SQLite keeps 100k+ entries out of RAM, the same choice as `limits.sqlite`) with one table:

```sql
CREATE TABLE passage_links (passage_id TEXT PRIMARY KEY, n INTEGER NOT NULL, h TEXT NOT NULL, links TEXT NOT NULL);
```

Only passages with at least one link have a row. `n` = the passage text length in code points; `h` = first 12 hex chars of the sha256 of the text (UTF-8). `links` is JSON, sorted by `start`, non-overlapping, offsets in code points of the **passage** text, end exclusive:

```json
[
  {"kind": "ayah",   "start": 120, "end": 168, "verse_key": "2:255"},
  {"kind": "hadith", "start": 410, "end": 497, "collection": "bukhari", "hadith_number": "1431"},
  {"kind": "hadith", "start": 900, "end": 960, "collection": "ahmad",   "hadith_number": "1431 (2)"}
]
```

**Manifest** `links/manifest.json` (committed with the store's sha256; the store itself is not committed, §4.6):

```json
{
  "format": 1,
  "built": "2026-12-..",
  "passages": 413077,
  "passages_with_links": 0,
  "links": {"ayah": 0, "hadith": 0},
  "corpora": {
    "quran": {"file": "tanzil-quran-simple-1.1.txt", "sha256": "..."},
    "hadith": {"bukhari": "<sha256 of the pinned file>", "ahmad": "<sha256 of ahmad.json>"}
  },
  "passages_sha256": "...",
  "thresholds": {"n_quran": 0, "n_hadith": 0, "max_hadith_spread": 0, "max_library_share": 0.0},
  "thresholds_measured_from": "links/thresholds.json",
  "store_sha256": "..."
}
```

(Every number above is a placeholder until step 7. `hadith` lists all nineteen slugs.)

**Payload** (the Python service, per quote, next to `focus`): `links` = the list below, `[]` when none. Offsets are code points into `quote`, end exclusive:

```json
"links": [
  {"kind": "ayah",   "start": 12, "end": 60,  "verse_key": "2:255"},
  {"kind": "hadith", "start": 80, "end": 160, "collection": "bukhari", "hadith_number": "1431"}
]
```

**Laravel / OpenAPI**: `FiqhQuoteData` gains `links` (list of `FiqhQuoteLinkData`: `kind` enum `ayah|hadith`, `start`, `end`, `verse_key` nullable, `collection` nullable, `hadith_number` nullable). `FiqhQuoteResource` returns `links` as a list (always present, `[]` when none). The contract and `schema.d.ts` are regenerated.

### 4.4 Laravel validation (`apps/api/app/Domains/Fiqh/Services/FiqhRunParser.php`, like `focus()`)

A link is kept only when all of these hold; otherwise **that link is dropped and the quote stays**:
- `kind` is `ayah` or `hadith`;
- `start` and `end` are integers, `0 <= start < end <= mb_strlen(quote)`;
- ayah: `verse_key` matches `^[1-9]\d{0,2}:[1-9]\d{0,2}$`, surah ≤ 114 (ayah ≤ 286);
- hadith: `collection` is in `config('hadith.collections')` and `hadith_number` is a string of at most 32 characters (the column size) matching the shapes seen in the data files: digits, optional `.digits` or `/digits`, optional ` (digits)`; the step reads every stored number of the nineteen collections and proves the pattern accepts all of them;
- sorted by `start` and non-overlapping (a later overlapping link is dropped);
- fields of the other kind are ignored.
The request rule uses `sometimes` (an older service build sends no `links`), as `focus` does.

### 4.5 App

- **Pure offsets helper** `apps/mobile/src/features/fiqh/utils/quoteLinks.ts`, same pattern as `quoteFocus.ts`: code points → UTF-16 with the prefix (the «, 1 char), invalid or overlapping links dropped, never throws.
- **Runs.** `FiqhRevealText` today draws up to three runs (muted / ink / muted) from `focus`. It gets a `links` prop; a helper (`utils/quoteRuns.ts`) cuts the text at every focus and link boundary into runs, each with an ink colour and an optional link. **A link that crosses a focus boundary becomes two runs that open the same target**, and the focus colouring is unchanged under a link. The reveal animation slices by `shownEnd` as today; an unrevealed run is empty and not pressable.
- **Tap.**
  - ayah → `router.push(readHref(verse_key))` (`/read/2:255`; one shared `readHref`, step 14).
  - hadith → if `useInstalledHadithCollections()` contains the slug: `router.push(hadithHref.reader(slug, number))`. Otherwise open the existing download flow for that collection first (`hadithHref.downloads(resourceId)` with the id from `useHadithCatalog()`; the sheet is the approved `HadithCollDownload` frame). After the download the reader taps the link again (no automatic jump; open question 3).
- **Accessibility.** A nested pressable span gets `accessibilityRole="link"` and a label from i18n keys (`fiqh.link.ayah`, `fiqh.link.hadith`, with `{{reference}}`; wording in open question 4; no hard-coded text, Arabic first, `ar.json` and `en.json`). The screen reader still reads the whole quote (as `FiqhRevealText` does). Inline spans are a small hit target (HIG: 44 pt), so the frame proposes a second, 44 pt entry point (a row of reference chips under the quote, like `FiqhCitationChip`). The developer chooses (open question 3). Nested-`Text` links in VoiceOver and TalkBack are verified on a device in step 15, not assumed.
- **Old answers.** A conversation stored on the device before this change has no `links`: treated as `[]`, never migrated.
- **Out of scope for v1:** links inside the machine summary, inside the whole-passage citation sheet (`FiqhCitationSheet`) and in the «nearest places» texts. The same store could serve them later (the passages are in the payload).

### 4.6 Deploy

- The store lives **outside the image and outside git**: built on the developer's machine (the library is git-ignored and 1.6 GB), uploaded to the R2 `private-bucket` (where the frozen sources already are, `fiqh-go-live-tasks.md`), downloaded at start to the volume `/app/.cache` with its sha256 checked against `manifest.json`. A missing, unreadable or mismatched store means **no links**, logged once; answers are never blocked. `core/` is already copied into the image, so the code needs no Dockerfile change; the manifest path and the R2 object name are env settings. The alternative, the file inside the image, is rejected for now: it changes with every library rebuild. (Open question 5.)
- **Size estimate (not measured).** From the 7 Dec measurement, about 31% of 413,077 passages (≈128,000) carry a 4-word Quran or 8-word hadith match, so a store of about 100,000–130,000 rows. At roughly 100–300 bytes of JSON per row, **15–40 MB uncompressed, 3–8 MB compressed**. Step 7 reports the real size; the URL, size and sha256 go into the build log.
- **Production switch** (`USE_QUOTE_LINKS`, default off, in `core/config.py` beside `USE_DALIL`) only after the developer has reviewed the precision report (step 8). Laravel and the app tolerate no `links` at all, so the order of release is free: service (off), Laravel, app update, then the switch.

## 5. Thresholds: what is measured and how

All thresholds go in `links/thresholds.json` with the data they came from. **None is chosen by looking at the evaluation questions.** Nothing is tuned on `grader_labels.json` or `heldout_grader_labels.json`; those two files are used only for the coverage report (step 8), after the thresholds are frozen.

| Threshold | How it is measured |
|---|---|
| `N_QURAN` (min words, Quran) | For n = 3…8, from the library: matches per 1,000 passages, share of matched n-grams that sit in ≥ 2 ayat (formulaic), and the Opus precision of a stratified sample per n (step 6). The smallest n whose lower confidence bound meets the bar the developer sets (open question 1). The 7 Dec hand look suggests 4; it is a hypothesis here, not a decision. |
| `N_HADITH` (min words, hadith) | Same curve for n = 6…14 on runs aligned inside one hadith. The 7 Dec probe used 8. |
| `MAX_HADITH_SPREAD` (formula/isnad: n-gram in too many hadith) | The document-frequency distribution of hadith n-grams in the nineteen collections, then a sample of 40 links per band (1, 2–5, 6–30, 31–100, > 100 hadith) read by Opus: the cap is the top of the highest band that meets the bar. (The log says 30, the code 100: both are replaced.) |
| `MAX_LIBRARY_SHARE` (formula: n-gram in too many library passages) | Same method on the library document frequency (bands by share of passages). |
| Ayah-split tail rule | The split runs are a stratum of the Quran sample; the tail rule stays only if that stratum meets the bar. |
| Ambiguity rule (same words in several ayat) | Counted, not judged: how many runs and how many library passages it costs. |

**Opus precision check** (steps 6 and 8): subagents with `model: opus` set explicitly (rule in root `CLAUDE.md`), two blind readers per item, briefs self-contained. A reader gets only the linked words as printed in the passage, a few words of context, and the text of the target (ayah or hadith) from our own corpus. The question is about text identity only: «are these the same words (spelling, tashkeel and a partial quotation allowed)?» Answers MATCH / NOT / UNSURE, with the matching words quoted. Readers never judge a meaning, a ruling or an authenticity. **Changed in round 1 (8 Dec 2026):** identity is guaranteed by code, so readers were asked whether the author is *quoting* that ayah or hadith here (QUOTE / NOT / UNSURE, with evidence copied from the passage); results and the frozen thresholds (Quran 10+ words, hadith links off) are in the build log, «Quote links, round 1». Code verifies every quoted word against the two texts (lesson in the onboarding file). Disagreements and UNSURE are reported, not dropped. Report precision with the sample size and a Wilson 95% interval, by kind and by book.

## 6. Steps

Rules for every step: small enough to review; one class per file under `core/`; no commit by the agent; tests use **placeholder texts** (`FIXTURE …`, invented words), never real Quran or hadith, in every test, fixture and report (`.claude/agent-rules.md`); a test that reads the real corpora prints counts and keys only. «Haiku» = implementer on the cheapest model per the delegation rule; the orchestrating agent writes the brief and reviews the diff against this plan. Gates marked **[dev]** need the developer.

Steps 1 and 2–8 can run in parallel (no dependency between the frame and the matcher). 9–10 need 7. 11 needs 9. 12–14 need 11 and an **approved** frame.

| # | Step | Files | Tests | Gate | Who |
|---|---|---|---|---|---|
| 0 | Developer answers open questions 1–5 and accepts or amends ADR 0113 | `docs/adr/0113-fiqh-quote-links.md` | none | **[dev]** | developer |
| 1 | **Frame, drawn, awaiting developer approval (ADR 0087).** `screens/frames/fiqh/FiqhChatAnswerLinks.html`: a quote with an inline ayah link and an inline hadith link, a link crossing the focus boundary, the pressed state, and the proposed reference-chip row (two variants of the row, with and without, so he can pick). Copy `FiqhChatAnswerFocus.html`; styles only from `screens/screens.css` and tokens. Add its `gx-fig` block to `screens/index.html` with the caption «(بانتظار الموافقة)». Rebuild `python3 design/screens/scripts/build.py && python3 design/scripts/build_reference.py`; the review link is `design/<stack>/FiqhChatAnswerLinks/index.html?theme=both&dir=rtl&sizes=compact%2Cmedium%2Cexpanded%2Clandscape` (exact path from the build). No hand edit of `design/`. | the frame, `screens/index.html`, generated `design/` | `npm run check:html -w @quran/design-tokens` | **[dev] approval before steps 12–14**; the download sheet reuses the approved `HadithCollDownload` unless he asks for a «not downloaded» state | Haiku draws, orchestrator reviews, developer approves |
| 2 | Shared words-with-spans normaliser: `core/word_spans.py` (`WordSpan(start, end, word)`; built on `core/normalize.py`, no second fold table) | `core/word_spans.py`, `tests/test_word_spans.py` | each span slices back to a text whose `normalize_ar` equals the word; tashkeel inside a word stays inside the span; digits, `(1)` markers and punctuation split words without breaking the run; code point outside the BMP counted as one; **parity**: on a fixed 5,000-passage sample the words equal `measure_dalil.norm_words` | all tests; `ruff` | Haiku |
| 3 | Corpora and the app's numbers: `core/quran_corpus.py`, `core/hadith_corpus.py` (reads the ten fawaz files and the nine `openiti/*.json`; yields collection, stored number string, text; the number rule mirrors `FawazHadithSource::numberText` and the planner's `N (k)`), `core/hadith_order.py` (the fixed order) | the three files, tests | fixture corpora; repeats → `N (2)`; fractional → the importer's string; order equals `config('hadith.collections')` (test reads the PHP file's list). **Proof against the API**: after a local `hadith:import`, the set of `(slug, hadith_number)` the spike produces equals `hadith_entries` (script prints counts and the first differences) | sets equal, or differences reported to the developer; sha256 of the ten files equals `hadith.php` | Haiku; orchestrator runs the parity |
| 4 | Index + matchers: `core/ngram_index.py` (all positions per n-gram, compact, alignment-aware), `core/quran_matcher.py`, `core/hadith_matcher.py`, `core/link_span.py` (the link dataclass), `core/link_resolver.py` (non-overlap, priority, ambiguity, tie order) | the files, tests | synthetic corpora: a run inside one hadith links; a run glued from two hadith does not; repeated n-gram in two ayat → no link, counted; ayah-spanning run → two links; hadith n-gram that is Quran → Quran only; threshold edges (n−1 words: none; n: one); tie order | tests; **parity** with `measure_dalil.py` (booleans per passage on the 5,000 sample, differences explained by the three changes in §2.3) | Haiku |
| 5 | Research note (full reading of the IslamicEval and KITAB sources), then `measure_links.py`: the curves and distributions of §5, no model, no API; `measure_dalil.py` is kept, importing the shared classes | `measure_links.py`, build-log section | prints peak memory and time; one run | **[dev] asked first if the peak is above 8 GB** (heavy local jobs rule); report as it is | orchestrator writes the note, Haiku the script |
| 6 | **Opus round 1: threshold calibration.** Strata per §5 (n, spread band, library-share band, split runs), 40 per stratum, two Opus readers each | `review/links-round1/` (briefs, picks), `links/thresholds.json` | every quoted word verified by code against both texts | thresholds written with their data; developer's precision bar from question 1 | Opus readers (`model: opus`); code does the verifying |
| 7 | `build_links.py`: the whole library → `links/passage_links.sqlite` + `manifest.json` + report (counts by kind, by madhhab, by book, split runs, ambiguous runs, links with alternates by collection, store size, seconds) | `build_links.py`, `core/link_store_writer.py`, `core/passage_hash.py` | row round-trip; `n`/`h` match the passage; links sorted, non-overlapping, inside the text; report totals equal the rows; deterministic (two builds, same sha256) | tests; report in the build log | Haiku |
| 8 | **Opus round 2: precision on the built file.** Seeded random 100 ayah links + 100 hadith links (stratified so every book with links has a chance; a second small sample of the split-run links), two readers each; coverage on the 176 labelled quotes of `grader_labels.json` + `heldout_grader_labels.json` (links per shown quote, no tuning); the developer's review page (a private claude.ai page with the same form as the earlier ones, sources in `spikes/fiqh-rag/review/`) | `review/links-round2/`, build-log section | readers' quotes verified by code | **[dev] reviews the page; precision at or above his bar, otherwise the thresholds go back to step 6 and the drop is reported as it is** | Opus readers; orchestrator builds the page |
| 9 | Answer time: `core/passage_links.py` (opens the store read-only, the `n`/`h` guard), `core/quote_links.py` (§4.2), `with_context` keeps `parts` in `shown` (`core/context.py`, `core/branch_state.py`); `AnswerPayload.from_state(…, quote_links=None)` adds `links`; `core/question_runner.py` and `serve.py` wire it behind `USE_QUOTE_LINKS` (`core/config.py`, off) | the files, tests | widened quote from a joined passage (a link in the next passage lands at the right offset); link crossing a quote edge dropped; two different occurrences of the quote → none; text changed → none; missing store → `[]`, no exception; offsets after a non-BMP code point; `test_answer_payload.py` extended; nothing calls an API | `uv run ruff check --fix . && uv run ruff format . && uv run pytest -q` | Haiku |
| 10 | Deploy artefact: upload the store to R2, `core/link_store_fetch.py` downloads and verifies the sha256 at boot, `/health` reports the link count; one real question end to end in the container with the switch on | fetcher, `serve.py`, runbook lines in `fiqh-go-live-tasks.md` | fetch with a wrong sha256 → no links; offline → no links | **[dev] redeploys Railway `fiqh-agent`; the switch stays off until step 8 is accepted** | Haiku code; developer deploys |
| 11 | Laravel: `FiqhQuoteLinkKind` enum, `FiqhQuoteLinkData`, `FiqhQuoteData::$links`, `FiqhRunParser` validation (§4.4), `FiqhQuoteResource`, the `FiqhAnswerResource`/`FiqhRunResource`/`FiqhSectionResource` docblock shapes; `npm run generate -w @quran/api-contract`; commit `openapi.json` and `src/schema.d.ts` | the Fiqh domain, `packages/api-contract` | Pest: valid links pass; bad kind, non-int, `end <= start`, `end` past the quote, bad `verse_key`, unknown collection, overlong or odd `hadith_number`, overlapping → that link dropped, quote kept; no `links` key → `[]`; **a test reads every stored number of the nineteen collections and the pattern accepts all** | `composer qa`; contract regenerated | Haiku |
| 12 | App types and helpers: `fiqh-api.ts` types, `utils/quoteLinks.ts`, `utils/quoteRuns.ts` | files + colocated tests | UTF-16 conversion with a prefix; invalid and overlapping dropped; runs from focus + links (link wholly inside focus, across its edge, outside it, adjacent links, no focus, no links) | `npm run lint && npx tsc --noEmit && npm test` | Haiku, **after the frame is approved** |
| 13 | App components (one file each, own test): `FiqhRevealText` takes `links`; `FiqhQuoteLink` (nested pressable run, role `link`, label from i18n); `FiqhLinkChips` only if the developer picks the chip row; i18n keys in `ar.json` and `en.json`; `FiqhChatSection` passes `quote.links` | `components/…`, `src/core/i18n/locales/{ar,en}.json` | render, props, press calls `onOpenLink` with the link, RTL, role and label, whole-quote accessibility label unchanged, the reveal slices runs, Reduce Motion, focus colours kept under a link | same checks | Haiku |
| 14 | Navigation: one shared `readHref` (replacing the two private copies, behaviour unchanged, their tests untouched), `hooks/useOpenFiqhLink.ts` (ayah → reader; hadith → reader when installed, else the downloads route for that collection; unknown slug → nothing) | files + tests | installed, not installed, unknown slug, number with space, parentheses, slash (`1431 (2)`, `8571/1`) is encoded and round-trips through the route | same checks | Haiku |
| 15 | Visual and device check: simulator iPhone 17 screenshot vs the frame (`python3 packages/design-tokens/scripts/frame-shot.py FiqhChatAnswerLinks <out.png>`); VoiceOver and TalkBack read the link; tap an ayah in the mushaf; tap a hadith of an installed collection and of a missing one (download sheet) | none | build-log note | `npx expo-doctor`; **fingerprint check**: no package is added and no native field changes, so OTA (`eas update --channel production`) is expected; `npx eas-cli fingerprint:compare` before publishing | orchestrator; **[dev] releases** |
| 16 | Docs the same day: build log (per step, with the sources), notes, learning log, onboarding code map (`core/` list), ADR 0113 → Accepted with the developer's choices, tick the checklist item `[x]` with its date only when the developer has the links on | `docs/…` | none | **[dev]** | orchestrator |

## 7. Release blockers

- **RB-L1** Precision at or above the developer's bar (question 1), measured on the built file (step 8), before `USE_QUOTE_LINKS` is on in production.
- **RB-L2** Frame approved (step 1) before any app code (steps 12–14).
- **RB-L3** The numbers the links carry open the right hadith: the set-equality proof of step 3 and the route round trip of step 14 pass.
- **RB-L4** The store is rebuilt after any change to passage text (e.g. footnote markers removed); the `n`/`h` guard makes an old store harmless, not useful.
- **RB-L5** Real-device check of the link role in VoiceOver and TalkBack (step 15).
- Not a blocker, noted: the app update is OTA only if the fingerprint is unchanged (root `CLAUDE.md`, «Releasing»).

## 8. Risks

| Risk | What we do |
|---|---|
| A wrong link (a formula taken for a hadith) sends the reader to an unrelated text | Measured filters, Opus precision, developer review, the switch off by default; a link is a pointer to words that are really in the passage, never a claim about the ruling |
| Low recall (IslamicEval: exact lookup F1 0.35, hadith weaker than Quran; the 7 Dec measure found about 40% of quoted evidence by exact match) | Say so in the report; no fuzzy step in v1 (a fuzzy hit is a guess); coverage reported on the labelled quotes |
| A book spells a verse in Uthmani orthography | Counted in the report; no hand word list |
| Index memory for 19 collections and 413k passages on the developer's machine | Step 5 prints peak memory; compact arrays instead of Python dicts; ask before a heavy run |
| Offsets drift when passage text changes | `n`/`h` guard per passage; rebuild gate RB-L4 |
| Links promise more than the quote shows | Links cut by the quote's edge are dropped (§4.2) |
| Inline link too small to hit, nested-Text link semantics differ by platform | Frame proposes a 44 pt chip row; device check step 15 |
| An athar (a Companion's report) in Abd al-Razzaq or Ibn Abi Shayba opens on a screen titled hadith | The app already lists these as collections (ADR 0112); the wording of the link label is the developer's (question 4) |
| The Quran text the link opens is QF content in the mushaf | Only a `verse_key` travels; no QF data enters the service or the file (non-negotiables 2 and 3) |

## 9. Conflicts and discrepancies found (listed, not resolved)

1. Build-log item says the code matches verses `{…}` and hadith `«…»`; this plan matches by words and uses no delimiter (any source, no hand rule). The developer confirms in ADR 0113.
2. `hadith-musnad-ahmad.md` line 89 (a repeat keeps `hadith_number = N`) against the planner and ADR 0112's amendment («N (2)»). The plan follows the code.
3. The build log says «shared by more than 30 hadiths» while `measure_dalil.py` has `MAX_HADITH_SPREAD = 100`; both replaced by measured values.
4. `measure_dalil.py` glues hadith runs without an alignment check and keeps one owner per n-gram (§2.3); its logged percentages are therefore not directly comparable with the new matcher's. The build report says so.
5. `data/athar/` copies were not checked against the pinned OpenITI files of ADR 0112; the new matcher does not use them.
6. The 2 Dec exception to non-negotiable 6 speaks of «claims» that are quotes; links are pointers, not claims. Stated in ADR 0113 for the developer to confirm.
7. ADR 0112's API detail route cannot reach «N (2)» or «N/1»; the app does not use that route, so no conflict here, but any future web or API use of these links would hit it.

## 10. Open questions for the developer

**Answered (developer, 8 Dec 2026):** (1) **100% for both**: every link in the sample of 100 ayah and 100 hadith links must be right before links are on; any wrong link keeps them off until the rule is fixed. (2) **No link for either** when the words match more than one ayah or more than one hadith: a link only when exactly one place matches. (3) **Underline plus small buttons**: the linked words are underlined and a row of small 44 pt buttons sits under the quote. (After a download) **download, then open it**: the usual download sheet for that book, and the hadith opens when it finishes. (Partial quotes, developer, 8 Dec 2026: «it can be not the full verse or full hadith, maybe we can make minimum and check») A part of a verse or hadith links when it is at least the measured minimum run of words and occurs in exactly one place; the minimum is checked by the reviewers. (4) Frame `FiqhChatAnswerLinks` and the labels «آية» and «حديث» approved (developer, 8 Dec 2026: «approved, go ahead»). Still open: (5) where the store lives (R2 + volume proposed).


1. **Precision bar.** What lower-bound precision must a sample reach before the links are on: a proposal is 98% for ayah and 95% for hadith (Wilson 95%, 100 each)?
2. **Same words in several places.** Proposal: a run that is identical in several ayat gets **no link**; a run found in several hadith collections opens the first by the fixed order (Bukhari, Muslim, …, then file order), with no alternates carried. Accept, or prefer a chooser for hadith, or no link when ambiguous for both?
3. **Look of the tap.** Inline underlined spans only, or inline plus a row of 44 pt reference chips under the quote? After a download from a link, stay on the answer (proposal) or jump to the hadith?
4. **Wording** of the link labels and accessibility text («الآية», «الحديث», and for an athar in the musannaf collections?). The words are religious terms, so they are yours.
5. **Where the links file lives.** Proposal: R2 plus the Railway volume, checked by sha256, no links when missing. Or inside the image?

# Pilot: Musnad Ahmad as the 11th hadith collection

Date: 7 Dec 2026 · Status: **built and imported (8 Dec 2026), nine collections; see ADR 0112's amendment** · Author: planner · ADR draft: `docs/adr/0112-musnad-ahmad-from-openiti.md` (Accepted)

**Where things stand (8 Dec 2026).** Musnad Ahmad and eight more books (Tayalisi, Abd al-Razzaq, Humaydi, Ibn Abi Shayba, Darimi, Tahawi, Daraqutni, Bayhaqi) are built by `hadith:build-openiti` into committed data files and imported by `hadith:import` (local run: all nine imported, rerun all `unchanged`). The Shafi'i Musnad is left out (no numbering) and the Muwatta is already `malik`. Placeholders per ADR 0076: ahmad 26, tayalisi 1, abdurrazzaq 18, humaydi 5, ibnabishayba 20, darimi 11, tahawi 63, daraqutni 15, bayhaqi 253. The app lists nineteen collections (frames `HadithCollListMore`, `HadithCollReaderRepeat`, approved 7 Dec 2026). Open: the detail route can't reach «N (2)» or «N/1» rows (ADR 0112 amendment).

Developer words (7 Dec 2026): «can we add the newly added hadith books for users to see on hadith screen?» then «ok start with musnad ahmad as pilot». Footnote decision (developer, 7 Dec 2026): «we can remove footnotes if we will not be able to see them» (the footnote bodies are not in the file, so the markers go as editorial markup).

Rests on: `docs/adr/0042-hadith-collections-source.md` (collections, source, packs, grades hidden), `docs/adr/0076-hadith-chapters-from-openiti.md` (OpenITI licence, closed marker-removal list, placeholders for unrecoverable hadith, option B for partly chaptered books, RB21), `docs/plans/phase-7.md` (D6, D13), `apps/api/config/hadith.php` (the pin pattern: `openiti` block, `data_files`), `docs/content-plan.md` (RB21 row, line 331), root `CLAUDE.md` (non-negotiables 1, 7; the hadith rules), `.claude/agent-rules.md` (no religious text in reports, fixtures and tests).

## 0. What was read and measured (so nothing here is a guess)

Measured on `spikes/fiqh-rag/data/athar/0241IbnHanbal.Musnad.Shamela0025794-ara1.txt` (git-ignored; 145,926 lines; sha256 `00ee0f74327d83af587153983d04ad45367fea42338566c82e871df30c2ceaa6`). Quick throwaway scripts, counts only; **step 1 re-measures all of this with committed code and its numbers win over these.**

- Header: `BookURI #0241.IbnHanbal.Musnad`, `LibURI Shamela_0025794`, editors شعيب الأرنؤوط - عادل مرشد، وآخرون, publisher مؤسسة الرسالة, «الأولى، 1421 هـ - 2001 م».
- Headings: 1,339 `###` lines: 1,314 at level `||` (one per Companion or sub-musnad), 13 at `|` (groups: مسند العشرة…, مسند الصحابة بعد العشرة, مسند أهل البيت, مسند النساء…), 11 at `|||`, 1 at `||||`. A heading is a **Companion musnad**, not a fiqh باب.
- The file is mARkdown with mid-line `PageVnnPnnn` (23,114 occurrences, also glued to the end of a text line, e.g. `… (1) . PageV01P494`) and `msNNNN` markers (5,387, also mid-sentence and mid-heading). Continuation lines start `~~`.
- Number prefixes: plain `# N - ` (26,547); mark before the number `•` 694, `*` 171, `°` 86, `(•)` 1; second numbering `# . . / N - ` 27 (lines 126283–126781, inside the «الملحق المستدرك من مسند الأنصار» appendix, where `# 24009 /1 - ` is followed by `. . / 2` … `. . / 85`); sub-numbers `# 8571 /1 -`, `/2`, `/3` and `9478 /1…`. About 77 lines are irregular (no space before the dash, `# 4743- `, `# • 1249 ms0281 - `), which the plain regex misses. With a tolerant regex the missing set is 99 numbers of 1–27,647 (not the 1,107 of the plain regex; the 156 of the plain-regex-plus-marks count is also superseded).
- Duplicate numbers (tolerant regex): 23, among them 1431, 2300, 8571 (×3), 9478 (×4), 11230 (×3), 13349, 15666 (×4), 16663, 22293, 22669, 24003, 25194. Five of them (13349, 22293, 2300, 24003, 25194) are also **out of order** (their second occurrence sits in a later part of the file: e.g. line 120167 comes after number 22,999). So the same number is printed twice for two different narrations. It is the edition's own numbering; we do not renumber (decision D4).
- Footnote markers: `(N)` 43,875 occurrences in the non-heading text. 43,870 are one digit, 10 hits are `(10)` or less, **all are space-delimited** (0 stuck to an Arabic letter; context counts: space/space 24,773, space/line-end 16,726, line-start `~~`/space 1,603, `~~`/line-end 771, space/`)` 2). Marker values: 1 → 20,124, 2 → 13,555, 3 → 6,635, 4 → 2,508, 5 → 777, 6 → 196, 7 → 58, 8 → 15, 9 → 2, 10 → 1 (total 43,871). The only values above 10 are 4 hits on **two editorial lines** that carry real numbers: line 116064 («… من ج (34) الحديثان (20744) و (20745)») and line 126842 («… في ج (35) (*)»). A second form `(*)` occurs 10 times (editor's star note; seven are next to `[[…]]` double-bracket spans). Standalone lines `# (1)` / `# (2)` follow some headings (the marker for the heading's footnote).
- Heading text itself carries `(1)`, `ms0395`, `[...]` (141 headings with `(N)`), e.g. «مسند أبي بكر الصديق (1) رضي الله عنه».
- Dot rows `# . . . . . . .` (a separator line) occur between sections; `# [294] PageV00P000` and `[N]` forms exist (1 hit).
- Not in the file: footnote bodies, Risala's hadith grading notes, takhrij. The numbering runs to 27,647; the last numbered hadith is at the end of the file.

Provenance gap: the repo does not record which OpenITI repo or commit this file came from (`grep` for the file name finds only unrelated library lists). **Step 0 must find and pin it; the file already on disk is only a working copy.**

## 1. Decisions that need the developer (listed, never decided here)

| # | Question | Recommended default (not decided) |
|---|---|---|
| Q1 | **Licence acceptance for this source.** Musnad Ahmad text (not just titles) is taken from OpenITI, CC BY-NC-SA 4.0 (ADR 0076 §8). ADR 0076 took only titles and number ranges from OpenITI except gap fills; here the whole text comes from it, so ShareAlike covers the whole collection's rows and its pack. NC is acceptable only while the app earns nothing. RB21 (Shamela upstream; editors' modern numbering and apparatus belong to مؤسسة الرسالة) covers a whole edition here, a bigger exposure than titles. | Accept as RB13/RB21 were accepted, or ask for a legal read first. **Blocks the whole pilot.** |
| Q2 | Footnote markers `(N)` | **Remove** (developer already said so, 7 Dec 2026). Rule and proof in §3.4. Open sub-question: the `(*)` marker and the two editorial lines (see Q3). |
| Q3 | Editorial lines in the body: the two «استدراك» notes (lines 116064, 126842), the `# (1)` heading-footnote lines, `# . . . .` separators, the closing «آخر حديث …» lines | Not hadith: dropped from entries (not text of a hadith) and counted in the report. Developer confirms. |
| Q4 | `*` (171), `•` (694), `°` (86), `(•)` marks before a number | Meaning unverified. They mark hadith **added by Abdullah** (زيادات عبد الله, `•`) and similar editorial classes; the file header does not say so. **Do not name the class in the app.** Keep the mark out of `hadith_number`; store it in a nullable column? Needs a decision: (a) drop the mark silently (it is markup), (b) keep it in a new `number_mark` column, shown nowhere. Default: (a), but record the mark in the data file so nothing is lost. Religious-interpretation question: what the marks mean is the developer's call. |
| Q5 | The `[[ … ]]` double-bracket spans (variant readings in the edition) and `[ … ]` bracket text | Left in the text exactly (they are the edition's own text, not our markup). Developer confirms. |
| Q6 | Duplicate numbers (23 numbers printed twice or more, and 28 appendix rows `. . / N`, sub-numbers `/1 /2`) | Keep every narration; number = the printed number, with an ordinal suffix for the second and later ones (see D4). Navigation/display decision for the developer: show «٢٣٠٠ (٢)»? |
| Q7 | English UI for an Arabic-only collection | Show the Arabic text, with the English chrome around it, and one honest line under the collection card: «Arabic text only» (new i18n string). No machine translation (non-negotiable 6). New or changed UI needs a frame (ADR 0087). |
| Q8 | Companion headings as chapters (باب) | Yes, one `hadith_chapters` row per `||` heading (see D5); books = the `|` groups. Heading titles are cleaned with the closed list of ADR 0076 §3 plus `ms\d+` and `(N)`. Developer confirms the three-level mapping and whether `|||` and `||||` sub-headings are chapters or folded. |
| Q9 | Cover and Arabic name | New cover from existing tokens (the cover component is generic; `collection-cover.ts` falls back to a neutral cover, so no frame is mandatory, but the developer may want one). Name: «مسند الإمام أحمد». |
| Q10 | Release shape: OTA only (data-only) if no native change; the Phase 7 hadith release is already waiting for the developer | Ship in the same OTA if still unreleased, else a separate OTA. Developer chooses. |
| Q11 | Whether a hadith that spans several printed numbers is split | No. One printed number = one entry. |
| Q12 | The «changes made» line and credit wording for the Sources screen | §6 default. |

Not decided anywhere: grading. Grades stay hidden (D, `grades_visible` false); the file has none.

### Developer's answers (7 Dec 2026)

| Q | Answer |
|---|---|
| Q1 licence | **Accepted** («ok»): CC BY-NC-SA 4.0 with credit, as RB13/RB21 |
| Q2 footnote markers `(N)` | **Remove** (already decided) |
| Q4 marks `*` `•` `°` `(•)` | **Remove** from the text and show them nowhere (option a); the data file still records each mark so nothing is lost |
| Q6 duplicate numbers | **Keep every narration**, the second and later shown as «N (2)» |
| Q7 English UI | **Arabic text with a short «Arabic text only» note**; the note needs a frame approved first (ADR 0087) |
| Q12 credit | **Name the edition** on the Sources screen: مؤسسة الرسالة، تحقيق شعيب الأرنؤوط وعادل مرشد |
| Q13 pack size | **Accepted** (about 25–35 MB; every hadith collection is an optional download) |
| Q10 release | **Its own OTA update**: the Phase 7 hadith section is already released to users (developer, 7 Dec 2026) |
| Q3, Q5, Q8, Q9, Q11 | The defaults above stand unless the developer says otherwise |

## 2. Source and pinning (step 0)

1. Find the file in the OpenITI release repos. Candidates: Zenodo release 2023.1.8 (ADR 0076 §1, DOI `10.5281/zenodo.10007820`, md5 `8563c35f71bb51d4509d839f8cf069e6` in `config/hadith.php`), or the GitHub repo that holds the 241 AH range (probably `OpenITI/0250AH`, **to verify**; Tirmidhi was pinned to `OpenITI/0300AH` at commit `01a1544130e0236850ef2698923ad01575c5bd7c`, `config/hadith.php` `openiti.tirmidhi_*`). The path is `0241IbnHanbal/0241IbnHanbal.Musnad/0241IbnHanbal.Musnad.Shamela0025794-ara1` (with or without `.completed`/`.mARkdown`).
2. Prefer the Zenodo release if it contains the file with the same sha256 (frozen, licence stated there). If not, pin the GitHub repo at one 40-character commit SHA, as for Tirmidhi (ADR 0076 decision 3).
3. Record in `config/hadith.php` under `openiti.files.ahmad` (same shape as the existing entries): `path`, `sha256`, `unit_start`, `unit_stop`, `unit_count`, and a new key `markup` for headings. The importer refuses a file whose sha256 differs. Production never downloads OpenITI: a **committed data file** carries the text (D1).
4. The file is not in the repo; the sha256 of the working copy above is expected to equal the pinned one. If it differs, stop and report.

**Step 0 result (7 Dec 2026; Zenodo checked at the developer's request the same day):**

**Pin: the Zenodo release**, the same one the other ten collections use (`config/hadith.php` `openiti.release` 2023.1.8, DOI `10.5281/zenodo.10007820`, `data.zip` md5 `8563c35f71bb51d4509d839f8cf069e6`).

| Field | Value |
|---|---|
| Path in `data.zip` | `0241IbnHanbal/0241IbnHanbal.Musnad/0241IbnHanbal.Musnad.Shamela0025794-ara1.mARkdown` |
| sha256 | `10ae587b262de4630a6145912686c86ee6013180afe860ab9f1fa3a3133f8d64` (15,694,741 bytes, 145,926 lines) |
| Local copy | `apps/api/storage/app/private/sources/openiti/<path above>` (git-ignored, like the other pinned files) |

Method: read only this member out of the 5.8 GB `data.zip` with HTTP range requests (the zip's central directory, then the one entry), hashed it.

**It differs from the working copy, but only in markup.** The GitHub copy (`OpenITI/0250AH` at `0cc00c0646c81988c75a3815fe6d9a5fa65ce592`, `data/0241IbnHanbal/0241IbnHanbal.Musnad/0241IbnHanbal.Musnad.Shamela0025794-ara1.mARkdown`, sha256 `00ee0f74…eaa6`, equal to `spikes/fiqh-rag/data/athar/…txt`) places the `msNNNN` milestones at other words. With every `ms\d+`, every line marker (`# `, `~~`) and all white space removed, the two files are the same 13,508,638 bytes (sha256 `b02a7e50…2557` for both). The release's YAML notes the edition (Risala, 1995–2001) and the dirty data we already saw (footnote markers in brackets, dotted rows for footnote-only pages).

Consequence for step 2 (parser): a milestone is removed together with the one space before it (`/ ?ms[0-9]+/`): Zenodo sometimes has it just before punctuation («قال ms0005:»), and this rule gives «قال:» in both copies. The §0 counts were measured on the GitHub copy; step 1 re-measures on the pinned Zenodo file and its numbers win. The provenance gap in §0 is closed.

## 3. Parsing rules

All rules live in one parser class, `OpenItiMusnadParser`, tested on **placeholder fixtures only** (agent rules: never write religious text; fixtures in the form «FIXTURE text 1 — not a hadith»). Numbers are strings (`hadith_number varchar(32)`).

### 3.1 Units and numbers
- A unit starts at a line matching the number-head regex (final form fixed in step 1 from the measurement): `^# (?:(?<mark>\(•\)|[*•°]) )?(?:(?<dots>\. \. /) )?(?<n>[0-9]+)(?: ?/(?<sub>[0-9]+))?(?: ms[0-9]+)? ?-` (the tolerant form measured above, 27,605 matches). It ends at the next unit start, the next `###` heading, or an editorial line (Q3).
- `hadith_number` = the printed number as a string. A second or later narration with the same printed number gets `hadith_number` = `N` and a distinct `position` and `source_key` `openiti:ahmad:N:K` (K = 1-based occurrence in file order). `number_first`/`number_last` are not used (they are for merges, ADR 0076 note). A `/sub` or `. . /` row keeps `hadith_number` = `N/sub` (e.g. `24009/2`), so every narration is addressable. **App lookup by number must return a list when a number has several rows** (see §5; open item for the step 4 contract check).
- The mark (`*`, `•`, `°`, `(•)`) is removed from `text_ar` (it is the prefix, not the text) and recorded in the data file field `mark` (Q4).
- The unit's text is what follows the dash.

### 3.2 isnad vs matn
**None.** There is no reliable boundary in the file and splitting would be interpretation. The whole text is stored in `text_ar`; `text_en` and `narrator_en` stay null. No isnad/matn UI.

### 3.3 Markup removal (the closed list; every other byte unchanged)
In order: (1) the `# ` or `~~` line prefix; (2) the number head (§3.1); (3) page markers `PageV[0-9]+P[0-9]+` and `ms[0-9]+` together with the whitespace around them, replaced by one ASCII space; (4) a line break inside a unit becomes one ASCII space; (5) ASCII whitespace at both ends; (6) footnote markers (§3.4). Editorial separator lines of dots and standalone `# (N)` lines are not part of any unit (Q3). Diacritics, punctuation, bidirectional marks, `[[…]]`, `[…]` and `{…}` stay.

### 3.4 Footnote markers: exact pattern and the proof it does not hit text numbers
Pattern (PCRE, applied to the unit text after §3.3 steps 1–5):

`(?<=^|\s)\((?:[1-9]|10)\)(?=\s|$)` plus the single whitespace character before it, if any.

Reasoning from the measurement (§0): across the whole body, the form `(N)` occurs 43,875 times; every hit is delimited by whitespace or line ends; 43,871 have N from 1 to 10; the other 4 sit on two editorial lines that are not part of any unit (Q3) and whose numbers (34, 35, 20744, 20745) are outside 1–10 anyway. So the 1–10 range removes exactly the footnote class and cannot touch those four.

What the pattern leaves on purpose: `(*)` (10 hits, Q2/Q3), `(11)` or larger, `[N]`, any parenthesis stuck to a letter, Arabic-Indic digits in parentheses (0 found).

**Honest limit, to be shown not claimed:** a number in parentheses that belongs to the text and is between 1 and 10 cannot be told apart by pattern. The proof is therefore a measurement with three parts, all in step 3's report (counts only, no text printed):
1. **Sequence check.** Footnote numbers restart per footnote group (measured: 1 occurs 20,124 times, 2 occurs 13,555 times, falling steadily). For each unit, the removed markers must read 1,2,3… in order with no gap. Units that break the sequence are listed by number; the measured report must show 0 such units, or the developer reviews each by number before the rule is accepted.
2. **Position check.** Count markers by what follows (space + more text, `.`/`:`/end, `PageV` marker) and by what precedes, to show they follow the typographic pattern of the edition (after the word or quotation) and none sits inside a Quran-style numbered list. Report the counts, flag outliers.
3. **Round-trip proof** (the test, §7): re-inserting the removed markers at their recorded offsets reproduces the source text exactly.

The removed markers are **not** discarded silently: the data file carries, per unit, the list of removed markers `{n, offset}` so the removal is reversible and checkable. (The data file may exceed 50 MB; if so it stores only counts per unit and the byte offsets are recomputed by the test from the source, decided in step 3.)

### 3.5 Chapters (باب) = Companion musnad headings
- `###|` groups → `hadith_books` rows (13). `###||` headings → `hadith_chapters` rows (1,314), `###|||` and `###||||` (12) fold into the preceding `||` chapter unless Q8 says otherwise. A hadith belongs to the chapter of the last heading above it, in file order.
- Titles: byte-exact after the ADR 0076 §3 closed list plus removal of `ms[0-9]+` and a `(N)` footnote marker (same §3.4 pattern). The «(1)» in «مسند أبي بكر الصديق (1) رضي الله عنه» is a footnote marker of the printed heading; developer confirms (Q2).
- Hadith before the first `|` heading (the preface lines 37–41 and the isnad of transmission before number 1) are **not** entries: the transmission chain printed before «1 -» is the compiler's riwaya header and stays out (Q3, developer confirms).
- **Partly chaptered books do not occur** (every hadith sits under a Companion heading), so ADR 0076's option B machinery is unused for this collection.

### 3.6 Completeness check
Numbers 1–27,647 must each be: present (one or more rows), or a **placeholder row** `source_code = 'unavailable'` (ADR 0076, 8 Nov amendment: honest note «الحديث {n} غير متوفر حاليًا في المصدر»), never skipped. Measured today: 99 missing with the tolerant regex (e.g. 544, 1249, 1432). Many are parse misses (`# • 1249 ms0281 - `), so the real count after step 1 is expected to be much lower. Each remaining missing number gets one of: found in another OpenITI version of the same book (a second edition file, the ADR 0076 decision 8 gap-fill route, same safe/merge rules), or a placeholder. The importer reports `complete: yes` and `unavailable_count` per collection, as for the other ten. The pack builder refuses a collection with an unclassified number.
- Appendix numbers (`24009/1…/85`) are extra rows; they do not count toward 1–27,647 and do not hide a gap.

## 4. Data model, DB and pack changes

D1. **Source type.** The ten collections come through `HadithCollectionSource` (`apps/api/app/Domains/Hadith/Contracts/HadithCollectionSource.php`, implemented by `FawazHadithSource`). Musnad Ahmad needs a second source, `OpenItiHadithSource`, implementing the same contract and producing a `SourceCollection` with `SourceSection`s (books) and `SourceHadith`s. It reads the **committed data file** `apps/api/database/data/hadith/musnad/ahmad.json` (sha256 pinned in `config/hadith.php` `data_files`, like the chapter and gap files), built by a dev-only command `hadith:build-musnad` that reads the pinned OpenITI file (§2). No runtime download.
D2. **Slug.** `ahmad` appended at the end of `config('hadith.collections')` (position 11). The position decides `resource` order and the numbered fallback «مجموعة {n}»; appending keeps the other ten unchanged. Mobile `HADITH_COLLECTION_ORDER` in `apps/mobile/src/features/hadith/constants.ts` gets the same slug at the end (and the doc comment «ten» is updated); the cover list in `apps/mobile/src/shared/ui/collection-cover.ts` gets an entry or falls back to the neutral cover (Q9).
D3. **Schema.** No new table. `hadith_collections` row for `ahmad`; `hadith_books` (13), `hadith_chapters` (1,314+), `hadith_entries` (≈27,650 rows). `text_en`, `narrator_en`, `source_url` null. `source_id` = the `openiti` row of `content_sources` (migration `2026_11_07_110001_insert_openiti_and_hadithapicom_content_sources.php` already exists; its `notes` text is extended by a **new** migration, not an edit). `source_key` `openiti:ahmad:{number}:{k}` (≤ 96). `source_text_sha256` per row as for the others. `source_version` = the pin (release or commit).
D4. **Duplicates and sub-numbers.** `hadith_entries` has `unique(source_id, source_key)` and a **non-unique** `hadith_entries_number_index` on (`resource_id`, `hadith_number`) (migration `2026_11_01_120004`: «deliberately not unique»), so several rows can share a number without a schema change. Step 4 must check that nothing in the app or API assumes one row per number (reader route, saved items key = slug + number per ADR 0076 §7, previous/next by `position`). If something does, that is an ADR-level change (list it; no default).
D5. **Books and chapters.** `chapter_number` and `position` = ordinal in file order; `title_ar` = cleaned title; `title_en` null; `source_chapter_key` = ordinal (≤ 32 chars). English UI shows the Arabic titles (ADR 0076 open decision 9).
D6. **Pack.** One new per-collection pack `hadith:ahmad` through the existing builder; packs are per collection, so the other ten are untouched. Size estimate: 15.7 MB of source becomes ≈14 MB text before compression and the search column (`text_search`, normalised by the existing normaliser) roughly doubles it, so expect 25–35 MB uncompressed in the pack (step 6 measures; the manifest and spec §6 pack row carry the real size). Whether that needs a «large download» warning is a developer question (Q13: download size note).
D7. **Search.** `text_search` is filled by the shared normaliser; the Quran normaliser and `packages/quran-text-check` are untouched.
D8. **Manifest.** The manifest lists eleven collections. Spec updates: §5, §6, §9 mention «ten collections»; `docs/plans/phase-7.md` D6, D13 and the «Now ten collections» text.

## 5. API and contract
- No new endpoint. `GET /api/v1/hadith/collections` and the book/chapter/entry endpoints are data-driven by `hadith_collections` (they iterate `config('hadith.collections')`, `HadithCatalogueService.php:51`). Check in step 4 that the by-number lookup returns all rows for a duplicated number (D4); if it needs a change, the OpenAPI and `packages/api-contract` are regenerated (`npm run generate -w @quran/api-contract`) and committed with `src/schema.d.ts`.
- The collection payload gains no field. The «Arabic only» note is derived in the app from `title_en`/`text_en` being absent (Q7); if a server flag is wanted instead (`has_translation`), that is an endpoint change and needs the contract regeneration.

## 6. App changes (aim: data-only)
- `HADITH_COLLECTION_ORDER` gets `'ahmad'` (a JS constant, OTA-safe; no native fingerprint change, so no store build; check with `npx eas-cli fingerprint:compare` before publishing).
- Collection list, collection screen, book screen, reader use the existing hadith screens (`apps/mobile/src/features/hadith/…`): the data drives them. The mobile tests that list ten slugs (`collection-order.test.ts`, `collection-cover.test.ts`) are updated.
- **English UI.** Collection card and screens show «مسند الإمام أحمد» (Arabic name; `titleEn` from the API if the developer supplies one, e.g. «Musnad Ahmad», **a naming decision**) and a one-line «Arabic text only» note (new i18n string in `ar.json` and `en.json`). The reader hides the empty translation block. No translation is generated.
- **Sources & thanks screen:** generated from `content_sources` (ADR 0076 §8.3). The `openiti` row's `notes` gain: «Musnad Ahmad: text from OpenITI (Open Islamicate Texts Initiative), release {release or commit}, CC BY-NC-SA 4.0; edition: مؤسسة الرسالة, 1421 هـ / 2001 م (Shamela copy); changes made: formatting markers, page markers and footnote markers removed.» and the Arabic equivalent. Shamela and editors are named only if the developer wants them (ADR 0076 Q10 default was «no»; here the **edition and editors are named in the credit** because the numbering belongs to that edition; developer decides). The credit links to the CC deed.
- **Frames (ADR 0087).** Needed only if the developer wants: a Musnad cover, a partial-collection note under the card, a duplicate-number display. Draw in `screens/frames/hadith/…` (copy a sibling, add its `gx-fig` block with the caption «(بانتظار الموافقة)»), rebuild with `python3 design/screens/scripts/build.py && python3 design/scripts/build_reference.py`, review at `design/<stack>/<Screen>/index.html`; never hand-edit `design/`. Until approved: no UI beyond the data-driven lists.
- Backup/restore, saved items, widgets: unchanged (a saved item stores slug + number per ADR 0076 §7; duplicate numbers need Q6 resolved first).

## 7. Tests
Pest (API), Jest (mobile). Fixtures are placeholders («FIXTURE text 1 — not a hadith»). Real-source tests are dev-only (skipped when the OpenITI file is absent; they read it from the path in config and never print text).
1. **Text unaltered proof (the main one).** For the real file (dev-only test, run in step 3 and again at import): rebuild the source by re-inserting the line prefixes, number heads, page markers, `ms` markers and the removed footnote markers at their recorded places; the result equals the pinned file's body byte for byte. Equivalent unit test on fixtures. Plus: the stored `text_ar` equals the source slice with only the closed list applied (a second independent implementation in the test, a character-class diff), and `source_text_sha256` equals sha256(text_ar).
2. **Footnote pattern.** On fixtures: removes `(1)`…`(10)`; keeps `(11)`, `(34)`, `(*)`, `[1]`, `(1` unbalanced, and a `(1)` stuck to a letter. On the real file (dev-only): counts equal §3.4 (43,871 removed, 0 outside 1–10, the 4 editorial-line hits untouched because those lines are not units), and the sequence check reports 0 broken units or lists them.
3. **Numbering.** Fixtures for each head form (plain, `*`, `•`, `°`, `(•)`, `. . /`, `/sub`, glued dash, `ms` before the dash). Duplicates produce distinct `source_key` and positions, same `hadith_number`. A lookup by number returns every row.
4. **Completeness.** Every number 1–27,647 has ≥ 1 row or a placeholder; `unavailable_count` and `complete` are reported; the builder refuses an unclassified number (as for the ten).
5. **Chapters.** Companion headings become chapters in order; titles are exact after the closed list; every entry has a `chapter_id`.
6. **Pin.** The importer refuses a data file with a different sha256 (`config/hadith.php` `data_files`).
7. **Pack and API.** Pest feature tests: the manifest lists eleven collections; `hadith:ahmad` pack tables, grades excluded; the endpoints return the collection. Contract regenerated if touched (CI drift check).
8. **Mobile.** `collection-order.test.ts`, `collection-cover.test.ts`, a collection-screen test with an Arabic-only collection (no translation block, the note is shown in en and ar, RTL). `npm run lint && npx tsc --noEmit && npm test && npx expo-doctor`. API: `composer qa`.
9. **No religious text in fixtures** and none in reports (counts and keys only).

## 8. Steps (each small enough for a Haiku implementer; one reviewer pass each; nothing committed by the agent)

| # | Step | Output | Tests / check |
|---|---|---|---|
| 0 | Find and pin the source: repo, release or commit, path, sha256 (§2). Report only. | pin values for the developer; `config/hadith.php` `openiti.files.ahmad` after approval | the sha256 matches the working copy or stop |
| 1 | Measurement command (dev only, counts only): number-head forms, duplicates, missing numbers, headings, markers. Replaces §0's quick numbers. | `storage/app/hadith/proposals/musnad/report.json` | counts match or explain §0 |
| 2 | `OpenItiMusnadParser`: units, numbers, marks, headings, markup removal (§3.1–3.3, 3.5). Fixtures only. | parser class + Pest | numbering and markup tests (tests 3, 5) |
| 3 | Footnote removal (§3.4) and the three-part proof on the real file. Developer reads the report before the rule is final. | `FootnoteMarkerRemover` + report | tests 1 and 2 |
| 4 | Completeness classifier and placeholders (§3.6); resolve the gap numbers (another OpenITI version, ADR 0076 decision 8, or placeholder). Check app/API assumptions about unique numbers (D4). | gaps decisions file | test 4; a written finding for D4 |
| 5 | `hadith:build-musnad` writes `database/data/hadith/musnad/ahmad.json` (+ notice file, header with release, doi/commit, source sha256, licence line, changes). Pin its sha256. Developer reviews the report. | data file + pin | test 6 |
| 6 | `OpenItiHadithSource` + `config/hadith.php` slug `ahmad` (position 11); importer and pack builder run for it; migration extends the `openiti` row `notes`. | source class, config, migration | tests 4, 5, 7 |
| 7 | Contract check (and regenerate only if changed); spec §5, §6, §9 and plan D6/D13 «ten» → «eleven»; ADR 0112 status. | docs | OpenAPI drift CI |
| 8 | Mobile: `HADITH_COLLECTION_ORDER`, cover entry or fallback, i18n «Arabic only» note, English name, Sources credit text. | small diff | test 8; fingerprint compare |
| 9 | Frames if the developer asks (cover, note, duplicate display), approved before step 8 uses them. | frames + review link | ADR 0087 flow |
| 10 | Run on a device: list, book, chapters, reader, search by number and text, offline, RTL and English UI; compare against frames if any. | screenshots | developer look |
| 11 | OTA release (`eas update --channel production`, `APP_VARIANT=production`, `EXPO_PUBLIC_API_URL`), after developer approval. | update | fingerprint matches the store build |

Order constraints: Q1 before step 0; Q2–Q6 before step 3; Q7–Q9 before step 8; Q10 before step 11. Steps 0–5 involve no UI.

## 9. Release blockers (new, for the content plan's RB list after RB23)
- **RB24** Licence and Shamela/edition exposure for a whole text (Q1).
- **RB25** Footnote-removal proof accepted by the developer (§3.4 report).
- **RB26** Duplicate and sub-numbered narrations: how numbers are displayed and saved (Q6, D4).
- **RB27** Completeness: every number 1–27,647 resolved (present, merge/fill, or placeholder) and `complete: yes` in the importer report.
- **RB28** Pack size accepted (D6).
- Existing: RB21 (Shamela), RB13 class, the standing rule that every shipped collection is complete (ADR 0076).

## 9b. After the pilot: links from fiqh answers (developer, 7 Dec 2026)

When a fiqh answer quotes a hadith in «…», code looks for it by exact match in the app's hadith collections (Musnad Ahmad included once it ships). A match makes the quote tappable and opens that hadith on the hadith screen (download the book first if needed); no match stays plain text. The same for verses `{…}` against the app's Quran text, opening the ayah in the mushaf. Tracked in the fiqh build log checklist («Tappable verses and hadith in answers»); its own plan, ADR and frames come before code.

## 10. Not in scope
Other newly added OpenITI books (Tahawi, Bayhaqi, Daraqutni, Darimi and the rest in the same folder), isnad/matn split, grading, translations, takhrij notes, any footnote bodies. They can follow the same parser once the pilot is accepted.

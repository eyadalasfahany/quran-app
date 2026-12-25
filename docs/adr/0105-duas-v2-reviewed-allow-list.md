# 0105 — Duas v2: new sources, shipped only from a developer-approved allow-list

Date: 1 Dec 2026 · Status: **Proposed** (nothing here is decided until the developer accepts it; the decisions are listed in «Decisions that need the developer») · Would amend ADR 0044-duas (the five parts, the Sources table, decisions 3 and 5), ADR 0091 and 0092 (what the Duas home lists), and the content plan «Duas» table. Does not change ADR 0055 (audio rules), ADR 0014, ADR 0031 or ADR 0090-madinah. Plan: `docs/plans/duas-v2.md`. Amended by ADR 0154 (the `hadith` group and per-dua topics).

Numbering: the highest ADR file is 0104. Duplicate numbers already exist (0016, 0042, 0043, 0044, 0046, 0047, 0049, 0050, 0060, 0090, 0091). This file takes **0105**; nobody should reuse a duplicated number.

## Context

- Developer request, 1 Dec 2026: «I want to have DUAs instead of the current DUAs.» The developer chose two sources and added a gate: they review every candidate personally before anything is imported, and want only actual duas (supplications and adhkar addressed to Allah), never hadith narrations.
- Today (ADR 0044, 0090-azkar-quls, 0091-duas, 0092): Duas holds 80 Quranic spans from a rule-based generator (`config/duas_quran_map.php`), the HadeethEnc prophetic duas (about 100 after exclusions), Hisn duas referenced from the Azkar pack, and «أدعيتي» (local). Rows live in `dua_items`, `dua_quran_spans`, `dua_hadith`, `dua_groups`, `dua_topic_links`; favourites are `dua_favorites.dua_key` in `user.db`.
- ADR 0044 looked at islamicapi/masnun-dua on 2 Nov 2026 and passed: no verse-key Quran index, no stable religious review chain. This ADR answers both: Quran duas become verse keys rendered from our own text (non-negotiable 1), and the review chain is the developer's allow-list.
- Source B (masnun-dua), measured 1 Dec 2026 at commit `5b615c53c271f348432cc8913b81f7a220aea114`: 1001 duas, of which 221 Quran, 91 without Arabic, 293 without a reference, and **396 survivors** (non-Quran, Arabic and reference). 252 survivor references embed a grade, 21 are footnote markers only, 71 repeat another survivor's text. Quran duas: 205 resolve to one span, 4 to several, 8 to none, 4 have no Arabic; 138 distinct spans, about 90 not in the current 80. About 155 survivors are not in Hisn or Azkar. Fields hadith, benefits, when_to_recite, how_to_perform, faq and audio are not usable.
- Source C (Sunnah.com hisn), from the dump loaded locally: 268 rows, 132 chapters. 151 exact and 31 near matches with current Azkar segments; the rest differ by segmentation. Sunnah.com's written terms (email, 1 Dec 2026): the API is capped at 5 requests a second and 5,000 a day, is not for production use by apps, the key must not be bundled, apps should keep their own cache or database, and data should be refreshed at least monthly.
- The permission for B is the README sentence on GitHub (free and open source, any purpose, no attribution required). There is no LICENSE file. This is the same kind of acceptance as ADR 0038 (OpenDua's public statements).

## Decision (proposed)

### 0. Azkar is not touched (developer, 1 Dec 2026)

Azkar keeps its OpenDua source, tables, pack, reader, audio and keys. B and C change only the Duas section; Sunnah.com hisn is Duas content, not an Azkar replacement. Overlap with Azkar is information on the review page. Review candidates after dedupe: 150 Quran spans or unresolved, 325 B prophetic duas, 266 Sunnah hisn (741).

### 1. The allow-list is the only way content ships

1. Nothing is imported from B or C, and nothing from the current Duas content survives into the new pack, unless it is on `apps/api/database/data/duas-v2/allow-list.json`.
2. The list is written from the developer's review (keep or drop per candidate), committed, and pinned by SHA-256 in `config/duas.php`. The importer refuses to run if the file's hash differs from the pin.
3. An entry holds ids only: source (`masnun`, `sunnah-hisn`, `quran-span`), source id, the chosen text field, the verse span for Quran duas, a chosen reference mode, and the SHA-256 of the source text it approved. It holds no dua text.
4. If the pinned source text of an approved entry later changes (a monthly Sunnah.com refresh), the entry is **stale**: it keeps shipping its approved snapshot text, the validator reports it, and it changes only when the developer re-approves.
5. Only actual duas: the review list is for supplications and adhkar addressed to Allah. Hadith narrations (a story, a ruling, a virtue statement) and Quran passages that are not supplications (for example surah al-Qadr, 97:1-5, which B lists) are for the developer to drop. Claude proposes no keep/drop mark (non-negotiable 6; ADR 0091 decision 2 pattern).
6. **A dua item is the dua text only** (developer rule, 1 Dec 2026). Never the hadith narration around it. The model is: the source's dua text, byte-exact, plus an optional hadith reference (collection slug, number, status in `dua_collection_refs`, `candidate` or `reviewed`) whose tap opens the full hadith in the Phase 7 reader, plus a verse span for Quran duas. Candidates whose text mixes narration with the dua are flagged; the developer marks keep, drop or needs-trim. A needs-trim item ships only with a developer-approved mechanical excerpt (character offsets into the pinned source text and its hash), never with retyped or rewritten text. Refs are not linked by number until the Muslim renumbering (Sunnah.com switch) is decided; until then they stay `candidate`.
7. The candidate list is built by a command from the pinned snapshots; the review page is the orchestrator's work and is not part of this plan.

### 2. Sources and storage

- **B:** pinned GitHub commit, `translation/ar/dua_{id}.json` files plus the category files, each file's SHA-256 in a manifest (fawazahmed0 pattern, ADR 0042). No IslamicAPI key is needed or stored. Stored per approved item: `arabic` and `reference` byte for byte from the snapshot. Not stored: translation, hadith, benefits, when_to_recite, how_to_perform, faq, audio, related_duas.
- **Quran duas from B or from the generator:** stored as `dua_quran_spans` (surah, verse_from, verse_to) only. The app renders from `content.db.verses`. B's Arabic is used only to propose spans against the bundled Tanzil text; the developer fixes the span, so the 8 unresolved and 4 multi-span cases get a human span.
- **C:** a committed, SHA-256-pinned extract of the hisn rows from the dump (scripts get a 403 for the dump URL, so the file is extracted by hand from the dump the developer downloaded, like the OpenITI chapter files). No Sunnah.com API call at import, no key in the repo or the app.
- **Audio:** none from B or C. ADR 0055 rules stand.
- **English:** off for Quran duas (ADR 0014). Off for B (translator unknown). C's English is off by default until the developer confirms Sunnah.com allows it.
- **Grades:** hidden app-wide (ADR 0042 D4). Grade words inside B references are handled by decision 3 below.
- **Sources table:** `masnun-dua` row `granted` by developer decision on the README statement, `licence_url` the repository README. `sunnahcom` row (exists since 1 Nov 2026) updated with the 1 Dec 2026 key terms and set to `granted` for this use.

### 3. Delivery and keys

- Same `duas` pack group (ADR 0044 decision 10). New item kinds for B and C items; Quran spans stay in `dua_quran_spans`. The pack schema change is additive and nullable, so old and new apps work with either pack (the ADR 0091 pattern).
- `dua_key` rules: a Quran dua keeps `quran:<surah>:<verse_from>`. A new span that starts where an old one started keeps the old key. If a kept span starts elsewhere than the old one, the pack carries an alias `old_key → new_key`, and the app resolves aliases when listing favourites. A saved item that is dropped is skipped (existing behaviour, ADR 0090-azkar-quls Consequences), and the developer decides whether to tell the user (decision list).
- Release is an EAS Update only if no native fingerprint change occurs (root CLAUDE.md, «Releasing»).

## Decisions that need the developer

Each has a recommended default in the plan. None is settled here: scope, titles and introductions, grades in references, footnote-only and duplicate rows, English, linking B's hadith references into Phase 7, the Sunnah.com monthly refresh, the unresolved Quran duas, and what happens to saved items of removed duas.

## Consequences

- A review step is the hard gate: no import code runs against the production DB until the allow-list is committed and pinned.
- Spec §5, §6, §7 and §12 get small edits in the step that ships the schema; the content plan's Duas table and ADR 0044's Sources table get pointer lines once accepted.
- Reduces risk of religious content we did not choose: every shipped item is a named, hash-bound approval.

## Release blockers

1. The allow-list is committed and pinned, and the validator passes.
2. Developer accepts decisions 1 to 9 in the plan.
3. Frames approved (ADR 0087).
4. `masnun-dua` and `sunnahcom` rows set `granted` by a reviewed migration.
5. Favourite remap tested.

## Developer decisions, 1 Dec 2026

- **Review done.** `apps/api/database/data/duas-v2/allow-list.json` holds ids, spans, offsets and hashes, with no text. 831 items ship:

  | Source | Ship | Dropped | Duplicates |
  | --- | --- | --- | --- |
  | IslamicAPI (B) | 325 | 0 | 0 |
  | Sunnah.com hisn | 247 | 19 | 0 |
  | Quran spans | 192 | 0 | 3 |
  | HadeethEnc | 67 | 33 | 0 |

- **Defaults accepted** for decisions 2, 3, 5, 7, 9 and 10.
- **Excerpts.** A hisn or HadeethEnc item whose source text carries narration ships only the dua.
  - The dua is stored as byte-exact character runs of the pinned source text.
  - A multi-run excerpt joins its runs with «، ».
  - Edge punctuation is trimmed by a closed list (`closed-list-v1`, option A).
  - Tapping the item opens the full source text.
- **HadeethEnc excerpts.** The developer accepts the risk against HadeethEnc's term «No modification, addition, or deletion of the content». The app attributes each quoted dua to HadeethEnc, and one tap opens the full hadith with HadeethEnc's explanation, unchanged.
- **HadeethEnc review pattern.** The developer decided 16 items. The orchestrator applied the same pattern to 84:
  - keep only a recitable dua or dhikr;
  - drop stories, virtues, orders without wording, surah recitation, duas for a named person, and event-bound phrases.
  - Ids are listed in the allow-list (`decided_by`).
- **Whole-Quran duas.** A dua that is wholly Quran (a surah or a verse run) renders from our Quran text as a span (`render_as_quran`). This was the developer's note on b-26.
- **English (developer, 1 Dec 2026; replaces decision 5's default):** a dua may carry an English meaning, and a hadith never does.
  - Sources:
    - B: the first paragraph of masnun `translation/en` `translation`, cut at the first blank line. The rest is the hadith and is never stored.
    - Sunnah.com hisn: the `<span class="translation">` part of `englishText` only.
  - These items have no English:
    - Quran duas and `render_as_quran` items, which would be a Quran translation (ADR 0014);
    - excerpt items (HadeethEnc or hisn), since an English cut would not be byte-exact to the Arabic excerpt;
    - HadeethEnc whole-hadith items.
  - English shows under the Arabic dua in the English UI only. No generated or machine translation (non-negotiable 6).
- **Display by UI language (developer, 1 Dec 2026):**
  - Arabic UI: the Arabic dua only, with no toggle.
  - English UI, for an item with an English meaning: the English meaning is the main text. A «Show Arabic» toggle adds the Arabic dua above it, and the choice is remembered across duas (a local preference, not synced).
  - English UI, for an item without an English meaning (Quran duas, excerpts): the Arabic always shows, with no toggle.
- **Grade removal (developer, 1 Dec 2026):** the rule is approved as written in `docs/plans/duas-v2/step-7.md` addendum §5. It removes only a whole «grade (grader).» sentence, so book titles containing «صحيح» stay. The import report lists any grade left inside a longer sentence.
- **HadeethEnc re-pin (developer, 1 Dec 2026):** `duas.hadeethenc.snapshot_date` is now 2026-12-01 with sha256 `5002b827…0fd`, because HadeethEnc data changed after 2026-11-03.
- **Hisn in Duas (developer, 1 Dec 2026):** Duas' «حصن المسلم» part, which until now was a view of the Azkar entries, now opens the Sunnah.com hisn chapters (132) and then the duas in a chapter. The Azkar tab and its data are unchanged. A new chapter-list frame `DuasHisnChapters` is drawn; frames are pre-approved.
- **Quran word numbers (orchestrator, 1 Dec 2026):** the allow-list stores Tanzil whitespace word numbers, which is what was reviewed. The importer converts each range to the app's word positions (ADR 0093 `QuranWordMap`) with `QuranWordRunFinder` on the exact Tanzil words of that range. It accepts only one run inside the same surah and verses. Anything else fails that item loudly, never showing wrong words.
- **Duas home shows every category (developer, 1 Dec 2026):** there is no 8-tile limit and no «عرض الكل» toggle. This is an approved difference from frame `DuasHomeCategories`.
- **Hisn under the categories (developer, 1 Dec 2026; replaces «Hisn in Duas» above):**
  - There is no separate «حصن المسلم» tile or chapter list. Each Sunnah.com hisn dua is linked (`dua_topic_links.target_kind = 'dua'`) to the reviewed topic of its chapter in `config/azkar_topics.php` `chapters`. The book and chapter numbers are the same as the Azkar Hisn; all 132 were checked, and 31 differ only in title wording.
  - Chapter 27 «أذكار الصباح والمساء» is linked to both `morning-topic` and `evening-topic` (`config/duas.php` `hisn_topic_overrides`).
  - The API unique key on `dua_topic_links` now includes `topic_id` (migration 2026_12_01_100008). The device table never had that unique index, so old apps accept the rows.
  - Result: all 247 hisn items sit in categories (272 links).
- **Search (developer, 1 Dec 2026):** the app-wide search gains a «الأدعية» scope that finds Duas categories (home topics, Masnun categories) and duas by Arabic text or English meaning. Frame `SearchDuas`, pre-approved.
- **IslamicAPI under the topics (developer, 1 Dec 2026):** every masnun dua is linked to the topics of its sub-category (`config/duas.php` `masnun_topic_map`, 82 sub-categories, drafted by the orchestrator from the titles). There are 347 links. The masnun category tiles leave the home. A new topic `eid` («العيد») holds the Eid and udhiya duas. Morning-and-evening goes under both الصباح and المساء.
- **Tirmidhi chapter titles (developer, 1 Dec 2026):**
  - All 2197 OpenITI chapter titles of Tirmidhi were wrapped «( N … )». The wrapper is removed by the same closed numbering rule as G2: `OpenItiChapterReader::stripNumbering`, applied to the committed `chapters/tirmidhi.json`, re-pinned to sha256 `ae87bd80…c7e5`. The Hadith reader and Duas are both fixed, and Tirmidhi's pack version is bumped once.
  - «باب منه» stays as printed in the Hadith reader. In Duas lists it displays the nearest earlier titled chapter of the same book, display only.
- **Amendments (1 Dec 2026, end of day):** the home shows the topics, the Quranic category, the hadith books and the HadeethEnc groups. Masnun and hisn have no tiles of their own; both live inside the topics. Search matches topics and the remaining categories (not masnun categories) plus duas.
  - New topic `eid`.
  - Hisn `{…}` quotes are Quran (`hisn-markup-v2`).
  - Topic pages are batched: query count is flat (9) whatever the size.

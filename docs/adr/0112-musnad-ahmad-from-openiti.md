# ADR 0112 — Musnad Ahmad and eight more hadith collections, from OpenITI

| | |
|---|---|
| **Date** | 7 Dec 2026 |
| **Status** | **Accepted** (developer, 7 Dec 2026: «finish all hadiths books import we mentioned after musnad … push to main … push expo ota»; plan answers Q1 licence, Q2 footnote markers, Q4 marks, Q6 repeats, Q10 OTA) |
| **Builds on** | ADR 0042 (hadith collections, source, packs), ADR 0076 (OpenITI licence, closed marker-removal list, placeholders, RB21) |
| **Amends** | ADR 0042 and ADR 0076 §1: the rule «hadith text only from fawazahmed0» (and «nothing but titles and ranges from OpenITI») gets a third exception, a whole collection; plan `docs/plans/phase-7.md` D6 and D13 («ten collections») |
| **Plan** | `docs/plans/hadith-musnad-ahmad.md` |

## Context

The hadith screen lists ten collections, all from fawazahmed0 with English translations (`apps/api/config/hadith.php`). The developer asked to add the newly added books, starting with Musnad Ahmad. fawazahmed0 has no Musnad. The only candidate in hand is OpenITI `0241IbnHanbal.Musnad.Shamela0025794-ara1`: edition مؤسسة الرسالة, first edition 1421 هـ / 2001 م, editors شعيب الأرنؤوط وعادل مرشد, numbering 1–27,647. The file has Companion headings (not fiqh chapters), mid-line page markers, footnote markers `(N)` whose bodies are not in the file, duplicate and sub-numbered hadith, and about 99 numbers the first measurement could not find. It is Arabic only.

## Decision (proposed)

1. **Source.** The collection's Arabic text comes from OpenITI, pinned (Zenodo release or one repo commit, with the file sha256), and is committed as a data file under `apps/api/database/data/hadith/musnad/` with its sha256 pinned in `config/hadith.php`. Production never downloads OpenITI. This is the first whole collection taken from OpenITI; ADR 0076 took only chapter titles, ranges and gap fills.
2. **Licence.** CC BY-NC-SA 4.0, accepted for chapter titles in ADR 0076 §8, extended to this collection's text and its pack. The ShareAlike scope and the RB21 Shamela exposure grow with it; **the developer accepts them or asks for a legal read** (plan Q1). The `openiti` source row's credit is extended in a new migration; the credit names the edition and states the changes made.
3. **Text is never altered.** Only markup is removed, by one closed list: line prefixes, number heads and their marks, page markers (`PageV…`, `ms…`), line breaks to one space, end whitespace, and footnote markers (4).
4. **Footnote markers are removed** (developer, 7 Dec 2026: «we can remove footnotes if we will not be able to see them»; their bodies are not in the file). The pattern is exactly `\((?:[1-9]|10)\)` bounded by whitespace or line ends, with one preceding space. It was measured on the file: 43,871 hits, all bounded, the only numbers outside 1–10 sit on two editorial lines that are not hadith text. A number in parentheses that belongs to the text and lies in 1–10 can't be told from a marker by pattern, so acceptance rests on a measured report (the markers read 1,2,3… in sequence per group; counts by position) and a round-trip test that re-inserts the removed markers and reproduces the source byte for byte. `(*)` markers are not removed by this rule (plan Q2).
5. **Structure.** Books = the `|` groups, chapters = the `||` Companion musnad headings. No isnad/matn split, no grades (hidden), no translation (non-negotiable 6).
6. **Numbers.** `hadith_number` is the printed number as a string. A number printed twice (23 cases measured) or sub-numbered (`/1`) keeps every narration as its own row; marks before the number (`*`, `•`, `°`) are removed from the text and recorded in the data file. What the marks mean is not stated in the app (developer question).
7. **Completeness.** Per ADR 0076: every number 1–27,647 has a row, a merge or fill, or an honest «غير متوفر حاليًا في المصدر» placeholder; the importer reports `complete` and `unavailable_count`.
8. **Product.** Slug `ahmad`, position 11 (append only, so the ten others keep their order); a per-collection pack; no new endpoint expected; the app change is data-driven plus one i18n note. English UI shows the Arabic text and a short «Arabic text only» note; new UI is drawn in `screens/` first (ADR 0087). Delivery by OTA if the native fingerprint is unchanged.

## Open decisions (developer)

Licence for a whole text (RB24); footnote proof (RB25); duplicate and sub-numbered display and saved-item key (RB26); the meaning and handling of the `*`, `•`, `°` marks; editorial lines and the transmission header dropped from entries; `[[ ]]` spans kept; Arabic-only wording and the English name; naming the edition and editors in the credit; pack size (RB28); release shape. The full list is in the plan, §1.

## Conflicts to list, not resolve

- ADR 0042 §3 and ADR 0076 §1.1 say hadith text only from fawazahmed0 (plus gap fills) and OpenITI only for titles and ranges. This ADR is a third exception once Accepted.
- ADR 0076's `source_key` assumption of one row per number, and «saved item = slug + number» (§7), against duplicate numbers: the schema allows it (the number index is not unique) but the app and API are unverified.
- The ADR folder already has duplicate numbers (0042, 0043, 0044); this ADR does not touch them.

## Consequences

- Plan steps 0–11 (`docs/plans/hadith-musnad-ahmad.md`) and release blockers RB24–RB28.
- Spec §5, §6, §9 and plan D6, D13 change from «ten» to «eleven» only when Accepted.
- A larger pack (estimated 25–35 MB, to be measured), one new source class, one parser class, one data file with a pinned sha256.
- A later Tahawi, Bayhaqi or other OpenITI book can reuse the parser after this pilot is accepted.

## Amendment, 8 Dec 2026: nine collections, built and imported

- **Nine collections, not one.** Musnad Ahmad plus Musnad al-Tayalisi, Musannaf Abd al-Razzaq, Musnad al-Humaydi, Musannaf Ibn Abi Shayba, Sunan al-Darimi, Sharh Ma'ani al-Athar (al-Tahawi), Sunan al-Daraqutni and al-Sunan al-Kubra (al-Bayhaqi), all from OpenITI release 2023.1.8 (Zenodo), each file pinned by sha256 in `config('hadith.openiti_collections')`. The app lists nineteen collections, the nine after the existing ten.
- **Not added:** the Musnad of al-Shafi'i (its OpenITI file has no hadith numbers or reliable units, so it can't be shown complete) and the Muwatta (already in the app as `malik`).
- **One builder for all nine.** `hadith:build-openiti` (`OpenItiCollectionParser`, config-driven patterns per book) writes `apps/api/database/data/hadith/openiti/<slug>.json`; the data files are committed and pinned in `hadith.data_files`. `hadith:import` reads them (`OpenItiCollectionPlanner`, shared `HadithCollectionWriter`); production never downloads OpenITI. The data folder is `openiti/`, not `musnad/` as §1 first said.
- **Completeness (ADR 0076).** Every number the file lacks gets a «غير متوفر حاليًا في المصدر» row; a number whose text exists only as sub-numbers (`N/1`, `N/2`, Musnad Ahmad, 17 numbers) counts as present. A repeated number shows as «N (2)».
- **Known limit.** `GET /hadith/collections/{slug}/hadiths/{number}` accepts `[A-Za-z0-9._-]`, so a repeated or sub-numbered row («5 (2)», «8571/1») is not reachable there; the app reads packs and does not use that route. Changing it is an endpoint decision for later.
- Spec §9 and plan D6 now say nineteen collections.

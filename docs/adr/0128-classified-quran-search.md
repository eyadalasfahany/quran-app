# 0128 — Quran search classified by surah, juz, hizb, rub and ayah number

Date: 2026-12-22 · Status: accepted · Amends spec §12 (Search)

## Context

Quran search found words, surah names and `2:255`. It could not find a juz, hizb or rub, a bare number found only a
surah, and word results came as one long list with no sense of place. The developer asked for results classified by
ayah number, juz, rub, hizb and surah, and to be able to search for any of these, with a simple interface.

## Decision

1. **One chip row, shown only after typing:** الكل، السورة، الجزء، الحزب، الربع، الآية. The idle screen is unchanged.
2. **A number** («٥») lists the surah, juz, hizb and rub with that number in one compact card, then every ayah with
   that number. A chip narrows it to one kind.
3. **A typed place** («جزء ٥», «حزب ١٠», `juz 5`) goes straight to it, with no chips.
4. **A word** is grouped by the chosen chip, in mushaf order, under headings with the full count of each group.
   الكل keeps the relevance order.
5. **Place line:** an ayah card shows its juz, hizb and rub only under الكل; under a chip the heading already says it.
6. **Rub is counted over the whole mushaf (1–240)**, as the reader's division toast does (12 Dec 2026).

Frames: `SearchNumber` and `SearchGrouped`. Approved on 22 Dec 2026, then simplified at the developer's request: the
chips fit one row, a number gives one card instead of four, and grouped cards drop the place line.

## Consequences

- The bundled seed already has `juz`, `hizb` and `rub_el_hizb` on every ayah, so there is no schema, API or native
  change, and search stays offline.
- The page label in the reader still counts the quarter within its hizb (1–4), so the two numbers differ.

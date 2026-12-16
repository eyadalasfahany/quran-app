# 0121 — Tajweed colours in the reader

Date: 2026-12-16 · Status: accepted (developer, 16 Dec 2026: source, standard colours, frames, on by default, match QF's tajweed mushaf) · Amends ADR 0010 and ADR 0048 («Tajweed hidden until its content exists») and ADR 0090 («No tajweed colours») · Plan: `docs/plans/tajweed-colours.md`

## Context

The developer asked for tajweed colours in the Quran text views and on the Madinah Mushaf (16 Dec 2026). The bundled Tanzil text (`tanzil-seed.db`) has an empty `text_uthmani_tajweed` column and no rule data. The sources were surveyed (plan, «Sources checked»): quran.ws annotations have gaps (madd munfasil only 292 times); QF's V4 tajweed font only fits a glyph-page view the app no longer uses, and draws its base letters black in dark mode; Itqan's catalogue has only CC-BY-NC-ND books; cpfair/quran-tajweed (CC BY 4.0) annotates Tanzil's Uthmani text with 18 rules.

## Decision

1. **Rule source: cpfair/quran-tajweed** (developer, 16 Dec 2026). Its published offsets fit a 2017 Tanzil copy, not our text, so its own classifier (decision trees, CC BY 4.0) is run on our seed's `text_uthmani` at build time.
   - The classifier reads a copy of each ayah in which three differences from the 2017 copy are reconciled. The copy drops the tatweel before a superscript alef and the space before a waqf mark, and the first ayah of a surah (other than 1 and 9) is read with the basmala before it. Every offset is mapped back onto our text, which is never changed (non-negotiable #1).
   - Measured on all 6,236 ayahs: every ayah labelled; rule counts match the published file within 348 of 60,057 spans; 5,910 ayahs have identical counts; every hamzat al-wasl, lam shamsiyyah, qalqalah and madd span starts on the right letter.
   - Known weakness, from the classifier itself: the lam of the Name of Allah is marked in 293 of 2,572 places. It stays as the data gives it; no hand-written rule corrects it (no special cases).
2. **Colours: the standard scheme of colour-coded tajweed mushafs** (developer: «everyone in the tajweed uses the same colors»), matched to QF's KFGQPC tajweed font (developer, 16 Dec 2026: «is ours exactly like this?»). Hex values are the font's light palette; dark-mode values are design tokens (`tajweedColors`).

   | Colour | Light | Dark | Rules |
   | --- | --- | --- | --- |
   | Dark red | `#B50000` | `#E30000` | madd lazim (`madd_6`) |
   | Red | `#F40000` | `#FF5E8E` | joined and separated madd, 4–5 (`madd_muttasil`, `madd_munfasil`; QF colours the separated madd red on every word measured) |
   | Orange | `#FF7B00` | `#FF8E3B` | permissible madd, 2/4/6 (`madd_246`) |
   | Gold | `#CE9E00` | `#E3B53B` | natural madd (`madd_2`) |
   | Green | `#09B000` | `#26B55D` | ghunnah, ikhfa, iqlab, idgham with ghunnah |
   | Light blue | `#2FADFF` | `#00DEFF` | qalqalah |
   | Dark blue | `#3F48E6` | `#6F9BFF` | tafkheem: the heavy letters, a heavy ra, the lam of the Name of Allah |
   | Grey | `#A5A5A5` | `#9D9999` | not pronounced: hamzat al-wasl, lam shamsiyyah, silent letters, the merged letter of an idgham |

   - **One mapping table** (`COLOUR_TABLE` in `apps/mobile/scripts/build-tajweed-db.py`), the same for every ayah: which part of a rule's span is coloured. Madd, ghunnah, qalqalah and the not-pronounced rules colour the whole span. Ikhfa and iqlab colour only the noon, tanween or meem (head). Idgham with ghunnah colours the merged letter grey and the next letter green (head grey, tail green); idgham shafawi only the second meem; idgham without ghunnah only the merged letter, grey.
   - **Dark blue** comes from a second open source, quran.ws's tajwid annotations (`@quran.ws/tajwid-annotations` and `-rules` 0.1.0, CC BY 4.0, plus their edition text at commit `dc2db7e4`), rules `tafkheem-rank-*` and `raa-tafkheem`. Its spans are placed on our text letter by letter within each word (34,296 placed, 1 not placed; 17 ayahs with a different word count skipped). quran.ws disables its lam-of-Allah rule, so the standard rule is applied: the lam of «ٱللَّه» is heavy unless the nearest vowel before it is a kasra or a tanween (matched QF on all 70 cases measured). A letter that is both heavy and qalqalah is light blue, as in QF.
   - Where two colours meet on one letter, the table order wins (dark red first, grey last).
   - **Measured** against QF's tajweed font on 20 pages across the Quran (2,356 words): 96.0% of words carry exactly the same colours. Differences: QF also colours the madd and qalqalah of stopping at an ayah's end (cpfair has no stopping rules), and quran.ws disables two heavy-ra rules (a ra with sukun after a damma, a ra when stopping), so about 5% of QF's heavy ra stay black.
3. **Where:** Reading and Focus, behind «ألوان التجويد» in reader settings, **on by default** (developer, 16 Dec 2026), with a legend sheet (frames `ReaderSettingsTajweed`, `TajweedLegend`). The recited word keeps its own colours. The Madinah SVG Mushaf follows in a second part (plan Part B).
4. **Storage:** a separate bundled asset, `apps/mobile/assets/db/tajweed.db`, not the seed: `verse_tajweed` (rule spans) and `verse_colours` (the colour runs the app draws), keyed by the seed's `verses.id`, offsets in UTF-16 units into `text_uthmani`. The Quran text and the checksum test are unchanged. Sources, commits, hashes and the credits are in its `meta` table and the content plan.

## Consequences

- No new package or native code: Part A ships as an OTA update (a new asset, no seed change).
- Colours split an ayah into text runs. Joining across a run edge must be checked on iOS and Android in both Quran fonts before release.
- Grey, gold and light blue are below WCAG AA contrast as text on the light page. That is inherent to the standard scheme; the legend uses dark text with colour dots, and the reader can switch colours off.
- No scholar has reviewed the data. The legend says the colouring is machine-made from open data and is no substitute for learning from a teacher.

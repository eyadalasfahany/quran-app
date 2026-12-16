# 0121 — Tajweed colours in the reader

Date: 2026-12-16 · Status: proposed (developer chose the source and the standard colours, 16 Dec 2026; frames await approval) · Amends ADR 0010 and ADR 0048 («Tajweed hidden until its content exists») and ADR 0090 («No tajweed colours») · Plan: `docs/plans/tajweed-colours.md`

## Context

The developer asked for tajweed colours in the Quran text views and on the Madinah Mushaf (16 Dec 2026). The bundled Tanzil text (`tanzil-seed.db`) has an empty `text_uthmani_tajweed` column and no rule data. The sources were surveyed (plan, «Sources checked»): quran.ws annotations have gaps (madd munfasil only 292 times); QF's V4 tajweed font only fits a glyph-page view the app no longer uses, and draws its base letters black in dark mode; Itqan's catalogue has only CC-BY-NC-ND books; cpfair/quran-tajweed (CC BY 4.0) annotates Tanzil's Uthmani text with 18 rules.

## Decision

1. **Rule source: cpfair/quran-tajweed** (developer, 16 Dec 2026). Its published offsets fit a 2017 Tanzil copy, not our text, so its own classifier (decision trees, CC BY 4.0) is run on our seed's `text_uthmani` at build time.
   - The classifier reads a copy of each ayah in which three differences from the 2017 copy are reconciled. The copy drops the tatweel before a superscript alef and the space before a waqf mark, and the first ayah of a surah (other than 1 and 9) is read with the basmala before it. Every offset is mapped back onto our text, which is never changed (non-negotiable #1).
   - Measured on all 6,236 ayahs: every ayah labelled; rule counts match the published file within 348 of 60,057 spans; 5,910 ayahs have identical counts; every hamzat al-wasl, lam shamsiyyah, qalqalah and madd span starts on the right letter.
   - Known weakness, from the classifier itself: the lam of the Name of Allah is marked in 293 of 2,572 places. It stays as the data gives it; no hand-written rule corrects it (no special cases).
2. **Colours: the standard scheme of colour-coded tajweed mushafs** (developer: «everyone in the tajweed uses the same colors»), with the hex values that QF's KFGQPC tajweed font carries in its light palette:

   | Colour | Light | Rules (cpfair ids) |
   | --- | --- | --- |
   | Dark red | `#B50000` | madd lazim, 6 counts (`madd_6`) |
   | Red | `#F40000` | obligatory joined madd, 4–5 (`madd_muttasil`) |
   | Orange | `#FF7B00` | permissible madd, 2/4/6 (`madd_munfasil`, `madd_246`) |
   | Gold | `#CE9E00` | natural madd, 2 (`madd_2`) |
   | Green | `#09B000` | ghunnah, ikhfa, iqlab, idgham with ghunnah (`ghunnah`, `ikhfa`, `ikhfa_shafawi`, `iqlab`, `idghaam_ghunnah`, `idghaam_shafawi`) |
   | Light blue | `#2FADFF` | qalqalah (`qalqalah`) |
   | Grey | `#A5A5A5` | not pronounced (`hamzat_wasl`, `lam_shamsiyyah`, `silent`, `idghaam_no_ghunnah`, `idghaam_mutajanisayn`, `idghaam_mutaqaribayn`) |

   - Dark blue (tafkheem) is in the standard scheme, but cpfair has no tafkheem rule, so it is left out until a source exists.
   - Dark-mode values are lighter versions of the same hues, contrast-checked against the dark page, set as design tokens.
   - Where spans overlap, the order of the table wins (dark red first).
3. **Where:** Reading, Focus and the ayah panels, behind «ألوان التجويد» in reader settings (off by default) with a legend sheet (frames `ReaderSettingsTajweed`, `TajweedLegend`). The Madinah SVG Mushaf follows in a second part (plan Part B).
4. **Storage:** spans in a table in the seed (`verse_tajweed`), not marked-up text. The checksum test is unchanged. The source commit, the trees' sha256 and the CC BY credit go in the content plan.

## Consequences

- No new package or native code: Part A ships as an OTA update with a seed bump.
- Colours split an ayah into text runs. Joining across a run edge must be checked on iOS and Android in both Quran fonts before release.
- Grey, gold and light blue are below WCAG AA contrast as text on the light page. That is inherent to the standard scheme; the switch is off by default and the legend uses dark text with colour dots.
- No scholar has reviewed the data. The legend says the colouring is machine-made from open data and is no substitute for learning from a teacher.

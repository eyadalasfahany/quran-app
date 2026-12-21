# 0126 — Worship guides: كيفية الحج, كيفية العمرة and كيفية الصيام beside كيفية الصلاة

Date: 2026-12-17 · Status: **accepted** (developer, 17 Dec 2026: «Start building»; sources, structure and frames `WorshipGuide*`
approved; open items in Consequences take the plan's defaults). Amends ADR 0101 (How to pray) and ADR 0111 (أحكام). Look: ADR 0116. Plan:
`docs/plans/worship-guides.md`.

## Context

The How to pray guide (ADR 0101) teaches wudu and a two-rak'ah prayer step by step, with the developer's sketches, the
words from Hisn al-Muslim (OpenDua, byte for byte) and an أحكام segment (ADR 0111). The developer asked to expand it
into a worship guide with four tabs, صلاة, حج, عمرة and صيام, each a step-by-step guide in the same style, with the
current guide unchanged as صلاة. The developer then chose separate screens instead of a parent tab row.

Unlike the prayer guide's positions, Hajj, Umrah and fasting steps are rulings. Non-negotiable 6 forbids writing them
ourselves, so every step's instruction must come from a named, citable source whose terms allow reuse.

## Decision

1. **One screen per guide, no parent tab row** (developer, 17 Dec 2026, revising the first draft's four-tab screen).
   «كيفية الصلاة» stays exactly as it is (`/prayer-guide`). «كيفية الحج», «كيفية العمرة» and «كيفية الصيام» are three
   more Menu rows in العبادة, right after it, each opening `/worship-guide/[guide]` (`hajj`, `umrah`, `siyam`): the
   prayer guide's top bar, numbered step strip, step page and bottom row, without its part switch.
2. **What is said** comes from Hisn al-Muslim through the pinned OpenDua catalogue, byte for byte, as in ADR 0101 §5
   (entries 175–177, 184, 186, 233–239; plan §2.1).
3. **What is done** is quoted word for word from Ibn Baz's pages on his official site, binbaz.org.sa:
   - the article «أعمال مناسك العمرة» for عمرة;
   - the article «توصيات للحجاج وغيرهم» for حج (both printed in مجموع فتاوى ابن باز);
   - one short fatwa per step for صيام.

   Each quote names its page's own title. Quotes are cut by code (`tools/worship-guide/build_sources.py`), never
   retyped. That code checks each page's title, its canonical URL and a pinned hash of its text, and refuses any quote
   that holds Quran or crosses a paragraph.

   Reuse rests on the site's footer, «النقل متاح لكل مسلم بشرط ذكر المصدر»; written confirmation from the Ibn Baz
   Foundation is requested, not required. Step titles (the rite's name) are interface copy; bodies are the source's
   text, never ours.

   The developer approved the 23 quotes on 20 Dec 2026.

   *Revised 20 Dec 2026 (developer):* the books «التحقيق والإيضاح» and «رسالتان موجزتان» were the first choice, but
   their PDFs have no text that can be copied exactly.
4. **No madhhab labels**, as in ADR 0101 §4. Where the book records a difference, its passage is shown as written and
   the guide does not choose.
5. **Images:** new drawings by the developer, in the prayer guide's style, on R2 under `guide/v2/`. Until a drawing
   exists the slot is hidden; no generated figures.
6. **English:** the Arabic quote is shown with an English title and an «Arabic source text» note until a licensed
   translation is confirmed.

## Consequences

- New feature folder `src/features/worship-guide/`; `prayer-guide` unchanged (two optional props: the top bar's
  `title`, the step strip's `label`). New strings `worshipGuide.*`, `menu.{hajj,umrah,siyam}Guide.*`. No package, no native change: OTA.
- `docs/content-plan.md` gains a row for the binbaz.org.sa pages.
- **Open for the developer:** which kind of
  Hajj the steps walk through if the book does not set one first; the English; the drawings.

# ADR 0147: Explanations of the 99 names from al-Khattabi

Date: 24 Dec 2026. Status: accepted (developer, 24 Dec 2026: «go with al-Khattabi», shown in full on the name's own screen). All 99 texts approved by the developer the same day. Not released yet. Amends ADR 0043 decision 3 («Meanings: none in v1»).

## Decision

- **Source.** «شأن الدعاء» by Abu Sulayman al-Khattabi (d. 388 AH), the OpenITI text (Shamela 95700), CC BY-NC-SA 4.0 as recorded in ADR 0076. Pinned to a commit and a SHA-256 in `apps/api/database/data/names/extract_khattabi.py`.
- **The text is cut by code and never rewritten or shortened.** Only page and milestone marks, the modern editor's footnote numbers and his hadith numbers are removed. His square brackets stay: the words inside are part of the text.
- **Matched by name, not number.** The book also explains «الأحد», which is not in our list, so its numbers run one ahead from there. Names the book explains together («القابض الباسط») show the same text.
- **Shown in full** in a «المعنى» card above «المصدر» on the name's screen, with the author and the book named in the «المصدر» card and on the Sources screen. Arabic only, in both app languages. No card when a name has no approved text.
- **Nothing ships unreviewed.** `khattabi.json` holds all 99 texts and nothing imports it. A text ships only when `khattabi-reviewed.json` has its name with the SHA-256 of the exact text that was approved; the script then writes it to `notes` in `tirmidhi.json`, and the import refuses a note that is not marked reviewed.
- **Storage.** The existing `names_notes` table and `names` pack, with `kind` `meaning`. No schema, contract or native change.

## Release order

The app update goes first, then the API data. An app without this change shows any reviewed note as small print in the «المصدر» card.

## Rejected

- Al-Zajjaj, «تفسير أسماء الله الحسنى»: covers all 99, but is mostly about word origins.
- Al-Ghazali, «المقصد الأسنى»: long and philosophical.
- Al-Sa'di: the book of this name is a later compilation, with no reusable copy found.
- JSON lists online: no named scholar.

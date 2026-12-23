# ADR 0113 — Fiqh answers: tappable verses and hadith, found offline in the quoted passages

| | |
|---|---|
| **Date** | 8 Dec 2026 |
| **Status** | **Proposed** (developer, 7 Dec 2026: «add the clickable part of quran and hadith in our plan»; 8 Dec 2026: «ok start the plan and implement». The decisions below wait for his answers to the plan's open questions) |
| **Builds on** | ADR 0106 (dev preview), ADR 0107 (production), ADR 0110 (focus offsets), ADR 0112 (nineteen hadith collections), ADR 0087 (design flow) |
| **Plan** | `docs/plans/fiqh-quote-links.md` |

## Context

A fiqh answer is made only of exact quotes from our own books and fatwas. Many quotes contain a verse or a hadith that the scholar quotes. The developer wants those to be tappable: a verse opens in the mushaf, a hadith opens on the hadith screen. His rule of 8 Dec 2026: **the agent never searches the Quran or the hadith collections for evidence of its own; choosing evidence is for scholars.** A link may exist only on words that the scholar's text, as quoted in the answer, already contains. No match means plain text, never a guess. No generated religious content.

`spikes/fiqh-rag/measure_dalil.py` already matches word runs against Tanzil's text and the ten fawazahmed0 collections (build log, «Daleel in passages», 7 Dec 2026). Exact lookup is precise but finds less than half of the evidence (IslamicEval 2025: a plain lookup F1 0.35, hadith weaker than Quran). The app now has nineteen collections (ADR 0112) with their own stored numbers.

## Decision (proposed)

1. **A link is a pointer, found by exact words.** No model, no API, no fuzzy step. The matcher compares a search copy (no tashkeel, unified letter forms; `core/normalize.py`) of each stored passage with the app's own Quran text (the bundled Tanzil simple text) and the app's nineteen hadith collections. The shown text never changes. Only words the passage already contains are linked.
2. **Matching is offline, once per library passage**, by `build_links.py` with shared classes under `spikes/fiqh-rag/core/`. Output: a read-only SQLite store keyed by passage id (only passages with links), plus a manifest with the corpora's sha256 and the measured thresholds. Each link is `{kind, start, end}` in Unicode code points of the passage text plus `verse_key` or `{collection, hadith_number}`; `hadith_number` is the exact string the app stores (a repeat reads «N (2)», a sub-number «N/1»).
3. **Thresholds are measured from the corpora** (minimum word run for a verse and for a hadith, the formula and isnad filter, the split of a run across two ayat) and fixed before any evaluation question is looked at. They replace the hand-set values of the 7 Dec probe.
4. **Ambiguity is never resolved by guessing.** A run identical in several ayat is not linked. A run found in several hadith collections opens the first by a fixed order (the app's collection order, then the entry's order in its data file); alternates are not carried. (Open question 2.)
5. **At answer time** (`core/quote_links.py`) the links of the passage a quote comes from (and of its neighbour passages when the quote was widened from a joined passage) are placed into the quote by exact location, as code-point offsets into `quote`, only when the linked span lies wholly inside the quote. Each quote gains `links: [...]` (`[]` when none). Nothing is called over the network.
6. **Laravel passes `links` through, validated** (kind, integer offsets inside the quote, verse key shape, collection in `config('hadith.collections')`, number string shape, no overlaps). An invalid link is dropped; the quote never is. OpenAPI and `schema.d.ts` are regenerated.
7. **The app draws a linked span as tappable** (role `link`, label from i18n), on top of the ADR 0110 focus colouring. A verse opens the reader at its ayah; a hadith opens its reader when the collection is downloaded, otherwise the collection's download sheet first. A new frame, drawn and approved first (ADR 0087), fixes the look; whether a 44 pt reference-chip row accompanies the inline spans is the developer's choice.
8. **Deploy.** The store is built on the developer's machine, kept in R2 (`private-bucket`) and read from the Railway volume after a sha256 check; if it is missing or does not match, answers carry no links. The store holds offsets and keys only, no source text, so the image rule «no source text in the image» is untouched. A switch `USE_QUOTE_LINKS` stays off until the developer has reviewed a precision report (Opus readers, 100 ayah and 100 hadith links, then his review page).

## Measured (8 Dec 2026)

Round 1 (973 items, two Opus readers): no hadith run length reached the developer's 100% bar, so hadith links are off (`hadith_links: false`). Quran runs of 10+ words were 142 of 142. Round 2 on the built store: 125 of 125. Details in the build log, «Quote links, round 1» and «full build and round 2». Status stays Proposed until the developer reviews round 2. **14 Dec 2026:** hadith links on from 20 words by the developer's decision (option B, about 95% measured), and the switch is on in production.

## Open decisions (developer)

**Answered (developer, 8 Dec 2026):** (1) **100% for both**: every link in the sample of 100 ayah and 100 hadith links must be right before links are on; any wrong link keeps them off until the rule is fixed. (2) **No link for either** when the words match more than one ayah or more than one hadith: a link only when exactly one place matches. (3) **Underline plus small buttons**: the linked words are underlined and a row of small 44 pt buttons sits under the quote. (After a download) **download, then open it**: the usual download sheet for that book, and the hadith opens when it finishes. (4) Frame `FiqhChatAnswerLinks` and the labels «آية» and «حديث» approved (developer, 8 Dec 2026: «approved, go ahead»). Still open: (5) where the store lives (R2 + volume proposed).


Precision bar; ambiguity rule; inline-only or inline plus chips, and what happens after a download; label wording (religious terms); where the store lives. Full text: plan §10.

## Conflicts to list, not resolve

- The build-log checklist item describes matching `{…}` and `«…»` delimiters. This ADR matches by words with no delimiter, so it works for any source without a hand rule. Needs the developer's confirmation.
- ADR 0106's exception to non-negotiable 6 is worded for «claims» that are checked quotes. A link is a pointer, not a claim. Needs the developer's confirmation that links fall inside the exception.
- `docs/plans/hadith-musnad-ahmad.md` line 89 stores a repeat under the same `hadith_number`; the importer and ADR 0112's amendment store «N (2)». The code wins here.
- The build log (runs shared by more than 30 hadith) and `measure_dalil.py` (`MAX_HADITH_SPREAD = 100`) disagree; both are replaced by measured values.
- ADR 0112's API detail route cannot reach «N (2)» or «N/1». The app does not use it; any future non-app use of these links would.

## Consequences

- Plan steps 1–16 and release blockers RB-L1 to RB-L5 (`docs/plans/fiqh-quote-links.md`).
- New `core/` classes in the spike, one new frame, a Laravel `links` field and Pest tests, an API contract regeneration, and an OTA-only app change if the native fingerprint stays the same (no package added).
- The technical spec has no fiqh section, so no spec edit; this ADR and the OpenAPI export carry the contract.
- A rebuild of the store is needed after any change to passage text (for example removing book footnote markers); a changed passage is ignored by a length and hash guard until then.
- Not covered in v1: links in the machine summary, in the whole-passage citation sheet and in the «nearest places» texts.

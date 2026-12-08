# Round 1 reader brief: is this a quotation of that ayah or hadith?

You read one batch file (`batch_NN.json`). Each item is a short stretch of a classical Sunni fiqh book or fatwa:
`before` + `linked` + `after` is the book's text, and `linked` is the run of words our code matched exactly (after removing
diacritics and folding alef, ya and ta marbuta forms) against the target(s) in `targets`: an ayah (`ref` like `2:196`) or a
hadith (`ref` like `bukhari#1234`), with the target's own text from our corpus. A long run can have two targets (it
continues from one ayah into the next).

The words already match; that is guaranteed by code. Your question is only:
**At this point, is the author quoting (or reciting, or citing word for word) this ayah / this hadith?**

- `QUOTE`: yes. The author brings these words as the ayah or hadith: after «قال تعالى», «لقوله», «لحديث», «قال رسول الله»,
  «وفي الحديث», inside {…} or «…», as an argument from it, or plainly reciting it even without an introducer. A partial
  quotation counts. For a hadith: the words are the hadith's text (matn) as narrated, even if our target is one of several
  narrations of it.
- `NOT`: the same words, but not a quotation of this target: a stock phrase or formula (blessings, «إن شاء الله», «والله
  أعلم», a common legal phrase), the author's own wording that happens to match, a chain of narrators (isnad) only, a
  chapter title, a phrase that is really from a different text (for example the words are a different hadith or a
  Companion's or jurist's words and only overlap with this target), or an ayah's words used in ordinary prose.
- `UNSURE`: you cannot tell from what is shown.

Judge text and context only. You never judge a ruling, an authenticity grade or the meaning of the ayah or hadith.
Do not search the web. Use only what is in the item.

For every item, give `evidence`: the exact words from the book text (`before`/`linked`/`after`, copied character for
character, at most 12 words) that decided it (the introducer, the quote marks, or the surrounding prose). Code checks that
these words appear in the item.

Write your answers to the output path you are given, as a JSON list, one object per item, same order, nothing else:

```json
[{"id": "r1-0001", "verdict": "QUOTE", "evidence": "لقوله تعالى", "note": "short reason, under 20 words"}]
```

Every item gets an answer. Never skip one. Keep notes short. Do not copy the target texts into your answer.

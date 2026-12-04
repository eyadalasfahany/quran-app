# Brief for the library readers (Opus, 4 Dec 2026)

Same method as the held-out readers (`heldout-picks/`, build log 3 Dec 2026), for the library books no label covers yet.

You judge, for a fiqh question and one madhhab, which candidate passages answer it. The candidates come from that
madhhab's books in our library that have never been labelled. They were pooled from several search methods
(`library_labels.draft.json`, one card per question × madhhab).

## Read

- Your cards: listed in your task, each with the question, the madhhab and its candidate passage ids.
- The full text of every candidate: `library-picks/passages-at-labelling.jsonl` (one JSON passage per line; find it by
  `id`). Read **every candidate in full**, not only its snippet.

## The rubric (the developer's)

A passage is a **pick** if some part of it gives, for the question asked and for this madhhab: the ruling, the
scholars' disagreement, or the evidence. An analogy that yields the answer counts. A passage that only mentions the
topic, or answers a different question, is not a pick. If you are not sure, you may still pick it, and your reason
must then start with «غير متأكد».

## Write

One JSON file, `library-picks/<your files>.json`, an object keyed by card id:

```json
{
  "d01-hanafi": {
    "picks": ["mabsut-1.66-1"],
    "none": false,
    "reasons": {"mabsut-1.66-1": "يذكر الحكم: «…exact words copied from the passage…»"},
    "missing": ""
  }
}
```

- `picks`: candidate ids only (never an id that is not on the card).
- `none`: true only when no candidate answers; then `picks` is empty.
- `reasons`: one per pick, in Arabic, with the words that answer the question **copied exactly** from the passage
  inside «…» (at least one quotation of 25 characters or more; use «a … b» for two parts). These quotations are checked
  letter for letter against the passage, and they anchor the label on the text.
- `missing`: if reading showed that the answer is on a neighbouring passage that is not on the card, give its id here
  with a reason; otherwise "".

Never change or normalise the source text in a quotation. Do not use the web. Judge only from the passages.

"""Drafts labels for one library batch (library-picks/): TREC-style pooling of candidate passages from its books.

Usage: uv run python draft_library_labels.py [--batch NAME]   (default batch2; batch1 reproduces the first draft)
       → the batch's draft file and its snapshot of passages (core/library_batches.py: LABEL_BATCHES)

The dev and held-out labels name pages in one book per madhhab (the spike books); the library has five. Every passage
search returns from the other books counts as wrong until it is judged, so whole-library scores undercount (the
"unjudged documents" problem: Buckley and Voorhees, SIGIR 2004). Best practice is the one the held-out set used,
TREC-style pooling: candidates from several independent methods, each read in full by a judge. Here the pool is
limited to the batch's books for the madhhab: the hybrid search's top 10 (the system under test, so @10 is fully
judged), vector-only top 5, BM25-only top 5, and the held-out set's word pattern top 5 where the question has one
(patterns were written before any search ran; the dev questions have none, and none are written now, after seeing
results).
"""

import argparse
import json
import re

from core.branches import BRANCHES
from core.config import ROOT
from core.evalset import load_evalset
from core.hybrid_search import HybridSearch
from core.library_batches import LABEL_BATCHES, book_key
from core.limiter import CountingLimiter
from core.normalize import normalize_ar
from core.passage import Passage
from draft_heldout import DEPTH, QUESTIONS, pool, snippet
from nv import EMBEDDER

HYBRID_DEPTH = 10  # run_eval.py reports @10 as well as @5
WIDE = 200  # each method looks this deep, then keeps the first DEPTH from the batch's books
SETS = (("d", "evalset.json"), ("h", "heldout.json"))

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--batch", default="batch2", choices=sorted(LABEL_BATCHES))
    args = parser.parse_args()
    books, out, picks = LABEL_BATCHES[args.batch]
    keys = {b.key for b in books}

    search = HybridSearch.open(library=True)

    def in_batch(row: int) -> bool:
        return book_key(search.passages[row].id) in keys

    def first_in_batch(rows: list[int], depth: int = DEPTH) -> list[int]:
        return [r for r in rows if in_batch(r)][:depth]

    index = {p.id: i for i, p in enumerate(search.passages)}
    no_pattern = re.compile(r"(?!)")  # matches nothing: snippet() then shows the best BM25 window
    cards, used = [], set()
    try:
        for tag, name in SETS:
            for number, case in enumerate(load_evalset(ROOT / name), start=1):
                question = case["question"]
                regex = re.compile(QUESTIONS[question]) if question in QUESTIONS else None
                for branch, labels in BRANCHES.items():
                    if branch == "fatwas":
                        continue
                    madhhab = labels["madhhab"]
                    origins: dict[int, list[str]] = {}
                    hybrid = [index[p.id] for p in search.search(question, WIDE, **labels)]
                    pool(origins, first_in_batch(hybrid, HYBRID_DEPTH), "hybrid", HYBRID_DEPTH)
                    vector = [r for r, _ in search.vector.search(EMBEDDER.embed_query(question), WIDE, **labels)]
                    pool(origins, first_in_batch(vector), "vector")
                    keyword = [r for r, _ in search.keyword.search(question, WIDE, search._mask(**labels))]
                    pool(origins, first_in_batch(keyword), "bm25")
                    if regex:
                        hits = [
                            (len(regex.findall(normalize_ar(p.text))), i)
                            for i, p in enumerate(search.passages)
                            if p.madhhab == madhhab and in_batch(i) and regex.search(normalize_ar(p.text))
                        ]
                        pool(origins, [i for _, i in sorted(hits, reverse=True)], "pattern")
                    candidates = []
                    for row, found_by in origins.items():
                        p = search.passages[row]
                        used.add(row)
                        candidates.append({
                            "passage_id": p.id, "book": p.book, "citation": p.citation, "volume": p.volume,
                            "page": p.page_start, "page_end": p.page_end, "title": p.title, "found_by": found_by,
                            "snippet": snippet(p, question, regex or no_pattern),
                        })  # fmt: skip
                    candidates.sort(key=lambda c: (c["book"], c["volume"], c["page"]))
                    cards.append({"card": f"{tag}{number:02d}-{branch}", "set": name, "question": question,
                                  "branch": branch, "candidates": candidates})  # fmt: skip
    finally:
        search.vector.close()
    out.write_text(json.dumps(cards, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    picks.mkdir(parents=True, exist_ok=True)
    Passage.write_jsonl([search.passages[row] for row in sorted(used)], picks / "passages-at-labelling.jsonl")
    n = sum(len(c["candidates"]) for c in cards)
    print(f"batch {args.batch}: {sorted(keys)}")
    print(
        f"{len(cards)} cards → {n} candidates ({len(used)} distinct passages) → {out.relative_to(ROOT)}   "
        f"API requests: {CountingLimiter.requests}"
    )

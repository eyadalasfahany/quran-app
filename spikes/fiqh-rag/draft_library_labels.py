"""Drafts labels for the library books the evaluation sets have never labelled (library batch 1).

The dev and held-out labels name pages in one book per madhhab (the spike books); the library has five. Every passage
search returns from the other books counts as wrong until it is judged, so whole-library scores undercount (the
"unjudged documents" problem: Buckley and Voorhees, SIGIR 2004). Best practice is the one the held-out set used,
TREC-style pooling: candidates from several independent methods, each read in full by a judge. Here the pool is
limited to the madhhab's unlabelled books: the hybrid search's top 10 (the system under test, so @10 is fully judged),
vector-only top 5, BM25-only top 5, and the held-out set's word pattern top 5 where the question has one (patterns
were written before any search ran; the dev questions have none, and none are written now, after seeing results).

Usage: uv run python draft_library_labels.py   → library_labels.draft.json + library-picks/passages-at-labelling.jsonl
"""

import json
import re

from core.branches import BRANCHES
from core.config import ROOT
from core.evalset import load_evalset
from core.hybrid_search import HybridSearch
from core.limiter import CountingLimiter
from core.normalize import normalize_ar
from core.passage import Passage
from draft_heldout import DEPTH, QUESTIONS, pool, snippet
from nv import EMBEDDER

OUT = ROOT / "library_labels.draft.json"
PICKS = ROOT / "library-picks"
HYBRID_DEPTH = 10  # run_eval.py reports @10 as well as @5
WIDE = 200  # each method looks this deep, then keeps the first DEPTH from unlabelled books
SETS = (("d", "evalset.json"), ("h", "heldout.json"))


def labelled_books(search: HybridSearch) -> dict[str, set[str]]:
    """Per madhhab, the books the evaluation sets already label (found from the labelled passage ids)."""
    books: dict[str, set[str]] = {}
    prefix_book = {p.id.split("-")[0]: (p.madhhab, p.book) for p in search.passages}
    for _, name in SETS:
        for case in load_evalset(ROOT / name):
            for entry in (e for exp in case["expected"].values() for e in exp):
                madhhab, book = prefix_book[entry["id"].split("-")[0]]
                books.setdefault(madhhab, set()).add(book)
    return books


if __name__ == "__main__":
    search = HybridSearch.open(library=True)
    known = labelled_books(search)

    def unlabelled(row: int, madhhab: str) -> bool:
        return search.passages[row].book not in known.get(madhhab, set())

    def first_unlabelled(rows: list[int], madhhab: str, depth: int = DEPTH) -> list[int]:
        return [r for r in rows if unlabelled(r, madhhab)][:depth]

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
                    pool(origins, first_unlabelled(hybrid, madhhab, HYBRID_DEPTH), "hybrid", HYBRID_DEPTH)
                    vector = [r for r, _ in search.vector.search(EMBEDDER.embed_query(question), WIDE, **labels)]
                    pool(origins, first_unlabelled(vector, madhhab), "vector")
                    keyword = [r for r, _ in search.keyword.search(question, WIDE, search._mask(**labels))]
                    pool(origins, first_unlabelled(keyword, madhhab), "bm25")
                    if regex:
                        hits = [
                            (len(regex.findall(normalize_ar(p.text))), i)
                            for i, p in enumerate(search.passages)
                            if p.madhhab == madhhab and unlabelled(i, madhhab) and regex.search(normalize_ar(p.text))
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
    OUT.write_text(json.dumps(cards, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    PICKS.mkdir(exist_ok=True)
    Passage.write_jsonl([search.passages[row] for row in sorted(used)], PICKS / "passages-at-labelling.jsonl")
    n = sum(len(c["candidates"]) for c in cards)
    print(f"labelled books: { {m: sorted(b) for m, b in known.items()} }")
    print(
        f"{len(cards)} cards → {n} candidates ({len(used)} distinct passages) → {OUT.name}   "
        f"API requests: {CountingLimiter.requests}"
    )

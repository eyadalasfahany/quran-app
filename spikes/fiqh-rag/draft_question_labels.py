"""Drafts library labels for one new evaluation question: TREC-style pooling, the same method as the library
labels (draft_library_labels.py, library-picks/BRIEF.md), for a question the developer adds.

Usage: uv run python draft_question_labels.py --question "…" --card d06 [--pattern REGEX ...]
       → library-picks/<card>/cards.json and library-picks/<card>/passages-at-labelling.jsonl (the snapshot readers
         judge from)

Per madhhab, the pool joins: the hybrid search's top 10 on the question alone and its top 10 with multi-query
(core/query_expander.py; both systems under comparison, so both are judged at 10, as TREC pools every run), the
vector-only top 5 and the BM25-only top 5, and every passage matching all the given `--pattern`s (a manual run: word
patterns over the normalized text, written by whoever adds the question, recorded in the cards; never used by the
pipeline). Searched over the rows the local index covers (core/indexed_library.py). About 5 API requests (the
question's embedding, the expansion call and its phrasings' embeddings), all cached.
"""

import argparse
import json
import re
from dataclasses import asdict

from core.branches import BRANCHES
from core.config import ROOT
from core.graph_factory import GraphFactory
from core.hybrid_search import CANDIDATES
from core.indexed_library import open_indexed_library
from core.limiter import CountingLimiter
from core.multi_query_search import MultiQuerySearch
from core.normalize import normalize_ar
from core.query_expander import QueryExpander
from core.top_rows import top_rows
from nv import EMBEDDER

HYBRID_DEPTH, DEPTH = 10, 5
MADHHABS = [b for b in BRANCHES if b != "fatwas"]


def add(origins: dict[int, list[str]], rows: list[int], method: str, depth: int) -> None:
    for row in rows[:depth]:
        origins.setdefault(row, []).append(method)


if __name__ == "__main__":
    args = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    args.add_argument("--question", required=True)
    args.add_argument("--card", required=True, help="card id prefix and folder, e.g. d06")
    args.add_argument("--pattern", action="append", default=[], help="all must match the normalized text")
    opts = args.parse_args()
    patterns = [re.compile(p) for p in opts.pattern]
    search, beyond = open_indexed_library()
    print(f"library index: {search.passage_count} passages ({beyond} later rows are not in the local index)")
    expander = QueryExpander(GraphFactory._fast_llm())
    queries = expander.queries(opts.question)
    print("multi-query:", json.dumps(queries, ensure_ascii=False))
    multi = MultiQuerySearch(search, expander)
    row_of = {p.id: i for i, p in enumerate(search.passages)}
    rows_map = search.vector.row_numbers()
    dense = search.vector.scores(EMBEDDER.embed_query(opts.question))
    sparse = search.keyword.scores(opts.question)
    folder = ROOT / "library-picks" / opts.card
    folder.mkdir(parents=True, exist_ok=True)
    cards, snapshot = {}, {}
    try:
        for madhhab in MADHHABS:
            labels = BRANCHES[madhhab]
            origins: dict[int, list[str]] = {}
            plain = search.search_groups(opts.question, HYBRID_DEPTH, {"_": labels})["_"]
            fused = multi.search_groups(opts.question, HYBRID_DEPTH, {"_": labels})["_"]
            add(origins, [row_of[p.id] for p in plain], "hybrid", HYBRID_DEPTH)
            add(origins, [row_of[p.id] for p in fused], "hybrid+multi-query", HYBRID_DEPTH)
            vmask, rmask = search._vector_mask(labels), search._mask(**labels)
            add(origins, [int(rows_map[p]) for p in top_rows(dense, vmask, CANDIDATES)], "vector", DEPTH)
            add(origins, top_rows(sparse, rmask, CANDIDATES, positive=True), "bm25", DEPTH)
            if patterns:
                hits = [
                    i
                    for i, p in enumerate(search.passages)
                    if rmask[i] and all(pt.search(normalize_ar(p.text)) for pt in patterns)
                ]
                add(origins, hits, "pattern", len(hits))
            card = f"{opts.card}-{madhhab}"
            cards[card] = {
                "card": card,
                "question": opts.question,
                "branch": madhhab,
                "candidates": [
                    {
                        "passage_id": search.passages[r].id,
                        "citation": search.passages[r].citation,
                        "title": search.passages[r].title,
                        "found_by": m,
                    }
                    for r, m in sorted(origins.items())
                ],
            }
            for r in origins:
                snapshot[search.passages[r].id] = search.passages[r]
            print(f"{madhhab}: {len(origins)} candidates", {m: sum(m in v for v in origins.values()) for m in
                  ("hybrid", "hybrid+multi-query", "vector", "bm25", "pattern")})  # fmt: skip
    finally:
        search.close()
    meta = {
        "question": opts.question,
        "patterns": opts.pattern,
        "multi_query": queries,
        "index_rows": search.passage_count,
    }
    (folder / "cards.json").write_text(json.dumps(list(cards.values()), ensure_ascii=False, indent=1))
    (folder / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1))
    with (folder / "passages-at-labelling.jsonl").open("w", encoding="utf-8") as f:
        for p in snapshot.values():
            f.write(json.dumps(asdict(p), ensure_ascii=False) + "\n")
    print(f"wrote {folder}/   API requests: {CountingLimiter.requests}")

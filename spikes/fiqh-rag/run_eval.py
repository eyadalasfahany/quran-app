"""Search quality on an evaluation set: for each question and madhhab, the ranked passages against the developer's
confirmed pages. Reports Hit Rate, Recall, Precision and MRR (core/ranking_metrics.py) at the pipeline's K and at 10.
A madhhab whose book has nothing on a question (no confirmed page) is left out of the averages and counted apart.

Usage: uv run python run_eval.py [--set evalset.json | heldout.json] [--strict] [--library] [--multi-query]

--multi-query searches the question with its phrasings in the books' words, fused with RRF (core/query_expander.py),
as both modes' shared search does; one expansion call per question. --library searches the rows the local index was
built from (core/indexed_library.py).
"""

import argparse
import os
import time
from statistics import mean

from core.config import ROOT
from core.config import K as PIPELINE_K
from core.evalset import load_evalset
from core.graph_factory import GraphFactory
from core.hybrid_search import HybridSearch
from core.indexed_library import open_indexed_library
from core.limiter import CountingLimiter
from core.multi_query_search import MultiQuerySearch
from core.query_expander import QueryExpander
from core.ranking_metrics import first_rank, is_relevant, scores


def _qdrant():
    from core.qdrant_search import QdrantHybridSearch

    return QdrantHybridSearch.connect()


K = 10
MADHHABS = ("hanafi", "maliki", "shafii", "hanbali")
is_expected = is_relevant  # older scripts import this name


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--set", default="evalset.json", help="evaluation file in the spike folder")
    args.add_argument("--strict", action="store_true", help="leave out confirmed pages marked unsure")
    args.add_argument("--library", action="store_true", help="search the library (data/library/), not the spike")
    args.add_argument("--multi-query", action="store_true", help="the question and its phrasings, fused (RAG-Fusion)")
    opts = args.parse_args()
    evalset = load_evalset(ROOT / opts.set, opts.strict)
    if os.environ.get("QDRANT_URL"):
        search = _qdrant()
    elif opts.library:
        search, beyond = open_indexed_library()
        print(f"({beyond} library rows after the local index are not searched)")
    else:
        search = HybridSearch.open()
    ranked = search
    if opts.multi_query:
        ranked = MultiQuerySearch(search, QueryExpander(GraphFactory._fast_llm()))
    print(
        f"index: {'library' if opts.library else 'spike'}, {search.passage_count} passages, multi-query {opts.multi_query}"
    )
    per_k = {k: [] for k in (PIPELINE_K, K)}
    empty, times = 0, []
    print(f"{'question':44} " + " ".join(f"{m:>8}" for m in MADHHABS))
    try:
        for case in evalset:
            ranks = []
            for madhhab in MADHHABS:
                expected = case["expected"].get(madhhab, [])
                t = time.time()
                results = ranked.search_groups(case["question"], K, {"_": {"madhhab": madhhab}})["_"]
                times.append(time.time() - t)
                if not expected:
                    empty += 1
                    ranks.append(f"{'none':>8}")
                    continue
                rank = first_rank(results, expected)
                ranks.append(f"{rank:>8}" if rank else f"{'miss':>8}")
                for k, rows in per_k.items():
                    rows.append(scores(results, expected, k))
            print(f"{case['question']:44} " + " ".join(ranks))
    finally:
        search.close()
    times.sort()
    for k, rows in per_k.items():
        label = " (what the pipeline uses)" if k == PIPELINE_K else ""
        print(
            f"\n@{k}{label}: hit rate {mean(r['hit'] for r in rows):.0%}   recall {mean(r['recall'] for r in rows):.0%}"
            f"   precision {mean(r['precision'] for r in rows):.0%}   MRR {mean(r['rr'] for r in rows):.2f}"
            f"   over {len(rows)} question×madhhab cells",
            end="",
        )
    print(
        f"\n\nbooks with nothing on the question: {empty}   search time p50 {times[len(times) // 2] * 1000:.0f} ms, "
        f"max {times[-1] * 1000:.0f} ms   API requests: {CountingLimiter.requests}"
    )

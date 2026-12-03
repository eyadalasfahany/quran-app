"""Drafts the grader's ground truth (best practice: one domain expert labels PASS/FAIL with a short critique).

Collects every window the pipeline selects for the evaluation questions, on the normal pass and on a retry with a
rewritten query, and writes them with hints for the developer to label. Everything before the label is automatic;
the label is the developer's.

Usage: uv run python draft_grader_labels.py   → grader_labels.draft.json
       uv run python draft_grader_labels.py --set heldout.json --out heldout_quotes.draft.json --plain
`--plain`: only what the pipeline shows today (normal pass, no rewriter) and no hints, so labellers stay blind to the
grader's verdict and to which pages are confirmed.
"""

import argparse
import json

from core.answer_grader import AnswerGrader
from core.branch_graph import BranchGraph
from core.branches import BRANCHES
from core.config import ROOT
from core.hybrid_search import HybridSearch
from core.limiter import CountingLimiter
from core.query_rewriter import QueryRewriter
from nv import chat
from run_eval import is_expected

if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--set", default="evalset.json", help="evaluation file whose questions are run")
    args.add_argument("--out", default="grader_labels.draft.json")
    args.add_argument("--plain", action="store_true", help="normal pass only, no hints (blind labelling)")
    opts = args.parse_args()
    OUT = ROOT / opts.out
    evalset = json.loads((ROOT / opts.set).read_text(encoding="utf-8"))
    search = HybridSearch.open()
    graph = BranchGraph(search, chat(max_tokens=2000))
    if not opts.plain:
        thinking = chat(thinking=True, max_tokens=8000)
        grader, rewriter = AnswerGrader(thinking), QueryRewriter(thinking)
    rows, seen = [], set()
    try:
        for case in evalset:
            rewrite = None if opts.plain else rewriter.rewrite(case["question"])[0]
            queries = [("normal", case["question"])]
            if rewrite:
                queries.append(("retry", f"{case['question']} {' '.join(rewrite.terms)}"))
            for b in BRANCHES:
                for how, query in queries:
                    state = {"question": case["question"], "branch": b, "query": query}
                    for step in (graph.retrieve, graph.mode.prepare, graph.generate, graph.verify):
                        state |= step(state)
                    if not state["kept"]:
                        continue
                    by_id = {p.id: p for p in state["passages"]}
                    hints = {}
                    if not opts.plain:
                        accepted = {c.quote for c in (state | grader.grade(state)).get("kept", state["kept"])}
                    for claim in state["kept"]:
                        key = (case["question"], claim.passage_id, claim.quote)
                        if key in seen:
                            continue
                        seen.add(key)
                        p = by_id[claim.passage_id]
                        if not opts.plain:
                            expected = case["expected"]
                            hints = {
                                "on_confirmed_page": b in expected and is_expected(p, expected[b]),
                                "thinking_grader": "PASS" if claim.quote in accepted else "FAIL",
                            }
                        rows.append({
                            "id": f"g{len(rows) + 1:02d}",
                            "question": case["question"],
                            "branch": b,
                            "citation": p.citation,
                            "passage_id": claim.passage_id,
                            "quote": claim.quote,
                            "found_by": how,
                            **hints,
                            "label": None,  # PASS or FAIL: the labeller's decision
                            "reason": "",
                        })  # fmt: skip
    finally:
        search.vector.close()
    OUT.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{len(rows)} windows → {OUT.name}   API requests: {CountingLimiter.requests}")

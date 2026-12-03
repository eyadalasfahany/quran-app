"""Ask the graph and print each branch's checked quotes.

Usage:
  uv run python ask.py "هل النوم ينقض الوضوء؟"   one question
  uv run python ask.py --all                     the 5 evaluation questions, with quote and page scores
  add --mode quote | pointer                     older generation modes (step 5b, row 14); rerank is default
"""

import argparse
import time
from collections import Counter

from core.branch_graph import MODES, BranchGraph
from core.branches import BRANCHES
from core.config import CONTEXT_SENTENCES, GRADER_MODEL, ROOT, USE_GRADER
from core.evalset import load_evalset
from core.fiqh_graph import FiqhGraph
from core.hybrid_search import HybridSearch
from core.limiter import CountingLimiter
from core.sentences import on_weak_boundary
from nv import chat
from run_eval import is_expected

QUESTION = "هل أكل لحم الإبل ينقض الوضوء؟"


def show(question: str, state: dict, expected: dict | None) -> Counter:
    """Print one answer and count: kept quotes, failed quotes, over the limit, rejected by the grader, sections
    answered, sections on a confirmed page (only for evaluation questions), sections retried, sections in fallback."""
    print(f"\n=== {question}")
    n = Counter()
    for branch in BRANCHES:
        result = state["branches"][branch]
        by_id = {p.id: p for p in result["passages"]}
        confirmed = expected.get(branch) if expected else None  # None: not scored (fatwas, or a free question)
        if confirmed is None:
            on_page, mark = False, ""
        elif not confirmed:  # the book has nothing on it: showing nothing is the right answer
            on_page = not result["kept"]
            mark = "  ✓ correctly nothing" if on_page else "  ✗ quoted, but the book has nothing confirmed"
        else:
            on_page = any(is_expected(by_id[c.passage_id], confirmed) for c in result["kept"])
            mark = "  ✓ confirmed page" if on_page else "  ✗ not a confirmed page"
        print(f"\n{branch}: {len(result['kept'])} kept, {len(result['dropped'])} dropped{mark}")
        if result.get("rewrite"):
            rw = result["rewrite"]
            print(f"  RETRIED with terms {rw.terms}")
        for claim in result["kept"]:
            p = by_id[claim.passage_id]
            weak = on_weak_boundary(p.text, claim.quote, p.colon_ends)
            n["weak"] += weak
            note = "  (starts or ends at a line break, not at punctuation)" if weak else ""
            print(f"  «{claim.quote}»\n      — {p.citation} [{claim.passage_id}]{note}")
        for d in result["dropped"]:
            print(f"  DROPPED ({d['reason']}) [{d['passage_id']}]: {d['quote'][:100]}")
        for r in result.get("rejected", []):
            print(f"  REJECTED by the grader [{r['passage_id']}]: {r['quote'][:100]}")
        if result.get("refused_windows"):
            print(f"  NOTE {result['refused_windows']} window(s) refused by the API's content filter, left out")
        if result.get("grade_error"):
            print(f"  NOTE grader did not run, quotes withheld: {result['grade_error']}")
        if "error" in result:
            print(f"  ERROR {result['error']}")
        if result.get("fallback"):
            print("  لم نجد نصًا صريحًا في كتب المذهب. أقرب المواضع: " + "؛ ".join(result["fallback"]))
        elif not result["kept"]:
            print("  لم نجد نصًا في هذا الفرع")
        n["kept"] += len(result["kept"])
        n["over"] += sum(d["reason"].startswith("over the") for d in result["dropped"])
        n["failed"] += sum(not d["reason"].startswith("over the") for d in result["dropped"])
        n["rejected"] += len(result.get("rejected", []))
        n["answered"] += branch != "fatwas" and bool(result["kept"])
        n["confirmed"] += on_page
        n["retried"] += bool(result.get("rewrite"))
        n["fallback"] += bool(result.get("fallback"))
    return n


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("question", nargs="?", default=QUESTION)
    args.add_argument("--all", action="store_true", help="run every question of the evaluation set")
    args.add_argument("--set", default="evalset.json", help="evaluation file: evalset.json (dev) or heldout.json")
    args.add_argument("--strict", action="store_true", help="leave out confirmed pages marked unsure")
    args.add_argument("--mode", choices=MODES, default="rerank", help="how the model gives quotes")
    args.add_argument(
        "--grader",
        action=argparse.BooleanOptionalAction,
        default=USE_GRADER,
        help="the answer grader (--no-grader: off)",
    )
    args.add_argument(
        "--extract", action="store_true", help="grader that also picks the sentence range (implies --grader)"
    )
    args.add_argument("--rewrite", action="store_true", help="turn on the 5d retry with a rewritten query")
    args.add_argument("--context", type=int, default=CONTEXT_SENTENCES, help="sentences shown around a quote; 0 = off")
    opts = args.parse_args()
    evalset = {c["question"]: c["expected"] for c in load_evalset(ROOT / opts.set, opts.strict)}
    questions = list(evalset) if opts.all else [opts.question]
    search = HybridSearch.open()
    graph = FiqhGraph(
        BranchGraph(
            search,
            chat(max_tokens=2000),
            opts.mode,
            opts.grader or opts.extract,
            opts.rewrite,
            chat(model=GRADER_MODEL, thinking=True, max_tokens=8000),
            opts.extract,
            opts.context,
        )
    ).compile()
    t, n = time.time(), Counter()
    try:
        for question in questions:
            n += show(question, graph.invoke({"question": question}), evalset.get(question))
    finally:
        search.vector.close()
    tried, sections = n["kept"] + n["failed"], 4 * len(questions)
    print(f"\nquotes kept {n['kept']}/{tried}" + (f" = {n['kept'] / tried:.0%}" if tried else ""), end="")
    print(
        f"   on a weak boundary {n['weak']}   over the limit {n['over']}   rejected by the grader {n['rejected']}",
        end="",
    )
    print(f"   madhhab sections answered {n['answered']}/{sections}", end="")
    if any(q in evalset for q in questions):
        print(f"   on a confirmed page {n['confirmed']}/{4 * sum(q in evalset for q in questions)}", end="")
    print(f"   retried {n['retried']}   fallback {n['fallback']}", end="")
    print(f"   time {time.time() - t:.1f}s   API requests: {CountingLimiter.requests}")

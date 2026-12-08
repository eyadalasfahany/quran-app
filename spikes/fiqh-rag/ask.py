"""Ask the graph and print each branch's checked quotes.

Usage:
  uv run python ask.py "هل النوم ينقض الوضوء؟"   one question
  uv run python ask.py --all                     the 5 evaluation questions, with quote and page scores
  add --mode quote | pointer                     older generation modes (step 5b, row 14); rerank is default
  add --library                                  search the library (data/library/), e.g. with
                                                 --set evalset.library.json (labels for every library book)
  add --picker MODEL                             the model that picks the windows (default: PICKER_MODEL,
                                                 DeepSeek V4 Flash 0731 on DeepInfra; when it gives no answer,
                                                 PICKER_FALLBACK_MODEL (Lightning) is asked, see core/config.py);
                                                 e.g. --picker nvidia/nemotron-3.5-lightning-30b-a3b for the old picker
  add --summary-model MODEL                      the summary writer (default: SUMMARY_MODEL), e.g.
                                                 --summary-model deepinfra:deepseek-ai/DeepSeek-V4-Flash-0731
  add --judge-model MODEL                        the summary judge (default: SUMMARY_MODEL)
  add --summary-effort {low,medium,high}         reasoning effort of the DeepInfra writer/judge (default:
                                                 SUMMARY_EFFORT, medium, for a DeepInfra writer or judge; none
                                                 for two NVIDIA models); other DeepInfra calls are not changed
"""

import argparse
import json
import time
from collections import Counter

from core.branch_graph import MODES
from core.branches import BRANCHES
from core.config import (
    CONTEXT_SENTENCES,
    DALIL_STEP,
    DALIL_STEPS,
    PICKER_MODEL,
    ROOT,
    SUMMARY_MODEL,
    TRIM_METHOD,
    USE_DALIL,
    USE_FOCUS,
    USE_GRADER,
    USE_SUMMARY,
)
from core.evalset import load_evalset
from core.graph_factory import GraphFactory
from core.limiter import CountingLimiter
from core.notice import NOTICE_AR
from core.numbered_quotes import LABELS, numbered_quotes
from core.progress import message
from core.sentences import on_weak_boundary
from core.tool_caller import ToolCaller
from run_eval import is_expected

QUESTION = "هل أكل لحم الإبل ينقض الوضوء؟"


def run(graph, question: str, config=None) -> dict:
    """Run one question, printing the progress messages as they arrive (as the app will show them), with seconds
    since the start; returns the final state. `config` (optional) passes e.g. the callbacks of core/stage_timer.py."""
    start, final = time.time(), {}
    print(f"\n... {question}")
    for part in graph.stream(
        {"question": question}, stream_mode=["custom", "values"], subgraphs=True, version="v2", config=config
    ):
        if part["type"] == "custom" and (text := message(part["data"])):
            print(f"  {time.time() - start:5.1f}s  {text}", flush=True)
        elif part["type"] == "values" and part["ns"] == ():
            final = part["data"]
    return final


def save_summary(path, question: str, state: dict) -> None:
    """One line per answer: the numbered quotes and the summary sentences (shown or dropped), for labelling."""
    summary = state.get("summary") or state.get("summary_draft")
    row = {
        "question": question,
        "shown": bool(state.get("summary")),
        "error": state.get("summary_error"),
        "quotes": [
            {"n": k, "branch": b, "passage_id": c.passage_id, "quote": c.quote}
            for k, b, c in numbered_quotes(state["branches"])
        ],
        "sentences": [s.model_dump() for s in summary.sentences] if summary else [],
    }
    with open(path, "a", encoding="utf-8") as f:
        f.write(json.dumps(row, ensure_ascii=False) + "\n")


def show(question: str, state: dict, expected: dict | None) -> Counter:
    """Print one answer and count: kept quotes, failed quotes, over the limit, rejected by the grader, sections
    answered, sections on a confirmed page (only for evaluation questions), sections retried, sections in fallback."""
    print(f"\n=== {question}")
    n = Counter()
    number = {id(c): k for k, _, c in numbered_quotes(state["branches"])}
    if state.get("summary"):
        n["summary"] += 1
        print("\nملخص آلي لما وجدناه (كل جملة مستندة إلى النصوص المرقمة أدناه):")
        for s in state["summary"].sentences:
            print(f"  {s.text} " + "".join(f"[{k}]" for k in s.cites))
    elif state.get("summary_error"):
        n["summary_dropped"] += 1
        print(f"\nSUMMARY DROPPED ({state['summary_error'][:300]})")
        if state.get("summary_draft"):
            for s in state["summary_draft"].sentences:
                print(f"  draft: {s.text} " + "".join(f"[{k}]" for k in s.cites) + f" {[LABELS[b] for b in s.about]}")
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
            # the passage the widened quote is shown from, if any (the score below still uses the original)
            shown = result.get("shown", {}).get(claim.passage_id, by_id[claim.passage_id])
            weak = on_weak_boundary(shown.text, claim.quote, shown.colon_ends, shown.statement_mark, shown.breaks)
            n["weak"] += weak
            note = "  (starts or ends at a line break, not at punctuation)" if weak else ""
            print(
                f"  [{number.get(id(claim), '-')}] «{claim.quote}»\n      — {shown.citation} [{claim.passage_id}]{note}"
            )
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
    print(f"\n{NOTICE_AR}")
    return n


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("question", nargs="?", default=QUESTION)
    args.add_argument("--all", action="store_true", help="run every question of the evaluation set")
    args.add_argument("--set", default="evalset.json", help="evaluation file: evalset.json (dev) or heldout.json")
    args.add_argument("--strict", action="store_true", help="leave out confirmed pages marked unsure")
    args.add_argument("--library", action="store_true", help="search the library (data/library/), not the spike")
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
    args.add_argument("--trim", action="store_true", help="sentence trimmer after context (off by default)")
    args.add_argument(
        "--trim-method",
        choices=("model", "embed", "rerank"),
        default=TRIM_METHOD,
        help="which trimmer when --trim is on: model (the grader's model), embed, or rerank (the cross-encoder; default: TRIM_METHOD)",
    )
    args.add_argument("--rewrite", action="store_true", help="turn on the 5d retry with a rewritten query")
    args.add_argument(
        "--focus",
        action=argparse.BooleanOptionalAction,
        default=None,
        help="the model trimmer marks the answer part of each quote (ADR 0110); default: USE_FOCUS for one question, "
        "off with --all so evaluation runs spend no extra requests",
    )
    args.add_argument(
        "--dalil",
        action=argparse.BooleanOptionalAction,
        default=None,
        help="every kept quote must carry evidence: a Quran verse, a hadith or a Companion, in it or the sentences after "
        "it (core/dalil_finder.py); default: USE_DALIL",
    )
    args.add_argument(
        "--dalil-step",
        choices=DALIL_STEPS,
        default=DALIL_STEP,
        help="where the evidence check runs with --dalil: grade (own call beside the grader), pick (inside the "
        "picker's call) filter (code keeps only windows with a sign of evidence, before the picker) or both (filter, then pick)",
    )
    args.add_argument(
        "--picker",
        default=PICKER_MODEL,
        metavar="MODEL",
        help="the model that picks the windows (default: PICKER_MODEL; its fallback is PICKER_FALLBACK_MODEL)",
    )
    args.add_argument(
        "--summary", action=argparse.BooleanOptionalAction, default=USE_SUMMARY, help="the checked summary (5e)"
    )
    args.add_argument(
        "--summary-model", default=SUMMARY_MODEL, metavar="MODEL", help="the summary writer (default: SUMMARY_MODEL)"
    )
    args.add_argument(
        "--judge-model", default=SUMMARY_MODEL, metavar="MODEL", help="the summary judge (default: SUMMARY_MODEL)"
    )
    args.add_argument(
        "--summary-effort",
        choices=("low", "medium", "high"),
        default=None,
        help="reasoning effort of the DeepInfra summary writer and judge (default: SUMMARY_EFFORT for a DeepInfra "
        "writer or judge; none for two NVIDIA models)",
    )
    args.add_argument("--context", type=int, default=CONTEXT_SENTENCES, help="sentences shown around a quote; 0 = off")
    args.add_argument(
        "--fast", action="store_true", help="fast mode (ADR 0114): one search with the dalil flag, one pick"
    )
    args.add_argument(
        "--save", default=None, help="write each answer's summary (or dropped draft) and quotes to this jsonl"
    )
    opts = args.parse_args()
    evalset = {c["question"]: c["expected"] for c in load_evalset(ROOT / opts.set, opts.strict)}
    questions = list(evalset) if opts.all else [opts.question]
    factory = GraphFactory(
        library=opts.library,
        mode=opts.mode,
        grader=opts.grader,
        extract=opts.extract,
        trim=opts.trim,
        trim_method=opts.trim_method,
        rewrite=opts.rewrite,
        context=opts.context,
        summary=opts.summary,
        picker=opts.picker,
        summary_model=opts.summary_model,
        judge_model=opts.judge_model,
        summary_effort=opts.summary_effort,
        focus=opts.focus if opts.focus is not None else (USE_FOCUS and not opts.all),
        dalil=opts.dalil if opts.dalil is not None else USE_DALIL,
        dalil_step=opts.dalil_step,
    )
    search = factory.open()
    print(f"index: {'library' if opts.library else 'spike'}, {search.passage_count} passages")
    print(f"picker: {opts.picker}")
    if opts.summary:
        print(
            f"summary: writer {opts.summary_model}, judge {opts.judge_model}, effort {factory.summary_effort or 'none (thinking on)'}"
        )
    graph = factory.build_fast(search) if opts.fast else factory.build(search)
    if opts.fast:
        print("mode: fast (ADR 0114)")
    t, n = time.time(), Counter()
    try:
        for question in questions:
            state = run(graph, question)
            n += show(question, state, evalset.get(question))
            if opts.save:
                save_summary(ROOT / opts.save, question, state)
    finally:
        search.close()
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
    if opts.summary:
        print(f"   summaries shown {n['summary']}   dropped {n['summary_dropped']}", end="")
    print(f"   time {time.time() - t:.1f}s   API requests: {CountingLimiter.requests}")
    print(f"fallbacks used: {ToolCaller.fallbacks_used}")

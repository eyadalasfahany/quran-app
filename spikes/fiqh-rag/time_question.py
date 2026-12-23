"""Time and count the tokens of every stage of one question, with the answer printed as ask.py prints it.

Usage:
  uv run python time_question.py "<question>"            the default flags of ask.py (rerank, grader and summary as set in core/config.py)
  add --library                                          search the library (data/library/), as ask.py does

Prints one line per graph node (sorted by start), one per model call (tokens in / out / reasoning), one per embedding
call, then the totals: wall time, time to the first branch result (the first `branch` node to finish, i.e. the
first section the app could show), API requests counted by the limiter, calls seen, tokens per model. A warning line appears
when the calls seen and the requests differ: some calls were answered from the cache (their seconds are near zero
and their tokens are the stored counts, not spent) or an embedding call sent several batches. The records are also
written as JSON to data/timing/<UTC timestamp>.json.
"""

import argparse
import json
import time
from collections import defaultdict
from dataclasses import asdict
from datetime import UTC, datetime

import nv
from ask import QUESTION, run, show
from core.config import CONTEXT_SENTENCES, DALIL_STEP, ROOT, USE_DALIL, USE_FOCUS, USE_GRADER, USE_SUMMARY
from core.graph_factory import GraphFactory
from core.limiter import CountingLimiter
from core.stage_timer import StageTimer
from core.timed_embedder import TimedEmbedder


def fmt(value) -> str:
    return "-" if value is None else str(value)


def main() -> None:
    args = argparse.ArgumentParser()
    args.add_argument("question", nargs="?", default=QUESTION)
    args.add_argument("--library", action="store_true", help="search the library (data/library/), not the spike")
    opts = args.parse_args()

    timer, embedder = StageTimer(), TimedEmbedder(nv.EMBEDDER)
    embedder.install()  # before the graph is built: every module that holds EMBEDDER now holds the wrapper
    flags = {
        "library": opts.library,
        "mode": "rerank",
        "grader": USE_GRADER,
        "extract": False,
        "trim": False,
        "rewrite": False,
        "context": CONTEXT_SENTENCES,
        "summary": USE_SUMMARY,
        "focus": USE_FOCUS,  # as the live service: the highlight runs in parallel with the summary (ADR 0110)
        "dalil": USE_DALIL,
        "dalil_step": DALIL_STEP,
    }  # the defaults of ask.py
    factory = GraphFactory(**flags)
    search = factory.open()
    print(f"index: {'library' if opts.library else 'spike'}, {len(search.passages)} passages")
    graph = factory.build(search)

    requests_before = CountingLimiter.requests
    start = time.perf_counter()
    try:
        state = run(graph, opts.question, config={"callbacks": [timer]})
    finally:
        search.vector.close()
    wall = time.perf_counter() - start
    requests = CountingLimiter.requests - requests_before

    nodes = sorted(timer.nodes(), key=lambda n: n.started)
    calls, embeds = timer.calls(), embedder.calls()
    origin = nodes[0].started if nodes else start
    done = [n.started + n.seconds - start for n in nodes if n.node == "branch"]  # one per branch, the whole subgraph
    first_result = min(done) if done else None
    print("\nnodes (start order):")
    for n in nodes:
        print(f"  {n.started - origin:7.2f}s  {n.node:<12} branch {fmt(n.branch):<10} {n.seconds:7.2f}s")
    print("\nmodel calls:")
    for c in calls:
        print(
            f"  {fmt(c.model)} node {fmt(c.node)} branch {fmt(c.branch)}  {c.seconds:7.2f}s  "
            f"in {fmt(c.input_tokens)} out {fmt(c.output_tokens)} reasoning {fmt(c.reasoning_tokens)}"
            + (f"  ERROR {c.error}" if c.error else "")
        )
    print("\nembedding calls:")
    for e in embeds:
        print(f"  {e.method:<26} texts {e.texts:4}  chars {e.chars:7}  {e.seconds:7.2f}s")

    totals = defaultdict(lambda: [0, 0, 0, 0])  # model -> calls, input, output, reasoning (None counted as 0)
    for c in calls:
        row = totals[fmt(c.model)]
        row[0] += 1
        row[1] += c.input_tokens or 0
        row[2] += c.output_tokens or 0
        row[3] += c.reasoning_tokens or 0
    seen = len(calls) + len(embeds)
    print("\ntotals:")
    print(f"  wall time {wall:.2f}s")
    print(f"  time to first branch result {'-' if first_result is None else f'{first_result:.2f}s'}")
    print(f"  API requests (limiter) {requests}")
    print(f"  chat calls seen {len(calls)}   embedding calls seen {len(embeds)}")
    for model, (n, tin, tout, trs) in totals.items():
        print(f"  {model}: {n} calls, tokens in {tin} out {tout} reasoning {trs}")
    if seen != requests:
        print(
            f"  WARNING: {seen} calls seen (chat + embedding) but {requests} API requests. Cached calls cost no request"
            " and show near-zero seconds (their tokens are the stored counts, not spent); an embedding call may send"
            " several batches, each one request."
        )

    timing = {
        "question": opts.question,
        "flags": flags,
        "wall_seconds": wall,
        "first_branch_result_seconds": first_result,
        "api_requests": requests,
        "nodes": [asdict(n) for n in nodes],
        "calls": [asdict(c) for c in calls],
        "embeddings": [asdict(e) for e in embeds],
    }
    folder = ROOT / "data" / "timing"
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"{datetime.now(UTC):%Y%m%dT%H%M%SZ}.json"
    path.write_text(json.dumps(timing, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\ntiming written to {path}")

    show(opts.question, state, None)


if __name__ == "__main__":
    main()

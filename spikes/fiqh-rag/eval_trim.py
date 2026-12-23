"""Measures the embedding sentence trimmer (core/sentence_trimmer.py) on the developer's labelled quotes, as production runs it:
each label's quote is located in its passage, widened by its context (with_context, as in production), then trimmed and
checked against its passage. The items of one question and branch go to the embedder in one batch.

Usage: uv run python eval_trim.py [--labels grader_labels.json | --labels heldout_grader_labels.json]
                                   [--method model | embed | rerank]   (default model: core/model_trimmer.py, the grader's model)
                                   [--rerank-model MODEL]   (rerank only; default RERANK_MODEL, core/reranker.py)

Reports how many characters are shown before and after the trim (PASS and FAIL apart), and the answer check: for each
PASS item, the phrases in «…» of its reason that occur in its quote must all still be in the trimmed text. Every miss is
listed. Writes trimmed_<labels file> next to the labels: per item, the text before and after the trim, for a later
blind reading (the reason and the label's quote are left out of that file on purpose). For the model method the file is
trimmed_model_<labels file>; the embed method keeps the old name, trimmed_<labels file>; the rerank method writes
trimmed_rerank_<model slug>_<labels file>.

For the model method it also prints the p50 and p95 of the seconds per model call, and how many quotes with two or more
sentences got no valid range from the model (no answer, or a range out of the quote, or not a substring of it).

For the rerank method it prints the p50 and p95 of the seconds per reranker call, and how many quotes with two or more
sentences were left unchanged because no sentence reached RELEVANT_PROBABILITY.
"""

import argparse
import json
import re
import time
from itertools import groupby

import numpy as np

from core.branches import BRANCHES
from core.claim import Claim
from core.config import (
    CONTEXT_MAX_CHARS,
    CONTEXT_SENTENCES,
    GRADER_ATTEMPTS,
    RELEVANT_PROBABILITY,
    RERANK_MODEL,
    RERANK_RULE,
    ROOT,
    embed_slug,
    index_paths,
)
from core.context import with_context
from core.graph_factory import grader_llms
from core.limiter import CountingLimiter
from core.model_trimmer import ModelTrimmer
from core.passage import Passage
from core.quote_trimmer import QuoteTrimmer
from core.rerank_trimmer import RerankTrimmer
from core.reranker import Reranker
from core.section_neighbours import SectionNeighbours
from core.sentence_trimmer import SentenceTrimmer
from eval_grader import locate, read_labels
from nv import EMBEDDER

CORE = re.compile(r"«([^»]+)»")


def norm(text: str) -> str:
    """Whitespace runs count as one space, as in the quote check."""
    return " ".join(text.split())


def cores(reason: str, quote: str) -> list[str]:
    """The phrases in «…» of the grader's reason that occur in the quote: the parts the answer rests on."""
    return [c for c in map(norm, CORE.findall(reason)) if c and c in norm(quote)]


def percent(part: int, whole: int) -> str:
    return f"{100 * part / whole:.1f}%" if whole else "-"


def trim_group(trimmer: QuoteTrimmer, question: str, branch: str, found: list, neighbours: SectionNeighbours) -> list:
    """One question and branch: every item is widened as production widens it, then all are trimmed in one batch. Returns
    (item, before, after, stats) per item, where before is the widened quote and after the trimmed, checked one."""
    wides, owner = [], {}  # owner: id of a widened claim → the passage it is checked against (as in production)
    for row, (passage, quote) in found:
        state = {
            "question": question,
            "branch": branch,
            "passages": [passage],
            "kept": [Claim(passage_id=passage.id, quote=quote)],
        }
        wide, shown = with_context(state, CONTEXT_SENTENCES, neighbours, CONTEXT_MAX_CHARS)
        wides.append(wide[0])
        owner[id(wide[0])] = shown.get(passage.id, passage)

    def lookup(claim: Claim) -> Passage:
        return owner[id(claim)]

    trimmed, stats = trimmer.trim(question, wides, lookup)
    final, stats = trimmer.check(trimmed, wides, stats, lookup, BRANCHES[branch])
    return [(row, before, after, stat) for (row, _), before, after, stat in zip(found, wides, final, stats)]


def model_trimmer() -> ModelTrimmer:
    """The grader's model and fallback, built as production builds them (BranchGraph: the same attempts)."""
    llm, fallback = grader_llms()
    return ModelTrimmer(llm, **({"fallback": fallback, "attempts": GRADER_ATTEMPTS} if fallback else {}))


def model_calls(items: list[dict]) -> str:
    """p50 and p95 of the seconds per model call, and the quotes with two or more sentences that got no valid range."""
    calls = [i["stats"]["seconds"] for i in items if i["stats"].get("units_before", 0) >= 2]
    missing = sum(i["stats"]["units_before"] >= 2 and i["stats"]["range"] is None for i in items)
    if not calls:
        return f"model calls: none   no valid range: {missing}"
    p50, p95 = np.percentile(calls, 50), np.percentile(calls, 95)
    return f"model calls: {len(calls)}   seconds p50 {p50:.2f}, p95 {p95:.2f}   no valid range: {missing}"


def rerank_calls(items: list[dict]) -> str:
    """p50 and p95 of the seconds per reranker call, and the quotes with two or more sentences that were left unchanged
    because no sentence reached RELEVANT_PROBABILITY (their scores are known; the reranker answered)."""
    calls = [i["stats"]["seconds"] for i in items if i["stats"].get("units_before", 0) >= 2]
    nothing = sum(
        i["stats"]["units_before"] >= 2 and i["stats"]["range"] is None and bool(i["stats"]["scores"]) for i in items
    )
    if not calls:
        return f"reranker calls: none   left unchanged, nothing relevant: {nothing}"
    p50, p95 = np.percentile(calls, 50), np.percentile(calls, 95)
    return f"reranker calls: {len(calls)}   seconds p50 {p50:.2f}, p95 {p95:.2f}   left unchanged, nothing relevant: {nothing}"


def main() -> None:
    args = argparse.ArgumentParser()
    args.add_argument("--labels", default="grader_labels.json", help="labelled quotes file in the spike folder")
    args.add_argument("--method", choices=("model", "embed", "rerank"), default="model", help="the trimmer to measure")
    args.add_argument("--rerank-model", default=RERANK_MODEL, metavar="MODEL", help="the reranker (rerank only)")
    opts = args.parse_args()
    rows = read_labels(opts.labels)
    passages = Passage.read_jsonl(index_paths()[0])
    neighbours = SectionNeighbours(passages)
    if opts.method == "model":
        trimmer = model_trimmer()
    elif opts.method == "rerank":
        trimmer = RerankTrimmer(Reranker(opts.rerank_model))
    else:
        trimmer = SentenceTrimmer(EMBEDDER)
    print(f"passages: spike, {len(passages)}   labels: {opts.labels}, {len(rows)} items   method: {opts.method}")
    requests_before, started = CountingLimiter.requests, time.perf_counter()
    items: list[dict] = []  # everything measured, including the reason and the label's quote (for the answer check)
    lost = 0
    for (question, branch, _), group in groupby(rows, key=lambda r: (r["question"], r["branch"], r["found_by"])):
        found = [(r, locate(r, passages)) for r in group]
        lost += sum(hit is None for _, hit in found)  # the quote now straddles two passages: cannot be tested
        found = [(r, hit) for r, hit in found if hit]
        if not found:
            continue
        for row, before, after, stat in trim_group(trimmer, question, branch, found, neighbours):
            items.append(
                {
                    "id": row["id"],
                    "label": row["label"],
                    "question": question,
                    "citation": row["citation"],
                    "reason": row["reason"],
                    "label_quote": row["quote"],
                    "before": before.quote,
                    "after": after.quote,
                    "stats": stat,
                }
            )
    requests, seconds = CountingLimiter.requests - requests_before, time.perf_counter() - started

    print(
        f"items: {len(items)}   PASS: {sum(i['label'] == 'PASS' for i in items)}   not testable after the re-cut: {lost}"
    )
    if opts.method == "model":
        print(model_calls(items))
    if opts.method == "rerank":
        print(
            f"reranker: {opts.rerank_model}   rule: {RERANK_RULE}"
            + (
                f" (probability >= {RELEVANT_PROBABILITY})"
                if RERANK_RULE == "absolute"
                else " (log-odds >= the quote's mean)"
            )
        )
        print(rerank_calls(items))
    for label in ("PASS", "FAIL"):
        group = [i for i in items if i["label"] == label]
        before = sum(len(i["before"]) for i in group)
        after = sum(len(i["after"]) for i in group)
        changed = sum(i["before"] != i["after"] for i in group)
        print(
            f"{label}: {len(group)} items   shown chars before {before}, after {after}   cut {percent(before - after, before)}"
            f"   quotes changed {changed}"
        )

    asked = [i for i in items if i["label"] == "PASS" and cores(i["reason"], i["label_quote"])]
    misses: list[str] = []
    all_kept = 0
    for item in asked:
        missing = [c for c in cores(item["reason"], item["label_quote"]) if c not in norm(item["after"])]
        if not missing:
            all_kept += 1
        misses += [f"{item['id']} {item['citation']} | missing «{c}» | {norm(item['after'])[:200]}" for c in missing]
    print(f"answer kept: PASS items with cores {len(asked)}, all cores still inside the trimmed text {all_kept}")
    for line in misses:
        print(f"MISS {line}")

    if opts.method == "rerank":
        out_name = (
            f"trimmed_rerank_{embed_slug(opts.rerank_model)}_{opts.labels}"
            if RERANK_RULE == "absolute"
            else f"trimmed_rerank_{RERANK_RULE}_{embed_slug(opts.rerank_model)}_{opts.labels}"
        )
    else:
        out_name = f"trimmed_{opts.labels}" if opts.method == "embed" else f"trimmed_model_{opts.labels}"
    out_file = ROOT / out_name
    blind = [
        {k: i[k] for k in ("id", "label", "question", "citation", "before", "after", "stats")} for i in items
    ]  # no reason and no label quote: the blind reader must not see the grader's judgement
    out_file.write_text(json.dumps(blind, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {out_file}")
    print(f"API requests: {requests}   time: {seconds:.1f} s")


if __name__ == "__main__":
    main()

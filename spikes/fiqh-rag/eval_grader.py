"""Scores the answer grader against the developer's labels (grader_labels.json: 64 quotes, PASS/FAIL each).

Best practice (Hamel Husain, Arize): the judge is a classifier measured on one domain expert's binary labels. The
developer's rule sets the bar: right quotes kept 100% AND wrong quotes removed 100%. The quotes are fixed, so a
score here does not move when retrieval or windows change; only the grader is tested.

Usage: uv run python eval_grader.py [--model ID] [--thinking] [--context N] [--labels heldout_grader_labels.json]
[--library] [--evidence] [--sample N]
(`--sample N`: sample N of the same grader, sampling on, its own cache; 0 = today's temperature-0 run. For a vote, run
0, 1 and 2 and combine their outputs)
(`--context`: neighbouring sentences shown with each quote, as in the pipeline; `--context 0` = the quote alone,
how every grader score before 3 Dec 2026 evening was measured)
(`--labels`: the held-out quotes, labelled by Opus readers; measure there, never tune there)
(`--library`: find each quote and its context in the library's passages instead of the spike's)
(`--evidence`: the grader copies each accepted quote's evidence and code checks it; a quote whose evidence is not
found in the quote is dropped and listed after the score)
(`--examples K`: K labelled examples per label (PASS and FAIL) from grader_labels.json shown in the prompt; the pool is
always the dev labels, whatever `--labels` is, and the question under test never gets its own examples; 0 = none)
"""

import argparse
import json
import re
from itertools import groupby

from core.answer_grader import EVIDENCE_REASON, AnswerGrader
from core.claim import Claim
from core.config import CONTEXT_SENTENCES, GRADER_MODEL, ROOT, index_paths
from core.grader_examples import GraderExamples
from core.limiter import CountingLimiter
from core.passage import Passage
from core.span_extractor import SpanExtractor
from core.stage_timer import StageTimer
from core.timing_summary import summarise
from core.tool_caller import ToolCaller
from nv import chat


def read_labels(name: str) -> list[dict]:
    """The labelled quotes in a file of the spike folder; every quote needs a final label."""
    rows = json.loads((ROOT / name).read_text(encoding="utf-8"))
    assert all(r.get("confirmed_by_developer") or r.get("labelled_by") for r in rows), "every quote needs a final label"
    return rows


def locate(row: dict, passages: list[Passage]) -> tuple[Passage, str] | None:
    """The current passage holding the labelled quote and the quote as it stands there (the label may predate a
    re-cut of the passages; only whitespace may differ)."""
    pattern = re.compile(r"\s+".join(map(re.escape, row["quote"].split())))
    key = row["passage_id"].split("-")[0]
    for p in passages:
        if p.id.startswith(key) and (m := pattern.search(p.text)):
            return p, m[0]
    return None


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--model", default=GRADER_MODEL, help="model for the grader (default: the pipeline's)")
    args.add_argument("--thinking", action="store_true", help="let the grader reason before answering")
    args.add_argument(
        "--extract", action="store_true", help="test the span extractor instead of the whole-quote grader"
    )
    args.add_argument("--context", type=int, default=CONTEXT_SENTENCES, help="neighbouring sentences shown; 0 = off")
    args.add_argument("--labels", default="grader_labels.json", help="labelled quotes file in the spike folder")
    args.add_argument("--library", action="store_true", help="quotes and context from the library's passages")
    args.add_argument("--evidence", action="store_true", help="the grader copies and code checks each quote's evidence")
    args.add_argument("--sample", type=int, default=0, help="sample N of the grader, sampling on; 0 = temperature 0")
    args.add_argument("--examples", type=int, default=0, help="labelled examples per label in the prompt; 0 = none")
    opts = args.parse_args()
    rows = read_labels(opts.labels)
    # the examples always come from the dev labels, so held-out questions get dev examples only
    examples = GraderExamples(read_labels("grader_labels.json"), per_label=opts.examples) if opts.examples else None
    timer = StageTimer()  # times every model call; a cached call shows near-zero time (see the timing line below)
    llm = chat(model=opts.model, thinking=opts.thinking, sample=opts.sample, max_tokens=8000, callbacks=[timer])
    grader = (
        SpanExtractor(llm)
        if opts.extract
        else AnswerGrader(llm, opts.context, evidence=opts.evidence, examples=examples)
    )
    passages = Passage.read_jsonl(index_paths(opts.library)[0])
    print(f"sample: {opts.sample}")
    if examples:
        print(f"examples: {opts.examples} per label from grader_labels.json (never the question under test)")
    else:
        print("examples: none")
    print(f"passages: {'library' if opts.library else 'spike'}, {len(passages)}")
    requests_before = CountingLimiter.requests
    kept_right = cut_right = kept_wrong = cut_wrong = lost = 0
    evidence_cut: list[str] = []  # accepted quotes whose evidence was not found in the quote: id and reason
    spans: list[dict] = []  # what the extractor would show, for a later blind completeness check
    # The grader sees one madhhab section at a time, as in the pipeline: same question, branch and search pass.
    for (question, branch, _), group in groupby(rows, key=lambda r: (r["question"], r["branch"], r["found_by"])):
        found = [(r, locate(r, passages)) for r in group]
        lost += sum(hit is None for _, hit in found)  # the quote now straddles two passages: cannot be tested
        found = [(r, hit) for r, hit in found if hit]
        if not found:
            continue
        claims = [Claim(passage_id=p.id, quote=quote) for _, (p, quote) in found]
        state = {"question": question, "branch": branch, "kept": claims, "passages": [p for _, (p, _) in found]}
        out = grader.grade(state)
        rejected = {x["quote"]: x["reason"] for x in out.get("rejected", [])}
        spans += [
            {"question": question, "branch": branch, **c.model_dump()} for c in out.get("kept", []) if opts.extract
        ]
        for (r, _), claim in zip(found, claims):
            kept, right = claim.quote not in rejected, r["label"] == "PASS"
            if rejected.get(claim.quote, "").startswith(EVIDENCE_REASON):
                evidence_cut.append(f"{r['id']} {branch:8} {rejected[claim.quote]}")
            kept_right += kept and right
            cut_right += (not kept) and right
            kept_wrong += kept and not right
            cut_wrong += (not kept) and not right
            if kept != right:
                what = "RIGHT quote removed" if right else "WRONG quote kept"
                print(f"{what:20} {r['id']} {branch:8} {question[:24]}  {r['quote'][:80]}")
        if out.get("grade_error"):
            print(f"{'GRADER ERROR':20} {question[:24]} {branch}: {out['grade_error'][:120]}")
    if opts.extract:
        out_file = ROOT / ("extracted_" + opts.labels)
        out_file.write_text(json.dumps(spans, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    right, wrong = kept_right + cut_right, kept_wrong + cut_wrong
    print(
        f"\nright quotes kept {kept_right}/{right} ({kept_right / right:.0%})   "
        f"wrong quotes removed {cut_wrong}/{wrong} ({cut_wrong / wrong:.0%})   "
        f"not testable after the re-cut: {lost}   target: 100% and 100%   API requests: {CountingLimiter.requests}"
    )
    # the eval's grader has no fallback added: it measures one model
    print(f"fallbacks used: {ToolCaller.fallbacks_used}")
    if opts.evidence:
        print(f"accepted quotes dropped by the evidence check: {len(evidence_cut)}")
        for line in evidence_cut:
            print(f"{'EVIDENCE NOT FOUND':20} {line}")
    real = CountingLimiter.requests - requests_before  # requests this run really sent (the limiter's count)
    seconds = [c.seconds for c in timer.calls()]
    stats = summarise(seconds)
    shown = (
        f"p50 {stats['p50']:.2f} s  p95 {stats['p95']:.2f} s  max {stats['max']:.2f} s" if stats else "no model calls"
    )
    print(
        f"timing: {len(seconds)} calls, {real} real requests: {shown}   "
        f"times count only when real requests = calls timed: {'yes' if real == len(seconds) else 'NO, cached calls in them'}"
    )

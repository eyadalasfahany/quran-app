"""Scores the summary judge against labelled summary sentences (summary_labels.json), like eval_grader.py for the
grader. Bar (developer's rule): every sentence labelled unsupported must be caught (a missed one would be shown);
a supported sentence wrongly flagged only drops a summary, which is safe, so that rate is reported, not required.

Usage: uv run python eval_judge.py [--labels summary_labels.json]"""

import argparse
import json

from core.claim import Claim
from core.config import ROOT, SUMMARY_EFFORT, SUMMARY_MAX_TOKENS, SUMMARY_MODEL, SUMMARY_TIMEOUT
from core.deepinfra import is_deepinfra
from core.limiter import CountingLimiter
from core.summarizer import Summarizer
from core.summary import Summary
from nv import chat

if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--labels", default="summary_labels.json")
    args.add_argument("--model", default=SUMMARY_MODEL)
    opts = args.parse_args()
    rows = json.loads((ROOT / opts.labels).read_text(encoding="utf-8"))
    # a DeepInfra judge runs at the pipeline's effort (SUMMARY_EFFORT), so this measures the judge as the pipeline runs it
    effort = SUMMARY_EFFORT if is_deepinfra(opts.model) else True
    print(f"judge: {opts.model}, effort: {effort}")
    llm = chat(model=opts.model, thinking=effort, max_tokens=SUMMARY_MAX_TOKENS, timeout=SUMMARY_TIMEOUT)
    judge = Summarizer(llm, llm)
    caught = missed = kept = flagged = errors = 0
    for row in rows:
        numbered = [(q["n"], q["branch"], Claim(passage_id=q["passage_id"], quote=q["quote"])) for q in row["quotes"]]
        summary = Summary(sentences=[s["sentence"] for s in row["sentences"]])
        bad, error = judge.unsupported(summary, numbered)
        if bad is None:
            errors += 1
            print(f"JUDGE ERROR  {row['question'][:30]}: {error[:120]}")
            continue
        for i, s in enumerate(row["sentences"], 1):
            supported, judged_ok = s["label"] == "SUPPORTED", i not in bad
            caught += (not supported) and not judged_ok
            missed += (not supported) and judged_ok
            kept += supported and judged_ok
            flagged += supported and not judged_ok
            if supported != judged_ok:
                what = "UNSUPPORTED passed" if not supported else "supported flagged"
                print(f"{what:20} {s['id']}  {s['sentence']['text'][:90]}")
    bad_total, good_total = caught + missed, kept + flagged
    print(
        f"\nunsupported caught {caught}/{bad_total}"
        + (f" ({caught / bad_total:.0%})" if bad_total else "")
        + f"   supported passed {kept}/{good_total}"
        + (f" ({kept / good_total:.0%})" if good_total else "")
        + f"   judge errors {errors}   target: 100% caught   API requests: {CountingLimiter.requests}"
    )

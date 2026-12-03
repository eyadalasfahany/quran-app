"""Scores the answer grader against the developer's labels (grader_labels.json: 64 quotes, PASS/FAIL each).

Best practice (Hamel Husain, Arize): the judge is a classifier measured on one domain expert's binary labels. The
developer's rule sets the bar: right quotes kept 100% AND wrong quotes removed 100%. The quotes are fixed, so a
score here does not move when retrieval or windows change; only the grader is tested.

Usage: uv run python eval_grader.py [--model ID] [--thinking] [--labels heldout_grader_labels.json]
(`--labels`: the held-out quotes, labelled by Opus readers; measure there, never tune there)
"""

import argparse
import json
from itertools import groupby

from core.answer_grader import AnswerGrader
from core.claim import Claim
from core.config import ROOT
from core.limiter import CountingLimiter
from nv import chat

if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--model", default=None, help="model for the grader")
    args.add_argument("--thinking", action="store_true", help="let the grader reason before answering")
    args.add_argument("--labels", default="grader_labels.json", help="labelled quotes file in the spike folder")
    opts = args.parse_args()
    rows = json.loads((ROOT / opts.labels).read_text(encoding="utf-8"))
    assert all(r.get("confirmed_by_developer") or r.get("labelled_by") for r in rows), "every quote needs a final label"
    llm = chat(**({"model": opts.model} if opts.model else {}), thinking=opts.thinking, max_tokens=8000)
    grader = AnswerGrader(llm)
    kept_right = cut_right = kept_wrong = cut_wrong = 0
    # The grader sees one madhhab section at a time, as in the pipeline: same question, branch and search pass.
    for (question, branch, _), group in groupby(rows, key=lambda r: (r["question"], r["branch"], r["found_by"])):
        group = list(group)
        claims = [Claim(passage_id=r["passage_id"], quote=r["quote"]) for r in group]
        out = grader.grade({"question": question, "branch": branch, "kept": claims})
        accepted = {c.quote for c in out.get("kept", claims)}
        for r in group:
            kept, right = r["quote"] in accepted, r["label"] == "PASS"
            kept_right += kept and right
            cut_right += (not kept) and right
            kept_wrong += kept and not right
            cut_wrong += (not kept) and not right
            if kept != right:
                what = "RIGHT quote removed" if right else "WRONG quote kept"
                print(f"{what:20} {r['id']} {branch:8} {question[:24]}  {r['quote'][:80]}")
        if out.get("grade_error"):
            print(f"{'GRADER ERROR':20} {question[:24]} {branch}: {out['grade_error'][:120]}")
    right, wrong = kept_right + cut_right, kept_wrong + cut_wrong
    print(
        f"\nright quotes kept {kept_right}/{right} ({kept_right / right:.0%})   "
        f"wrong quotes removed {cut_wrong}/{wrong} ({cut_wrong / wrong:.0%})   "
        f"target: 100% and 100%   API requests: {CountingLimiter.requests}"
    )

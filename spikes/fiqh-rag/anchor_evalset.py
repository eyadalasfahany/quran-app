"""Adds answer words to the dev evaluation set: for each expected page, the developer's own PASS quotes from that
passage (grader_labels.json), cut into sentences. The label then follows the text however passages are cut; pages
without a PASS quote keep the page rule (core/ranking_metrics.py). Changes how labels are matched, not the labels.

Usage: uv run python anchor_evalset.py   (rewrites evalset.json in place; safe to run again)
"""

import json
import re

from core.config import ROOT
from core.ranking_metrics import phrases
from core.sentences import sentence_spans

EVALSET, LABELS = ROOT / "evalset.json", ROOT / "grader_labels.json"

if __name__ == "__main__":
    evalset = json.loads(EVALSET.read_text(encoding="utf-8"))
    quotes: dict[tuple, list[str]] = {}  # (question, branch, volume, page the quoted passage started on) → quotes
    for row in json.loads(LABELS.read_text(encoding="utf-8")):
        at = re.fullmatch(r"[a-z]+-(\d+)\.(\d+)-\d+", row["passage_id"])
        if row["label"] == "PASS" and at:
            quotes.setdefault((row["question"], row["branch"], int(at[1]), int(at[2])), []).append(row["quote"])
    entries = anchored = 0
    for case in evalset:
        for branch, expected in case["expected"].items():
            for e in expected:
                entries += 1
                found = quotes.get((case["question"], branch, e["volume"], e["page"]), [])
                words = phrases([q[s:end] for q in found for s, end in sentence_spans(q)])
                if words:
                    e["answer"] = list(dict.fromkeys(words))
                    anchored += 1
    EVALSET.write_text(json.dumps(evalset, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{anchored} of {entries} expected pages now carry answer words; the rest keep the page rule")

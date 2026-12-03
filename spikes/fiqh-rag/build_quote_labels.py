"""Builds heldout_grader_labels.json: the held-out quotes the pipeline shows, each PASS/FAIL (+ incomplete), in the
same shape as grader_labels.json so eval_grader.py can score against it.

Labelled by four Opus readers, blind to the grader and to the confirmed pages, under the developer's rubric; not
reviewed by the developer (his decision for held-out, 3 Dec 2026). Never tune anything on these quotes.

Usage: uv run python build_quote_labels.py   (heldout_quotes.draft.json + heldout-quote-labels/ → the file)
"""

import json
import re

from core.config import ROOT

DRAFT, LABELS, OUT = (
    ROOT / "heldout_quotes.draft.json",
    ROOT / "heldout-quote-labels",
    ROOT / "heldout_grader_labels.json",
)
LABELLED_BY = "four Opus readers, blind, under the developer's rubric; not reviewed by the developer (3 Dec 2026)"

if __name__ == "__main__":
    rows = json.loads(DRAFT.read_text(encoding="utf-8"))
    labels = {k: v for f in sorted(LABELS.glob("q*.json")) for k, v in json.loads(f.read_text()).items()}
    assert set(labels) == {r["id"] for r in rows}, "every quote must be labelled exactly once"
    misquoted = 0
    for r in rows:
        lab = labels[r["id"]]
        assert lab["label"] in ("PASS", "FAIL"), r["id"]
        quote = " ".join(r["quote"].split())
        # Every «quotation» in a PASS reason must really be in the quote (parts around … checked separately).
        for quoted in re.findall(r"«([^»]+)»", lab["reason"]) if lab["label"] == "PASS" else []:
            parts = [" ".join(x.split()).strip(" .،") for x in re.split(r"…|\.\.\.", quoted)]
            if not all(x in quote for x in parts if x):
                misquoted += 1
                print(f"  QUOTATION NOT IN QUOTE {r['id']}: «{quoted[:80]}»")
        r |= {
            "label": lab["label"],
            "incomplete": bool(lab["incomplete"]),
            "reason": lab["reason"],
            "unsure": lab["reason"].strip().startswith("غير متأكد"),
            "labelled_by": LABELLED_BY,
        }
    OUT.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    n = len(rows)
    print(
        f"{n} quotes: {sum(r['label'] == 'PASS' for r in rows)} PASS, {sum(r['label'] == 'FAIL' for r in rows)} FAIL, "
        f"{sum(r['incomplete'] for r in rows)} incomplete, {sum(r['unsure'] for r in rows)} unsure; "
        f"{misquoted} quotations not found → {OUT.name}"
    )

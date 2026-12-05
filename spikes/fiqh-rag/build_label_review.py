"""Builds the developer's review file for the library labels: library_label_review.json.

It reads evalset.library.json and heldout.library.json (built by build_library_labels.py) and writes one item per reader
pick, with label null for the developer to write PASS or FAIL, as grader_labels.json does for quotes. Rebuilding keeps
every label and note already in the file; a marked item whose pick is no longer produced is kept at the end with
"stale": true, an unmarked one is dropped. Nothing is called on the network and no index is opened.

Usage: uv run python build_label_review.py   → library_label_review.json, with its counts printed
Then:  uv run python build_library_labels.py   (applies the FAIL marks: those picks leave the two library sets)
"""

import json
from collections import Counter

from core.config import ROOT
from core.label_review import merge_marks, review_items

SETS = {"d": "evalset.library.json", "h": "heldout.library.json"}
REVIEW = ROOT / "library_label_review.json"


if __name__ == "__main__":
    cases_by_set = {tag: json.loads((ROOT / name).read_text(encoding="utf-8")) for tag, name in SETS.items()}
    items = review_items(cases_by_set)
    previous = json.loads(REVIEW.read_text(encoding="utf-8")) if REVIEW.exists() else []
    merged = merge_marks(items, previous)
    REVIEW.write_text(json.dumps(merged, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    current = [m for m in merged if not m.get("stale")]
    marks = Counter(m["label"] for m in current)
    print(f"items {len(items)} (unsure {sum(i['unsure'] for i in items)})")
    print(f"already marked PASS {marks['PASS']}, FAIL {marks['FAIL']}, unmarked {marks[None]}")
    print(f"stale {len(merged) - len(current)}")
    print(f"written {REVIEW.name}")

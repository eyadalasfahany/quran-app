"""Builds heldout.json from the readers' picks: the held-out evaluation set, in the same shape as evalset.json.

Developer decision (3 Dec 2026): the held-out ground truth is the picks of four Opus readers who read every pooled
candidate in full under the developer's rubric, used without the developer's review. Each entry records that. Never
tune anything on these questions (project rule).

Usage: uv run python build_heldout.py   (reads the readers' JSON files from the folder given as PICKS)
"""

import json
import re
import sys
from pathlib import Path

from core.config import ROOT
from core.passage import Passage
from core.ranking_metrics import phrases, squash

DRAFT, OUT = ROOT / "heldout.draft.json", ROOT / "heldout.json"
LABELLED_BY = "four Opus readers under the developer's rubric; not reviewed by the developer (his decision, 3 Dec 2026)"


def answer_words(reason: str, passage: Passage) -> list[str]:
    """The phrases a reader quoted («…») as the answer, kept only if they really are in the passage. They anchor the
    label on the text, so it survives any re-cut of the passages; without them the page rule is the fallback."""
    text = squash(passage.text)
    return [x for x in phrases(re.findall(r"«([^»]+)»", reason)) if x in text]


if __name__ == "__main__":
    picks_dir = Path(sys.argv[1])
    picks = {k: v for f in sorted(picks_dir.glob("q*.json")) for k, v in json.loads(f.read_text()).items()}
    draft = json.loads(DRAFT.read_text(encoding="utf-8"))
    # The passages as they were when the readers labelled them (kept with the picks): labels must not depend on
    # how the books are cut today.
    passages = {p.id: p for p in Passage.read_jsonl(picks_dir / "passages-at-labelling.jsonl")}
    questions = list(dict.fromkeys(card["question"] for card in draft))
    out = {q: {"question": q, "expected": {}, "labelled_by": LABELLED_BY} for q in questions}
    for card in draft:
        cid = f"q{questions.index(card['question']) + 1:02d}-{card['branch']}"
        pick = picks[cid]  # every card must have been labelled
        candidates = {c["passage_id"] for c in card["candidates"]}
        assert set(pick["picks"]) <= candidates, f"{cid}: a pick is not one of its candidates"
        assert pick["none"] == (not pick["picks"]), f"{cid}: none and picks disagree"
        reasons = pick["reasons"]
        found = [
            {
                "volume": passages[pid].volume,
                "page": passages[pid].page_start,
                "id": pid,
                "reason": reasons[pid],
                "unsure": reasons[pid].strip().startswith("غير متأكد"),
                "answer": answer_words(reasons[pid], passages[pid]),
            }
            for pid in pick["picks"]
        ]
        # Pages a reader found by reading neighbours, though no pooled method surfaced them (TREC pooling's known gap).
        for pid in re.findall(r"[a-z]+-\d+\.\d+-\d+", pick.get("missing", "")):
            p = passages.get(pid)
            if p and pid not in pick["picks"] and p.madhhab == card["branch"]:
                found.append(
                    {"volume": p.volume, "page": p.page_start, "id": pid, "via": "found by reading", "unsure": False,
                     "reason": pick["missing"][:300], "answer": answer_words(pick["missing"], p)}
                )  # fmt: skip
        out[card["question"]]["expected"][card["branch"]] = found
    # A reader's reason may quote the passage («…»): every such quotation must really be in it (whitespace aside).
    misquoted = []
    for pick in picks.values():
        for pid, reason in pick["reasons"].items():
            text = " ".join(passages[pid].text.split())
            for quoted in re.findall(r"«([^»]+)»", reason):
                parts = [" ".join(x.split()) for x in re.split(r"…|\.\.\.", quoted)]  # «a … b»: each part separately
                if not all(x.strip(" .،") in text for x in parts if x.strip(" .،")):
                    misquoted.append((pid, quoted[:80]))
    for pid, q in misquoted:
        print(f"  QUOTE NOT IN PASSAGE {pid}: «{q}»")
    print(f"quotations in reasons checked: {len(misquoted)} not found in their passage")
    OUT.write_text(json.dumps(list(out.values()), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    cells = [e for q in out.values() for e in q["expected"].values()]
    unsure = sum(e["unsure"] for c in cells for e in c)
    by_reading = sum(e.get("via") == "found by reading" for c in cells for e in c)
    print(
        f"{len(out)} questions, {len(cells)} cells, {sum(map(len, cells))} pages ({unsure} unsure, {by_reading} found "
        f"by reading), {sum(not c for c in cells)} 'none' → {OUT.name}"
    )

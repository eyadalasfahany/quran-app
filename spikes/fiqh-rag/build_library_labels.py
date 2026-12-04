"""Builds the library evaluation sets from the library readers' picks: evalset.library.json and heldout.library.json.

Each is its source set (evalset.json, heldout.json) with the readers' picks from the unlabelled library books added to
each madhhab's expected list. The source sets are never changed: their labels stay as the developer confirmed them.
Every pick is checked first with the readers' own check (library-picks/check_picks.py: a candidate on its card, every
quotation in its passage letter for letter), and its answer words anchor it on the text, as in build_heldout.py.

Usage: uv run python build_library_labels.py   → evalset.library.json, heldout.library.json
Then:  uv run python run_eval.py --library --set evalset.library.json   (and heldout.library.json)
"""

import json
import re
import sys

from build_heldout import answer_words
from core.config import ROOT, index_paths
from core.passage import Passage

sys.path.insert(0, str(ROOT / "library-picks"))
from check_picks import load, problems

PICKS = ROOT / "library-picks"
LABELLED_BY = "Opus reader, web-guided, under the developer's rubric (library-picks/BRIEF.md, 4 Dec 2026)"
SETS = {"d": "evalset.json", "h": "heldout.json"}


if __name__ == "__main__":
    cards, texts = load()
    picks = {k: v for f in sorted(PICKS.glob("[dh][0-9][0-9].json")) for k, v in json.loads(f.read_text()).items()}
    missing_cards = sorted(set(cards) - set(picks))
    bad = problems(picks, cards, texts)
    for line in bad:
        print("  PROBLEM", line)
    if missing_cards or bad:
        sys.exit(f"not built: {len(missing_cards)} cards without picks {missing_cards[:6]}, {len(bad)} problems")
    snapshot = PICKS / "passages-at-labelling.jsonl"
    passages = {p.id: p for p in Passage.read_jsonl(snapshot)}
    # Neighbours a reader found by reading are not candidates, so not in the snapshot yet: taken from the library and
    # added to the snapshot, so these labels too never depend on a later re-cut.
    named = {pid for pick in picks.values() for pid in re.findall(r"[a-z]+-\d+\.\d+-\d+", pick.get("missing", ""))}
    if named - set(passages):
        extra = [p for p in Passage.read_jsonl(index_paths(library=True)[0]) if p.id in named - set(passages)]
        passages |= {p.id: p for p in extra}
        Passage.write_jsonl(list(passages.values()), snapshot)
        print(f"{len(extra)} passages found by reading added to the snapshot")
    added = unsure = found_by_reading = 0
    for tag, name in SETS.items():
        cases = json.loads((ROOT / name).read_text(encoding="utf-8"))
        for number, case in enumerate(cases, start=1):
            for branch in ("hanafi", "maliki", "shafii", "hanbali"):
                pick = picks[f"{tag}{number:02d}-{branch}"]
                new = [
                    {
                        "volume": passages[pid].volume,
                        "page": passages[pid].page_start,
                        "id": pid,
                        "book": passages[pid].book,
                        "reason": pick["reasons"][pid],
                        "unsure": pick["reasons"][pid].strip().startswith("غير متأكد"),
                        "answer": answer_words(pick["reasons"][pid], passages[pid]),
                        "labelled_by": LABELLED_BY,
                        "web_sources": pick["web_sources"],
                    }
                    for pid in pick["picks"]
                ]
                # A neighbouring passage a reader found by reading (not pooled): kept only if it is in the snapshot.
                for pid in re.findall(r"[a-z]+-\d+\.\d+-\d+", pick.get("missing", "")):
                    p = passages.get(pid)
                    if p and pid not in pick["picks"] and p.madhhab == branch:
                        new.append(
                            {"volume": p.volume, "page": p.page_start, "id": pid, "book": p.book,
                             "via": "found by reading", "unsure": False, "reason": pick["missing"][:300],
                             "answer": answer_words(pick["missing"], p), "labelled_by": LABELLED_BY,
                             "web_sources": pick["web_sources"]}
                        )  # fmt: skip
                        found_by_reading += 1
                case["expected"][branch] = case["expected"].get(branch, []) + new
                added += len(new)
                unsure += sum(e["unsure"] for e in new)
        out = ROOT / name.replace(".json", ".library.json")
        out.write_text(json.dumps(cases, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"{name} → {out.name}")
    print(
        f"{len(picks)} cards, {added} library pages added ({unsure} unsure, {found_by_reading} found by reading); "
        f"every pick a candidate and every quotation in its passage"
    )

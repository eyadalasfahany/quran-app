"""Builds the library evaluation sets from the library readers' picks: evalset.library.json and heldout.library.json.

Each is its source set (evalset.json, heldout.json) with the readers' picks from every library batch that has picks
(core/library_batches.py: LABEL_BATCHES; batch 1 in library-picks/, batch 2 in library-picks/batch2/) added to each
madhhab's expected list. A batch with no pick files yet is skipped. The source sets are never changed: their labels
stay as the developer confirmed them. Every pick is checked first with the readers' own check
(library-picks/check_picks.py: a candidate on its card, every quotation in its passage letter for letter), and its
answer words anchor it on the text, as in build_heldout.py.

Usage: uv run python build_library_labels.py   → evalset.library.json, heldout.library.json
Then:  uv run python run_eval.py --library --set evalset.library.json   (and heldout.library.json)
"""

import json
import re
import sys

from build_heldout import answer_words
from core.config import ROOT, index_paths
from core.label_review import apply_marks
from core.library_batches import LABEL_BATCHES
from core.passage import Passage

sys.path.insert(0, str(ROOT / "library-picks"))
from check_picks import load, problems

LABELLED_BY = "Opus reader, web-guided, under the developer's rubric (library-picks/BRIEF.md, 4 Dec 2026)"
SETS = {"d": "evalset.json", "h": "heldout.json"}
BRANCHES = ("hanafi", "maliki", "shafii", "hanbali")
SNAPSHOT = "passages-at-labelling.jsonl"
REVIEW = ROOT / "library_label_review.json"  # the developer's marks (build_label_review.py); FAIL picks are removed


def build(batches=LABEL_BATCHES, log=print) -> tuple[dict[str, list], dict, dict[str, int]]:
    """Both sets in memory, nothing written: (cases per set file name, passages per snapshot path that must be
    rewritten, counts). Raises ValueError if a batch with pick files has a card without picks or a bad pick."""
    cases_by_set = {name: json.loads((ROOT / name).read_text(encoding="utf-8")) for name in SETS.values()}
    rewrites: dict = {}
    counts = {"cards": 0, "added": 0, "unsure": 0, "found_by_reading": 0}
    for batch, (_, draft, folder) in batches.items():
        files = sorted(folder.glob("[dh][0-9][0-9].json")) if folder.is_dir() else []
        if not files:
            log(f"{batch}: no pick files yet, skipped")
            continue
        cards, texts = load(draft, folder / SNAPSHOT)
        picks = {k: v for f in files for k, v in json.loads(f.read_text(encoding="utf-8")).items()}
        missing_cards = sorted(set(cards) - set(picks))
        bad = problems(picks, cards, texts)
        if missing_cards or bad:
            raise ValueError(
                f"{batch}: {len(missing_cards)} cards without picks {missing_cards[:6]}, {len(bad)} problems: "
                + " | ".join(bad[:10])
            )
        snapshot = folder / SNAPSHOT
        passages = {p.id: p for p in Passage.read_jsonl(snapshot)}
        # Neighbours a reader found by reading are not candidates, so not in the snapshot yet: taken from the library
        # and added to the snapshot, so these labels too never depend on a later re-cut.
        named = {pid for pick in picks.values() for pid in re.findall(r"[a-z]+-\d+\.\d+-\d+", pick.get("missing", ""))}
        if named - set(passages):
            extra = [p for p in Passage.read_jsonl(index_paths(library=True)[0]) if p.id in named - set(passages)]
            passages |= {p.id: p for p in extra}
            rewrites[snapshot] = list(passages.values())
            log(f"{batch}: {len(extra)} passages found by reading added to the snapshot")
        for tag, name in SETS.items():
            for number, case in enumerate(cases_by_set[name], start=1):
                for branch in BRANCHES:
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
                            counts["found_by_reading"] += 1
                    case["expected"][branch] = case["expected"].get(branch, []) + new
                    counts["added"] += len(new)
                    counts["unsure"] += sum(e["unsure"] for e in new)
        counts["cards"] += len(picks)
        log(f"{batch}: {len(picks)} cards read from {len(files)} files")
    return cases_by_set, rewrites, counts


if __name__ == "__main__":
    try:
        cases_by_set, rewrites, counts = build()
    except ValueError as e:
        sys.exit(f"not built: {e}")
    if REVIEW.exists():
        review_sets = {tag: cases_by_set[name] for tag, name in SETS.items()}
        marked, removed = apply_marks(review_sets, json.loads(REVIEW.read_text(encoding="utf-8")))
        cases_by_set = {name: marked[tag] for tag, name in SETS.items()}
        print(f"{removed} library picks removed by the developer's FAIL marks ({REVIEW.name})")
    for path, passages in rewrites.items():
        Passage.write_jsonl(passages, path)
        print(f"snapshot {path.relative_to(ROOT)} rewritten ({len(passages)} passages)")
    for name, cases in cases_by_set.items():
        out = ROOT / name.replace(".json", ".library.json")
        out.write_text(json.dumps(cases, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"{name} → {out.name}")
    print(
        f"{counts['cards']} cards, {counts['added']} library pages added ({counts['unsure']} unsure, "
        f"{counts['found_by_reading']} found by reading); every pick a candidate and every quotation in its passage"
    )

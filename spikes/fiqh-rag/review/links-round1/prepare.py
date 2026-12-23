"""Round 1 (plan step 6): blind reader batches from links/round1_candidates.jsonl.

One item per distinct (passage, span, target); the stratum is kept in items.json for scoring but never shown to a
reader. Seeded shuffle, batches of BATCH items. Output: items.json (all, with strata) and batch_NN.json (blind)."""

import json
import random
from pathlib import Path

HERE = Path(__file__).parent
SOURCE = HERE.parent.parent / "links" / "round1_candidates.jsonl"
BATCH = 70


def target_key(piece: dict) -> str:
    return piece.get("verse_key") or f"{piece.get('collection')}#{piece.get('hadith_number')}"


def main() -> None:
    items: dict[tuple, dict] = {}
    for line in SOURCE.read_text(encoding="utf-8").splitlines():
        row = json.loads(line)
        key = (row["passage_id"], row["start"], row["end"], tuple(target_key(p) for p in row["pieces"]))
        item = items.setdefault(key, {**{k: row[k] for k in ("kind", "passage_id", "book", "start", "end", "linked_text",
                                                                    "context_before", "context_after", "pieces")}, "strata": []})
        item["strata"].append(row["stratum"])
    ordered = sorted(items.values(), key=lambda i: (i["passage_id"], i["start"]))
    random.Random(20261208).shuffle(ordered)
    for number, item in enumerate(ordered, 1):
        item["id"] = f"r1-{number:04d}"
    (HERE / "items.json").write_text(json.dumps(ordered, ensure_ascii=False, indent=1), encoding="utf-8")
    for b in range(0, len(ordered), BATCH):
        blind = [{"id": i["id"], "kind": i["kind"], "before": i["context_before"], "linked": i["linked_text"],
                  "after": i["context_after"],
                  "targets": [{"ref": target_key(p), "text": p["target_text"]} for p in i["pieces"]]}
                 for i in ordered[b:b + BATCH]]
        (HERE / f"batch_{b // BATCH + 1:02d}.json").write_text(json.dumps(blind, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"items {len(ordered)} from {sum(len(i['strata']) for i in ordered)} rows; batches {-(-len(ordered) // BATCH)}")


if __name__ == "__main__":
    main()

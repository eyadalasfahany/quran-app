"""Round 2 scoring (plan step 8), same rules as round 1. Reads items.json and reader_A/, reader_B/ answers.

Code checks every reader's `evidence` is a verbatim slice of the item's book text (before + linked + after); an answer
whose evidence is not found counts as unverified (reported, not dropped). An item is a true link only when BOTH readers
say QUOTE with verified evidence; any NOT counts against; UNSURE or a disagreement is reported separately and counted as
not a true link (a link must be certain). Precision per stratum with a Wilson 95% interval. Prints counts only."""

import json
import math
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).parent
READERS = ("reader_A", "reader_B")


def wilson(ok: int, n: int, z: float = 1.96) -> tuple[float, float]:
    if n == 0:
        return (0.0, 0.0)
    p = ok / n
    centre = (p + z * z / (2 * n)) / (1 + z * z / n)
    half = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / (1 + z * z / n)
    return (centre - half, centre + half)


def answers(reader: str) -> dict[str, dict]:
    out: dict[str, dict] = {}
    for path in sorted((HERE / reader).glob("batch_*.json")):
        for answer in json.loads(path.read_text(encoding="utf-8")):
            out[answer["id"]] = answer
    return out


def main() -> None:
    items = json.loads((HERE / "items.json").read_text(encoding="utf-8"))
    by_reader = {r: answers(r) for r in READERS if (HERE / r).is_dir()}
    unverified = missing = 0
    outcome: dict[str, str] = {}
    for item in items:
        text = item["context_before"] + item["linked_text"] + item["context_after"]
        verdicts = []
        for reader, given in by_reader.items():
            answer = given.get(item["id"])
            if answer is None:
                missing += 1
                verdicts.append("MISSING")
                continue
            if answer.get("evidence", "") not in text or not answer.get("evidence"):
                unverified += 1
                verdicts.append("UNVERIFIED")
                continue
            verdicts.append(answer["verdict"])
        if all(v == "QUOTE" for v in verdicts):
            outcome[item["id"]] = "quote"
        elif all(v == "NOT" for v in verdicts):
            outcome[item["id"]] = "not"
        elif "QUOTE" in verdicts and "NOT" in verdicts:
            outcome[item["id"]] = "disagree"
        else:
            outcome[item["id"]] = "unsure"
    table: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    for item in items:
        for stratum in item["strata"]:
            table[stratum][outcome[item["id"]]] += 1
    summary = {}
    print(f"readers {list(by_reader)}  items {len(items)}  missing {missing}  unverified evidence {unverified}")
    print(f"{'stratum':16} {'n':>4} {'quote':>6} {'not':>5} {'disag':>6} {'unsure':>7} {'prec':>6}  wilson95")
    for stratum in sorted(table):
        row = table[stratum]
        n = sum(row.values())
        low, high = wilson(row["quote"], n)
        summary[stratum] = {**row, "n": n, "precision": row["quote"] / n if n else 0, "wilson_low": low, "wilson_high": high}
        print(f"{stratum:16} {n:4} {row['quote']:6} {row['not']:5} {row['disagree']:6} {row['unsure']:7} "
              f"{row['quote'] / n:6.1%}  [{low:.1%}, {high:.1%}]")
    (HERE / "scores.json").write_text(json.dumps({"outcome": outcome, "strata": summary}, ensure_ascii=False, indent=1),
                                      encoding="utf-8")


if __name__ == "__main__":
    main()

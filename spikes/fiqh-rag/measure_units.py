"""Measure sentence-unit lengths in a built passages file, to set the context cap (`CONTEXT_MAX_CHARS`).

The cap (plan step 5 of the neighbouring-passage context, build log 5 Dec 2026) is one rule for every source: a context
sentence longer than the cap is not added. Its value comes from the distribution of unit lengths across all books, not
from any question. Units are the shared `core/sentences.py` units (the reader's sentences), with the model's breaks.
A passage cut mid-sentence is skipped (its last unit is not a whole sentence). A unit with no letter (e.g. a row of dots
used as a separator line in the print) is not a sentence and is counted apart. Local only: no model, no API request.

Usage: uv run python measure_units.py [--file data/library/passages.jsonl]"""

import argparse
import math
from collections import defaultdict
from pathlib import Path

from core.passage import Passage
from core.sentences import sentence_units

PERCENTILES = (50, 90, 95, 99)
OVER = (500, 1000, 1500, 2000)


def percentile(values: list[int], q: int) -> int:
    """Nearest-rank percentile of a sorted list."""
    if not values:
        return 0
    k = max(0, min(len(values) - 1, math.ceil(q / 100 * len(values)) - 1))
    return values[k]


def unit_lengths(passages: list[Passage]) -> dict[str, dict[str, list[int]]]:
    """Per book key (the id before the first «-»): lengths of all, strong and weak units that contain a letter, and
    under "letterless" the lengths of the units that contain none."""
    out: dict[str, dict[str, list[int]]] = defaultdict(lambda: {"all": [], "strong": [], "weak": [], "letterless": []})
    for p in passages:
        if p.cut_mid_sentence:
            continue
        book = p.id.split("-", 1)[0]
        for s, e, weak in sentence_units(p.text, p.colon_ends, p.statement_mark, p.breaks):
            unit = p.text[s:e].strip()
            n = len(unit)
            if not any(ch.isalpha() for ch in unit):
                out[book]["letterless"].append(n)
                continue
            out[book]["all"].append(n)
            out[book]["weak" if weak else "strong"].append(n)
    return out


def row(name: str, values: list[int]) -> str:
    v = sorted(values)
    pct = "  ".join(f"p{q}={percentile(v, q):>5,}" for q in PERCENTILES)
    over = "  ".join(f">{t}={sum(x > t for x in v) / len(v):6.2%}" for t in OVER) if v else ""
    return f"{name:<14} {len(v):>8,} units  {pct}  max={v[-1] if v else 0:>6,}  {over}"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--file", type=Path, default=Path("data/library/passages.jsonl"))
    args = parser.parse_args()
    books = unit_lengths(Passage.read_jsonl(args.file))
    total: dict[str, list[int]] = {"all": [], "strong": [], "weak": []}
    for book in sorted(books):
        print(row(book, books[book]["all"]))
        for kind in total:
            total[kind] += books[book][kind]
    print()
    for kind, values in total.items():
        print(row(f"ALL {kind}", values))
    per_book_p99 = sorted(percentile(sorted(b["all"]), 99) for b in books.values())
    letterless = sum(len(b["letterless"]) for b in books.values())
    print(f"units with no letter (not counted above): {letterless:,}")
    print(
        f"\nbooks: {len(books)}; per-book p99 of all units: median {percentile(per_book_p99, 50):,}, "
        f"max {per_book_p99[-1] if per_book_p99 else 0:,}"
    )


if __name__ == "__main__":
    main()

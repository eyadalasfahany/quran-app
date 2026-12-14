"""Builds only the Shamela rows of the library (plan docs/plans/fiqh-shamela-library.md, step 4): the same books, order
and code as the tail of build_library.py, written to data/library/shamela_passages.jsonl, so they can be embedded and
appended to the live collection without rebuilding the rows above them. No API. The sentence-break model runs on any
long unpunctuated stretch not in .cache/breaks.sqlite (fiqh-breaks.yml computes them in GitHub Actions).

    uv run python build_shamela.py            # every book
    uv run python build_shamela.py --limit 5  # the first 5 books (a check)
"""

import argparse
from collections import Counter

from build_library import read_shamela, shamela_order
from core.chunker import Chunker
from core.config import ROOT
from core.passage import Passage

OUT = ROOT / "data" / "library" / "shamela_passages.jsonl"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int)
    args = parser.parse_args()
    books = shamela_order()[: args.limit]
    chunker, passages, uncited = Chunker(), [], []
    print(f"{'book':14} {'madhhab':8} {'passages':>8} {'median chars':>12} {'weak units':>10} {'mark':>6}")
    for book in books:
        passages += read_shamela(book, chunker, uncited)
    Passage.write_jsonl(passages, OUT)
    Passage.write_jsonl(uncited, OUT.with_name("shamela_uncited.jsonl"))
    print(f"\n{len(books)} books, {len(passages):,} passages {dict(Counter(p.source_type for p in passages))} → {OUT}")
    print(f"Shamela page numbering: {sum(p.page_numbering == 'shamela' for p in passages):,} passages")
    print(f"left out, no valid page citation: {len(uncited)}; cut at a space: {len(chunker.hard_cuts)}")


if __name__ == "__main__":
    main()

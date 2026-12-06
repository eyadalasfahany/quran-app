"""Step 1: build data/passages.jsonl from the four books and IslamHouse Arabic fatwas, through the shared Chunker."""

import statistics
from collections import Counter

from core.book import BOOKS
from core.chunker import Chunker
from core.config import PASSAGES_FILE, ROOT
from core.islamhouse_loader import IslamHouseLoader
from core.openiti_loader import OpenITILoader
from core.passage import Passage

if __name__ == "__main__":
    chunker, fatwas = Chunker(), IslamHouseLoader()
    passages = [p for book in BOOKS for p in OpenITILoader(book).passages(chunker)] + fatwas.passages(chunker)
    Passage.write_jsonl(passages, PASSAGES_FILE)

    for (source, book, chapter), n in Counter((p.source, p.book, p.chapter) for p in passages).items():
        print(f"{n:5}  {source} › {book or '-'} › {chapter}")
    print(f"{len(passages):5}  total → {PASSAGES_FILE.relative_to(ROOT)}")
    for key in [b.key for b in BOOKS] + ["ih-"]:
        sizes = [len(p.text) for p in passages if p.id.startswith(key)]
        print(
            f"  {key:10} chars per passage: median {statistics.median(sizes):5.0f}, min {min(sizes)}, max {max(sizes)}"
        )
        print(
            f"  {key:10} measured statement mark: {next((p.statement_mark for p in passages if p.id.startswith(key)), '')!r}"
        )
    print(f"skipped {len(fatwas.audio_only)} audio-only fatwas (no text)")
    print(f"cut at a space (no sentence end within two pages): {len(chunker.hard_cuts)} {chunker.hard_cuts[:5]}")

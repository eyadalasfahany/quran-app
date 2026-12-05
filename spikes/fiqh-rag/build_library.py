"""Library expansion, stage 2 (no API): read and chunk every library book (core/library_books.py: batches 1 and 2) and the IslamHouse Arabic fatwas
with the same pipeline as the spike, write data/library/passages.jsonl, and report real passage counts and what
embedding them would cost. The fatwas come after the books, so adding them left every book passage's row unchanged
(4 Dec 2026). The spike's own passages and index (data/passages.jsonl, qdrant/) are not touched."""

import statistics
from collections import Counter

from core.chunker import Chunker
from core.config import EMBED_BATCH, REQUESTS_PER_MINUTE, ROOT
from core.islamhouse_loader import IslamHouseLoader
from core.library_books import LIBRARY
from core.openiti_loader import OpenITILoader
from core.passage import Passage
from core.sentences import sentence_units

OUT = ROOT / "data" / "library" / "passages.jsonl"


def cited(p: Passage) -> bool:
    """A passage can be cited: a real volume and page, and its range does not run backwards."""
    return p.volume > 0 and p.page_start > 0 and (p.volume, p.page_start) <= (p.volume_end, p.page_end)


if __name__ == "__main__":
    chunker, passages, uncited = Chunker(), [], []
    print(f"{'book':14} {'madhhab':8} {'passages':>8} {'median chars':>12} {'weak units':>10} {'mark':>6}")
    for book in LIBRARY:
        ps = OpenITILoader(book).passages(chunker)
        bad = [p for p in ps if not cited(p)]
        if bad:  # the source's own page markers are wrong here (e.g. «2170» between 169 and 171): never shown uncited
            uncited.extend(bad)
            ps = [p for p in ps if cited(p)]
        if not ps:  # every passage left out for want of a citable page: reported, not a crash
            print(f"{book.key:14} {book.madhhab:8} {0:8,}   (no passage with a citable page)")
            continue
        units = [u for p in ps for u in sentence_units(p.text, p.colon_ends, p.statement_mark, p.breaks)]
        weak = sum(w for *_, w in units) / max(1, len(units))
        print(
            f"{book.key:14} {book.madhhab:8} {len(ps):8,} {statistics.median(len(p.text) for p in ps):12,.0f} {weak:10.1%} "
            f"{next((p.statement_mark for p in ps), '')!r:>6}"
        )
        passages += ps
    fatwas = IslamHouseLoader()  # cited by their URL, not a page: no page check
    passages += fatwas.passages(chunker)
    print(
        f"{'fatwas':14} {'none':8} {sum(p.source_type == 'fatwa' for p in passages):8,}   ({len(fatwas.audio_only)} audio-only skipped)"
    )
    OUT.parent.mkdir(parents=True, exist_ok=True)
    Passage.write_jsonl(passages, OUT)
    Passage.write_jsonl(uncited, OUT.with_name("uncited.jsonl"))  # kept, so the coverage test still sees them
    per = Counter(p.madhhab for p in passages)
    requests = -(-len(passages) // EMBED_BATCH)
    print(f"\ntotal {len(passages):,} passages {dict(per)} → {OUT.relative_to(ROOT)}")
    print(
        f"embedding later: about {requests:,} requests, {requests / REQUESTS_PER_MINUTE / 60:.1f} h at {REQUESTS_PER_MINUTE}/min"
    )
    print(f"cut at a space (no sentence end within two pages): {len(chunker.hard_cuts)}")
    print(f"left out, no valid page citation (wrong page markers in the source): {len(uncited)}")
    for p in uncited:
        print(f"  {p.id}  {p.chapter}  pages {p.volume}/{p.page_start} to {p.volume_end}/{p.page_end}")

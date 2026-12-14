"""Library expansion, stage 2 (no API): read and chunk every library book (core/library_books.py: LIBRARY, the madhhab books),
the IslamHouse Arabic fatwas and the fatwa books of FATWA_BOOKS (Ibn Baz and Ibn Uthaymeen, 5 Dec 2026) with the same
pipeline as the spike, write data/library/passages.jsonl, and report real passage counts and what embedding them would
cost. The fatwas come after the books, and the fatwa books after the IslamHouse fatwas, so adding them left every
existing passage's row unchanged (4 Dec 2026). The spike's own passages and index (data/passages.jsonl, qdrant/) are not
touched. Batch 4 (5 Dec 2026) and any later batch are appended after the fatwa books (build_order() in
core/library_books.py), so they add rows at the end and move no existing row. The Shamela books (docs/plans/fiqh-shamela-library.md, 9 Dec
2026) come last of all, in core/shamela_books.py's order; build_shamela.py writes only those rows, with the same code."""

import statistics
from collections import Counter

from core.book import Book
from core.chunker import Chunker
from core.config import EMBED_BATCH, REQUESTS_PER_MINUTE, ROOT
from core.islamhouse_loader import IslamHouseLoader
from core.library_books import build_order
from core.openiti_loader import OpenITILoader
from core.passage import Passage
from core.sentences import sentence_units
from core.shamela_book import ShamelaBook
from core.shamela_books import shamela_books
from core.shamela_loader import ShamelaLoader
from core.shamela_refused import ShamelaRefused

OUT = ROOT / "data" / "library" / "passages.jsonl"
SHAMELA_DATA = ROOT / "data" / "shamela"


def cited(p: Passage) -> bool:
    """A passage can be cited: a real volume and page, and its range does not run backwards."""
    return p.volume > 0 and p.page_start > 0 and (p.volume, p.page_start) <= (p.volume_end, p.page_end)


def read_book(book: Book, chunker: Chunker, uncited: list[Passage]) -> list[Passage]:
    """One OpenITI book's citable passages; the uncited ones are added to uncited (kept, never shown)."""
    return keep_cited(book.key, book.madhhab, book.source_type, OpenITILoader(book).passages(chunker), uncited)


def read_shamela(book: ShamelaBook, chunker: Chunker, uncited: list[Passage]) -> list[Passage]:
    """One Shamela book's citable passages, like read_book; a book the loader refuses is reported and skipped."""
    try:
        ps = ShamelaLoader.of(book).passages(chunker)
    except ShamelaRefused as refused:
        print(f"sh{book.shamela_id:<12} refused: {refused}")
        return []
    return keep_cited(f"sh{book.shamela_id}", book.madhhab, book.source_type, ps, uncited)


def shamela_order() -> list[ShamelaBook]:
    """The Shamela books, after every earlier batch: prints already in the library are left out."""
    before, after = build_order()
    return shamela_books(SHAMELA_DATA, before + after)


def keep_cited(key: str, madhhab: str, source_type: str, ps: list[Passage], uncited: list[Passage]) -> list[Passage]:
    bad = [p for p in ps if not cited(p)]
    if bad:  # the source's own page markers are wrong here (e.g. «2170» between 169 and 171): never shown uncited
        uncited.extend(bad)
        ps = [p for p in ps if cited(p)]
    if not ps:  # every passage left out for want of a citable page: reported, not a crash
        print(f"{key:14} {madhhab:8} {0:8,}   (no passage with a citable page)")
        return []
    units = [u for p in ps for u in sentence_units(p.text, p.colon_ends, p.statement_mark, p.breaks)]
    weak = sum(w for *_, w in units) / max(1, len(units))
    column = "fatwa" if source_type == "fatwa" else madhhab
    print(
        f"{key:14} {column:8} {len(ps):8,} {statistics.median(len(p.text) for p in ps):12,.0f} {weak:10.1%} "
        f"{next((p.statement_mark for p in ps), '')!r:>6}"
    )
    return ps


if __name__ == "__main__":
    chunker, passages, uncited = Chunker(), [], []
    print(f"{'book':14} {'madhhab':8} {'passages':>8} {'median chars':>12} {'weak units':>10} {'mark':>6}")
    before_fatwas, after_fatwas = (
        build_order()
    )  # every row above the fatwas keeps its number (see core/library_books.py)
    for book in before_fatwas:
        passages += read_book(book, chunker, uncited)
    fatwas = IslamHouseLoader()  # cited by their URL, not a page: no page check
    passages += fatwas.passages(chunker)
    print(
        f"{'fatwas':14} {'none':8} {sum(p.source_type == 'fatwa' for p in passages):8,}   ({len(fatwas.audio_only)} audio-only skipped)"
    )
    for book in after_fatwas:  # the fatwa books, then batch 4 and later: appended, so every row above keeps its place
        passages += read_book(book, chunker, uncited)
    for book in shamela_order():  # last of all, so every row above keeps its place
        passages += read_shamela(book, chunker, uncited)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    Passage.write_jsonl(passages, OUT)
    Passage.write_jsonl(uncited, OUT.with_name("uncited.jsonl"))  # kept, so the coverage test still sees them
    per = Counter(p.madhhab for p in passages)
    per_type = Counter(p.source_type for p in passages)
    requests = -(-len(passages) // EMBED_BATCH)
    print(f"\ntotal {len(passages):,} passages {dict(per)} by source {dict(per_type)} → {OUT.relative_to(ROOT)}")
    print(
        f"embedding later: about {requests:,} requests, {requests / REQUESTS_PER_MINUTE / 60:.1f} h at {REQUESTS_PER_MINUTE}/min"
    )
    print(f"cut at a space (no sentence end within two pages): {len(chunker.hard_cuts)}")
    print(f"left out, no valid page citation (wrong page markers in the source): {len(uncited)}")
    for p in uncited:
        print(f"  {p.id}  {p.chapter}  pages {p.volume}/{p.page_start} to {p.volume_end}/{p.page_end}")

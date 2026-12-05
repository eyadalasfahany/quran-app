"""What every source adapter produces: one unit of clean text (a book's كتاب, one fatwa, later a transcript) with
its labels and anchors. The shared Chunker turns any Section into passages, so a new source only needs an adapter."""

from dataclasses import dataclass, field

DEFAULT_PAGE_CHARS = 2000  # "one page" for sources without printed pages (fatwas)


@dataclass
class Section:
    key: str  # id prefix: the book key, or "ih-<fatwa id>"
    source_type: str
    madhhab: str
    source: str
    book: str
    author: str
    chapter: str
    text: str  # clean text: markup removed, words untouched
    raw_file: str
    url: str
    title: str = ""  # used when there are no headings (a fatwa's title)
    raw_start: int | None = None  # the raw span the text was cleaned from (books)
    raw_end: int | None = None
    pages: list[tuple[int, int, int]] = field(default_factory=list)  # (anchor, volume, page): text before it is on it
    headings: list[tuple[int, str]] = field(default_factory=list)  # (anchor, title): text from here is under it
    page_chars: int = DEFAULT_PAGE_CHARS  # this source's typical page length: the passage minimum
    colon_ends: bool = False  # this source uses «:» as its full stop (core/sentences.py)
    statement_mark: str = ""  # this source starts a statement with this mark at a line start (core/sentences.py)
    breaks: list[int] | None = None  # model sentence breaks inside long unpunctuated stretches (core/segmenter.py);
    # None = not segmented

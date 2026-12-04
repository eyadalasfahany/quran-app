"""Adapter for OpenITI books: the chosen كتابs of a pinned book, each as one Section with page and heading anchors.
Only this file knows OpenITI's format; cutting into passages is the shared Chunker's job."""

import re
import statistics

from core.book import Book
from core.chunker import Chunker
from core.download import download
from core.markup import PAGE, clean_openiti
from core.passage import Passage
from core.section import Section

HEADING = re.compile(r"^### \|+ ?(.*)$", re.MULTILINE)
HEADER_END = "#META#Header#End#"
NOISE = re.compile(r"[\[\]{}()*\-:،.\s]+")


def _clean(heading: str) -> str:
    return NOISE.sub(" ", heading).strip()


class OpenITILoader:
    def __init__(self, book: Book):
        self.book = book
        self.file = download(book.url, f"{book.key}.txt")
        self.raw = self.file.read_text(encoding="utf-8")

    def _chapters(self):
        """(name, raw start, raw end) for each chosen كتاب, from its heading to the next chosen one or the stop.
        A book with no chosen chapters is read whole: one span per top-level heading (### |), up to the next."""
        if not self.book.chapters:
            yield from self._whole()
            return
        current = None
        for h in HEADING.finditer(self.raw):
            name = _clean(h[1])
            if current and (name in self.book.chapters or name == self.book.stop):
                yield current[0], current[1], h.start()
                current = None
            if name == self.book.stop:
                return
            if name in self.book.chapters:
                current = (name, h.start())
        if current:
            yield current[0], current[1], len(self.raw)

    def _whole(self):
        """A whole book in كتاب-sized sections, like the chosen chapters: each top-level «كتاب …» heading starts one,
        and the فصول and أبواب under it stay inside it as heading anchors. (Cutting at every top-level heading gave
        one section per فصل, so passages far shorter than the one-page minimum.) Text before the first كتاب is
        «مقدمة»; a book with no كتاب headings is one section."""
        body = self.raw.find(HEADER_END)  # the book text starts after OpenITI's metadata header
        body = body + len(HEADER_END) if body != -1 else 0
        starts = [(body, "مقدمة")] + [
            (h.start(), _clean(h[1]))
            for h in HEADING.finditer(self.raw)
            if h[0].startswith("### | ") and _clean(h[1]).startswith("كتاب")
        ]
        if len(starts) == 1:
            starts = [(body, self.book.title)]
        for (start, name), nxt in zip(starts, [*starts[1:], None]):
            end = nxt[0] if nxt else len(self.raw)
            if PAGE.search(self.raw, start, end):  # skip a preface with no page in it
                yield name, start, end

    def sections(self) -> list[Section]:
        out = []
        for chapter, start, end in self._chapters():
            text, pages, headings = clean_openiti(self.raw[start:end])
            nxt = PAGE.search(self.raw, end)  # the marker that closes the chapter's last page
            if nxt and (not pages or pages[-1][0] < len(text)):
                pages.append((len(text) + 1, int(nxt[1]), int(nxt[2])))
            b = self.book
            out.append(
                Section(
                    key=b.key, source_type="book", madhhab=b.madhhab, source="OpenITI", book=b.title,
                    author=b.author, chapter=chapter, text=text, raw_file=self.file.name, url=b.url,
                    raw_start=start, raw_end=end, pages=pages, headings=headings, colon_ends=b.colon_ends,
                )
            )  # fmt: skip
        lengths = [b - a for s in out for (a, *_), (b, *_) in zip(s.pages, s.pages[1:]) if b > a]
        for s in out:  # "one page" = this book's median page length
            s.page_chars = int(statistics.median(lengths))
        return out

    def passages(self, chunker: Chunker) -> list[Passage]:
        return [p for s in self.sections() for p in chunker.passages(s)]

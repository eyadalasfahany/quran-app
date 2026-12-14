"""Adapter for Shamela books (the Shamela4 export: one folder per book under data/shamela/): the book's clean text with
page and heading anchors, cut into كتاب-sized Sections like the OpenITI adapter. Only this file knows the Shamela
format; cutting into passages is the shared Chunker's job. Footnotes are not part of the text.

Anchor convention (core/section.py, core/chunker.py): a page's anchor is where the next page's text starts, so the
joining "\\n" belongs to the page before it, and the last page's anchor is the text's end.
"""

import bisect
import hashlib
import json
import re
import statistics
from dataclasses import replace
from pathlib import Path

from core.chunker import Chunker
from core.config import ROOT
from core.markup import shamela_text
from core.section import DEFAULT_PAGE_CHARS, Section
from core.shamela_book import ShamelaBook
from core.shamela_refused import ShamelaRefused

MANIFEST, PAGES, TOC, META = "manifest.json", "pages.jsonl", "toc.jsonl", "book_metadata.json"
SOURCE = "Shamela"
URL = "https://shamela.ws/book/{}"  # the book's page on Shamela (sections); each passage links to its own page
PAGE_URL = "https://shamela.ws/book/{}/{}"  # Shamela's page id (`shamela_page_id`), the number in Shamela's own links
SHAMELA_NUMBERING = "shamela"  # Passage.page_numbering for a book cited by Shamela's own page numbers


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def _read_jsonl(path: Path) -> list[dict]:
    with path.open(encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]


def _volume(part, numbered: bool) -> int:
    """The volume: the part as a positive integer. In a book with numbered volumes, a page with any other part (an
    editor's «المقدمة», «3/ 1») is 0, so its passages are not cited (build_library.cited); a book with no numbered
    volume at all is one volume, 1."""
    p = str(part or "").strip()
    if p.isdecimal() and int(p) > 0:
        return int(p)
    return 0 if numbered else 1


def _relative(path: Path) -> str:
    try:
        return str(path.resolve().relative_to(ROOT))
    except ValueError:
        return str(path)


class ShamelaLoader:
    def __init__(self, book_dir: Path, madhhab: str, source_type: str, author: str = "", shamela_pages: bool = False):
        """author: the name to cite ("" = Shamela's own). shamela_pages: the pages are Shamela's numbering, not a print's."""
        self.book_dir, self.madhhab, self.source_type = book_dir, madhhab, source_type
        self.author_name, self.shamela_pages = author, shamela_pages
        self.manifest = json.loads((book_dir / MANIFEST).read_text(encoding="utf-8"))
        listed = {f["path"]: f["sha256"] for f in self.manifest["files"]}
        for name in (PAGES, TOC, META):  # every file is checked before any of it is read
            if name not in listed:
                raise ShamelaRefused("missing file", f"{name} not in manifest")
            if not (book_dir / name).is_file():
                raise ShamelaRefused("missing file", name)
            if _sha256(book_dir / name) != listed[name]:
                raise ShamelaRefused("sha mismatch", name)
        self.meta = json.loads((book_dir / META).read_text(encoding="utf-8"))
        if self.meta.get("is_hidden"):
            raise ShamelaRefused("hidden", str(self.manifest["shamela_id"]))
        self.rows = sorted(_read_jsonl(book_dir / PAGES), key=lambda r: r["sequence_num"])
        if not self.rows:
            raise ShamelaRefused("no pages", str(self.manifest["shamela_id"]))
        self.toc = _read_jsonl(book_dir / TOC)
        self.raw_file = _relative(book_dir / PAGES)
        self.unplaced_titles = 0  # toc titles with no title span on their page: anchored at the page start
        self.text, self.page_spans, self.headings, self.cuts = self._build()

    def _build(self):
        """text: every page's clean text joined by one «\\n». page_spans: (start, end, volume, page) per page, end
        exclusive. headings: (anchor, title) for every toc entry. cuts: the top-level كتاب ones, as headings."""
        texts, spans, number, start = [], [], 0, 0
        numbered = any(_volume(row["part"], True) for row in self.rows)
        for row in self.rows:
            clean = shamela_text(row["body"])
            if row["page_num"] is not None:
                number = row["page_num"]  # no printed number: the previous page's (0 before the first)
            spans.append((start, start + len(clean), _volume(row["part"], numbered), number))
            texts.append(clean)
            start += len(clean) + 1
        index = {row["page_id"]: i for i, row in enumerate(self.rows)}
        headings, cuts = [], []
        for entry in self.toc:
            i = index.get(entry["page_id"])
            if i is None:  # a title on a page this book does not have
                continue
            title = entry["title_text"].strip()
            anchor = self._title_anchor(i, spans, entry["shamela_title_id"])
            headings.append((anchor, title))
            if entry["parent_id"] is None and title.startswith("كتاب"):
                cuts.append((anchor, title))
        return "\n".join(texts), spans, sorted(headings, key=lambda h: h[0]), sorted(cuts, key=lambda h: h[0])

    def _title_anchor(self, i: int, spans, title_id: int) -> int:
        """Where a title starts: its own span (id toc-<shamela_title_id>) on the page, else the page's start."""
        body = self.rows[i]["body"]
        found = re.search(rf"<span[^<>]*\sid=[\"']?toc-{title_id}[\"'\s>]", body)
        if found is None:
            self.unplaced_titles += 1
            return spans[i][0]
        return spans[i][0] + len(shamela_text(body[: found.start()]))

    def sections(self) -> list[Section]:
        if not self.cuts:  # a book with no كتاب headings is one section, like OpenITI's whole-book case
            bounds = [(0, len(self.text), self.meta["title_ar"])]
        else:
            edges = [(0, "مقدمة"), *self.cuts]  # the text before the first كتاب is «مقدمة»
            ends = [a for a, _ in self.cuts] + [len(self.text)]
            bounds = [(a, e, name) for (a, name), e in zip(edges, ends)]
        out = []
        for start, end, chapter in bounds:
            chunk = self.text[start:end]  # the joining newlines and spaces at a cut are not text of either side
            a = start + len(chunk) - len(chunk.lstrip())
            e = end - (len(chunk) - len(chunk.rstrip()))
            if a < e:  # zero-length sections (e.g. an empty «مقدمة») are skipped
                out.append(self._section(a, e, chapter))
        lengths = [b - a for s in out for (a, *_), (b, *_) in zip(s.pages, s.pages[1:]) if b > a]
        for s in out:  # "one page" = this book's median page length, as in the OpenITI adapter
            s.page_chars = int(statistics.median(lengths)) if lengths else DEFAULT_PAGE_CHARS
        return out

    def _section(self, a: int, e: int, chapter: str) -> Section:
        last = len(self.page_spans) - 1
        pages = []
        for i, (start, _, volume, number) in enumerate(self.page_spans):
            anchor = self.page_spans[i + 1][0] if i < last else len(self.text)
            if anchor > a and start < e:  # a page that has text in this section, anchored inside it
                pages.append((min(anchor, e) - a, volume, number))
        headings = [(h - a, title) for h, title in self.headings if a <= h < e]
        return Section(
            key=f"sh{self.manifest['shamela_id']}", source_type=self.source_type, madhhab=self.madhhab,
            source=SOURCE, book=self.manifest["title_ar"],
            author=self.author_name or self.meta.get("main_author_name_ar", ""),
            chapter=chapter, text=self.text[a:e], raw_file=self.raw_file,
            url=URL.format(self.manifest["shamela_id"]), raw_start=a, raw_end=e, pages=pages, headings=headings,
        )  # fmt: skip

    @classmethod
    def of(cls, book: ShamelaBook) -> "ShamelaLoader":
        return cls(book.folder, book.madhhab, book.source_type, book.author, book.shamela_pages)

    def passages(self, chunker: Chunker):
        """The shared Chunker's passages, each linked to the Shamela page its text starts on, and marked when the book
        is cited by Shamela's own page numbers."""
        starts = [start for start, *_ in self.page_spans]
        numbering = SHAMELA_NUMBERING if self.shamela_pages else ""
        out = []
        for p in chunker.source_passages(self.sections()):
            page = bisect.bisect_right(starts, p.raw_start + p.offset) - 1
            url = PAGE_URL.format(self.manifest["shamela_id"], self.rows[page]["shamela_page_id"])
            out.append(replace(p, url=url, page_numbering=numbering))
        return out

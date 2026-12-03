"""Builds clean text from any source, paragraph by paragraph, and records exactly where pages end and headings
start in that text. Format readers (OpenITI, HTML, later PDF) only translate their markup into these calls; the
offset bookkeeping, the hard part, lives here once.

Cleaning rules, the same for every source: runs of spaces become one space, paragraphs are trimmed, empty
paragraphs are dropped, paragraphs are joined with a line break. Letters and tashkeel are never touched.
"""

import re

SPACES = re.compile(r"[ \t ]+")  #  : non-breaking space, written as an escape so it survives edits
PAGE_MARK, HEAD_MARK = "", ""  # private-use placeholders, never in source text
MARKS = (PAGE_MARK, HEAD_MARK)


class TextBuilder:
    def __init__(self):
        self.paragraphs: list[str] = [""]
        self.pages: list[tuple[int, int]] = []  # (volume, page) in order, one per PAGE_MARK
        self.titles: list[str] = []  # one per HEAD_MARK

    def new_paragraph(self, text: str = "") -> None:
        self.paragraphs.append(text)

    def add(self, text: str, space: bool = True) -> None:
        """Continue the current paragraph; `space=False` joins directly (text split around a page marker)."""
        self.paragraphs[-1] += (" " if space else "") + text

    def end_of_page(self, volume: int, page: int) -> None:
        """The printed page (volume, page) ends here; the text after this belongs to the next page."""
        self.paragraphs[-1] += PAGE_MARK
        self.pages.append((volume, page))

    def heading(self, title: str) -> None:
        """A heading that is a label, not text: the text from here on is under it."""
        self.paragraphs[-1] += " " + HEAD_MARK
        self.titles.append(title)

    def build(self) -> tuple[str, list[tuple[int, int, int]], list[tuple[int, str]]]:
        """(text, pages, headings). pages: (anchor, volume, page), text before the anchor is on that page.
        headings: (anchor, title), text from the anchor on is under that heading."""
        kept: list[str] = []
        marks: list[tuple[str, int]] = []  # (mark, offset in the final text)
        waiting: list[str] = []  # marks at a paragraph's end or in an empty one: they anchor at the next text
        length = 0
        for p in self.paragraphs:
            cleaned = SPACES.sub(" ", _unmarked(p)).strip()
            if not cleaned:
                waiting += [c for c in p if c in MARKS]
                continue
            start = length + (1 if kept else 0)  # the "\n" between paragraphs
            marks += [(m, start) for m in waiting]
            waiting = []
            for i, c in enumerate(p):
                if c not in MARKS:
                    continue
                off = len(SPACES.sub(" ", _unmarked(p[:i])).lstrip())
                if off < len(cleaned) and cleaned[off] == " ":
                    off += 1
                if off >= len(cleaned):
                    waiting.append(c)
                else:
                    marks.append((c, start + off))
            kept.append(cleaned)
            length = start + len(cleaned)
        text = "\n".join(kept)
        marks += [(m, len(text)) for m in waiting]
        page_anchors = [off for m, off in marks if m == PAGE_MARK]
        head_anchors = [off for m, off in marks if m == HEAD_MARK]
        return (
            text,
            [(a, v, p) for a, (v, p) in zip(page_anchors, self.pages)],
            list(zip(head_anchors, self.titles)),
        )


def _unmarked(text: str) -> str:
    return text.replace(PAGE_MARK, "").replace(HEAD_MARK, "")

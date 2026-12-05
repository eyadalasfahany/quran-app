"""Measures one OpenITI copy and says whether it can be used for the library. Shared rule for every copy:
a quote must cite a printed page, and a copy needs enough full stops to be cut into sentences (developer rule for
batch selection, 5 Dec 2026). Batch 1's rejected فتح القدير copy had one full stop per about 200,000 characters.

Only the book text is measured: the OpenITI header (its #META# lines, which carry punctuation of their own) is left out,
as the loader leaves it out (core/openiti_loader.py: HEADER_END)."""

from core.markup import PAGE
from core.openiti_loader import HEADER_END, HEADING, _clean

MIN_PAGE_MARKERS = 10
MAX_CHARS_PER_FULL_STOP = 10_000  # fewer than one full stop per this many characters: almost no punctuation


def body_of(text: str) -> str:
    """The book text after the header, as the loader starts it (the whole text when there is no header end)."""
    end = text.find(HEADER_END)
    return text[end + len(HEADER_END) :] if end != -1 else text


def measure(text: str) -> dict:
    body = body_of(text)
    top = [h for h in HEADING.finditer(body) if h[0].startswith("### | ")]  # top-level headings only, as the loader
    return {
        "chars": len(body),
        "full_stops": body.count("."),
        "colons": body.count(":"),
        "page_markers": len(PAGE.findall(body)),
        "top_headings": len(top),
        "kitab_headings": sum(1 for h in top if _clean(h[1]).startswith("كتاب")),
    }


def usable(m: dict) -> str | None:
    """The reason a copy cannot be used, else None."""
    if m["page_markers"] < MIN_PAGE_MARKERS:
        return "no page markers"
    if m["full_stops"] * MAX_CHARS_PER_FULL_STOP < m["chars"]:
        return "almost no punctuation"
    return None

"""Measures one OpenITI copy and says whether it can be used for the library. Shared rule for every copy: a quote must
cite a printed page (a real volume and page number; OpenITI's «PageV00P000» marks an unnumbered page). Punctuation is measured and preferred when choosing between copies, but it is not a reason to
leave a book out: where a copy has no full stops, the sentence-break model (core/segmenter.py, AraSEG) finds the
sentence ends, without changing the text (developer, 5 Dec 2026: "shouldn't our free Ara model add the punctuation on
them?"; the model was measured on books with their punctuation hidden: build log, «Weak boundaries C»). Batch 1 left
out فتح القدير's unpunctuated copy only because that model did not exist yet.

Only the book text is measured: the OpenITI header (its #META# lines, which carry punctuation of their own) is left out,
as the loader leaves it out (core/openiti_loader.py: HEADER_END)."""

from core.markup import PAGE
from core.openiti_loader import HEADER_END, HEADING, _clean

MIN_PAGE_MARKERS = 10  # citable page markers a copy needs at least
MIN_CITABLE_SHARE = 0.5  # and at least this share of its page markers must be citable


def citable(volume: str, page: str) -> bool:
    """A page marker a quote can cite: a real volume and page (OpenITI writes «PageV00P000» for an unnumbered page;
    the build leaves passages on such pages out: build_library.py `cited`)."""
    return int(volume) > 0 and int(page) > 0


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
        "page_markers": len(markers := PAGE.findall(body)),
        "citable_pages": sum(citable(v, p) for v, p in markers),
        "top_headings": len(top),
        "kitab_headings": sum(1 for h in top if _clean(h[1]).startswith("كتاب")),
    }


def usable(m: dict) -> str | None:
    """The reason a copy cannot be used, else None."""
    if m["citable_pages"] < MIN_PAGE_MARKERS or m["citable_pages"] < MIN_CITABLE_SHARE * m["page_markers"]:
        return "no citable page markers"
    return None

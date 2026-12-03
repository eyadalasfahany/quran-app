"""Writes data/books/<book>.html: the indexed كتابs, readable in a browser (print to PDF from there)."""

from core.book import BOOKS
from core.book_renderer import BookRenderer
from core.config import ROOT
from core.openiti_loader import OpenITILoader

OUT = ROOT / "data" / "books"

if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    links = []
    for book in BOOKS:
        path = OUT / f"{book.key}.html"
        path.write_text(BookRenderer(OpenITILoader(book)).html(), encoding="utf-8")
        links.append(f'<li><a href="{path.name}">{book.title}</a> — {book.author} ({book.madhhab})</li>')
        print(f"{path.relative_to(ROOT)}  {path.stat().st_size / 1e6:.1f} MB")
    (OUT / "index.html").write_text(
        '<!doctype html><html dir="rtl" lang="ar"><meta charset="utf-8"><ul>' + "".join(links) + "</ul></html>",
        encoding="utf-8",
    )

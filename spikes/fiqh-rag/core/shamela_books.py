"""The Shamela books in the library (plan docs/plans/fiqh-shamela-library.md, developer 7 and 9 Dec 2026).

Source: Hugging Face `AuthenticIlm/Shamela4_Full_DB` at commit PINNED, the category folders in CATEGORIES under data/shamela/.
One rule in code, for every book:
- the category folder gives madhhab and source type (fatwas: madhhab "none", source type "fatwa");
- a book whose Shamela print is already in the library (an OpenITI copy of the same Shamela id) is left out;
- a book is cited by printed pages only when its card says so («[ترقيم الكتاب موافق …]»); every other book is cited by
  Shamela's own page numbers, labelled as such (developer, 9 Dec 2026: «cite Shamela page»);
- the author's name is the library's own for the same Shamela author id when the library has one of that author's
  prints, else Shamela's: Shamela writes «ابن باز», the library and PRIORITY_AUTHORS «عبد العزيز بن باز».
The developer's one exception by book: Ibn Uthaymeen's two commentaries on زاد المستقنع are searched in the fatwas
branch, so the Ibn Baz / Ibn Uthaymeen priority applies to them (9 Dec 2026).
Hidden books are refused by the loader (core/shamela_loader.py). Order: category order, then Shamela id, so a rebuild
gives every passage the same row.
"""

import json
import re
from collections import Counter
from pathlib import Path

from core.book import Book
from core.shamela_book import ShamelaBook

PINNED = "07554bee488a12955dd5231d08487ae7ce767d1e"
CATEGORIES = {  # folder → (madhhab, source_type), in build order
    "14__الفقه-الحنفي": ("hanafi", "book"),
    "15__الفقه-المالكي": ("maliki", "book"),
    "16__الفقه-الشافعي": ("shafii", "book"),
    "17__الفقه-الحنبلي": ("hanbali", "book"),
    "22__الفتاوى": ("none", "fatwa"),
}
# Shariah categories with no single madhhab (developer, 21 Dec 2026): searched in the fatwas branch, built after 22 so every
# earlier Shamela row keeps its number. Their names promise no school, so a book joins only if every Opus reader in
# SUNNI_LABELS labelled it Sunni (at least two readers); any other label, or no label, leaves it out (developer: «any book
# that is not sunni based, rule it out»).
BATCH2 = (
    "11__أصول-الفقه",
    "12__علوم-الفقه-والقواعد-الفقهية",
    "18__الفقه-العام",
    "19__مسائل-فقهية",
    "20__السياسة-الشرعية-والقضاء",
    "21__الفرائض-والوصايا",
)
CATEGORIES |= {category: ("none", "fatwa") for category in BATCH2}
SUNNI_LABELS = Path(__file__).resolve().parents[1] / "shamela_sunni_labels.json"  # shamela id → readers' labels
FATWA_BRANCH = frozenset({10649, 142264})  # الشرح الممتع, الشرح الصوتي لزاد المستقنع (developer, 9 Dec 2026)
PRINTED_NOTE = re.compile(r"\[\s*ترقيم الكتاب موافق")  # the card's page note: matches a printed (or original) edition
SHAMELA_PRINT = re.compile(r"Sham(?:ela|19Y|AY)?0*(\d+)")  # the Shamela id in an OpenITI version name


def _json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def printed_pages(card: str) -> bool:
    return PRINTED_NOTE.search(card or "") is not None


def sunni(labels: dict, sid: int) -> bool:
    readers = labels.get(str(sid), [])
    return len(readers) >= 2 and all(r["label"] == "sunni" for r in readers)

def library_prints(books: tuple[Book, ...]) -> dict[int, str]:
    """Shamela print id → the library book's author, for every library book copied from a Shamela print."""
    out = {}
    for book in books:
        for m in SHAMELA_PRINT.finditer(book.path):
            out[int(m[1])] = book.author
    return out


def _folders(data: Path) -> list[tuple[str, Path]]:
    return [
        (category, folder)
        for category in CATEGORIES
        for folder in sorted((p for p in (data / category).iterdir() if (p / "manifest.json").is_file()),
                             key=lambda p: int(_json(p / "manifest.json")["shamela_id"]))
    ]  # fmt: skip


def author_names(data: Path, prints: dict[int, str]) -> dict[int, str]:
    """Shamela author id → the library's name for that author (the most common one if the library has several)."""
    seen: dict[int, Counter] = {}
    for _, folder in _folders(data):
        sid = int(_json(folder / "manifest.json")["shamela_id"])
        if sid in prints:
            author_id = _json(folder / "book_metadata.json").get("main_author_id")
            seen.setdefault(author_id, Counter())[prints[sid]] += 1
    return {a: sorted(c.items(), key=lambda kv: (-kv[1], kv[0]))[0][0] for a, c in seen.items() if a is not None}


def shamela_books(data: Path, library: tuple[Book, ...], labels: dict | None = None) -> list[ShamelaBook]:
    if labels is None:
        labels = _json(SUNNI_LABELS) if SUNNI_LABELS.is_file() else {}
    prints = library_prints(library)
    names = author_names(data, prints)
    out = []
    for category, folder in _folders(data):
        sid = int(_json(folder / "manifest.json")["shamela_id"])
        if sid in prints or (category in BATCH2 and not sunni(labels, sid)):
            continue
        meta = _json(folder / "book_metadata.json")
        madhhab, source_type = ("none", "fatwa") if sid in FATWA_BRANCH else CATEGORIES[category]
        author = names.get(meta.get("main_author_id")) or meta.get("main_author_name_ar") or ""
        out.append(ShamelaBook(sid, folder, madhhab, source_type, author, not printed_pages(meta.get("betaka_text"))))
    return out

"""One Shamela book chosen for the library (core/shamela_books.py): where it is and how it is searched and cited."""

from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class ShamelaBook:
    shamela_id: int
    folder: Path  # data/shamela/<category>/<id>__<slug>
    madhhab: str  # hanafi | maliki | shafii | hanbali | none
    source_type: str  # "book" or "fatwa"
    author: str  # the library's name for this author when it has one, else Shamela's (core/shamela_books.py)
    shamela_pages: bool  # True: pages are Shamela's own numbering, not a printed edition's (cited as such)

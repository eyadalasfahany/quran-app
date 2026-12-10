"""The sources the asker chose in the source sheet (ADR 0114, decision 3).

Every source is selected by default, so the sheet sends what was unticked: the branches still searched, and the
books and fatwa authors left out. A book or mufti added to the library later is then searched without the app
knowing of it. The selection is the user's; a madhhab named in the question narrows one question on top of it
(decision 9), and «ابحث في كل المصادر» (`all_sections`) ignores both.
"""

from dataclasses import dataclass

from core.branches import BRANCHES

MAX_EXCLUDED = 500  # a sanity cap on a request, far above the library's books and muftis


@dataclass(frozen=True)
class SourceSelection:
    branches: tuple[str, ...] | None = None  # None: every branch; else those searched, in BRANCHES order
    excluded_books: frozenset[str] = frozenset()  # book titles left out (Passage.book)
    excluded_authors: frozenset[str] = frozenset()  # authors or muftis left out (Passage.author)

    @classmethod
    def parse(cls, body: object) -> "SourceSelection | None":
        """The selection from a request body's `sources`, or None when it is malformed."""
        if not isinstance(body, dict) or set(body) - {"branches", "excluded_books", "excluded_authors"}:
            return None
        branches = body.get("branches")
        if branches is not None and (
            not isinstance(branches, list)
            or not branches
            or not all(isinstance(b, str) and b in BRANCHES for b in branches)
            or len(set(branches)) != len(branches)
        ):
            return None
        books, authors = body.get("excluded_books", []), body.get("excluded_authors", [])
        if not _names(books) or not _names(authors):
            return None
        chosen = (
            None if branches is None or set(branches) == set(BRANCHES) else tuple(b for b in BRANCHES if b in branches)
        )
        return cls(chosen, frozenset(books), frozenset(authors))

    @property
    def is_everything(self) -> bool:
        """True when nothing was unticked: the run searches as it did before the sheet existed."""
        return self.branches is None and not self.excluded_books and not self.excluded_authors

    @property
    def excludes(self) -> bool:
        return bool(self.excluded_books or self.excluded_authors)

    def allows(self, book: str, author: str) -> bool:
        """Whether a passage of this book and author may be searched."""
        return book not in self.excluded_books and author not in self.excluded_authors

    def to_json(self) -> dict:
        return {
            "branches": None if self.branches is None else list(self.branches),
            "excluded_books": sorted(self.excluded_books),
            "excluded_authors": sorted(self.excluded_authors),
        }


def _names(value: object) -> bool:
    return (
        isinstance(value, list)
        and len(value) <= MAX_EXCLUDED
        and all(isinstance(name, str) and name.strip() for name in value)
    )

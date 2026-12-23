"""The sources the asker can untick in the source sheet (ADR 0114, frame FiqhSourceFilter): the books of each madhhab
and the muftis of the fatwas, read from the index itself, so a book added to the library appears without a code
change. Built once when the service starts; served at GET /sources."""

from core.branches import BRANCHES

FATWAS = "fatwas"  # its passages are chosen by mufti (Passage.author), the madhhabs' by book (Passage.book)


class SourceList:
    def __init__(self, names):
        """`names(field, labels)`: the distinct values of a payload field among the passages carrying `labels`."""
        self.names = names

    def to_json(self) -> dict:
        return {"branches": [self._branch(name, labels) for name, labels in BRANCHES.items()]}

    def _branch(self, name: str, labels: dict[str, str]) -> dict:
        field, key = ("author", "authors") if name == FATWAS else ("book", "books")
        return {"branch": name, key: sorted(value for value in set(self.names(field, labels)) if value.strip())}

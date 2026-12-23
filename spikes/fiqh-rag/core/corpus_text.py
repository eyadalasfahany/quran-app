"""The text of each corpus entry by (collection, number): the Quran by verse key, a hadith by the number the app stores."""

from collections.abc import Iterable

from core.corpus_entry import CorpusEntry


class CorpusText:
    def __init__(self, entries: Iterable[CorpusEntry]) -> None:
        self._text: dict[tuple[str, str], str] = {}
        self.duplicate_keys = 0
        for e in entries:
            key = (e.collection, e.number)
            if key in self._text:
                self.duplicate_keys += 1
            self._text[key] = e.text

    def text_of(self, collection: str, number: str) -> str:
        return self._text[(collection, number)]

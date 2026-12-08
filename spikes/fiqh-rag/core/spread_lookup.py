"""Documents holding the first n-gram of a linked hadith run, read from the matcher's (capped) index. Cached per key."""

from collections.abc import Sequence

from core.ngram_index import NgramIndex


class SpreadLookup:
    def __init__(self, index: NgramIndex) -> None:
        self.index = index
        self._cache: dict[int, int] = {}

    def documents(self, ids: Sequence[int], key: int) -> int:
        if key not in self._cache:
            docs = self.index.stream.doc_of
            found = len({docs[p] for p in self.index.positions(ids)})
            if found == 0:
                raise ValueError("a linked run's first n-gram must be in the index")
            self._cache[key] = found
        return self._cache[key]

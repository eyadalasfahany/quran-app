"""Maps search-form words to small integers so the indexes hold ints, not strings. Unknown words map to -1 when
only looked up (a passage word that no corpus has can never match)."""


class WordVocabulary:
    UNKNOWN = -1

    def __init__(self) -> None:
        self._ids: dict[str, int] = {}

    def __len__(self) -> int:
        return len(self._ids)

    def id_of(self, word: str, add: bool = False) -> int:
        found = self._ids.get(word)
        if found is not None:
            return found
        if not add:
            return self.UNKNOWN
        self._ids[word] = len(self._ids)
        return self._ids[word]

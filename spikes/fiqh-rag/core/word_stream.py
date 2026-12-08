"""All words of a corpus as one stream of ints, with the document (ayah, or one hadith) each word belongs to.
Stored in typed arrays, so a corpus of millions of words costs a few bytes per word."""

from array import array


class WordStream:
    def __init__(self) -> None:
        self.ids = array("I")
        self.doc_of = array("I")

    def __len__(self) -> int:
        return len(self.ids)

    def extend(self, ids: list[int], doc: int) -> None:
        self.ids.extend(ids)
        self.doc_of.extend([doc] * len(ids))

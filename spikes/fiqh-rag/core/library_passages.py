"""The library's passages as one int array of search-form word ids (-1 for a word no corpus has), with the byte offset
of each line, so a passage's text can be read again by offset without holding every text in memory."""

import json
from array import array
from pathlib import Path
from typing import BinaryIO

from core.word_spans import word_spans
from core.word_vocabulary import WordVocabulary


class LibraryPassages:
    def __init__(self) -> None:
        self.ids = array("i")
        self.word_start = array("Q", [0])
        self.line_offset = array("Q")
        self.passage_ids: list[str] = []
        self.books: list[str] = []

    @classmethod
    def load(cls, path: Path, vocab: WordVocabulary, limit: int | None = None) -> "LibraryPassages":
        lib = cls()
        offset = 0
        with path.open("rb") as f:
            for i, raw in enumerate(f):
                if limit is not None and i >= limit:
                    break
                record = json.loads(raw)
                lib.line_offset.append(offset)
                offset += len(raw)
                lib.ids.extend([vocab.id_of(w.word) for w in word_spans(record["text"])])
                lib.word_start.append(len(lib.ids))
                lib.passage_ids.append(record["id"])
                lib.books.append(record.get("book") or "")
        return lib

    def __len__(self) -> int:
        return len(self.passage_ids)

    def words(self, i: int) -> array:
        return self.ids[self.word_start[i] : self.word_start[i + 1]]

    def text(self, f: BinaryIO, i: int) -> str:
        """The passage text, read from an open binary handle on the library file at this passage's line."""
        f.seek(self.line_offset[i])
        return json.loads(f.readline())["text"]

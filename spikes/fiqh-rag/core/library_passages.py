"""The library's passages as one int array of search-form word ids (-1 for a word no corpus has), with the byte offset
of each line, so a passage's text can be read again by offset without holding every text in memory.

With a sample, only the sampled lines are parsed and tokenised (Algorithm R over the stream, seeded); the sample is
kept in stream order, so the same seed always gives the same passages in the same order."""

import json
from array import array
from pathlib import Path
from typing import BinaryIO

from core.reservoir import Reservoir
from core.word_spans import word_spans
from core.word_vocabulary import WordVocabulary


class LibraryPassages:
    def __init__(self) -> None:
        self.ids = array("i")
        self.word_start = array("Q", [0])
        self.line_offset = array("Q")
        self.passage_ids: list[str] = []
        self.books: list[str] = []
        self.total_passages = 0  # passages in the file (equal to len(self) without a sample)
        self.sample_size: int | None = None
        self.seed: int | None = None

    @classmethod
    def load(
        cls,
        path: Path,
        vocab: WordVocabulary,
        limit: int | None = None,
        sample: int | None = None,
        seed: int | None = None,
    ) -> "LibraryPassages":
        if sample is not None:
            return cls._load_sample(path, vocab, sample, seed if seed is not None else 0)
        lib = cls()
        offset = 0
        with path.open("rb") as f:
            for i, raw in enumerate(f):
                if limit is not None and i >= limit:
                    break
                lib._append(raw, offset, vocab)
                offset += len(raw)
        lib.total_passages = len(lib)
        return lib

    @classmethod
    def _load_sample(cls, path: Path, vocab: WordVocabulary, sample: int, seed: int) -> "LibraryPassages":
        reservoir = Reservoir(sample, seed)
        kept: dict[int, tuple[int, bytes, int]] = {}  # slot -> (stream index, raw line, byte offset)
        offset = 0
        with path.open("rb") as f:
            for i, raw in enumerate(f):
                slot = reservoir.slot_for_next()
                if slot is not None:
                    kept[slot] = (i, raw, offset)
                offset += len(raw)
        lib = cls()
        for _, raw, line_offset in sorted(kept.values(), key=lambda item: item[0]):
            lib._append(raw, line_offset, vocab)
        lib.total_passages = reservoir.seen
        lib.sample_size = sample
        lib.seed = seed
        return lib

    def _append(self, raw: bytes, offset: int, vocab: WordVocabulary) -> None:
        record = json.loads(raw)
        self.line_offset.append(offset)
        self.ids.extend([vocab.id_of(w.word) for w in word_spans(record["text"])])
        self.word_start.append(len(self.ids))
        self.passage_ids.append(record["id"])
        self.books.append(record.get("book") or "")

    def __len__(self) -> int:
        return len(self.passage_ids)

    def words(self, i: int) -> array:
        return self.ids[self.word_start[i] : self.word_start[i + 1]]

    def text(self, f: BinaryIO, i: int) -> str:
        """The passage text, read from an open binary handle on the library file at this passage's line."""
        f.seek(self.line_offset[i])
        return json.loads(f.readline())["text"]

"""One unique (linked) run of a passage, kept for the strata and the sample. Offsets are passage word indexes."""

from dataclasses import dataclass

from core.candidate import Piece


@dataclass(slots=True)
class LinkedRun:
    kind: str  # "ayah" or "hadith"
    n: int
    passage: int  # index into the library
    start: int  # passage word index, inclusive
    end: int  # exclusive
    pieces: tuple[Piece, ...]
    start_key: int  # hash of the run's first n-gram (the key the document counts use)
    spread: int | None = None  # hadith: documents holding the first n-gram
    library_df: int = 0  # library passages holding the first n-gram

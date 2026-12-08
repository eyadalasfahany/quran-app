"""A matched run ready for the resolver: word range of the passage, the set of places it occurs in (a place is one
ayah span or one hadith), and the pieces that become links (one per ayah for a run that crosses ayat)."""

from dataclasses import dataclass


@dataclass(frozen=True)
class Piece:
    start: int  # passage word index, inclusive
    end: int  # exclusive
    label: str | tuple[str, str]  # verse key, or (collection, hadith number)


@dataclass(frozen=True)
class Candidate:
    kind: str  # "ayah" or "hadith"
    start: int
    end: int
    places: frozenset
    pieces: tuple[Piece, ...]

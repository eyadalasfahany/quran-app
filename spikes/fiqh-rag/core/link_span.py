"""One link: a span of code points in a passage's text that points to one ayah or one hadith."""

from dataclasses import dataclass
from typing import Literal


@dataclass(frozen=True)
class LinkSpan:
    kind: Literal["ayah", "hadith"]
    start: int  # code points into the passage text, inclusive
    end: int  # exclusive
    verse_key: str | None = None  # "s:a" for an ayah
    collection: str | None = None  # slug for a hadith
    hadith_number: str | None = None  # the number text the app stores

    def __post_init__(self) -> None:
        if not 0 <= self.start < self.end:
            raise ValueError("a link needs 0 <= start < end")
        if self.kind == "ayah" and (self.verse_key is None or self.collection or self.hadith_number):
            raise ValueError("an ayah link carries only a verse key")
        if self.kind == "hadith" and (self.collection is None or self.hadith_number is None or self.verse_key):
            raise ValueError("a hadith link carries a collection and a number only")

"""One text of a corpus: a Quran verse or one hadith, with the key the app stores it under."""

from dataclasses import dataclass


@dataclass(frozen=True)
class CorpusEntry:
    collection: str  # "quran" for the Quran, else the app's canonical collection slug
    number: str  # verse key "s:a" for the Quran; the hadith number text the app stores for a hadith
    text: str

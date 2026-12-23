"""The Quran as Tanzil's simple text (the app's bundled seed): one CorpusEntry per ayah, text never changed."""

from collections.abc import Iterator
from pathlib import Path

from core.corpus_entry import CorpusEntry

ROOT = Path(__file__).resolve().parents[3]
TANZIL = ROOT / "packages/quran-text-check/data/tanzil-quran-simple-1.1.txt"


class QuranCorpus:
    def __init__(self, path: Path = TANZIL) -> None:
        self.path = path

    def __iter__(self) -> Iterator[CorpusEntry]:
        for line in self.path.read_text(encoding="utf-8").split("\n"):
            parts = line.split("|", 2)
            if len(parts) != 3 or not parts[2]:
                continue
            yield CorpusEntry("quran", f"{int(parts[0])}:{int(parts[1])}", parts[2])

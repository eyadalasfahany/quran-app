"""The nineteen app collections as CorpusEntry rows: the ten pinned fawazahmed0 files and the nine OpenITI data files.

Entries with empty text are skipped (the app stores them as «unavailable» placeholders, not as hadith text).
The number is the text the app stores (HadithNumber), so a link can open the app's own hadith."""

import json
from collections.abc import Iterator
from pathlib import Path

from core.corpus_entry import CorpusEntry
from core.hadith_config import HadithConfig
from core.hadith_number import HadithNumber
from core.quran_corpus import ROOT

FAWAZ_DIR = ROOT / "spikes/fiqh-rag/data/hadith"
OPENITI_DIR = ROOT / "apps/api/database/data/hadith/openiti"


class HadithCorpus:
    def __init__(
        self,
        fawaz_dir: Path = FAWAZ_DIR,
        openiti_dir: Path = OPENITI_DIR,
        config: HadithConfig | None = None,
    ) -> None:
        self.fawaz_dir = fawaz_dir
        self.openiti_dir = openiti_dir
        self.config = config or HadithConfig()

    def fawazahmed0(self) -> Iterator[CorpusEntry]:
        slug_map = self.config.fawazahmed0_slug_map()
        for path in sorted(self.fawaz_dir.glob("ara-*.json")):
            stem = path.stem.removeprefix("ara-")
            slug = slug_map.get(stem, stem)
            for item in json.loads(path.read_text(encoding="utf-8"))["hadiths"]:
                text = item.get("text")
                if not text:
                    continue
                yield CorpusEntry(slug, HadithNumber.from_fawazahmed0(item["hadithnumber"]), text)

    def openiti(self) -> Iterator[CorpusEntry]:
        for path in sorted(self.openiti_dir.glob("*.json")):
            for entry in json.loads(path.read_text(encoding="utf-8"))["entries"]:
                text = entry.get("text_ar")
                if not text:
                    continue
                number = HadithNumber.from_openiti(entry["hadith_number"], entry["occurrence"])
                yield CorpusEntry(path.stem, number, text)

    def __iter__(self) -> Iterator[CorpusEntry]:
        yield from self.fawazahmed0()
        yield from self.openiti()

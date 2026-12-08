"""The thresholds the link build uses: links/thresholds.json when it exists (written by the measurement, plan §5), else
the starting values in core/link_thresholds.py. A file that exists but lacks a key is an error, never a silent default.

The file may hold the keys at top level or under «thresholds». Its `source` is printed by the build, so the report
always says which values were used."""

import json
from pathlib import Path

from core.link_thresholds import AYAH_MIN_WORDS, HADITH_MIN_WORDS, MAX_HADITH_SPREAD

KEYS = ("n_quran", "n_hadith", "max_hadith_spread")
DEFAULTS_SOURCE = "defaults (core/link_thresholds.py, not measured)"


class LinkThresholdFile:
    def __init__(self, path: Path) -> None:
        self.path = path

    def load(self) -> dict:
        """{"source": where the values came from, and the three thresholds as ints}."""
        if not self.path.is_file():
            return {
                "source": DEFAULTS_SOURCE,
                "n_quran": AYAH_MIN_WORDS,
                "n_hadith": HADITH_MIN_WORDS,
                "max_hadith_spread": MAX_HADITH_SPREAD,
            }
        data = json.loads(self.path.read_text(encoding="utf-8"))
        data = data.get("thresholds", data)
        missing = [key for key in KEYS if key not in data]
        if missing:
            raise ValueError(f"{self.path}: missing {', '.join(missing)}")
        values = {key: int(data[key]) for key in KEYS}
        if values["n_quran"] < 1 or values["n_hadith"] < 1 or values["max_hadith_spread"] < 1:
            raise ValueError(f"{self.path}: every threshold must be at least 1")
        return {"source": str(self.path), **values}

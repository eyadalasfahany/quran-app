"""Reads apps/api/config/hadith.php for the facts the spike must share with the app: the collection order, the
fawazahmed0 slug map and the sha256 pins of the ten pinned files. Plain regex over the PHP literals (no PHP run)."""

import re
from pathlib import Path

from core.quran_corpus import ROOT

HADITH_PHP = ROOT / "apps/api/config/hadith.php"
_COLLECTIONS = re.compile(r"\n    'collections' => \[\n(.*?)\n    \],", re.DOTALL)
_SLUG = re.compile(r"'([a-z0-9]+)'")
_FAWAZ_MAP = re.compile(r"'fawazahmed0' => \[\n(.*?)\n        \]", re.DOTALL)
_PAIR = re.compile(r"'([a-z0-9]+)' => '([a-z0-9]+)'")
_PIN = re.compile(r"'editions/ara-([a-z]+)\.json' => '([0-9a-f]{64})'")


class HadithConfig:
    def __init__(self, path: Path = HADITH_PHP) -> None:
        self.text = path.read_text(encoding="utf-8")

    def collections(self) -> list[str]:
        block = _COLLECTIONS.search(self.text)
        if block is None:
            raise ValueError("hadith.php: no top-level collections list")
        return _SLUG.findall(block.group(1))

    def fawazahmed0_slug_map(self) -> dict[str, str]:
        block = _FAWAZ_MAP.search(self.text)
        if block is None:
            raise ValueError("hadith.php: no fawazahmed0 slug map")
        return dict(_PAIR.findall(block.group(1)))

    def fawazahmed0_pins(self) -> dict[str, str]:
        """File stem (e.g. «bukhari», «dehlawi») to sha256, from the fawazahmed0 'files' list."""
        return dict(_PIN.findall(self.text))

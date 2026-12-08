"""The fixed collection order the app uses to pick one collection when a run is found in several (config order)."""

from core.hadith_config import HadithConfig


class HadithOrder:
    def __init__(self, config: HadithConfig | None = None) -> None:
        self.slugs = (config or HadithConfig()).collections()
        self._rank = {slug: i for i, slug in enumerate(self.slugs)}

    def rank(self, slug: str) -> int:
        return self._rank[slug]

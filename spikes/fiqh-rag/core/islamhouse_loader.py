"""Adapter for IslamHouse Arabic fatwas (original JSON/HTML kept in data/raw/): each fatwa with text is one Section.

Category 774 (فتاوي الطهارة) turned out to be audio only, so the spike takes every Arabic fatwa that has text.
"""

import json

from core.chunker import Chunker
from core.download import RAW, download
from core.markup import html_to_text
from core.passage import Passage
from core.section import Section

API = "https://api3.islamhouse.com/v3/paV29H2gm56kvLPy/main"  # the public key from IslamHouse's own docs
PER_PAGE = 50


class IslamHouseLoader:
    def __init__(self):
        self.audio_only: list[str] = []  # titles of fatwas with no text, reported by the build

    def _pages(self):
        """Every page of the Arabic fatwa list (the list already includes each fatwa's full HTML)."""
        page, last = 1, 1
        while page <= last:
            name = f"islamhouse-fatwa-p{page:02d}.json"
            listing = json.loads(
                download(f"{API}/fatwa/ar/ar/{page}/{PER_PAGE}/json", name).read_text(encoding="utf-8")
            )
            last = listing["links"]["pages_number"]
            yield name, listing["data"]
            page += 1

    def sections(self) -> list[Section]:
        out = []
        for raw_file, items in self._pages():
            for item in items:
                text = html_to_text(item.get("full_description") or "")
                if not text:
                    self.audio_only.append(item["title"])
                    continue
                out.append(
                    Section(
                        key=f"ih-{item['id']}", source_type="fatwa", madhhab="none", source="IslamHouse", book="",
                        author="، ".join(a["title"] for a in item.get("prepared_by") or []), chapter="فتاوى",
                        text=text, raw_file=raw_file, url=f"https://islamhouse.com/ar/fatwa/{item['id']}/",
                        title=item["title"],
                    )
                )  # fmt: skip
        return out

    def passages(self, chunker: Chunker) -> list[Passage]:
        return [p for s in self.sections() for p in chunker.passages(s)]


def raw_html(passage: Passage) -> str:
    """The original HTML a fatwa passage came from (for the fidelity test)."""
    item_id = int(passage.id.split("-")[1])
    items = json.loads((RAW / passage.raw_file).read_text(encoding="utf-8"))["data"]
    return next(it["full_description"] for it in items if int(it["id"]) == item_id)

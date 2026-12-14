"""One searchable unit of source text, with everything needed to cite it."""

import json
from dataclasses import asdict, dataclass
from pathlib import Path


@dataclass
class Passage:
    id: str
    source_type: str  # "book" | "fatwa"
    madhhab: str  # hanafi | maliki | shafii | hanbali | none
    source: str  # where it came from: "OpenITI" or "IslamHouse"
    book: str  # book title; empty for fatwas
    author: str  # author, or the mufti for fatwas
    chapter: str  # top division, e.g. «كتاب الطهارة»; «فتاوى» for fatwas
    title: str  # nearest heading (editorial in Shamela-based texts) or fatwa title
    text: str  # source text with only markup removed (see core/markup.py)
    raw_file: str  # file under data/raw/ the text came from
    raw_start: int | None = None  # the raw span of the section this passage was cut from (books; None for fatwas)
    raw_end: int | None = None
    offset: int | None = None  # where the text starts in that section's clean text
    # Printed-book position. None for fatwas: web pages have no pages; the url cites them.
    volume: int | None = None  # volume and page where the passage starts
    page_start: int | None = None
    volume_end: int | None = None  # a passage can run into the next volume
    page_end: int | None = None
    url: str = ""
    cut_mid_sentence: bool = False  # the source had no sentence end within two pages here; cut at a space
    colon_ends: bool = False  # its source uses «:» as its full stop (core/sentences.py)
    statement_mark: str = ""  # its source starts a statement with this mark at a line start (core/sentences.py)
    breaks: list[int] | None = None  # model sentence breaks inside long unpunctuated stretches (core/segmenter.py);
    # offsets in this passage's text, len(text) included when the passage ends at one; None = not segmented
    section_id: str = ""  # the section this passage was cut from: f"{section.key}@{section.raw_start}" for books,
    # the key alone when raw_start is None (fatwas); "" in old files
    next_id: str | None = None  # the next passage of the same section; None at the section's end
    gap_after: str = ""  # the exact whitespace between this passage's end and the next passage's start in the section
    # text; "" at the section's end
    page_numbering: str = ""  # "" = a printed edition's pages; "shamela" = Shamela's own page numbers (cited as such)

    @property
    def citation(self) -> str:
        """How the passage is cited: book and page (a range when it runs onto another page), or the fatwa's source and
        title. A range on one volume: «book 2/30–31»; across volumes: «book 2/30–3/1»."""
        if self.volume is None:
            return f"{self.source}: {self.title}"
        start = f"{self.book} {self.volume}/{self.page_start}"
        if self.volume_end is None or self.page_end is None or (self.volume_end, self.page_end) == (
            self.volume,
            self.page_start,
        ):
            cited = start
        elif self.volume_end == self.volume:
            cited = f"{start}–{self.page_end}"
        else:
            cited = f"{start}–{self.volume_end}/{self.page_end}"
        return f"{cited} (ترقيم الشاملة)" if self.page_numbering == "shamela" else cited

    @staticmethod
    def write_jsonl(passages: list["Passage"], path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("w", encoding="utf-8") as f:
            for p in passages:
                f.write(json.dumps(asdict(p), ensure_ascii=False) + "\n")

    @staticmethod
    def read_jsonl(path: Path) -> list["Passage"]:
        with path.open(encoding="utf-8") as f:
            return [Passage(**json.loads(line)) for line in f]

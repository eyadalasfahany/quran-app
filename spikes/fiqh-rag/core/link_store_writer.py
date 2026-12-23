"""Writes the links store (plan §4.3): one SQLite table, one row per passage that has at least one link.

Row: passage_id, n (the passage text length in code points), h (core/passage_hash.py), links (JSON, sorted by start,
non-overlapping, offsets into the passage text, end exclusive). A file that exists is replaced, so a build always starts
from an empty store and two builds with the same inputs give the same bytes."""

import json
import sqlite3
from pathlib import Path

from core.link_span import LinkSpan
from core.passage import Passage
from core.passage_hash import PassageHash

FLUSH_ROWS = 5000


class LinkStoreWriter:
    def __init__(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        if path.exists():
            path.unlink()
        self.path = path
        self.db = sqlite3.connect(path)
        self.db.execute(
            "CREATE TABLE passage_links (passage_id TEXT PRIMARY KEY, n INTEGER NOT NULL, h TEXT NOT NULL, links TEXT NOT NULL)"
        )
        self.rows = 0
        self._pending: list[tuple] = []

    def add(self, passage: Passage, links: list[LinkSpan]) -> bool:
        """Stores the passage's links; a passage without links has no row. Returns whether a row was written."""
        if not links:
            return False
        check_links(links, len(passage.text))
        row = (
            passage.id,
            len(passage.text),
            PassageHash.of(passage.text),
            json.dumps([link_row(link) for link in links], ensure_ascii=False),
        )
        self._pending.append(row)
        self.rows += 1
        if len(self._pending) >= FLUSH_ROWS:
            self._flush()
        return True

    def close(self) -> None:
        self._flush()
        self.db.commit()
        self.db.close()

    def _flush(self) -> None:
        self.db.executemany("INSERT INTO passage_links VALUES (?, ?, ?, ?)", self._pending)
        self._pending.clear()


def link_row(link: LinkSpan) -> dict:
    """The JSON object of one link, with the keys of plan §4.3 in the same order."""
    if link.kind == "ayah":
        return {"kind": "ayah", "start": link.start, "end": link.end, "verse_key": link.verse_key}
    return {
        "kind": "hadith",
        "start": link.start,
        "end": link.end,
        "collection": link.collection,
        "hadith_number": link.hadith_number,
    }


def check_links(links: list[LinkSpan], text_length: int) -> None:
    """Sorted by start, non-overlapping, inside the passage text: a link that breaks this is a build bug, never stored."""
    previous_end = 0
    for link in links:
        if link.start < previous_end or link.end > text_length or link.start >= link.end:
            raise ValueError(f"link {link.start}-{link.end} breaks the order or the text length {text_length}")
        previous_end = link.end

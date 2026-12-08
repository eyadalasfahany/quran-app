"""Reads the links store (read-only). A passage gets its links only when the stored length n and hash h equal the
passage's text now; a changed text gets none (plan §4.2 step 4). No store, or a store that cannot be read, gives no links
and never raises: answers are never blocked by links (plan §4.6)."""

import json
import sqlite3
import threading
from pathlib import Path

from core.passage import Passage
from core.passage_hash import PassageHash


class PassageLinks:
    def __init__(self, path: Path | None) -> None:
        self._lock = threading.Lock()
        self._db: sqlite3.Connection | None = None
        if path is not None and path.is_file():
            uri = f"{path.resolve().as_uri()}?mode=ro"
            self._db = sqlite3.connect(uri, uri=True, check_same_thread=False)

    def links_for(self, passage: Passage) -> list[dict]:
        """The stored links of the passage, as dicts in the payload's shape; [] when none or when the text changed."""
        if self._db is None:
            return []
        try:
            with self._lock:
                row = self._db.execute(
                    "SELECT n, h, links FROM passage_links WHERE passage_id = ?", (passage.id,)
                ).fetchone()
        except sqlite3.Error:
            return []
        if row is None:
            return []
        n, h, links = row
        if n != len(passage.text) or h != PassageHash.of(passage.text):
            return []
        return json.loads(links)

    def count(self) -> int:
        """The number of link entries in the store (0 when there is no store)."""
        if self._db is None:
            return 0
        try:
            with self._lock:
                (total,) = self._db.execute(
                    "SELECT COALESCE(SUM(json_array_length(links)), 0) FROM passage_links"
                ).fetchone()
        except sqlite3.Error:
            return 0
        return int(total)

    def close(self) -> None:
        if self._db is not None:
            self._db.close()
            self._db = None

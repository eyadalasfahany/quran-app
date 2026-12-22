"""Tiny key-value store on SQLite, shared by the chat cache and the embedding cache.

Each entry's day is kept in a second table, so an older build can still open the file. Nothing is deleted unless
core/retention.py asks (production only): on a developer's machine the cache saves paid requests."""

import hashlib
import sqlite3
import threading
from datetime import UTC, date, datetime
from pathlib import Path

from core.config import CACHE_FILE

# Entries written before days were recorded count from the production service's first day, so none outlives the limit.
UNDATED_DAY = "2026-12-06"
PURGE_BATCH = 500  # rows per lock, so a purge never holds up a question for long


class Store:
    def __init__(self, path: Path = CACHE_FILE):
        path.parent.mkdir(exist_ok=True)
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.lock = threading.Lock()  # one connection, used by parallel graph branches: take turns
        self.db.execute("CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT)")
        self.db.execute("CREATE TABLE IF NOT EXISTS kv_day (k TEXT PRIMARY KEY, day TEXT NOT NULL)")
        self.db.execute("CREATE INDEX IF NOT EXISTS kv_day_day ON kv_day (day)")

    @staticmethod
    def key(*parts: str) -> str:
        return hashlib.sha256("\x1f".join(parts).encode()).hexdigest()

    def get(self, k: str) -> str | None:
        with self.lock:
            row = self.db.execute("SELECT v FROM kv WHERE k = ?", (k,)).fetchone()
        return row[0] if row else None

    def put(self, k: str, v: str) -> None:
        with self.lock:
            self.db.execute("INSERT OR REPLACE INTO kv VALUES (?, ?)", (k, v))
            self.db.execute("INSERT OR REPLACE INTO kv_day VALUES (?, ?)", (k, datetime.now(UTC).date().isoformat()))
            self.db.commit()

    def clear(self) -> None:
        with self.lock:
            self.db.execute("DELETE FROM kv")
            self.db.execute("DELETE FROM kv_day")
            self.db.commit()

    def purge(self, last_day: date) -> int:
        """Deletes the entries written on last_day or earlier and returns how many. secure_delete overwrites the freed
        space; SQLite may still keep a stray copy of a very small entry until its page is reused."""
        with self.lock:
            self.db.execute("PRAGMA secure_delete = ON")
            self.db.execute(
                "INSERT INTO kv_day SELECT k, ? FROM kv WHERE k NOT IN (SELECT k FROM kv_day)", (UNDATED_DAY,)
            )
            self.db.commit()
        total = 0
        while True:
            with self.lock:
                keys = self.db.execute(
                    "SELECT k FROM kv_day WHERE day <= ? LIMIT ?", (last_day.isoformat(), PURGE_BATCH)
                ).fetchall()
                self.db.executemany("DELETE FROM kv WHERE k = ?", keys)
                self.db.executemany("DELETE FROM kv_day WHERE k = ?", keys)
                self.db.commit()
            if not keys:
                return total
            total += len(keys)


STORE = Store()

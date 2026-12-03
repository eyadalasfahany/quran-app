"""Tiny key-value store on SQLite, shared by the chat cache and the embedding cache."""

import hashlib
import sqlite3
import threading
from pathlib import Path

from core.config import CACHE_FILE


class Store:
    def __init__(self, path: Path = CACHE_FILE):
        path.parent.mkdir(exist_ok=True)
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.lock = threading.Lock()  # one connection, used by parallel graph branches: take turns
        self.db.execute("CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT)")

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
            self.db.commit()

    def clear(self) -> None:
        with self.lock:
            self.db.execute("DELETE FROM kv")
            self.db.commit()


STORE = Store()

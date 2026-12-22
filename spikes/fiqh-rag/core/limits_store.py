"""SQLite counters for per-device daily requests and global daily spend."""

import sqlite3
import threading
from collections.abc import Callable
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Literal

from core.config import ROOT

AcceptCode = Literal["device_limit", "spend_cap", "ok"]

LIMITS_DB = ROOT / ".cache" / "limits.sqlite"


class LimitsStore:
    def __init__(
        self,
        path: Path = LIMITS_DB,
        *,
        clock: Callable[[], datetime] | None = None,
    ):
        path.parent.mkdir(parents=True, exist_ok=True)
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.lock = threading.Lock()
        self._clock = clock or (lambda: datetime.now(UTC))
        with self.lock:
            self.db.executescript(
                """
                CREATE TABLE IF NOT EXISTS device_daily (
                    device_id TEXT NOT NULL,
                    day TEXT NOT NULL,
                    count INTEGER NOT NULL,
                    PRIMARY KEY (device_id, day)
                );
                CREATE TABLE IF NOT EXISTS spend_daily (
                    day TEXT PRIMARY KEY,
                    usd REAL NOT NULL
                );
                """
            )
            self.db.commit()

    def utc_day(self) -> str:
        return self._clock().strftime("%Y-%m-%d")

    def device_count(self, device_id: str, day: str | None = None) -> int:
        day = day or self.utc_day()
        with self.lock:
            row = self.db.execute(
                "SELECT count FROM device_daily WHERE device_id = ? AND day = ?",
                (device_id, day),
            ).fetchone()
        return int(row[0]) if row else 0

    def increment_device(self, device_id: str, day: str | None = None) -> int:
        day = day or self.utc_day()
        with self.lock:
            self.db.execute(
                """
                INSERT INTO device_daily (device_id, day, count) VALUES (?, ?, 1)
                ON CONFLICT(device_id, day) DO UPDATE SET count = count + 1
                """,
                (device_id, day),
            )
            row = self.db.execute(
                "SELECT count FROM device_daily WHERE device_id = ? AND day = ?",
                (device_id, day),
            ).fetchone()
            self.db.commit()
        assert row is not None
        return int(row[0])

    def purge_devices(self, last_day: date) -> int:
        """Deletes the devices' question counts of last_day and earlier. The daily spend names no device and stays."""
        with self.lock:
            self.db.execute("PRAGMA secure_delete = ON")
            deleted = self.db.execute("DELETE FROM device_daily WHERE day <= ?", (last_day.isoformat(),)).rowcount
            self.db.commit()
        return deleted

    def spend_today(self, day: str | None = None) -> float:
        day = day or self.utc_day()
        with self.lock:
            row = self.db.execute("SELECT usd FROM spend_daily WHERE day = ?", (day,)).fetchone()
        return float(row[0]) if row else 0.0

    def add_spend(self, usd: float, day: str | None = None) -> float:
        day = day or self.utc_day()
        with self.lock:
            self.db.execute(
                """
                INSERT INTO spend_daily (day, usd) VALUES (?, ?)
                ON CONFLICT(day) DO UPDATE SET usd = spend_daily.usd + excluded.usd
                """,
                (day, usd),
            )
            row = self.db.execute("SELECT usd FROM spend_daily WHERE day = ?", (day,)).fetchone()
            self.db.commit()
        assert row is not None
        return float(row[0])

    def try_accept(
        self,
        device_id: str,
        *,
        limit: int,
        spend_cap: float,
        reserve: float,
    ) -> AcceptCode:
        """One locked decision: read caps, then increment device count and reserve spend, or refuse."""
        day = self.utc_day()
        with self.lock:
            row = self.db.execute(
                "SELECT count FROM device_daily WHERE device_id = ? AND day = ?",
                (device_id, day),
            ).fetchone()
            count = int(row[0]) if row else 0
            spend_row = self.db.execute("SELECT usd FROM spend_daily WHERE day = ?", (day,)).fetchone()
            spend = float(spend_row[0]) if spend_row else 0.0
            if count >= limit:
                return "device_limit"
            if spend + reserve > spend_cap:
                return "spend_cap"
            self.db.execute(
                """
                INSERT INTO device_daily (device_id, day, count) VALUES (?, ?, 1)
                ON CONFLICT(device_id, day) DO UPDATE SET count = count + 1
                """,
                (device_id, day),
            )
            self.db.execute(
                """
                INSERT INTO spend_daily (day, usd) VALUES (?, ?)
                ON CONFLICT(day) DO UPDATE SET usd = spend_daily.usd + excluded.usd
                """,
                (day, reserve),
            )
            self.db.commit()
            return "ok"

    def release(self, device_id: str, *, reserve: float) -> None:
        """Undo a successful try_accept when the in-process queue rejects the job."""
        day = self.utc_day()
        with self.lock:
            row = self.db.execute(
                "SELECT count FROM device_daily WHERE device_id = ? AND day = ?",
                (device_id, day),
            ).fetchone()
            if row and int(row[0]) > 0:
                self.db.execute(
                    "UPDATE device_daily SET count = ? WHERE device_id = ? AND day = ?",
                    (int(row[0]) - 1, device_id, day),
                )
            spend_row = self.db.execute("SELECT usd FROM spend_daily WHERE day = ?", (day,)).fetchone()
            if spend_row:
                self.db.execute(
                    "UPDATE spend_daily SET usd = ? WHERE day = ?",
                    (max(0.0, float(spend_row[0]) - reserve), day),
                )
            self.db.commit()

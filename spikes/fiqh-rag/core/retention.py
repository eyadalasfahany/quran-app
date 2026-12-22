"""Deletes what the service keeps about questions once it is FIQH_RETENTION_DAYS old: the cached model results and the
devices' daily counts. The privacy policy promises it. Off without the variable; the production image sets it."""

import os
import threading
from collections.abc import Callable
from datetime import UTC, datetime, timedelta

from core.limits_store import LimitsStore
from core.store import Store

EVERY = 24 * 3600  # seconds between runs


class Retention:
    def __init__(self, days: int, cache: Store, limits: LimitsStore, *, report: Callable[[str], None]):
        if days < 1:
            raise ValueError("FIQH_RETENTION_DAYS must be 1 or more")
        self._days, self._cache, self._limits, self._report = days, cache, limits, report

    @classmethod
    def from_env(cls, cache: Store, limits: LimitsStore, *, report: Callable[[str], None]) -> "Retention | None":
        days = os.environ.get("FIQH_RETENTION_DAYS", "")
        return cls(int(days), cache, limits, report=report) if days else None

    def run_once(self) -> None:
        """A failure is reported by its type and tried again the next day; it never stops the service."""
        last_day = datetime.now(UTC).date() - timedelta(days=self._days)
        for name, purge in (("cached results", self._cache.purge), ("device counts", self._limits.purge_devices)):
            try:
                self._report(f"retention: {purge(last_day)} {name} deleted")
            except Exception as error:  # noqa: BLE001
                self._report(f"retention: {name} failed: {type(error).__name__}")

    def start(self) -> None:
        """Runs now and then once a day, on a daemon thread."""
        threading.Thread(target=self._loop, daemon=True, name="fiqh-retention").start()

    def _loop(self) -> None:
        while True:
            self.run_once()
            threading.Event().wait(EVERY)

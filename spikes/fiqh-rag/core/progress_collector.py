"""Turns the graph's custom progress parts into the plan's FiqhProgressEvent list. Stages the reader does not show
(no entry in core/progress.py MESSAGES) are dropped, as message() drops them."""

import time
from collections.abc import Callable

from core.progress import message


class ProgressCollector:
    def __init__(self, clock: Callable[[], float] = time.monotonic):
        self._clock, self._start = clock, clock()
        self._events: list[dict] = []

    def add(self, data: dict) -> None:
        if message(data) is None:
            return
        at_ms = round((self._clock() - self._start) * 1000)
        self._events.append({"stage": data["stage"], "branch": data.get("branch"), "at_ms": at_ms})

    def snapshot(self) -> list[dict]:
        return [dict(e) for e in self._events]

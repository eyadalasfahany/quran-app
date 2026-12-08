"""Streams the passages of a passages.jsonl file one at a time (the library file is over 1.6 GB, so it is never read whole).
The limit counts passages, not lines: blank lines are skipped and do not count."""

import json
from collections.abc import Iterator
from pathlib import Path

from core.passage import Passage


class PassageLines:
    def __init__(self, path: Path, limit: int | None = None) -> None:
        self.path = path
        self.limit = limit

    def __iter__(self) -> Iterator[Passage]:
        taken = 0
        with self.path.open(encoding="utf-8") as f:
            for line in f:
                if self.limit is not None and taken >= self.limit:
                    return
                if line.strip():
                    taken += 1
                    yield Passage(**json.loads(line))

"""A window: a run of whole sentences inside one passage, kept as offsets. Its text is an exact slice."""

from dataclasses import dataclass

from core.passage import Passage


@dataclass(frozen=True)
class Window:
    passage: Passage
    start: int
    end: int

    @property
    def text(self) -> str:
        return self.passage.text[self.start : self.end]

"""One finished graph node: its name, the branch it ran for (None outside any branch) and its seconds."""

from dataclasses import dataclass


@dataclass
class NodeTiming:
    node: str
    branch: str | None
    seconds: float
    started: float = 0.0  # perf_counter at the start, to print the nodes in the order they began

"""One embedding call through core/timed_embedder.py: the method, how many texts, their characters and seconds."""

from dataclasses import dataclass


@dataclass
class EmbedTiming:
    method: str
    texts: int
    chars: int
    seconds: float

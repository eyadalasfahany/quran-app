"""What one matcher pass returns: its counts, its unique runs, its timing and the spread profile (hadith)."""

from dataclasses import dataclass, field

from core.linked_run import LinkedRun


@dataclass
class MatchResult:
    kind: str  # "quran" or "hadith"
    n: int
    summary: dict
    linked: list[LinkedRun] = field(default_factory=list)
    index_ngrams: int = 0
    profile: dict | None = None

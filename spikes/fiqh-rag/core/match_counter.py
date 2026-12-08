"""Counts one matcher's maximal runs over passages: all runs, the unique ones (linked), the ambiguous ones, pieces, and
the split runs (a unique run that crosses ayat gives one piece per ayah)."""

from core.candidate import Candidate


class MatchCounter:
    def __init__(self) -> None:
        self.passages = 0
        self.passages_with_run = 0
        self.passages_with_link = 0
        self.runs = 0
        self.linked = 0
        self.ambiguous = 0
        self.links = 0
        self.split = 0

    def add(self, candidates: list[Candidate]) -> list[Candidate]:
        """Counts one passage; returns its unique (linked) candidates.

        The finder reports one candidate per alignment, so a phrase found in two places can come back twice. Two
        candidates with the same passage span hold the same words and so the same places: one run per span."""
        spans: dict[tuple[int, int], Candidate] = {}
        for c in candidates:
            spans.setdefault((c.start, c.end), c)
        candidates = list(spans.values())
        linked = [c for c in candidates if len(c.places) == 1]
        self.passages += 1
        self.passages_with_run += bool(candidates)
        self.passages_with_link += bool(linked)
        self.runs += len(candidates)
        self.linked += len(linked)
        self.ambiguous += len(candidates) - len(linked)
        self.links += sum(len(c.pieces) for c in linked)
        self.split += sum(1 for c in linked if len(c.pieces) > 1)
        return linked

    def summary(self) -> dict:
        def share(a: int, b: int) -> float:
            return round(a / b, 6) if b else 0.0

        return {
            "passages": self.passages,
            "passages_with_run": self.passages_with_run,
            "passages_with_link": self.passages_with_link,
            "runs": self.runs,
            "linked_runs": self.linked,
            "ambiguous_runs": self.ambiguous,
            "ambiguous_share": share(self.ambiguous, self.runs),
            "links": self.links,
            "links_per_1000_passages": round(1000 * self.links / self.passages, 3) if self.passages else 0.0,
            "linked_runs_per_1000_passages": round(1000 * self.linked / self.passages, 3) if self.passages else 0.0,
            "split_runs": self.split,
            "passages_with_link_share": share(self.passages_with_link, self.passages),
        }

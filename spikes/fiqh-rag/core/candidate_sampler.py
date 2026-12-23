"""Seeded, stratified sample of linked runs: up to `per_stratum` per stratum, the same for the same seed and population.

Each population is sorted by a fixed key before sampling, so the result does not depend on the order the runs were
found in; strata are drawn in the order given, from one generator."""

import random
from collections.abc import Sequence

from core.linked_run import LinkedRun


def sort_key(run: LinkedRun) -> tuple:
    return (run.passage, run.start, run.end, run.kind, run.n)


class CandidateSampler:
    def __init__(self, seed: int, per_stratum: int) -> None:
        self.seed = seed
        self.per_stratum = per_stratum

    def sample(self, strata: Sequence[tuple[str, Sequence[LinkedRun]]]) -> list[tuple[str, LinkedRun]]:
        rng = random.Random(self.seed)
        out: list[tuple[str, LinkedRun]] = []
        for name, population in strata:
            ordered = sorted(population, key=sort_key)
            picks = rng.sample(ordered, min(self.per_stratum, len(ordered)))
            out.extend((name, run) for run in sorted(picks, key=sort_key))
        return out

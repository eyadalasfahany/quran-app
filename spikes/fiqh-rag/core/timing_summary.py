"""p50, p95 and max of a list of call times in seconds (nearest-rank percentiles: the value at rank ceil(p * n))."""

import math


def summarise(seconds: list[float]) -> dict[str, float] | None:
    if not seconds:
        return None
    ordered = sorted(seconds)

    def rank(p: float) -> float:
        return ordered[min(len(ordered), max(1, math.ceil(p * len(ordered)))) - 1]

    return {"p50": rank(0.50), "p95": rank(0.95), "max": ordered[-1]}

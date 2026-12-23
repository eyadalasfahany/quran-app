"""Assigns a positive count or share to one band of an ordered list.

A band is (inclusive upper bound, label); the last band is open (upper bound None). Values are exact (int or Fraction),
so a share exactly on a boundary falls in the lower band."""

from dataclasses import dataclass
from fractions import Fraction


@dataclass(frozen=True)
class Band:
    edges: tuple[tuple[Fraction | None, str], ...]

    def __post_init__(self) -> None:
        if not self.edges or self.edges[-1][0] is not None:
            raise ValueError("the last band must be open (no upper bound)")
        bounds = [upper for upper, _ in self.edges[:-1]]
        if any(upper is None for upper in bounds) or bounds != sorted(set(bounds)):
            raise ValueError("band bounds must be strictly increasing")

    @property
    def labels(self) -> list[str]:
        return [label for _, label in self.edges]

    def label_of(self, value: Fraction | int) -> str:
        if value <= 0:
            raise ValueError("a band takes a positive count or share")
        for upper, label in self.edges:
            if upper is None or value <= upper:
                return label
        raise AssertionError("unreachable: the last band is open")

"""What the resolver returns for one passage: the links, and how many matched runs were dropped as ambiguous."""

from dataclasses import dataclass, field

from core.link_span import LinkSpan


@dataclass(frozen=True)
class Resolution:
    links: list[LinkSpan] = field(default_factory=list)
    ambiguous_runs: int = 0

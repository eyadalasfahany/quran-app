"""One finished model call: model, graph node, branch, seconds, and the tokens the API reported (None if it did not)."""

from dataclasses import dataclass


@dataclass
class CallTiming:
    model: str | None
    node: str | None
    branch: str | None
    seconds: float
    input_tokens: int | None
    output_tokens: int | None
    reasoning_tokens: int | None
    error: str | None

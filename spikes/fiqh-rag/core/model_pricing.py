"""Billable USD cost from DeepInfra list prices (docs/plans/fiqh-agent-notes.md §3.6.1, read 5 Dec 2026).

Reasoning tokens are billed as output when the provider charges them that way: they are added to
``output_tokens`` in the cost formula. Cache hits never call this function (cost $0).
"""

from dataclasses import dataclass


class UnknownModelPrice(LookupError):
    """No list price for this model id — add an explicit row before billing production traffic."""


@dataclass(frozen=True)
class _ModelRates:
    input_per_m: float
    output_per_m: float


def cost_usd(
    model_id: str,
    input_tokens: int,
    output_tokens: int,
    reasoning_tokens: int = 0,
) -> float:
    rates = _rates_for(model_id)
    billable_out = output_tokens + reasoning_tokens
    return (input_tokens * rates.input_per_m + billable_out * rates.output_per_m) / 1_000_000


def _rates_for(model_id: str) -> _ModelRates:
    mid = model_id.lower()
    if "deepseek-v4-flash-0731" in mid:
        return _ModelRates(0.06, 0.18)
    if "nemotron-3-ultra-550b-a55b" in mid:
        return _ModelRates(0.50, 2.20)
    if "nemotron-3.5-lightning" in mid:
        return _ModelRates(0.06, 0.16)
    if "nemotron-3.5-embed-1b" in mid:
        return _ModelRates(0.015, 0.0)
    raise UnknownModelPrice(model_id)

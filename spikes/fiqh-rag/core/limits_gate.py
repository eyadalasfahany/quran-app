"""Pre-queue device/spend checks and post-run spend accounting (ADR 0108).

Embedding calls have no provider token usage in this spike; for the daily spend cap only, each uncached embed bills
one token per input character at the active embed model list price (an upper bound, not a tuned ratio). Calls with
``seconds`` below the cache threshold are not billed.
"""

from __future__ import annotations

import re

from core.call_timing import CallTiming
from core.config import ACTIVE_EMBED_MODEL
from core.embed_timing import EmbedTiming
from core.limits_config import LimitsConfig
from core.limits_store import LimitsStore
from core.model_pricing import UnknownModelPrice, cost_usd

DEVICE_ID_RE = re.compile(r"^[0-9a-f]{64}$")

# LangGraph cache hits finish in well under a millisecond; the shared limiter never saw them.
_CACHE_HIT_SECONDS = 0.01


class LimitsRefused(Exception):
    """Raised by ``check`` when the device id is invalid or a daily cap would be exceeded."""

    def __init__(self, code: str) -> None:
        self.code = code
        super().__init__(code)


class LimitsGate:
    def __init__(self, config: LimitsConfig, store: LimitsStore) -> None:
        self._config = config
        self._store = store

    def check(self, device_id: str | None) -> None:
        if not device_id or DEVICE_ID_RE.fullmatch(device_id) is None:
            raise LimitsRefused("invalid_device")
        code = self._store.try_accept(
            device_id,
            limit=self._config.device_daily_limit,
            spend_cap=self._config.daily_spend_cap_usd,
            reserve=self._config.max_question_cost_usd,
        )
        if code != "ok":
            raise LimitsRefused(code)

    def release(self, device_id: str | None) -> None:
        if not device_id or DEVICE_ID_RE.fullmatch(device_id) is None:
            return
        self._store.release(device_id, reserve=self._config.max_question_cost_usd)

    def record_run(
        self,
        calls: list[CallTiming],
        embeds: list[EmbedTiming] | None = None,
    ) -> float:
        """Billable model and embed calls; unknown chat models use ``max_question_cost_usd`` (conservative).

        Replaces the per-question reserve added in ``check`` with the measured cost (delta may be negative).
        """
        total = self._bill_calls(calls) + self._bill_embeds(embeds or [])
        reserve = self._config.max_question_cost_usd
        delta = total - reserve
        if delta:
            self._store.add_spend(delta)
        return total

    def _bill_calls(self, calls: list[CallTiming]) -> float:
        total = 0.0
        for call in calls:
            if call.seconds < _CACHE_HIT_SECONDS:
                continue
            if not call.model or call.input_tokens is None:
                continue
            try:
                total += cost_usd(
                    call.model,
                    call.input_tokens,
                    call.output_tokens or 0,
                    reasoning_tokens=call.reasoning_tokens or 0,
                )
            except UnknownModelPrice:
                total += self._config.max_question_cost_usd
        return total

    def _bill_embeds(self, embeds: list[EmbedTiming]) -> float:
        model = _embed_pricing_model(ACTIVE_EMBED_MODEL)
        total = 0.0
        for embed in embeds:
            if embed.seconds < _CACHE_HIT_SECONDS:
                continue
            try:
                total += cost_usd(model, embed.chars, 0)
            except UnknownModelPrice:
                total += self._config.max_question_cost_usd
        return total


def _embed_pricing_model(active: str) -> str:
    model = active
    if model.startswith("deepinfra:"):
        model = model.removeprefix("deepinfra:")
    if "|" in model:
        model = model.split("|", 1)[0]
    return model

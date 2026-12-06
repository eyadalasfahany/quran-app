"""Env-backed caps for fiqh abuse limits (ADR 0108)."""

from __future__ import annotations

import os
from collections.abc import Mapping
from dataclasses import dataclass


@dataclass(frozen=True)
class LimitsConfig:
    daily_spend_cap_usd: float
    device_daily_limit: int
    max_question_cost_usd: float

    @classmethod
    def from_env(cls, environ: Mapping[str, str] | None = None) -> LimitsConfig:
        env = os.environ if environ is None else environ
        return cls(
            daily_spend_cap_usd=_parse_float(env.get("FIQH_DAILY_SPEND_CAP_USD"), "FIQH_DAILY_SPEND_CAP_USD", 1.0),
            device_daily_limit=_parse_int(env.get("FIQH_DEVICE_DAILY_LIMIT"), "FIQH_DEVICE_DAILY_LIMIT", 50),
            max_question_cost_usd=_parse_float(
                env.get("FIQH_MAX_QUESTION_COST_USD"), "FIQH_MAX_QUESTION_COST_USD", 0.10
            ),
        )


def _parse_float(raw: str | None, name: str, default: float) -> float:
    if raw is None or raw == "":
        return default
    try:
        value = float(raw)
    except ValueError as exc:
        raise ValueError(f"{name} must be a number") from exc
    if value < 0:
        raise ValueError(f"{name} must not be negative")
    return value


def _parse_int(raw: str | None, name: str, default: int) -> int:
    if raw is None or raw == "":
        return default
    try:
        value = int(raw)
    except ValueError as exc:
        raise ValueError(f"{name} must be an integer") from exc
    if value < 0:
        raise ValueError(f"{name} must not be negative")
    return value

import pytest

from core.limits_config import LimitsConfig


def test_defaults_when_env_unset():
    cfg = LimitsConfig.from_env({})
    assert cfg.daily_spend_cap_usd == 1.0
    assert cfg.device_daily_limit == 50
    assert cfg.max_question_cost_usd == 0.10


def test_reads_explicit_env_values():
    cfg = LimitsConfig.from_env(
        {
            "FIQH_DAILY_SPEND_CAP_USD": "2.5",
            "FIQH_DEVICE_DAILY_LIMIT": "10",
            "FIQH_MAX_QUESTION_COST_USD": "0.25",
        }
    )
    assert cfg.daily_spend_cap_usd == 2.5
    assert cfg.device_daily_limit == 10
    assert cfg.max_question_cost_usd == 0.25


@pytest.mark.parametrize(
    "key,value",
    [
        ("FIQH_DAILY_SPEND_CAP_USD", "-1"),
        ("FIQH_DEVICE_DAILY_LIMIT", "-1"),
        ("FIQH_MAX_QUESTION_COST_USD", "-0.01"),
    ],
)
def test_negative_values_raise(key, value):
    with pytest.raises(ValueError, match="must not be negative"):
        LimitsConfig.from_env({key: value})


@pytest.mark.parametrize(
    "key,value",
    [
        ("FIQH_DAILY_SPEND_CAP_USD", "abc"),
        ("FIQH_DEVICE_DAILY_LIMIT", "1.5"),
        ("FIQH_MAX_QUESTION_COST_USD", "x"),
    ],
)
def test_non_numeric_values_raise(key, value):
    with pytest.raises(ValueError):
        LimitsConfig.from_env({key: value})

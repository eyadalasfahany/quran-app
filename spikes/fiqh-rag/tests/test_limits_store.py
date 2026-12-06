from datetime import UTC, datetime

import pytest

from core.limits_store import LimitsStore

DEVICE_A = "0" * 64
DEVICE_B = "1" * 64
DAY_ONE = "2026-12-05"
DAY_TWO = "2026-12-06"


def test_increment_and_count_per_device_per_day(tmp_path):
    store = LimitsStore(tmp_path / "limits.sqlite")
    assert store.device_count(DEVICE_A) == 0
    assert store.increment_device(DEVICE_A, DAY_ONE) == 1
    assert store.increment_device(DEVICE_A, DAY_ONE) == 2
    assert store.device_count(DEVICE_A, DAY_ONE) == 2


def test_two_devices_are_independent(tmp_path):
    store = LimitsStore(tmp_path / "limits.sqlite")
    store.increment_device(DEVICE_A, DAY_ONE)
    store.increment_device(DEVICE_A, DAY_ONE)
    store.increment_device(DEVICE_B, DAY_ONE)
    assert store.device_count(DEVICE_A, DAY_ONE) == 2
    assert store.device_count(DEVICE_B, DAY_ONE) == 1


def test_spend_add_accumulates(tmp_path):
    store = LimitsStore(tmp_path / "limits.sqlite")
    assert store.spend_today(DAY_ONE) == 0.0
    assert store.add_spend(0.01, DAY_ONE) == pytest.approx(0.01)
    assert store.add_spend(0.02, DAY_ONE) == pytest.approx(0.03)
    assert store.spend_today(DAY_ONE) == pytest.approx(0.03)


def test_day_rollover_with_mocked_clock(tmp_path):
    current = {"day": DAY_ONE}

    def clock() -> datetime:
        return datetime.strptime(current["day"], "%Y-%m-%d").replace(tzinfo=UTC)

    store = LimitsStore(tmp_path / "limits.sqlite", clock=clock)
    assert store.utc_day() == DAY_ONE
    store.increment_device(DEVICE_A, DAY_ONE)
    store.add_spend(0.04, DAY_ONE)

    current["day"] = DAY_TWO
    assert store.utc_day() == DAY_TWO
    assert store.device_count(DEVICE_A) == 0
    assert store.increment_device(DEVICE_A) == 1
    assert store.add_spend(0.05) == pytest.approx(0.05)
    assert store.spend_today() == pytest.approx(0.05)
    assert store.device_count(DEVICE_A, DAY_ONE) == 1
    assert store.spend_today(DAY_ONE) == pytest.approx(0.04)


def test_try_accept_at_limit_returns_device_limit_without_increment(tmp_path):
    store = LimitsStore(tmp_path / "limits.sqlite")
    assert store.try_accept(DEVICE_A, limit=2, spend_cap=10.0, reserve=0.10) == "ok"
    assert store.try_accept(DEVICE_A, limit=2, spend_cap=10.0, reserve=0.10) == "ok"
    assert store.device_count(DEVICE_A) == 2
    assert store.try_accept(DEVICE_A, limit=2, spend_cap=10.0, reserve=0.10) == "device_limit"
    assert store.device_count(DEVICE_A) == 2


def test_two_sequential_accepts_under_limit_one_second_is_device_limit(tmp_path):
    store = LimitsStore(tmp_path / "limits.sqlite")
    assert store.try_accept(DEVICE_A, limit=1, spend_cap=10.0, reserve=0.10) == "ok"
    assert store.device_count(DEVICE_A) == 1
    assert store.try_accept(DEVICE_A, limit=1, spend_cap=10.0, reserve=0.10) == "device_limit"
    assert store.device_count(DEVICE_A) == 1

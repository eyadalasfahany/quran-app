import pytest

from core.call_timing import CallTiming
from core.embed_timing import EmbedTiming
from core.limits_config import LimitsConfig
from core.limits_gate import LimitsGate, LimitsRefused
from core.limits_store import LimitsStore

DEEPSEEK_0731 = "deepinfra:deepseek-ai/DeepSeek-V4-Flash-0731"
DEVICE = "a" * 64
OTHER = "b" * 64


def gate(tmp_path, *, device_limit=50, spend_cap=1.0, max_question=0.10) -> tuple[LimitsGate, LimitsStore]:
    config = LimitsConfig(spend_cap, device_limit, max_question)
    store = LimitsStore(tmp_path / "limits.sqlite")
    return LimitsGate(config, store), store


def test_invalid_device_id_raises_and_does_not_increment(tmp_path):
    g, store = gate(tmp_path)
    with pytest.raises(LimitsRefused) as exc:
        g.check("not-hex")
    assert exc.value.code == "invalid_device"
    assert store.device_count(DEVICE) == 0


def test_device_at_limit_refuses_without_increment(tmp_path):
    g, store = gate(tmp_path, device_limit=2)
    g.check(DEVICE)
    g.check(DEVICE)
    before = store.device_count(DEVICE)
    with pytest.raises(LimitsRefused) as exc:
        g.check(DEVICE)
    assert exc.value.code == "device_limit"
    assert store.device_count(DEVICE) == before


def test_spend_at_cap_with_reserve_refuses_without_increment(tmp_path):
    g, store = gate(tmp_path, spend_cap=1.0, max_question=0.10)
    store.add_spend(0.95)
    before = store.device_count(DEVICE)
    with pytest.raises(LimitsRefused) as exc:
        g.check(DEVICE)
    assert exc.value.code == "spend_cap"
    assert store.device_count(DEVICE) == before


def test_under_caps_increments_device_and_reserves_spend(tmp_path):
    g, store = gate(tmp_path, device_limit=5, spend_cap=10.0, max_question=0.10)
    assert store.device_count(DEVICE) == 0
    assert store.spend_today() == 0.0
    g.check(DEVICE)
    assert store.device_count(DEVICE) == 1
    assert store.spend_today() == pytest.approx(0.10)
    g.check(OTHER)
    assert store.device_count(OTHER) == 1
    assert store.spend_today() == pytest.approx(0.20)


def test_record_run_bills_deepseek_input_tokens_and_replaces_reserve(tmp_path):
    g, store = gate(tmp_path, max_question=0.10)
    g.check(DEVICE)
    assert store.spend_today() == pytest.approx(0.10)
    added = g.record_run(
        [
            CallTiming(
                DEEPSEEK_0731,
                "node",
                "hanafi",
                1.0,
                1_000_000,
                0,
                None,
                None,
            )
        ]
    )
    assert added == pytest.approx(0.06)
    assert store.spend_today() == pytest.approx(0.06)


def test_record_run_skips_cache_hits(tmp_path):
    g, store = gate(tmp_path, max_question=0.10)
    g.check(DEVICE)
    added = g.record_run(
        [
            CallTiming(DEEPSEEK_0731, "n", None, 0.001, 1_000_000, 0, None, None),
            CallTiming(DEEPSEEK_0731, "n", None, 1.0, 1_000_000, 0, None, None),
        ]
    )
    assert added == pytest.approx(0.06)
    assert store.spend_today() == pytest.approx(0.06)


def test_record_run_skips_fast_embed_and_bills_slow_embed(tmp_path):
    g, store = gate(tmp_path, max_question=0.10)
    g.check(DEVICE)
    added = g.record_run(
        [],
        [
            EmbedTiming("embed_query", 1, 1_000_000, 0.001),
            EmbedTiming("embed_query", 1, 1_000_000, 0.5),
        ],
    )
    assert added == pytest.approx(0.015)
    assert store.spend_today() == pytest.approx(0.015)

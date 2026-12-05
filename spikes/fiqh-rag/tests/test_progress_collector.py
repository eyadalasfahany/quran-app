"""ProgressCollector: stages the reader shows, dropped stages, times relative to the start, copies on read."""

from core.progress_collector import ProgressCollector
from tests.fake_graph import ManualClock


def test_shown_stages_are_kept_with_branch_and_time_since_start():
    clock = ManualClock(now=100.0)
    collector = ProgressCollector(clock)
    clock.advance(0.25)
    collector.add({"stage": "retrieve", "branch": "hanafi"})
    clock.advance(1.5)
    collector.add({"stage": "summarize", "branch": None})
    assert collector.snapshot() == [
        {"stage": "retrieve", "branch": "hanafi", "at_ms": 250},
        {"stage": "summarize", "branch": None, "at_ms": 1750},
    ]


def test_stages_without_a_message_are_dropped():
    collector = ProgressCollector(ManualClock())
    collector.add({"stage": "context", "branch": "maliki"})  # instant step: no wording, not an event
    collector.add({"branch": "maliki"})  # no stage at all
    assert collector.snapshot() == []


def test_missing_branch_is_null():
    collector = ProgressCollector(ManualClock())
    collector.add({"stage": "judge"})
    assert collector.snapshot()[0]["branch"] is None


def test_snapshot_is_a_copy():
    collector = ProgressCollector(ManualClock())
    collector.add({"stage": "rank", "branch": "shafii"})
    taken = collector.snapshot()
    taken[0]["stage"] = "changed"
    assert collector.snapshot()[0]["stage"] == "rank"

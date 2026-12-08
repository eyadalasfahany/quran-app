"""Phase timing and the memory stop: a phase over the limit raises, and a phase is recorded with its seconds and peak."""

import pytest

from core.phase_clock import MemoryLimitExceeded, PhaseClock


def test_a_phase_is_recorded_with_its_seconds_and_peak():
    clock = PhaseClock(limit_mb=10**9)
    with clock.phase("step"):
        sum(range(1000))
    assert clock.phases[0]["phase"] == "step"
    assert clock.phases[0]["seconds"] >= 0 and clock.phases[0]["peak_rss_mb"] > 0


def test_a_limit_below_the_current_peak_stops_the_phase():
    clock = PhaseClock(limit_mb=0)
    with pytest.raises(MemoryLimitExceeded), clock.phase("too big"):
        pass

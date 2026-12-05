"""p50, p95 and max of call times (nearest rank)."""

import pytest

from core.timing_summary import summarise


def test_no_calls_gives_no_summary():
    assert summarise([]) is None


def test_one_call_is_all_three_numbers():
    assert summarise([2.5]) == {"p50": 2.5, "p95": 2.5, "max": 2.5}


def test_nearest_rank_percentiles_of_twenty_calls():
    seconds = [float(n) for n in range(1, 21)]  # 1..20, given out of order below
    shuffled = seconds[::-1]
    assert summarise(shuffled) == {"p50": 10.0, "p95": 19.0, "max": 20.0}


@pytest.mark.parametrize("n", [2, 3, 7, 100])
def test_the_maximum_is_always_the_largest_and_p95_never_exceeds_it(n):
    seconds = [((k * 37) % n) + 0.5 for k in range(n)]
    s = summarise(seconds)
    assert s["max"] == max(seconds) and s["p50"] <= s["p95"] <= s["max"]

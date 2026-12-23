"""Band assignment: counts and exact shares on their boundaries. Numbers only, no text."""

from fractions import Fraction

import pytest

from core.band import Band
from core.measure_bands import SHARE_BAND, SPREAD_BAND


@pytest.mark.parametrize(
    "value,label",
    [
        (1, "1"),
        (2, "2-5"),
        (5, "2-5"),
        (6, "6-30"),
        (30, "6-30"),
        (31, "31-100"),
        (100, "31-100"),
        (101, ">100"),
        (5000, ">100"),
    ],
)
def test_spread_bands_include_their_upper_bound(value, label):
    assert SPREAD_BAND.label_of(value) == label


def test_share_bands_use_exact_boundaries():
    total = 413000  # 0.001% of it is 4.13 passages: 4 passages is in the lowest band
    assert SHARE_BAND.label_of(Fraction(4, total)) == "<=0.001%"
    assert SHARE_BAND.label_of(Fraction(1, 100000)) == "<=0.001%"
    assert SHARE_BAND.label_of(Fraction(1, 100000) + Fraction(1, 10**9)) == "<=0.01%"
    assert SHARE_BAND.label_of(Fraction(1, 100)) == "<=1%"
    assert SHARE_BAND.label_of(Fraction(1, 100) + Fraction(1, 10**9)) == ">1%"


def test_a_value_of_zero_or_less_is_refused():
    with pytest.raises(ValueError):
        SPREAD_BAND.label_of(0)
    with pytest.raises(ValueError):
        SHARE_BAND.label_of(Fraction(-1, 2))


def test_a_band_list_must_end_open_and_increase():
    with pytest.raises(ValueError):
        Band(((Fraction(1), "a"), (Fraction(2), "b")))
    with pytest.raises(ValueError):
        Band(((Fraction(2), "a"), (Fraction(1), "b"), (None, "c")))
    assert Band(((Fraction(1), "a"), (None, "b"))).labels == ["a", "b"]

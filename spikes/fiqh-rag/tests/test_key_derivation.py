"""Batch keys (developer, 5 Dec 2026): lowercase ASCII letters only, at most 16 from the title; on a clash the first
12 title letters and the author's letters, at most 20 in all; a key still in use raises. No digits, no «-»."""

import re

import pytest

from select_library_batch import author_letters, base_key, key_for

KEY = re.compile(r"[a-z]+")


def test_key_is_lowercase_letters_from_the_title_part():
    assert base_key("0483IbnAhmadSarakhsi.Mabsut") == "mabsut"
    assert base_key("0684ShihabDinQarafi.Dhakhira") == "dhakhira"


def test_digits_and_dashes_in_the_title_are_dropped():
    assert base_key("0500A.Kitab2-Part") == "kitabpart"
    assert KEY.fullmatch(base_key("0500A.Kitab2-Part"))


def test_a_long_title_gives_at_most_16_letters():
    key = base_key("0684ShihabDinQarafi.HidayaFiSharhBidayaTawil-Extra")
    assert key == "hidayafisharhbid"
    assert len(key) == 16 and KEY.fullmatch(key)


def test_no_clash_keeps_the_plain_key():
    assert key_for("0463IbnCabdBarr.KafiFiFiqh", taken={"mabsut"}) == "kafififiqh"


def test_a_clash_appends_the_authors_letters_from_the_uri():
    # the example from the developer's rule: 0684Qarafi → qarafi
    assert author_letters("0684Qarafi.Dhakhira") == "qarafi"
    assert key_for("0684Qarafi.Dhakhira", taken={"dhakhira"}) == "dhakhiraqarafi"


def test_a_clash_cuts_the_title_to_12_and_the_whole_key_to_20():
    key = key_for("0684ShihabDinQarafi.Mabsut", taken={"mabsut"})
    assert key == "mabsutshihabdinqaraf"  # 6 title letters, then the author's letters, cut at 20
    assert len(key) == 20 and KEY.fullmatch(key)
    long = key_for("0684ShihabDinQarafi.HidayaFiSharhBidaya", taken={"hidayafisharhbid"})
    assert long == "hidayafishar" + "shihabdinqarafi"[:8]
    assert len(long) == 20


def test_a_key_still_in_use_raises():
    with pytest.raises(ValueError):
        key_for("0684Qarafi.Dhakhira", taken={"dhakhira", "dhakhiraqarafi"})

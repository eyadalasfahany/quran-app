"""LinkThresholdFile: links/thresholds.json when present, else the starting values with the source said out loud."""

import json

import pytest

from core.link_threshold_file import LinkThresholdFile
from core.link_thresholds import AYAH_MIN_WORDS, HADITH_MIN_WORDS, MAX_HADITH_SPREAD

VALUES = {"n_quran": 4, "n_hadith": 9, "max_hadith_spread": 60, "hadith_links": True}


def test_without_a_file_the_defaults_are_used_and_named(tmp_path):
    loaded = LinkThresholdFile(tmp_path / "thresholds.json").load()
    assert loaded["source"].startswith("defaults")
    assert (loaded["n_quran"], loaded["n_hadith"], loaded["max_hadith_spread"]) == (
        AYAH_MIN_WORDS,
        HADITH_MIN_WORDS,
        MAX_HADITH_SPREAD,
    )


def test_a_file_with_the_keys_at_top_level_is_read_and_its_path_is_the_source(tmp_path):
    path = tmp_path / "thresholds.json"
    path.write_text(json.dumps({**VALUES, "max_library_share": 0.1}), encoding="utf-8")
    loaded = LinkThresholdFile(path).load()
    assert {k: loaded[k] for k in VALUES} == VALUES
    assert loaded["source"] == str(path)


def test_a_file_with_the_keys_under_thresholds_is_read(tmp_path):
    path = tmp_path / "thresholds.json"
    path.write_text(json.dumps({"thresholds": VALUES}), encoding="utf-8")
    assert {k: LinkThresholdFile(path).load()[k] for k in VALUES} == VALUES


def test_a_file_missing_a_key_is_an_error_not_a_default(tmp_path):
    path = tmp_path / "thresholds.json"
    path.write_text(json.dumps({"n_quran": 4, "n_hadith": 9}), encoding="utf-8")
    with pytest.raises(ValueError, match="max_hadith_spread"):
        LinkThresholdFile(path).load()


def test_a_threshold_below_one_is_refused(tmp_path):
    path = tmp_path / "thresholds.json"
    path.write_text(json.dumps({**VALUES, "n_quran": 0}), encoding="utf-8")
    with pytest.raises(ValueError):
        LinkThresholdFile(path).load()


def test_hadith_links_must_be_true_or_false(tmp_path):
    path = tmp_path / "thresholds.json"
    path.write_text(json.dumps({**VALUES, "hadith_links": 1}), encoding="utf-8")
    with pytest.raises(TypeError):
        LinkThresholdFile(path).load()


def test_the_defaults_keep_hadith_links_on(tmp_path):
    assert LinkThresholdFile(tmp_path / "thresholds.json").load()["hadith_links"] is True

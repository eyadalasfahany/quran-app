"""The segmenter without the model: the offset mapping is pure code, and the cache sends only misses to the model."""

import pytest

from core.segmenter import Segmenter, _breaks_from_labels, model_words


def test_punctuation_only_tokens_give_no_model_word():
    text = "أ ... ب، ج"
    assert [w for w, _ in model_words(text)] == ["أ", "ب", "ج"]


def test_a_word_labelled_one_breaks_at_the_end_of_its_token():
    text = "أ ... ب، ج د"
    assert _breaks_from_labels(text, [1, 0, 0, 0]) == [1]  # «أ» ends a sentence; the «...» token adds no word
    assert _breaks_from_labels(text, [0, 1, 0, 0]) == [text.index("،") + 1]  # the token «ب،» ends after the comma


def test_the_last_model_word_never_gives_a_break():
    text = "كلمة واحدة"
    assert _breaks_from_labels(text, [1, 1]) == [len("كلمة")]


def test_a_token_with_punctuation_inside_maps_to_its_own_end():
    text = "أ-ب، ج"
    assert model_words(text) == [("أب", 4), ("ج", len(text))]
    assert _breaks_from_labels(text, [1, 0]) == [4]


def test_labels_must_match_the_model_words():
    with pytest.raises(ValueError):
        _breaks_from_labels("أ ب ج", [1, 0])


def test_only_cache_misses_reach_the_model(tmp_path):
    seg = Segmenter(tmp_path / "breaks.sqlite")
    calls: list[list[str]] = []

    def stub(texts: list[str]) -> list[list[int]]:
        calls.append(list(texts))
        return [[1] for _ in texts]

    seg._predict = stub
    assert seg.breaks(["أ ب", "ج د", "أ ب"]) == [[1], [1], [1]]
    assert calls == [["أ ب", "ج د"]]  # one batch, the repeated text once
    assert seg.breaks(["أ ب", "هـ و"]) == [[1], [1]]
    assert calls[-1] == ["هـ و"]
    assert seg.breaks(["ج د"]) == [[1]] and len(calls) == 2  # all cached: no model call
    assert seg.breaks([]) == [] and len(calls) == 2


def test_cached_offsets_survive_a_new_segmenter(tmp_path):
    first = Segmenter(tmp_path / "breaks.sqlite")
    first._predict = lambda texts: [[3] for _ in texts]
    assert first.breaks(["أ ب ج"]) == [[3]]
    second = Segmenter(tmp_path / "breaks.sqlite")

    def must_not_run(texts):
        raise AssertionError("cached text went to the model")

    second._predict = must_not_run
    assert second.breaks(["أ ب ج"]) == [[3]]

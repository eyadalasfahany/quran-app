"""Which Itqan ayahs are confirmed (itqan_confirm): slots against aligner words, and the file written. Placeholder numbers."""

import json

import pytest

from recitation_align.itqan_confirm import agrees, write
from recitation_align.itqan_published import _read_confirmed


def labelled(index, start):
    """A correctly labelled slot: position and end_position equal index + 1."""
    return {"start_ms": start, "end_ms": start + 500, "position": index + 1, "end_position": index + 1, "text": "w"}


def doubtful(start):
    """A slot Itqan could not place: null position."""
    return {"start_ms": start, "end_ms": start + 500, "position": None, "end_position": None, "text": "w"}


def seg(position, start):
    """One aligner word segment [position, start_ms, end_ms]."""
    return [position, start, start + 500]


def segs(starts):
    """Aligner segments 1..N with these starts."""
    return [seg(i + 1, s) for i, s in enumerate(starts)]


def test_agrees_when_count_positions_and_starts_match():
    slots = [labelled(0, 0), labelled(1, 1000), labelled(2, 2000)]
    assert agrees(slots, segs([0, 1000, 2000])) is True


def test_the_first_word_start_is_never_compared():
    assert agrees([doubtful(5000), doubtful(1000)], segs([0, 1000])) is True


def test_a_far_off_correctly_labelled_word_that_is_not_a_neighbour_does_not_reject():
    slots = [labelled(0, 0), labelled(1, 1000), labelled(2, 2000), labelled(3, 3000), doubtful(4000)]
    assert agrees(slots, segs([0, 1000, 5000, 3000, 4000])) is True  # index 2 is far off; not a neighbour of index 4


def test_a_far_off_doubtful_slot_rejects():
    slots = [labelled(0, 0), labelled(1, 1000), doubtful(2000), labelled(3, 3000)]
    assert agrees(slots, segs([0, 1000, 4000, 3000])) is False  # the doubtful index 2 is 2000 ms off


def test_a_far_off_neighbour_of_a_doubtful_slot_rejects():
    slots = [labelled(0, 0), labelled(1, 1000), doubtful(2000), labelled(3, 3000)]
    assert agrees(slots, segs([0, 2500, 2000, 3000])) is False  # neighbour index 1 is 1500 ms off
    assert agrees(slots, segs([0, 1000, 2000, 5000])) is False  # neighbour index 3 is 2000 ms off


def test_a_neighbour_within_the_tolerance_does_not_reject():
    slots = [labelled(0, 0), labelled(1, 1000), doubtful(2000), labelled(3, 3000)]
    assert agrees(slots, segs([0, 2000, 2000, 4000])) is True  # both neighbours exactly 1000 ms off


def test_with_no_doubtful_slot_every_word_after_the_first_is_checked():
    slots = [labelled(0, 0), labelled(1, 1000), labelled(2, 2000), labelled(3, 3000)]
    assert agrees(slots, segs([0, 1000, 2000, 5000])) is False
    assert agrees(slots, segs([0, 1000, 2000, 3000])) is True


def test_a_different_length_rejects():
    assert agrees([labelled(0, 0), labelled(1, 1000)], segs([0, 1000, 2000])) is False
    assert agrees([labelled(0, 0)], segs([0, 1000])) is False
    assert agrees([], []) is False
    assert agrees([labelled(0, 0)], []) is False


@pytest.mark.parametrize("positions", [[1, 3], [2, 1], [1, 1]])
def test_positions_must_be_one_to_n_in_order(positions):
    segments = [[positions[0], 0, 500], [positions[1], 1000, 1500]]
    assert agrees([labelled(0, 0), labelled(1, 1000)], segments) is False


def test_write_sorts_dedupes_and_writes_the_format(tmp_path):
    path = tmp_path / "itqan-11.json"
    write(path, 11, ["2:26", "2:2", "10:1", "2:2"], [3, 1, 3])
    text = path.read_text(encoding="utf-8")
    assert text == json.dumps({"schema": 1, "recitation_id": 11, "ayahs": ["2:2", "2:26", "10:1"],
                               "tails": [1, 3]}, indent=1) + "\n"
    assert "\r" not in text


def test_the_written_file_reads_back_through_the_published_loader(tmp_path):
    path = tmp_path / "itqan-11.json"
    write(path, 11, ["2:26", "3:1"], [1])
    assert _read_confirmed(path, 11) == (frozenset({"2:26", "3:1"}), frozenset({1}))

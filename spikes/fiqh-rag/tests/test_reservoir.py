"""Reservoir sampling: the sample has the asked size (or the whole stream when shorter), the same seed picks the same
items, another seed picks others, and an item's chance is the same for every position (checked over many seeds)."""

from collections import Counter

import pytest

from core.reservoir import Reservoir


def kept_indices(size: int, seed: int, length: int) -> list[int]:
    r = Reservoir(size, seed)
    slots: dict[int, int] = {}
    for i in range(length):
        slot = r.slot_for_next()
        if slot is not None:
            slots[slot] = i
    return sorted(slots.values())


def test_the_sample_has_the_asked_size_and_a_short_stream_is_kept_whole():
    assert len(kept_indices(5, 1, 100)) == 5
    assert kept_indices(5, 1, 3) == [0, 1, 2]


def test_the_same_seed_gives_the_same_sample_and_another_seed_does_not():
    assert kept_indices(5, 7, 200) == kept_indices(5, 7, 200)
    assert kept_indices(5, 7, 200) != kept_indices(5, 8, 200)


def test_every_position_has_the_same_chance_of_being_kept():
    hits: Counter = Counter()
    for seed in range(400):
        hits.update(kept_indices(2, seed, 10))
    # each of the 10 items is kept in 2/10 of the runs: 80 of 400, with a small tolerance for chance
    assert all(55 <= hits[i] <= 105 for i in range(10)), hits


def test_a_size_below_one_is_refused():
    with pytest.raises(ValueError):
        Reservoir(0, 1)

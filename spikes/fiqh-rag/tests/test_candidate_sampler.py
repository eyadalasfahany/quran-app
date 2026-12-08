"""Seeded sampling: the same seed and population give the same picks, whatever order the runs came in; each stratum
gives at most the asked number; empty strata give nothing. Placeholder runs only."""

from core.candidate import Piece
from core.candidate_sampler import CandidateSampler
from core.linked_run import LinkedRun


def run(passage: int, start: int) -> LinkedRun:
    piece = Piece(start, start + 4, "1:1")
    return LinkedRun("ayah", 4, passage, start, start + 4, (piece,), start_key=passage * 100 + start)


POP = [run(p, s) for p in range(30) for s in (0, 5)]


def test_the_same_seed_and_population_give_the_same_picks():
    a = CandidateSampler(20261208, 10).sample([("s", POP)])
    b = CandidateSampler(20261208, 10).sample([("s", POP)])
    assert a == b and len(a) == 10


def test_the_order_the_runs_were_found_in_does_not_change_the_picks():
    a = CandidateSampler(7, 10).sample([("s", POP)])
    b = CandidateSampler(7, 10).sample([("s", list(reversed(POP)))])
    assert a == b


def test_a_small_stratum_gives_all_its_runs_and_an_empty_one_gives_none():
    picks = CandidateSampler(1, 40).sample([("small", POP[:3]), ("empty", [])])
    assert len(picks) == 3
    assert {name for name, _ in picks} == {"small"}


def test_strata_are_drawn_in_order_from_one_generator():
    two = CandidateSampler(3, 5).sample([("a", POP), ("b", POP)])
    names = [name for name, _ in two]
    assert names == ["a"] * 5 + ["b"] * 5
    assert CandidateSampler(3, 5).sample([("a", POP), ("b", POP)]) == two


def test_a_different_seed_gives_different_picks():
    assert CandidateSampler(1, 10).sample([("s", POP)]) != CandidateSampler(2, 10).sample([("s", POP)])

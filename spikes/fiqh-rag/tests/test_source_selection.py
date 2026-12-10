"""The source sheet's selection (ADR 0114): parsing a request, the default, and what it lets through."""

import pytest

from core.branches import BRANCHES
from core.source_selection import MAX_EXCLUDED, SourceSelection


def test_an_empty_selection_is_everything():
    assert SourceSelection.parse({}) == SourceSelection()
    assert SourceSelection().is_everything


def test_every_branch_ticked_is_the_same_as_none_named():
    selection = SourceSelection.parse({"branches": list(reversed(BRANCHES))})
    assert selection is not None and selection.branches is None and selection.is_everything


def test_branches_keep_the_order_of_branches():
    selection = SourceSelection.parse({"branches": ["fatwas", "hanafi"]})
    assert selection is not None and selection.branches == ("hanafi", "fatwas")
    assert not selection.is_everything


def test_left_out_books_and_authors_are_kept_and_exclude():
    selection = SourceSelection.parse({"excluded_books": ["كتاب أ"], "excluded_authors": ["مفتٍ ب"]})
    assert selection is not None and selection.excludes and not selection.is_everything
    assert not selection.allows("كتاب أ", "مؤلف")
    assert not selection.allows("", "مفتٍ ب")
    assert selection.allows("كتاب ج", "مؤلف")


@pytest.mark.parametrize(
    "body",
    [
        "hanafi",
        [],
        {"branches": []},
        {"branches": ["hanafi", "hanafi"]},
        {"branches": ["zahiri"]},
        {"branches": "hanafi"},
        {"excluded_books": "كتاب"},
        {"excluded_books": [""]},
        {"excluded_authors": [3]},
        {"excluded_books": ["ك"] * (MAX_EXCLUDED + 1)},
        {"other": []},
    ],
)
def test_a_malformed_selection_is_refused(body):
    assert SourceSelection.parse(body) is None


def test_to_json_round_trips():
    selection = SourceSelection.parse({"branches": ["maliki"], "excluded_books": ["ب", "أ"]})
    assert selection is not None
    assert SourceSelection.parse(selection.to_json()) == selection

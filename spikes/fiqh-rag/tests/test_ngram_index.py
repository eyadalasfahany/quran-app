"""The n-gram index keeps every owner, never crosses a document, and applies the spread cap and the skip keys.
Synthetic placeholder words only."""

from core.corpus_entry import CorpusEntry  # noqa: F401  (documents the corpus type the matchers take)
from core.ngram_index import NgramIndex
from core.word_stream import WordStream


def stream_of(docs: list[list[int]]) -> WordStream:
    s = WordStream()
    for doc, ids in enumerate(docs):
        s.extend(ids, doc)
    return s


def test_every_owner_of_an_ngram_is_kept():
    s = stream_of([[1, 2, 3, 9], [7, 1, 2, 3], [1, 2, 3, 3]])
    index = NgramIndex(s, 3)
    assert index.positions([1, 2, 3]) == [0, 5, 8]
    assert index.positions([9, 9, 9]) == []


def test_an_ngram_never_crosses_a_document_boundary():
    s = stream_of([[1, 2], [3, 4]])
    index = NgramIndex(s, 2)
    assert index.positions([2, 3]) == []
    assert index.positions([3, 4]) == [2]


def test_a_longer_sequence_is_verified_inside_one_document():
    s = stream_of([[1, 2, 3], [4, 5, 6]])
    index = NgramIndex(s, 2)
    assert index.positions([1, 2, 3]) == [0]
    assert index.positions([2, 3, 4]) == []


def test_spread_cap_drops_an_ngram_in_too_many_documents():
    s = stream_of([[1, 2], [1, 2], [1, 2], [5, 6]])
    assert NgramIndex(s, 2, max_spread=3).positions([1, 2]) == [0, 2, 4]
    assert NgramIndex(s, 2, max_spread=2).positions([1, 2]) == []
    assert NgramIndex(s, 2, max_spread=2).positions([5, 6]) == [6]


def test_spread_counts_documents_not_occurrences():
    s = stream_of([[1, 2, 1, 2, 1, 2], [3]])
    assert NgramIndex(s, 2, max_spread=1).positions([1, 2]) == [0, 2, 4]


def test_skip_keys_leave_those_ngrams_out():
    s = stream_of([[1, 2], [3, 4]])
    skip = frozenset({hash((1, 2))})
    index = NgramIndex(s, 2, skip_keys=skip)
    assert index.positions([1, 2]) == []
    assert index.positions([3, 4]) == [2]

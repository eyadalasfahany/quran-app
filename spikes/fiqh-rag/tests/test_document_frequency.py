"""Passages (not occurrences) that hold each n-gram of a key set, and the spread profile of an index. Placeholder ids."""

from core.document_frequency import DocumentFrequency
from core.ngram_index import NgramIndex
from core.spread_profile import SpreadProfile
from core.word_stream import WordStream


def test_an_ngram_is_counted_once_per_passage_however_often_it_occurs():
    keys = frozenset({hash((1, 2)), hash((2, 3))})
    df = DocumentFrequency(2, keys)
    df.add_passage([1, 2, 1, 2, 3])
    df.add_passage([9, 9])
    df.add_passage([2, 3])
    assert df.count(hash((1, 2))) == 1
    assert df.count(hash((2, 3))) == 2
    assert df.count(hash((5, 5))) == 0


def test_spread_profile_bands_the_documents_of_each_ngram():
    stream = WordStream()
    stream.extend([1, 2], doc=0)
    stream.extend([1, 2], doc=1)
    stream.extend([1, 2], doc=2)
    stream.extend([7, 8], doc=3)
    index = NgramIndex(stream, 2)
    profile = SpreadProfile(index, ceiling=2).summary()
    assert profile["by_band"]["2-5"] == {"ngrams": 1, "positions": 3}
    assert profile["by_band"]["1"] == {"ngrams": 1, "positions": 1}
    assert profile["above_ceiling"] == {"ngrams": 1, "positions": 3}

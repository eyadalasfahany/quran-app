"""Per-n counting on a placeholder corpus: all runs, unique (linked), ambiguous, pieces and split runs.
Invented words only («FIXTURE» stands for a word of a verse; the ayat below are made of invented tokens)."""

from core.corpus_entry import CorpusEntry
from core.hadith_matcher import HadithMatcher
from core.match_counter import MatchCounter
from core.quran_matcher import QuranMatcher
from core.word_spans import word_spans
from core.word_vocabulary import WordVocabulary

A = "سعفص قرشت ثخذض ظغبد هوزح طيكل"  # ayah 1:1
B = "منسف ضظغب جحخد ذرزس شصضط عغفق"  # ayah 1:2
C = "ثخذض ظغبد تجمع خطفن"  # ayah 2:1: repeats the words «ثخذض ظغبد» of ayah 1:1
QURAN = [CorpusEntry("quran", "1:1", A), CorpusEntry("quran", "1:2", B), CorpusEntry("quran", "2:1", C)]


def ids_of(vocab: WordVocabulary, text: str) -> list[int]:
    return [vocab.id_of(s.word) for s in word_spans(text)]


def test_a_run_inside_one_ayah_is_linked_and_a_repeated_run_is_ambiguous():
    vocab = WordVocabulary()
    matcher = QuranMatcher(vocab, QURAN, min_words=2)
    counter = MatchCounter()
    linked = counter.add(matcher.candidates(ids_of(vocab, "سعفص قرشت")))
    assert len(linked) == 1 and counter.linked == 1 and counter.ambiguous == 0
    counter.add(matcher.candidates(ids_of(vocab, "ثخذض ظغبد")))  # in 1:1 and 2:1
    assert counter.runs == 2 and counter.ambiguous == 1 and counter.linked == 1
    assert counter.summary()["ambiguous_share"] == 0.5


def test_a_run_across_two_ayat_is_split_into_two_pieces():
    vocab = WordVocabulary()
    matcher = QuranMatcher(vocab, QURAN, min_words=2)
    counter = MatchCounter()
    # the last two words of 1:1 and the first two of 1:2 are not a repeated pair, so the run is unique
    linked = counter.add(matcher.candidates(ids_of(vocab, "هوزح طيكل منسف ضظغب")))
    assert counter.split == 1
    assert [len(c.pieces) for c in linked] == [2]
    assert counter.links == 2 and counter.summary()["links_per_1000_passages"] == 2000.0


def test_a_passage_with_no_run_counts_as_a_passage_only():
    vocab = WordVocabulary()
    matcher = QuranMatcher(vocab, QURAN, min_words=3)
    counter = MatchCounter()
    counter.add(matcher.candidates(ids_of(vocab, "كلمة غير موجودة")))
    s = counter.summary()
    assert (s["passages"], s["passages_with_run"], s["runs"], s["linked_runs"]) == (1, 0, 0, 0)
    assert s["ambiguous_share"] == 0.0 and s["passages_with_link_share"] == 0.0


def test_hadith_copies_in_two_collections_are_two_places():
    vocab = WordVocabulary()
    text = "ابجد هوز حطي كلم نسع فصق"
    hadith = [CorpusEntry("bukhari", "1", text), CorpusEntry("muslim", "7", text)]
    matcher = HadithMatcher(vocab, hadith, min_words=3)
    counter = MatchCounter()
    counter.add(matcher.candidates(ids_of(vocab, "ابجد هوز حطي")))
    assert counter.ambiguous == 1 and counter.linked == 0


def test_one_run_per_passage_span_even_when_the_finder_reports_each_alignment():
    vocab = WordVocabulary()
    matcher = QuranMatcher(vocab, QURAN, min_words=2)
    counter = MatchCounter()
    counter.add(matcher.candidates(ids_of(vocab, "ثخذض ظغبد")))
    assert counter.runs == 1 and counter.ambiguous == 1

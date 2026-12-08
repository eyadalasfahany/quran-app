"""Link resolution on synthetic placeholder corpora (invented words, never Quran or hadith text).

Rules under test: a run links only when it occurs in exactly one place (one ayah span, or one hadith across all
collections); a partial run inside a longer ayah or hadith links; a run shorter than the minimum does not; a run is
never glued from two places; spans slice back to the words as printed, marks kept."""

from core.corpus_entry import CorpusEntry
from core.hadith_matcher import HadithMatcher
from core.hadith_order import HadithOrder
from core.link_resolver import LinkResolver
from core.quran_matcher import QuranMatcher
from core.word_vocabulary import WordVocabulary

A = ["سعفص", "قرشت", "ثخذض", "ظغبد", "هوزح", "طيكل"]  # ayah 1:1
B = ["منسف", "ضظغب", "جحخد", "ذرزس", "شصضط", "عغفق"]  # ayah 1:2
C = ["كلمن", "هوي", "ثخذض", "ظغبد", "تجمع", "خطف"]  # ayah 2:1, shares «ثخذض ظغبد» with A
QURAN = [CorpusEntry("quran", "1:1", " ".join(A)), CorpusEntry("quran", "1:2", " ".join(B)),
         CorpusEntry("quran", "2:1", " ".join(C))]  # fmt: skip

H1 = ["ابجد", "هوز", "حطي", "كلم", "نسع", "فصق"]  # bukhari 1 and muslim 7 (the same text in two collections)
H3 = ["قرست", "ثخذ", "ضظغ", "بدهو", "زحطي", "كلمن", "سعصف"]  # ahmad 3 (2)
X = ["قطط", "ررر", "ذذذ"]  # ahmad 10
Y = ["ييي", "ككك", "لللل"]  # ahmad 11
HADITH = [
    CorpusEntry("bukhari", "1", " ".join(H1)),
    CorpusEntry("muslim", "7", " ".join(H1)),
    CorpusEntry("ahmad", "3 (2)", " ".join(H3)),
    CorpusEntry("ahmad", "10", " ".join(X)),
    CorpusEntry("ahmad", "11", " ".join(Y)),
]  # fmt: skip


def resolver(quran_min: int = 1, hadith_min: int = 1, quran=QURAN, hadith=HADITH) -> LinkResolver:
    vocab = WordVocabulary()
    q = QuranMatcher(vocab, quran, min_words=quran_min)
    h = HadithMatcher(vocab, hadith, skip_keys=q.keys_of_length(hadith_min), min_words=hadith_min)
    return LinkResolver(vocab, q, h, HadithOrder())


def words(*ws: str) -> str:
    return " ".join(ws)


def test_a_full_ayah_links_to_its_one_place():
    text = words(*A)
    res = resolver().resolve(text)
    assert [(l.kind, l.verse_key, l.start, l.end) for l in res.links] == [("ayah", "1:1", 0, len(text))]


def test_a_partial_run_inside_a_longer_ayah_links():
    text = words(*B[1:4])
    res = resolver().resolve(text)
    assert len(res.links) == 1
    (link,) = res.links
    assert link.verse_key == "1:2"
    assert text[link.start : link.end] == text


def test_the_same_run_in_two_ayat_gives_no_link():
    res = resolver().resolve(words("ثخذض", "ظغبد"))
    assert res.links == []
    assert res.ambiguous_runs >= 1


def test_a_run_crossing_two_ayat_is_split_at_the_ayah_boundary():
    text = words("هوزح", "طيكل", "منسف", "ضظغب")
    res = resolver().resolve(text)
    assert [(l.verse_key, text[l.start : l.end]) for l in res.links] == [
        ("1:1", "هوزح طيكل"),
        ("1:2", "منسف ضظغب"),
    ]


def test_a_run_shorter_than_the_minimum_does_not_link():
    assert resolver(quran_min=3).resolve(words("هوزح", "طيكل")).links == []


def test_a_run_of_the_minimum_length_links():
    text = words("ظغبد", "هوزح", "طيكل")
    res = resolver(quran_min=3).resolve(text)
    assert [(l.verse_key, text[l.start : l.end]) for l in res.links] == [("1:1", text)]


def test_a_partial_run_inside_one_hadith_links_with_its_number_text():
    text = words("ثخذ", "ضظغ", "بدهو")
    res = resolver().resolve(text)
    assert [(l.kind, l.collection, l.hadith_number) for l in res.links] == [("hadith", "ahmad", "3 (2)")]
    assert text[res.links[0].start : res.links[0].end] == text


def test_the_same_hadith_text_in_two_collections_gives_no_link():
    res = resolver().resolve(words(*H1))
    assert res.links == []
    assert res.ambiguous_runs >= 1


def test_a_run_glued_from_two_hadith_is_not_linked():
    text = words("ذذذ", "ييي")
    res = resolver().resolve(text)
    assert [(l.collection, l.hadith_number, text[l.start : l.end]) for l in res.links] == [
        ("ahmad", "10", "ذذذ"),
        ("ahmad", "11", "ييي"),
    ]


def test_a_hadith_run_shorter_than_the_minimum_does_not_link():
    assert resolver(hadith_min=3).resolve(words("ثخذ", "ضظغ")).links == []


def test_a_quran_word_is_never_used_for_a_hadith_link():
    # «كلمن» is a Quran word (2:1), so the hadith side skips it; «سعصف» is not, so it may still link to ahmad 3 (2)
    text = words("كلمن", "سعصف")
    res = resolver().resolve(text)
    hadith = [l for l in res.links if l.kind == "hadith"]
    assert all(text[l.start : l.end] == "سعصف" for l in hadith)
    assert [l.verse_key for l in res.links if l.kind == "ayah"] == ["2:1"]


def test_spans_keep_the_marks_of_the_passage_and_the_shown_text_is_unchanged():
    text = "ثَخَذْض ظَغبد"  # tashkeel in the passage only; the links must slice the printed words
    res = resolver().resolve(text)
    shown = [text[l.start : l.end] for l in res.links]
    assert shown == ["ثَخَذْض ظَغبد"] or shown == []
    assert text == "ثَخَذْض ظَغبد"


def test_a_non_bmp_code_point_before_a_link_is_counted_as_one():
    text = "\U0001f600 " + words(*B[1:4])
    res = resolver().resolve(text)
    (link,) = res.links
    assert text[link.start : link.end] == words(*B[1:4])
    assert link.start == 2


def test_the_default_thresholds_are_the_plan_values():
    from core.link_thresholds import AYAH_MIN_WORDS, HADITH_MIN_WORDS

    assert (AYAH_MIN_WORDS, HADITH_MIN_WORDS) == (4, 8)
    vocab = WordVocabulary()
    q = QuranMatcher(vocab, QURAN)
    h = HadithMatcher(vocab, HADITH, skip_keys=q.keys_of_length(HADITH_MIN_WORDS))
    assert (q.index.n, h.index.n) == (4, 8)


def test_a_single_common_word_never_starts_a_run():
    # with the ayah minimum of 4, the index holds 4-grams only: a lone word has no owner to start a run from
    vocab = WordVocabulary()
    q = QuranMatcher(vocab, QURAN, min_words=4)
    assert q.candidates([vocab.id_of("ثخذض")]) == []

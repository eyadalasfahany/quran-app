"""Word spans: parity with measure_dalil.norm_words, spans that slice back to the words, marks kept, and the shown
text never changed. Synthetic placeholder strings only."""

import measure_dalil
from core.normalize import normalize_ar
from core.word_spans import word_spans

SAMPLES = [
    "قَالَ اللَّهُ (1) أَحْمَدُ، ـه إبراهيم",
    "إِنَّ الَّذِي آمَنُوا ٱلْمُؤْمِنُونَ ئ ؤ ة ى",
    "سعفص-قرشت ثخذض؛ ظغبد.هوزح\nطيكل\tمنسف",
    "١٢٣ ٤٥ ۝ ۞ ٱ آ إ أ",
    "",
    "   ",
    "ـــــ ً ٌ ٍ",
    "ءاب ب_ج د،ه و؟ز",
]


def test_words_equal_measure_dalil_norm_words():
    for text in SAMPLES:
        assert [w.word for w in word_spans(text)] == measure_dalil.norm_words(text), text


def test_each_span_slices_back_to_its_word():
    for text in SAMPLES:
        for span in word_spans(text):
            assert normalize_ar(text[span.start : span.end]) == span.word


def test_tashkeel_inside_and_after_a_word_stays_in_its_span():
    text = "قَالَ اللَّهُ"
    spans = word_spans(text)
    assert [text[s.start : s.end] for s in spans] == ["قَالَ", "اللَّهُ"]


def test_digits_footnote_markers_and_punctuation_split_words():
    text = "سعفص(1)قرشت ثخذض،ظغبد"
    assert [w.word for w in word_spans(text)] == ["سعفص", "قرشت", "ثخذض", "ظغبد"]


def test_marks_only_do_not_make_a_word():
    assert word_spans("ً ٌ ـ") == []


def test_code_point_outside_the_bmp_is_one_position():
    text = "\U0001f600 سعفص"
    (span,) = word_spans(text)
    assert span.start == 2 and span.end == 6
    assert text[span.start : span.end] == "سعفص"


def test_spans_are_code_point_offsets_of_the_original_text():
    text = "\U0001f600\U0001f601 قَرشت"
    (span,) = word_spans(text)
    assert text[span.start : span.end] == "قَرشت"


def test_shown_text_is_never_changed():
    text = "سعفصَ ـ قرشت"
    before = text
    spans = word_spans(text)
    assert text == before
    assert "".join(text[s.start : s.end] for s in spans) == "سعفصَقرشت"

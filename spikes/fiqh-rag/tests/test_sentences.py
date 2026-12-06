"""The one sentence rule for every source: punctuation ends a sentence; a line break alone does not, except as a
marked fallback inside a long stretch with no punctuation."""

import itertools

from core.sentences import LONG_STRETCH, long_stretches, on_weak_boundary, sentence_spans, sentence_units


def pieces(text, **kw):
    return [text[s:e] for s, e in sentence_spans(text, **kw)]


def test_a_line_break_in_the_middle_of_a_sentence_does_not_end_it():
    text = "وإن مس صغيرة لا تشتهى أو عجوزا\nلا تشتهى ففيه وجهان. والثاني لا ينتقض."
    assert pieces(text) == ["وإن مس صغيرة لا تشتهى أو عجوزا\nلا تشتهى ففيه وجهان.", "والثاني لا ينتقض."]


def test_a_line_break_after_punctuation_ends_it_even_behind_a_closing_quote():
    assert pieces("قال: «توضئوا منها.»\nوروى جابر مثله.") == ["قال: «توضئوا منها.»", "وروى جابر مثله."]


def test_a_colon_before_a_line_break_introduces_what_follows():
    assert pieces("فأجابت:\nكان النساء يجلسن خلف الرجال.") == ["فأجابت:\nكان النساء يجلسن خلف الرجال."]
    assert len(pieces("فأجابت:\nكان النساء يجلسن خلف الرجال.", colon_ends=True)) == 2


def test_only_the_text_is_cut_never_changed():
    text = "أولها.  ثانيها\nتتمته!   ثالثها؟"
    assert all(p == p.strip() and p in text for p in pieces(text))
    assert "".join(pieces(text)).replace(" ", "").replace("\n", "") == text.replace(" ", "").replace("\n", "")


def test_a_long_stretch_without_punctuation_falls_back_to_line_breaks_and_is_marked_weak():
    line = "كلام طويل بلا علامات ترقيم " * 12  # about 320 chars
    text = "جملة قصيرة.\n" + "\n".join([line.strip()] * 4) + ".\nخاتمة."
    assert len(line) * 4 > LONG_STRETCH
    units = sentence_units(text)
    assert [w for _, _, w in units] == [False, True, True, True, False, False]
    quote = text[units[2][0] : units[2][1]]
    assert on_weak_boundary(text, quote) and not on_weak_boundary(text, "جملة قصيرة.")


def test_a_short_stretch_never_uses_the_fallback():
    assert all(not w for _, _, w in sentence_units("سطر أول\nسطر ثان\nسطر ثالث."))


def test_a_statement_mark_at_a_line_start_ends_a_unit():
    text = "قال المصنف رحمه الله\n* وقال إسحاق ينقض\nكلامٌ تام."
    assert pieces(text, statement_mark="*") == ["قال المصنف رحمه الله", "* وقال إسحاق ينقض\nكلامٌ تام."]
    assert pieces(text) == [text]


def test_a_statement_mark_inside_a_line_does_not_end_a_unit():
    text = "قال كذا * وكذا.\nتمام."
    assert pieces(text, statement_mark="*") == pieces(text)


def test_statement_mark_units_are_not_weak():
    line = "كلام طويل بلا علامات ترقيم " * 14  # about 370 chars
    text = "\n".join([line.strip(), "* " + line.strip(), "* " + line.strip()])
    assert len(text) > LONG_STRETCH
    units = sentence_units(text, statement_mark="*")
    assert len(units) == 3
    for (_, end, weak), (nxt, _, _) in itertools.pairwise(units):
        if text.startswith("*", nxt):
            assert weak is False


LONG = ("كلام طويل بلا علامات ترقيم " * 20).strip()  # about 520 chars, no sentence end
LONG2 = f"{LONG}\n{LONG}"
LONG3 = f"{LONG}\n{LONG}\n{LONG}"


def nonspace(text: str) -> str:
    return "".join(text.split())


def test_model_breaks_split_a_long_piece_and_line_breaks_are_ignored():
    text = LONG3
    assert len(text) > LONG_STRETCH
    first, second = len(LONG), len(LONG) + 1 + len(LONG)
    units = sentence_units(text, breaks=[first, second])
    assert [w for _, _, w in units] == [True, True, False]
    assert [(s, e) for s, e, _ in units] == [(0, first), (first + 1, second), (second + 1, len(text))]


def test_no_model_breaks_means_a_long_piece_is_one_unit_that_is_not_weak():
    text = LONG3
    assert sentence_units(text, breaks=[]) == [(0, len(text), False)]


def test_model_breaks_split_a_short_punctuated_text_too():
    text = "جملة أولى بلا نقطة هنا جملة ثانية."
    assert [text[s:e] for s, e, _ in sentence_units(text, breaks=[len("جملة أولى")])] == [
        "جملة أولى",
        "بلا نقطة هنا جملة ثانية.",
    ]


def test_a_quote_resting_on_a_model_break_is_weak():
    text = LONG3
    quote = text[: len(LONG)]
    assert on_weak_boundary(text, quote, breaks=[len(LONG), len(LONG) * 2 + 1])
    assert not on_weak_boundary(text, text, breaks=[len(LONG), len(LONG) * 2 + 1])  # the whole text: no weak edge


def test_long_stretches_are_exactly_the_pieces_the_line_break_fallback_cuts():
    text = "جملة قصيرة.\n" + LONG3 + ".\nخاتمة.\nقصيرة بلا نقطة\nوأخرى."
    stretches = long_stretches(text)
    assert len(stretches) == 1
    start, end = stretches[0]
    assert text[start:end].startswith(LONG[:20]) and text[start:end].endswith(".")
    inside = [(s, e) for s, e, _ in sentence_units(text) if start <= s < end]
    assert inside[0][0] == start and inside[-1][1] == end  # the fallback cuts exactly this piece
    assert [w for s, e, w in sentence_units(text) if start <= s < end] == [True, True, False]  # last part is not weak
    assert not any(w for s, e, w in sentence_units(text) if not start <= s < end)  # nothing else is weak


def test_units_slice_back_to_the_whole_text_with_and_without_breaks():
    text = "أولها.  ثانيها\n" + LONG2 + "!   ثالثها؟"
    for breaks in (None, [], [len(LONG)]):
        units = sentence_units(text, breaks=breaks)
        assert all(text[s:e] == text[s:e].strip() and text[s:e] for s, e, _ in units)
        assert nonspace("".join(text[s:e] for s, e, _ in units)) == nonspace(text)

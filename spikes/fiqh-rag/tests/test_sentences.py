"""The one sentence rule for every source: punctuation ends a sentence; a line break alone does not, except as a
marked fallback inside a long stretch with no punctuation."""

import itertools

from core.sentences import LONG_STRETCH, on_weak_boundary, sentence_spans, sentence_units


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

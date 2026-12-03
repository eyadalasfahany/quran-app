"""Pointer mode: sentence splitting never changes the text, and a pointer becomes the exact slice it points at."""

from core.passage import Passage
from core.pointer import Pointer
from core.pointer_answer import PointerAnswer
from core.pointer_mode import PointerMode
from core.sentences import sentence_spans

TEXT = "قال أحمد: الوُضُوءُ يَنْتَقِضُ بأكل لحم الإبل.\nوهو قول جابر بن سمرة؛ ورُوي عن غيره. فإن قيل: لِمَ؟ قلنا: للخبر."
FIRST = Passage(
    id="mughni-1", source_type="book", madhhab="hanbali", source="OpenITI", book="المغني",
    author="ابن قدامة", chapter="كتاب الطهارة", title="مسألة", text=TEXT, raw_file="mughni.txt",
)  # fmt: skip
SECOND = Passage(**{**FIRST.__dict__, "id": "mughni-2", "text": "ولا ينقض أكل لحم الغنم بحال. وهذا قول الجمهور."})
STATE = {"question": "س", "branch": "hanbali", "passages": [FIRST, SECOND]}


def claims(*pointers: Pointer, found: bool = True):
    return PointerMode().claims(PointerAnswer(found=found, pointers=list(pointers)), STATE)


def test_sentences_only_cut_the_text_never_change_it():
    spans = sentence_spans(TEXT)
    assert len(spans) == 4
    assert [TEXT[s:e] for s, e in spans][:2] == [
        "قال أحمد: الوُضُوءُ يَنْتَقِضُ بأكل لحم الإبل.",
        "وهو قول جابر بن سمرة؛ ورُوي عن غيره.",  # the semicolon joins, it does not end
    ]
    assert all(TEXT[s:e] == TEXT[s:e].strip() for s, e in spans)  # no stray spaces at the edges


def test_a_colon_introduces_what_follows_unless_the_source_uses_it_as_a_full_stop():
    assert TEXT[slice(*sentence_spans(TEXT)[0])].startswith("قال أحمد: الوُضُوءُ")
    with_colon = sentence_spans(TEXT, colon_ends=True)
    assert len(with_colon) == 7 and TEXT[slice(*with_colon[0])] == "قال أحمد:"


def test_numbers_run_on_across_passages():
    kept, dropped = claims(Pointer(first=1, last=2), Pointer(first=5, last=5))
    assert dropped == []
    assert kept[0].passage_id == "mughni-1"
    assert kept[0].quote == "قال أحمد: الوُضُوءُ يَنْتَقِضُ بأكل لحم الإبل.\nوهو قول جابر بن سمرة؛ ورُوي عن غيره."
    assert kept[1].passage_id == "mughni-2" and kept[1].quote == "ولا ينقض أكل لحم الغنم بحال."
    assert "<5> ولا ينقض" in PointerMode().prompt(STATE)


def test_bad_pointers_are_dropped():
    kept, dropped = claims(Pointer(first=3, last=2), Pointer(first=1, last=99), Pointer(first=4, last=5))
    assert kept == [] and [d["reason"] for d in dropped][2] == "range crosses two passages"


def test_not_found_shows_nothing():
    assert claims(Pointer(first=2, last=2), found=False) == ([], [])


def test_a_pair_is_read_as_a_pointer():
    assert PointerAnswer(found=True, pointers=[["2", "3"]]).pointers[0] == Pointer(first=2, last=3)

"""The span extractor: quotes are shown with their neighbours, the model's range becomes an exact slice of whole
sentences, a block with no range is rejected, and a range may not cross two blocks."""

from core.claim import Claim
from core.extraction import Extraction
from core.passage import Passage
from core.pointer import Pointer
from core.span_extractor import SpanExtractor

TEXT = (
    "فصل في الجلد. قلت: أرأيت الجلد يقع في الماء؟ قال: لا بأس به. "
    "قلت: فالمجنون أعليه الغسل إذا أفاق؟ قال: لا، ولكن عليه الوضوء. قال: وكان مالك يأمر بذلك. "
    "باب آخر في السفر. وفيه مسائل كثيرة. منها القصر. ومنها الجمع."
)
P = Passage(
    id="mudawwana-1.121-1", source_type="book", madhhab="maliki", source="OpenITI", book="المدونة",
    author="سحنون", chapter="كتاب الوضوء", title="", text=TEXT, raw_file="m.txt", volume=1, page_start=121, page_end=121,
)  # fmt: skip
ANSWER = "قال: لا، ولكن عليه الوضوء."  # a reply whose question is the sentence before it
OTHER = "وفيه مسائل كثيرة."


class StubCaller:
    def __init__(self, answer):
        self.answer, self.prompts = answer, []

    def call(self, prompt):
        self.prompts.append(prompt)
        return self.answer, None


def extractor(*spans) -> SpanExtractor:
    e = SpanExtractor.__new__(SpanExtractor)  # no model needed
    e.caller = StubCaller(Extraction(spans=list(spans)))
    return e


def blocks(e: SpanExtractor) -> int:
    """Block headers in the prompt sent."""
    return sum(line.startswith("مقطع ") for line in e.caller.prompts[0].splitlines())


def state(*quotes):
    return {
        "question": "س",
        "branch": "maliki",
        "passages": [P],
        "kept": [Claim(passage_id=P.id, quote=q) for q in quotes],
    }


def test_the_quote_is_shown_with_its_neighbours_and_the_range_becomes_an_exact_slice():
    e = extractor(Pointer(first=2, last=3))  # block = sentences 3..7 of the passage, numbered <1>..<5>
    out = e.grade(state(ANSWER))
    assert "<1> قال: لا بأس به." in e.caller.prompts[0] and "<2> قلت: فالمجنون" in e.caller.prompts[0]
    assert out["kept"][0].quote == "قلت: فالمجنون أعليه الغسل إذا أفاق؟ قال: لا، ولكن عليه الوضوء."
    assert out["kept"][0].quote in TEXT and out["rejected"] == []


def test_a_block_with_no_range_is_rejected_and_a_range_elsewhere_does_not_save_it():
    out = extractor().grade(state(ANSWER))
    assert out["kept"] == [] and out["rejected"][0]["quote"] == ANSWER
    two = extractor(Pointer(first=1, last=1)).grade(state(ANSWER))  # a range that misses the quote itself
    assert two["rejected"][0]["quote"] == ANSWER and len(two["kept"]) == 1


def test_far_apart_quotes_get_separate_blocks_and_a_range_cannot_cross_them():
    long_text = TEXT + " " + " ".join(f"جملة فاصلة رقم {n}." for n in range(12)) + " خاتمة الباب هنا."
    p = Passage(**{**P.__dict__, "text": long_text})
    st = {
        "question": "س",
        "branch": "maliki",
        "passages": [p],
        "kept": [Claim(passage_id=p.id, quote=ANSWER), Claim(passage_id=p.id, quote="خاتمة الباب هنا.")],
    }
    e = extractor(Pointer(first=1, last=99), Pointer(first=3, last=8))
    out = e.grade(st)
    assert blocks(e) == 2 and out["kept"] == [] and len(out["rejected"]) == 2


def test_two_quotes_next_to_each_other_share_one_block():
    e = extractor(Pointer(first=1, last=2))
    e.grade(state(ANSWER, "قال: وكان مالك يأمر بذلك."))
    assert blocks(e) == 1

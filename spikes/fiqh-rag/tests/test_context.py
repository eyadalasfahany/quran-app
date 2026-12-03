"""Context by code: a kept quote is shown with its neighbouring sentences, as an exact slice of whole sentences
that still passes the quote check; it is clipped at the passage's ends; touching quotes share one block; and a
quote is never lost."""

from core.claim import Claim
from core.context import with_context
from core.passage import Passage
from core.quote_check import quote_problem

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


def state(*quotes):
    return {
        "question": "س",
        "branch": "maliki",
        "passages": [P],
        "kept": [Claim(passage_id=P.id, quote=q) for q in quotes],
    }


def test_one_neighbour_each_side_is_an_exact_slice_that_passes_the_quote_check():
    (wide,) = with_context(state(ANSWER), 1)
    assert wide.quote == "قلت: فالمجنون أعليه الغسل إذا أفاق؟ قال: لا، ولكن عليه الوضوء. قال: وكان مالك يأمر بذلك."
    assert wide.quote in TEXT and quote_problem(wide, [P], {"madhhab": "maliki"}) is None


def test_context_is_clipped_at_the_passage_ends():
    (first,) = with_context(state("فصل في الجلد."), 2)
    (last,) = with_context(state("ومنها الجمع."), 2)
    assert first.quote.startswith("فصل في الجلد.") and first.quote.endswith("قال: لا بأس به.")
    assert last.quote == "وفيه مسائل كثيرة. منها القصر. ومنها الجمع."


def test_touching_quotes_become_one_block_and_zero_keeps_the_quote_as_it_is():
    assert len(with_context(state(ANSWER, "قال: وكان مالك يأمر بذلك."), 1)) == 1
    assert [c.quote for c in with_context(state(ANSWER), 0)] == [ANSWER]


def test_a_quote_that_cannot_be_placed_is_kept_unchanged():
    odd = "قال:  لا، ولكن عليه الوضوء."  # differs from the passage in whitespace only
    assert [c.quote for c in with_context(state(odd), 2)] == [odd]

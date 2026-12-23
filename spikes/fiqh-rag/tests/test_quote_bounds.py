"""The bounds call picks where a fast quote starts and ends; code copies the range and keeps the quote unless the range is
valid, keeps the evidence, fits the length cap and passes the quote check (core/quote_bounds.py)."""

from types import SimpleNamespace

import pytest

from core import quote_bounds
from core.block_range import BlockRange
from core.bounds_answer import BoundsAnswer
from core.branch_graph import BranchGraph
from core.claim import Claim
from core.passage import Passage
from core.quote_bounds import QuoteBounds

# ten placeholder sentences in one passage; S[k] is the k-th (0-based); S[5] holds the copied evidence
S = [f"جملة تجريبية رقم {k} للاختبار فقط." for k in range(10)]
S[5] = "قال النبي جملة الدليل التجريبية للاختبار."
TEXT = " ".join(S)
EVIDENCE = [{"passage_id": "fx-1", "dalils": ["قال النبي جملة الدليل التجريبية للاختبار."]}]


def passage(text: str = TEXT) -> Passage:
    return Passage(
        id="fx-1", source_type="book", madhhab="hanbali", source="fixture", book="كتاب تجريبي", author="مؤلف تجريبي",
        chapter="باب تجريبي", title="", text=text, raw_file="f.txt", volume=1, page_start=1, page_end=1,
    )  # fmt: skip


P = passage()


def state(quote: str, evidence=EVIDENCE) -> dict:
    return {"question": "سؤال تجريبي", "branch": "hanbali", "kept": [Claim(passage_id=P.id, quote=quote)],
            "passages": [P], "evidence": evidence}  # fmt: skip


class Model:
    """Stands in for a chat model: the tool caller only binds it here; the answer comes from Caller."""

    def bind_tools(self, *args, **kwargs):
        return self


class Caller:
    def __init__(self, answer=None, error=None):
        self.answer, self.error, self.prompts = answer, error, []

    def call(self, prompt):
        self.prompts.append(prompt)
        return self.answer, self.error


def bounds(answer=None, error=None) -> QuoteBounds:
    b = QuoteBounds(Model(), None)
    b.caller = Caller(answer, error)
    return b


def one(first: int, last: int) -> BoundsAnswer:
    return BoundsAnswer(ranges=[BlockRange(block=1, first=first, last=last)])


QUOTE = " ".join(S[4:7])  # sentences 4–6: the block shows 1–9 (three before, three after), numbered 1–9


def test_the_prompt_numbers_the_block_and_names_the_quotes_bounds():
    b = bounds(one(4, 6))
    b.bound(state(QUOTE), {})
    prompt = b.caller.prompts[0]
    assert "[مقطع 1] (الاقتباس: من <4> إلى <6>)" in prompt
    assert f"<1> {S[1]}" in prompt and f"<9> {S[9]}" in prompt and "<10>" not in prompt


def test_a_wider_range_is_copied_from_the_text():
    out = bounds(one(3, 7)).bound(state(QUOTE), {})
    assert out["kept"] == [Claim(passage_id=P.id, quote=" ".join(S[3:8]))]
    assert out["bounds"] == {"changed": 1, "blocks": 1} and P.id in out["shown"]


def test_a_narrower_range_that_keeps_the_evidence_is_copied():
    out = bounds(one(5, 5)).bound(state(QUOTE), {})
    assert out["kept"] == [Claim(passage_id=P.id, quote=S[5])]


def test_a_range_that_drops_the_evidence_keeps_the_quote():
    out = bounds(one(6, 6)).bound(state(QUOTE), {})
    assert out == {"bounds": {"changed": 0, "blocks": 1}}


@pytest.mark.parametrize("first,last", [(0, 3), (5, 4), (4, 10)])
def test_an_invalid_range_keeps_the_quote(first, last):
    assert bounds(one(first, last)).bound(state(QUOTE), {}) == {"bounds": {"changed": 0, "blocks": 1}}


def test_a_range_over_the_length_cap_keeps_the_quote(monkeypatch):
    monkeypatch.setattr(quote_bounds, "BOUNDS_MAX_CHARS", len(QUOTE))
    assert bounds(one(1, 9)).bound(state(QUOTE), {})["bounds"]["changed"] == 0


def test_the_same_bounds_change_nothing():
    assert bounds(one(4, 6)).bound(state(QUOTE), {}) == {"bounds": {"changed": 0, "blocks": 1}}


def test_no_answer_keeps_every_quote_and_says_why():
    assert bounds(None, "no tool call").bound(state(QUOTE), {}) == {"bounds": {"error": "no tool call"}}


def test_a_quote_without_evidence_may_take_any_valid_range():
    out = bounds(one(1, 2)).bound(state(QUOTE, evidence=[]), {})
    assert out["kept"] == [Claim(passage_id=P.id, quote=" ".join(S[1:3]))]


def test_no_kept_quote_makes_no_call():
    b = bounds(one(1, 1))
    assert b.bound({**state(QUOTE), "kept": []}, {}) == {} and b.caller.prompts == []


def test_the_branch_runs_the_bounds_step_after_context_only_when_given_a_model():
    def edges(g):
        return {(e.source, e.target) for e in g.get_graph().edges}

    with_bounds = BranchGraph(SimpleNamespace(passages=[P]), Model(), mode="quote", grader=False,
                              rewrite=False, context=0, trim=False, bounds_llm=Model()).compile()  # fmt: skip
    without = BranchGraph(SimpleNamespace(passages=[P]), Model(), mode="quote", grader=False, rewrite=False,
                          context=0, trim=False).compile()  # fmt: skip
    assert ("context", "bounds") in edges(with_bounds) and ("bounds", "fallback") in edges(with_bounds)
    assert ("context", "fallback") in edges(without) and "bounds" not in {a for a, _ in edges(without)}

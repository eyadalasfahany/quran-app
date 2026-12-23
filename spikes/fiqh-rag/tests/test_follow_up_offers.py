"""Closing offers (core/follow_up_offers.py): grounded in the shown quotes, questions only, fail open; wired beside the
summary in both graphs and carried in the answer payload. Placeholder words only; fake models: no network."""

import pytest

from core.answer_payload import AnswerPayload
from core.follow_up_list import FollowUpList
from core.follow_up_offers import PROMPT, FollowUpOffers
from tests.fake_graph import sample_state

QUOTES = ["كلمةالف كلمةباء كلمةجيم", "كلمةدال كلمةهاء"]


class FakeCaller:
    def __init__(self, reply=None, fail=False):
        self.reply, self.fail, self.prompts = reply, fail, []

    def call(self, prompt):
        self.prompts.append(prompt)
        if self.fail:
            raise TimeoutError("placeholder")
        return self.reply, None


def offers(caller, n=3) -> FollowUpOffers:
    o = FollowUpOffers(llm=None, n=n)
    o._caller = caller
    return o


def test_only_grounded_new_questions_are_kept_up_to_n():
    reply = FollowUpList(
        questions=[
            "ما كلمةباء؟",  # grounded: names a quoted word the question did not use
            "ما كلمةزاي؟",  # not in the quotes
            "ما كلمةالف؟",  # only a word the question already used
            "ما كلمةدال",  # not a question
            "ما كلمةهاء؟",
            "وما كلمةجيم؟",
        ]
    )
    caller = FakeCaller(reply)
    assert offers(caller, n=2).offers("سؤال عن كلمةالف؟", QUOTES) == ["ما كلمةباء؟", "ما كلمةهاء؟"]
    assert "كلمةدال كلمةهاء" in caller.prompts[0]


def test_a_repeat_of_the_question_and_a_long_question_are_dropped():
    long_one = "ما كلمةباء " + "ص" * 200 + "؟"
    reply = FollowUpList(questions=["سؤال عن كلمةالف وكلمةباء؟", long_one, "سؤال عن كلمةالف وكلمةباء؟"])
    assert offers(FakeCaller(reply)).offers("سؤال عن كلمةالف وكلمةباء؟", QUOTES) == []


@pytest.mark.parametrize("caller", [FakeCaller(None), FakeCaller(fail=True)])
def test_any_failure_offers_nothing(caller):
    assert offers(caller).offers("س؟", QUOTES) == []


def test_nothing_quoted_means_no_call_and_no_offers():
    caller = FakeCaller(FollowUpList(questions=["ما كلمةباء؟"]))
    assert offers(caller).offers("س؟", []) == [] and caller.prompts == []


def test_questions_sent_as_one_string_are_split():
    assert FollowUpList(questions="ما أ؟\nما ب؟؛ ما ج؟").questions == ["ما أ؟", "ما ب؟", "ما ج؟"]


def test_the_prompt_names_no_case_only_the_question_and_quotes():
    filled = PROMPT.format(n=3, question="QUESTION", quotes="QUOTES")
    assert filled.count("QUESTION") == 1 and filled.rstrip().endswith("QUOTES")


def test_the_node_reads_the_kept_quotes_of_every_branch():
    state = sample_state()
    caller = FakeCaller(FollowUpList(questions=[]))
    assert offers(caller).offer(state) == {"offers": []}
    kept = [c.quote for r in state["branches"].values() for c in r.get("kept", [])]
    assert kept and all(q in caller.prompts[0] for q in kept)


def test_the_payload_carries_offers_only_when_the_answer_is_done():
    state = {**sample_state(), "offers": ["ما أ؟"]}
    assert AnswerPayload.from_state("س", state, 1.0, 1)["offers"] == ["ما أ؟"]
    assert AnswerPayload.from_state("س", state, 1.0, 1, summary_pending=True)["offers"] == []
    assert AnswerPayload.from_state("س", sample_state(), 1.0, 1)["offers"] == []

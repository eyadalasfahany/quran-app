"""The model trimmer: a valid range trims to an exact substring of whole sentences; anything else keeps the quote as it is.
One call per quote with two or more sentences, in parallel; the prompt carries the question and the numbered sentences;
the branch graph has a trim node with the model method. A fake chat model gives forced tool calls. The text is
placeholder («نص تجريبي N — ليس حكمًا.»). No network."""

import threading

import pytest
from langchain_core.messages import AIMessage

from core.branch_graph import BranchGraph
from core.claim import Claim
from core.model_trimmer import PROMPT, ModelTrimmer
from core.passage import Passage
from core.quote_trimmer import QuoteTrimmer


class FakeLLM:
    """Answers each prompt with respond(prompt): a dict is a forced TrimRange call, None is a reply with no tool call,
    an exception is raised. Records every prompt. With a barrier, each call waits there (to prove parallel calls)."""

    def __init__(self, respond, barrier: threading.Barrier | None = None):
        self.respond, self.barrier = respond, barrier
        self.prompts: list[str] = []
        self.lock = threading.Lock()

    def bind_tools(self, *args, **kwargs):
        return self

    def invoke(self, prompt, *args, **kwargs):
        with self.lock:
            self.prompts.append(prompt)
        if self.barrier is not None:
            self.barrier.wait()
        reply = self.respond(prompt)
        if isinstance(reply, Exception):
            raise reply
        if reply is None:
            return AIMessage(content="لا أستطيع")
        return AIMessage(content="", tool_calls=[{"name": "TrimRange", "args": reply, "id": "call-1"}])


def sentence(n: int) -> str:
    return f"نص تجريبي {n} — ليس حكمًا."


def passage(pid: str, count: int) -> Passage:
    text = " ".join(sentence(i) for i in range(count))
    return Passage(
        id=pid, source_type="book", madhhab="hanafi", source="OpenITI", book="كتاب تجريبي", author="مؤلف تجريبي",
        chapter="باب تجريبي", title="", text=text, raw_file="x", volume=1, page_start=1, page_end=1,
    )  # fmt: skip


def span(*numbers: int) -> str:
    return " ".join(sentence(n) for n in numbers)


def trimmer(respond, **kwargs) -> tuple[ModelTrimmer, FakeLLM]:
    llm = FakeLLM(respond, kwargs.pop("barrier", None))
    return ModelTrimmer(llm, attempts=1, **kwargs), llm


# trim: a valid range


def test_a_valid_range_trims_to_an_exact_substring_of_whole_sentences():
    p = passage("p-1", 5)
    model, llm = trimmer(lambda _: {"first": 2, "last": 3})
    (out,), (st,) = model.trim("س", [Claim(passage_id="p-1", quote=p.text)], {"p-1": p})
    assert out.quote == span(1, 2)  # sentences 2 and 3 of the numbering, counted from 1
    assert out.quote in p.text and out.quote.startswith(sentence(1)) and out.quote.endswith(sentence(2))
    assert st["range"] == [2, 3] and st["units_before"] == 5 and st["units_kept"] == 2
    assert st["chars_before"] == len(p.text) and st["chars_after"] == len(out.quote)
    assert st["scores"] == [] and st["passage_id"] == "p-1"
    assert st["seconds"] >= 0 and len(llm.prompts) == 1


# trim: anything else keeps the quote as it is


@pytest.mark.parametrize(
    "reply",
    [
        {"first": 3, "last": 2},  # first after last
        {"first": 0, "last": 2},  # below the first sentence
        {"first": 1, "last": 6},  # past the last sentence
        {"first": "x", "last": 2},  # not a number: the tool call does not validate
        None,  # no tool call
        RuntimeError("model down"),  # a failure of the call
    ],
)
def test_an_invalid_missing_or_failed_answer_keeps_the_quote_and_its_stats(reply):
    p = passage("p-1", 5)
    claim = Claim(passage_id="p-1", quote=p.text)
    model, _ = trimmer(lambda _: reply)
    (out,), (st,) = model.trim("س", [claim], {"p-1": p})
    assert out == claim
    assert st["range"] is None and st["units_kept"] == 5 and st["chars_after"] == len(p.text)
    assert st["seconds"] >= 0


def test_a_range_whose_text_is_not_a_substring_of_the_quote_keeps_the_quote():
    p = passage("p-1", 3)
    # the quote has a double space where the passage has one: the slice of the passage is not inside the quote
    claim = Claim(passage_id="p-1", quote=f"{sentence(0)}  {sentence(1)} {sentence(2)}")
    model, _ = trimmer(lambda _: {"first": 1, "last": 2})
    (out,), (st,) = model.trim("س", [claim], {"p-1": p})
    assert out == claim and st["range"] is None


def test_a_single_sentence_quote_is_unchanged_and_no_call_is_made():
    p = passage("p-1", 3)
    claim = Claim(passage_id="p-1", quote=sentence(0))
    model, llm = trimmer(lambda _: {"first": 1, "last": 1})
    ((out,), (st,)) = model.trim("س", [claim], {"p-1": p})
    assert out == claim
    assert st["range"] is None and st["seconds"] == 0.0 and st["units_before"] == 1
    assert llm.prompts == []


def test_the_number_and_order_of_quotes_never_change():
    a, b = passage("a-1", 4), passage("b-1", 2)
    claims = [
        Claim(passage_id="b-1", quote=b.text),  # two sentences, the answer is past its end: kept
        Claim(passage_id="a-1", quote=sentence(0)),  # one sentence: not asked
        Claim(passage_id="a-1", quote=a.text),  # four sentences: trimmed
        Claim(passage_id="a-1", quote="نص غير موجود في النص ولا في غيره"),  # not found: kept
    ]
    model, llm = trimmer(lambda _: {"first": 2, "last": 3})
    out, stats = model.trim("س", claims, {"a-1": a, "b-1": b})
    assert len(out) == len(stats) == len(claims)
    assert [c.passage_id for c in out] == ["b-1", "a-1", "a-1", "a-1"]
    assert out[0] == claims[0] and out[1] == claims[1] and out[3] == claims[3]
    assert out[2].quote == span(1, 2)
    assert [s["passage_id"] for s in stats] == ["b-1", "a-1", "a-1", "a-1"]
    assert len(llm.prompts) == 2  # the two-sentence quote and the four-sentence quote, one call each


# calls: one per quote, in parallel; the prompt


def test_each_quote_gets_its_own_call_and_the_calls_run_in_parallel():
    a, b = passage("a-1", 3), passage("b-1", 3)
    barrier = threading.Barrier(2, timeout=5)  # both calls must be in flight together, or this breaks
    model, llm = trimmer(lambda _: {"first": 1, "last": 2}, barrier=barrier)
    claims = [Claim(passage_id="a-1", quote=a.text), Claim(passage_id="b-1", quote=b.text)]
    out, stats = model.trim("س", claims, {"a-1": a, "b-1": b})
    assert len(llm.prompts) == 2
    assert [c.quote for c in out] == [span(0, 1), span(0, 1)]
    assert all(s["range"] == [1, 2] for s in stats)


def test_the_prompt_carries_the_question_and_the_numbered_sentences():
    p = passage("p-1", 3)
    model, llm = trimmer(lambda _: None)
    model.trim("ما حكم الشيء؟", [Claim(passage_id="p-1", quote=p.text)], {"p-1": p})
    (prompt,) = llm.prompts
    assert "السؤال: ما حكم الشيء؟" in prompt
    assert f"<1> {sentence(0)} <2> {sentence(1)} <3> {sentence(2)}" in prompt
    numbered = f"<1> {sentence(0)} <2> {sentence(1)} <3> {sentence(2)}"
    assert prompt == PROMPT.format(question="ما حكم الشيء؟", numbered=numbered)


def test_a_reply_with_no_tool_call_is_asked_of_the_fallback():
    p = passage("p-1", 3)
    primary, fallback = FakeLLM(lambda _: None), FakeLLM(lambda _: {"first": 2, "last": 2})
    model = ModelTrimmer(primary, fallback=fallback, attempts=1)
    (out,), (st,) = model.trim("س", [Claim(passage_id="p-1", quote=p.text)], {"p-1": p})
    assert out.quote == sentence(1) and st["range"] == [2, 2]
    assert len(fallback.prompts) == 1


# check: the shared check of the base class


def test_model_trimmer_is_a_quote_trimmer_and_its_check_reverts_a_bad_trim():
    p = passage("p-1", 3)
    model, _ = trimmer(lambda _: None)
    assert isinstance(model, QuoteTrimmer)
    original = [Claim(passage_id="p-1", quote=p.text)]
    stat = {"passage_id": "p-1", "chars_before": len(p.text), "chars_after": 40, "units_before": 3, "units_kept": 2,
            "scores": [], "range": [1, 2], "seconds": 0.1}  # fmt: skip
    trimmed = [Claim(passage_id="p-1", quote=f"{sentence(0)} نص تجريبي 1")]  # ends mid-sentence
    claims, stats = model.check(trimmed, original, [stat], {"p-1": p}, {"madhhab": "hanafi"})
    assert claims == original and stats[0]["units_kept"] == 3


# the branch graph: the model method


class _Model:
    """Never called: the graph is built and inspected. It only has to accept the tool binding."""

    def bind_tools(self, *args, **kwargs):
        return self


def graph(trim: bool, trim_method: str = "model", grader_llm=None, grader_fallback_llm=None) -> BranchGraph:
    search = type("Search", (), {"passages": []})()
    return BranchGraph(
        search, _Model(), mode="quote", grader=False, rewrite=False, grader_llm=grader_llm or _Model(), extract=False,
        context=0, trim=trim, trim_method=trim_method, grader_fallback_llm=grader_fallback_llm,
    )  # fmt: skip


def edges(compiled) -> set[tuple[str, str]]:
    return {(e.source, e.target) for e in compiled.get_graph().edges}


def test_with_trim_on_and_the_model_method_the_graph_has_a_trim_node():
    compiled = graph(trim=True).compile()
    assert "trim" in compiled.get_graph().nodes
    assert ("context", "trim") in edges(compiled) and ("trim", "fallback") in edges(compiled)
    assert isinstance(graph(trim=True).trimmer, ModelTrimmer)


def test_the_model_trimmer_gets_the_grader_fallback_when_there_is_one():
    assert graph(trim=True, grader_fallback_llm=_Model()).trimmer.caller.fallback is not None
    assert graph(trim=True).trimmer.caller.fallback is None


def test_with_trim_off_there_is_no_trimmer_and_no_trim_node():
    compiled = graph(trim=False).compile()
    assert "trim" not in compiled.get_graph().nodes and graph(trim=False).trimmer is None


def test_an_unknown_trim_method_is_refused():
    with pytest.raises(ValueError):
        graph(trim=True, trim_method="bogus")


def test_the_trim_node_with_the_model_method_trims_the_kept_quote_and_records_its_range():
    p = passage("p-1", 3)
    llm = FakeLLM(lambda _: {"first": 2, "last": 2})
    state = {"question": "س", "branch": "hanafi", "passages": [p], "kept": [Claim(passage_id="p-1", quote=p.text)]}
    out = graph(trim=True, grader_llm=llm).trim_sentences(state)
    assert out["kept"] == [Claim(passage_id="p-1", quote=sentence(1))]
    assert out["trim_stats"][0]["range"] == [2, 2] and out["trim_stats"][0]["units_kept"] == 1

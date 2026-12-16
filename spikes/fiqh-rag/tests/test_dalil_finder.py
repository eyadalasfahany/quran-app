"""The evidence finder (every kept quote must carry a daleel) and its wiring in the branch graph and the factory.
Fakes only: the model is a fake chat model that answers by tool name. The text is placeholder text
(«نص تجريبي ١ — ليس حكمًا»), never religious text."""

from types import SimpleNamespace
from typing import Any

import pytest
from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessage
from langchain_core.outputs import ChatGeneration, ChatResult

from core import dalil_signs, graph_factory
from core.answer_grader import CLOSE_MARK, NOT_THIS_QUESTION, OPEN_MARK
from core.branch_graph import BranchGraph
from core.branches import BRANCHES
from core.claim import Claim
from core.config import DALIL_SIGNS, DALIL_STEP
from core.context import with_context
from core.dalil_finder import NO_DALIL, PROMPT, DalilFinder, has_sign
from core.dalil_signs import compile_signs
from core.graph_factory import GraphFactory
from core.passage import Passage
from core.rerank_dalil_mode import PROMPT as PICK_PROMPT
from core.rerank_dalil_mode import RerankDalilMode
from core.section_neighbours import SectionNeighbours
from core.window import Window

# seven placeholder sentences, one passage; S[k] is the k-th sentence (0-based)
S = [
    "نص تجريبي ١ — ليس حكمًا.",
    "جملة تجريبية ثانية للاختبار فقط.",
    "جملة تجريبية ثالثة للاختبار فقط.",
    "جملة تجريبية رابعة للاختبار فقط.",
    "جملة تجريبية خامسة للاختبار فقط.",
    "جملة تجريبية سادسة للاختبار فقط.",
    "جملة تجريبية سابعة للاختبار فقط.",
]
TEXT = " ".join(S)


@pytest.fixture(autouse=True)
def placeholder_sign(monkeypatch):
    """The placeholder sentences carry no real sign of evidence: the word «تجريبية» stands in for one here, so these
    tests check the copy and the widening; the real signs are tested on their own below."""
    monkeypatch.setattr(dalil_signs, "SIGN_PATTERN", compile_signs((*DALIL_SIGNS, "تجريبيه", "تجريبي")))


H = BRANCHES["hanbali"]  # {"madhhab": "hanbali"}
Q = "سؤال تجريبي"


def passage(pid: str, text: str, madhhab: str = "hanbali", **extra) -> Passage:
    return Passage(
        id=pid, source_type="book", madhhab=madhhab, source="fixture", book="كتاب تجريبي", author="مؤلف تجريبي",
        chapter="باب تجريبي", title="", text=text, raw_file="f.txt", volume=1, page_start=1, page_end=1, **extra,
    )  # fmt: skip


P = passage("fixture-1-1", TEXT)


def state(kept: list[Claim], passages=(P,)) -> dict:
    return {"question": Q, "branch": "hanbali", "kept": kept, "passages": list(passages), "dropped": []}


def call(name: str, args: dict) -> AIMessage:
    return AIMessage(content="", tool_calls=[{"name": name, "args": args, "id": "call_1"}])


class SchemaFake(BaseChatModel):
    """Answers each tool call with the reply for that tool's name, and logs (name, prompt) for every call."""

    replies: Any = None
    log: Any = None
    name: str = ""

    def _llm_type(self) -> str:
        return "schema-fake"

    def bind_tools(self, tools, **kwargs):
        return SchemaFake(replies=self.replies, log=self.log, name=tools[0].__name__)

    def _generate(self, messages, stop=None, run_manager=None, **kwargs) -> ChatResult:
        self.log.append((self.name, messages[-1].content))
        return ChatResult(generations=[ChatGeneration(message=self.replies[self.name])])


def finder_for(found: list[dict], forward: int = 4, max_chars=None, neighbours=None) -> tuple[DalilFinder, list]:
    log: list = []
    model = SchemaFake(replies={"DalilVerdict": call("DalilVerdict", {"found": found})}, log=log)
    return DalilFinder(model, neighbours, max_chars, forward=forward), log


def run(finder: DalilFinder, st: dict, labels=H) -> dict:
    verdict, error, views = finder.ask(st)
    return finder.apply(st, verdict, views, labels, error)


def prompt_of(log: list) -> str:
    return log[0][1]


# the prompt


def test_the_prompt_shows_the_quote_and_the_next_four_sentences_and_no_more():
    finder, log = finder_for([])
    finder.ask(state([Claim(passage_id=P.id, quote=S[1])]))
    text = prompt_of(log)
    assert f"<1> {OPEN_MARK}{S[1]}{CLOSE_MARK} {' '.join(S[2:6])}" in text
    assert S[6] not in text and S[0] not in text
    assert text == PROMPT.format(quotes=f"<1> {OPEN_MARK}{S[1]}{CLOSE_MARK} {' '.join(S[2:6])}")


def test_a_quote_with_no_sentence_after_it_is_shown_alone():
    finder, log = finder_for([])
    finder.ask(state([Claim(passage_id=P.id, quote=S[6])]))
    assert f"<1> {OPEN_MARK}{S[6]}{CLOSE_MARK}" in prompt_of(log)


def test_a_sentence_longer_than_max_chars_stops_the_forward_text():
    finder, log = finder_for([], max_chars=len(S[2]) - 1)
    finder.ask(state([Claim(passage_id=P.id, quote=S[1])]))
    assert f"<1> {OPEN_MARK}{S[1]}{CLOSE_MARK}" in prompt_of(log)
    assert S[2] not in prompt_of(log)


def test_no_kept_quote_means_no_call():
    finder, log = finder_for([])
    verdict, error, views = finder.ask(state([]))
    assert verdict.found == [] and error is None and views == [] and log == []


# apply: where the evidence is


def test_evidence_inside_the_quote_leaves_the_claim_unchanged():
    claim = Claim(passage_id=P.id, quote=S[1])
    finder, _ = finder_for([{"number": 1, "dalil": S[1]}])
    out = run(finder, state([claim]))
    assert out["kept"] == [claim] and out["rejected"] == []


def test_evidence_in_the_following_sentence_widens_the_quote_to_the_end_of_that_sentence():
    finder, _ = finder_for([{"number": 1, "dalil": S[2]}])
    out = run(finder, state([Claim(passage_id=P.id, quote=S[1])]))
    widened = out["kept"][0]
    assert widened.quote == f"{S[1]} {S[2]}" and widened.passage_id == P.id
    at = TEXT.find(widened.quote)
    assert at != -1 and TEXT[at : at + len(widened.quote)] == widened.quote  # an exact slice of the passage


def test_evidence_copied_with_other_whitespace_still_passes():
    copy = "جملة  تجريبية\nثالثة   للاختبار فقط."
    finder, _ = finder_for([{"number": 1, "dalil": copy}])
    out = run(finder, state([Claim(passage_id=P.id, quote=S[1])]))
    assert out["kept"][0].quote == f"{S[1]} {S[2]}"


def test_evidence_only_after_the_forward_sentences_is_not_found():
    finder, _ = finder_for([{"number": 1, "dalil": S[6]}])
    out = run(finder, state([Claim(passage_id=P.id, quote=S[1])]))
    assert out["kept"] == [] and out["rejected"][0]["reason"] == NO_DALIL


def test_a_dalil_that_is_not_in_the_text_is_rejected():
    finder, _ = finder_for([{"number": 1, "dalil": "جملة غير موجودة في النص للاختبار فقط."}])
    out = run(finder, state([Claim(passage_id=P.id, quote=S[1])]))
    assert out["kept"] == [] and out["rejected"][0]["reason"] == NO_DALIL


def test_a_too_short_dalil_is_rejected():
    finder, _ = finder_for([{"number": 1, "dalil": "نص قصير"}])
    out = run(finder, state([Claim(passage_id=P.id, quote=S[1])]))
    assert out["kept"] == [] and out["rejected"][0]["reason"] == NO_DALIL


def test_an_out_of_range_number_is_ignored():
    finder, _ = finder_for([{"number": 7, "dalil": S[2]}])
    out = run(finder, state([Claim(passage_id=P.id, quote=S[1])]))
    assert out["kept"] == [] and len(out["rejected"]) == 1


def test_a_quote_with_no_entry_is_rejected_and_the_other_is_kept():
    finder, _ = finder_for([{"number": 1, "dalil": S[1]}])
    a, b = Claim(passage_id=P.id, quote=S[1]), Claim(passage_id=P.id, quote=S[3])
    out = run(finder, state([a, b]))
    assert out["kept"] == [a] and [r["quote"] for r in out["rejected"]] == [S[3]]


def test_no_verdict_rejects_every_quote_with_the_reason():
    log: list = []
    model = SchemaFake(replies={"DalilVerdict": AIMessage(content="لا أعرف")}, log=log)
    finder = DalilFinder(model, None, None)
    out = run(finder, state([Claim(passage_id=P.id, quote=S[1])]))
    assert out["kept"] == []
    assert out["rejected"][0]["reason"].startswith("evidence check did not run")


def test_a_quote_not_found_exactly_keeps_only_evidence_inside_its_own_text():
    spaced = "جملة  تجريبية ثانية للاختبار فقط."  # two spaces: not an exact slice of the passage
    finder, _ = finder_for([{"number": 1, "dalil": "جملة تجريبية ثانية للاختبار فقط."}])
    claim = Claim(passage_id=P.id, quote=spaced)
    out = run(finder, state([claim]))
    assert out["kept"] == [claim]


# apply: across a section neighbour, and the quote check


def neighbours_pair():
    p1 = passage("fixture-1-1", f"{S[0]} {S[1]}", next_id="fixture-1-2", section_id="sec-1", gap_after=" ")
    p2 = passage("fixture-1-2", f"{S[2]} {S[3]}", section_id="sec-1")
    return p1, p2, SectionNeighbours([p1, p2])


def test_the_widened_quote_is_cited_from_the_joined_passage_and_survives_with_context():
    p1, p2, nb = neighbours_pair()
    finder, _ = finder_for([{"number": 1, "dalil": S[2]}], neighbours=nb)
    st = state([Claim(passage_id=p1.id, quote=S[1])], passages=(p1, p2))
    out = run(finder, st)
    widened = out["kept"][0]
    assert widened.quote == f"{S[1]} {S[2]}" and widened.passage_id == p1.id
    cited = out["shown"][p1.id]
    assert cited.text == f"{S[0]} {S[1]} {S[2]} {S[3]}" and widened.quote in cited.text
    wide, _ = with_context({**st, "kept": out["kept"]}, 1, nb, None)
    assert wide[0].passage_id == p1.id and widened.quote in wide[0].quote


def test_a_widened_quote_that_fails_the_quote_check_is_rejected():
    finder, _ = finder_for([{"number": 1, "dalil": S[2]}])
    out = run(finder, state([Claim(passage_id=P.id, quote=S[1])]), labels={"madhhab": "maliki"})
    assert out["kept"] == [] and out["rejected"][0]["reason"] == NO_DALIL


# the branch graph: the grader and the finder together


def graph(grader_reply: AIMessage, found: list[dict], *, dalil=True, use_grader=True):
    log: list = []
    replies = {"Grade": grader_reply, "DalilVerdict": call("DalilVerdict", {"found": found})}
    judge = SchemaFake(replies=replies, log=log)
    g = BranchGraph(
        SimpleNamespace(passages=[P]), judge, mode="quote", grader=use_grader, rewrite=False, grader_llm=judge,
        context=0, trim=False, dalil=dalil, dalil_required=True,
    )  # fmt: skip
    return g, log


A, B, C = Claim(passage_id=P.id, quote=S[0]), Claim(passage_id=P.id, quote=S[1]), Claim(passage_id=P.id, quote=S[3])


def kept_state() -> dict:
    return {**state([A, B, C]), "rejected": []}


def test_with_dalil_both_calls_run_and_the_grader_rejection_stands():
    g, log = graph(call("Grade", {"accepted": [1, 2]}), [{"number": 1, "dalil": S[0]}, {"number": 2, "dalil": S[2]}])
    out = g.grade(kept_state())
    assert [name for name, _ in log].count("Grade") == 1 and [n for n, _ in log].count("DalilVerdict") == 1
    assert out["kept"] == [A, Claim(passage_id=P.id, quote=f"{S[1]} {S[2]}")]
    assert [r["quote"] for r in out["rejected"]] == [S[3]]
    assert out["rejected"][0]["reason"].startswith(NOT_THIS_QUESTION)


def test_a_grader_kept_quote_without_evidence_is_rejected_with_the_dalil_reason():
    g, _ = graph(call("Grade", {"accepted": [1, 2]}), [{"number": 2, "dalil": S[2]}])
    out = g.grade(kept_state())
    assert out["kept"] == [Claim(passage_id=P.id, quote=f"{S[1]} {S[2]}")]
    reasons = {r["quote"]: r["reason"] for r in out["rejected"]}
    assert reasons[S[0]] == NO_DALIL and reasons[S[3]].startswith(NOT_THIS_QUESTION)


def test_with_dalil_off_the_calls_and_the_result_are_as_before():
    g, log = graph(call("Grade", {"accepted": [1, 2]}), [{"number": 1, "dalil": S[0]}], dalil=False)
    out = g.grade(kept_state())
    assert [n for n, _ in log] == ["Grade"]
    assert out["kept"] == [A, B] and [r["quote"] for r in out["rejected"]] == [S[3]]
    assert "shown" not in out


def test_with_dalil_on_and_no_grader_the_finder_alone_decides():
    g, log = graph(call("Grade", {"accepted": [1]}), [{"number": 1, "dalil": S[0]}], use_grader=False)
    out = g.grade(kept_state())
    assert [n for n, _ in log] == ["DalilVerdict"]
    assert out["kept"] == [A] and [r["reason"] for r in out["rejected"]] == [NO_DALIL, NO_DALIL]


def test_a_failed_grader_still_shows_nothing_with_dalil_on():
    g, _ = graph(AIMessage(content="لا"), [{"number": 1, "dalil": S[0]}])
    out = g.grade(kept_state())
    assert out["kept"] == [] and "grade_error" in out
    assert all(r["reason"] == "grader did not run" for r in out["rejected"])


# the factory passes the flag


def test_the_factory_passes_the_dalil_flag_to_the_branch_graph(monkeypatch):
    seen = []

    class Recorder:
        def compile(self):
            return None

    monkeypatch.setattr(graph_factory, "chat", lambda **kwargs: object())
    monkeypatch.setattr(graph_factory, "BranchGraph", lambda *args, **kwargs: seen.append(kwargs) or Recorder())
    monkeypatch.setattr(graph_factory, "FiqhGraph", lambda *args: Recorder())
    monkeypatch.setattr(graph_factory, "QueryCondenser", lambda llm: llm)
    GraphFactory(library=False, mode="quote", grader=True, extract=False, trim=False, rewrite=False, context=0,
                 summary=False, focus=False, dalil=True).build(None)  # fmt: skip
    assert seen[-1]["dalil"] is True


def test_the_factory_default_follows_the_config_flag():
    from core.config import USE_DALIL

    f = GraphFactory(library=False, mode="quote", grader=True, extract=False, trim=False, rewrite=False, context=0,
                     summary=False, focus=False)  # fmt: skip
    assert f.dalil is USE_DALIL


# the picker copies the evidence (DALIL_STEP "pick", core/rerank_dalil_mode.py)


def win(k: int) -> Window:
    """The sentence S[k] as one window of P."""
    start = TEXT.find(S[k])
    return Window(passage=P, start=start, end=start + len(S[k]))


def pick_state(windows: list[Window]) -> dict:
    return {"question": Q, "branch": "hanbali", "passages": [P], "windows": windows, "query": Q}


def pick_reply(chosen: list[int], evidence: list[dict], found: bool | None = None) -> dict:
    return {"found": bool(chosen) if found is None else found, "chosen": chosen, "evidence": evidence}


def pick_graph(reply: dict, grade_reply: AIMessage | None = None, use_grader: bool = False):
    log: list = []
    replies = {"DalilSelection": call("DalilSelection", reply)}
    if grade_reply is not None:
        replies["Grade"] = grade_reply
    judge = SchemaFake(replies=replies, log=log)
    g = BranchGraph(
        SimpleNamespace(passages=[P]), judge, mode="rerank", grader=use_grader, rewrite=False, grader_llm=judge,
        context=0, trim=False, dalil=True, dalil_step="pick", dalil_required=True,
    )  # fmt: skip
    return g, log


def run_pick(g: BranchGraph, st: dict) -> dict:
    st = {**st, **g.generate(st)}
    st = {**st, **g.verify(st)}
    return {**st, **g.grade(st)}


def names(log: list) -> list[str]:
    return [name for name, _ in log]


def test_the_pick_prompt_shows_each_window_between_the_marks_and_the_sentences_after_it():
    finder, _ = finder_for([])
    st = pick_state([win(1), win(5)])
    text = RerankDalilMode(None, finder).prompt(st)
    assert f"<1> ({P.citation}) {OPEN_MARK}{S[1]}{CLOSE_MARK} {' '.join(S[2:6])}" in text
    assert f"<2> ({P.citation}) {OPEN_MARK}{S[5]}{CLOSE_MARK} {S[6]}" in text
    assert text == PICK_PROMPT.format(question=Q, windows=f"<1> ({P.citation}) {OPEN_MARK}{S[1]}{CLOSE_MARK} "
                                      f"{' '.join(S[2:6])}\n\n<2> ({P.citation}) {OPEN_MARK}{S[5]}{CLOSE_MARK} {S[6]}")  # fmt: skip


def test_pick_evidence_in_the_quote_keeps_the_claim_and_only_the_picker_is_called():
    g, log = pick_graph(pick_reply([1], [{"number": 1, "dalil": S[1]}]))
    out = run_pick(g, pick_state([win(1)]))
    assert out["kept"] == [Claim(passage_id=P.id, quote=S[1])] and out["rejected"] == []
    assert names(log) == ["DalilSelection"] and "DalilVerdict" not in names(log)


def test_pick_with_the_grader_on_calls_the_picker_and_the_grader_but_never_the_finder():
    g, log = pick_graph(pick_reply([1], [{"number": 1, "dalil": S[1]}]), call("Grade", {"accepted": [1]}), True)
    out = run_pick(g, pick_state([win(1)]))
    assert out["kept"] == [Claim(passage_id=P.id, quote=S[1])]
    assert sorted(names(log)) == ["DalilSelection", "Grade"] and "DalilVerdict" not in names(log)


def test_pick_evidence_in_a_later_sentence_widens_the_quote_to_the_end_of_that_sentence():
    g, _ = pick_graph(pick_reply([1], [{"number": 1, "dalil": S[2]}]))
    out = run_pick(g, pick_state([win(1)]))
    assert out["kept"][0].quote == f"{S[1]} {S[2]}" and out["kept"][0].passage_id == P.id


def test_pick_a_chosen_window_with_no_copy_is_rejected_with_no_dalil():
    g, _ = pick_graph(pick_reply([1], []))
    out = run_pick(g, pick_state([win(1)]))
    assert out["kept"] == [] and out["rejected"][0]["reason"] == NO_DALIL


def test_pick_a_copy_not_found_in_the_text_is_rejected_with_no_dalil():
    g, _ = pick_graph(pick_reply([1], [{"number": 1, "dalil": "جملة غير موجودة في النص للاختبار فقط."}]))
    out = run_pick(g, pick_state([win(1)]))
    assert out["kept"] == [] and out["rejected"][0]["reason"] == NO_DALIL


def test_pick_a_quote_the_grader_rejects_is_not_shown_and_the_rest_map_correctly():
    evidence = [{"number": 1, "dalil": S[1]}, {"number": 2, "dalil": S[3]}]
    g, log = pick_graph(pick_reply([1, 2], evidence), call("Grade", {"accepted": [2]}), True)
    out = run_pick(g, pick_state([win(1), win(3), win(5)]))
    assert out["kept"] == [Claim(passage_id=P.id, quote=S[3])]
    assert [r["quote"] for r in out["rejected"]] == [S[1]] and out["rejected"][0]["reason"].startswith(
        NOT_THIS_QUESTION
    )
    assert "DalilVerdict" not in names(log)


def test_pick_the_evidence_of_a_grader_kept_quote_with_none_is_rejected_by_number():
    g, _ = pick_graph(pick_reply([1, 2], [{"number": 2, "dalil": S[3]}]), call("Grade", {"accepted": [1, 2]}), True)
    out = run_pick(g, pick_state([win(1), win(3)]))
    assert out["kept"] == [Claim(passage_id=P.id, quote=S[3])]
    assert [r["quote"] for r in out["rejected"]] == [S[1]] and out["rejected"][0]["reason"] == NO_DALIL


def test_pick_evidence_is_stored_per_claim_with_its_copied_sentences():
    g, _ = pick_graph(pick_reply([1], [{"number": 1, "dalil": S[2]}]))
    out = g.generate(pick_state([win(1)]))
    assert out["evidence"] == [{"passage_id": P.id, "quote": S[1], "dalils": [S[2]]}]


def test_pick_needs_the_rerank_mode():
    with pytest.raises(ValueError, match="needs mode 'rerank'"):
        BranchGraph(SimpleNamespace(passages=[P]), SchemaFake(replies={}, log=[]), mode="quote", dalil=True,
                    dalil_step="pick")  # fmt: skip


def test_an_unknown_dalil_step_raises():
    with pytest.raises(ValueError, match="dalil_step must be one of"):
        BranchGraph(SimpleNamespace(passages=[P]), SchemaFake(replies={}, log=[]), mode="quote", dalil=True,
                    dalil_step="other")  # fmt: skip


def test_the_factory_default_dalil_step_follows_the_config():
    f = GraphFactory(library=False, mode="rerank", grader=True, extract=False, trim=False, rewrite=False, context=0,
                     summary=False, focus=False)  # fmt: skip
    assert f.dalil_step == DALIL_STEP


def test_a_mode_without_windows_falls_back_to_the_finder_call_by_default():
    g = BranchGraph(SimpleNamespace(passages=[P]), SchemaFake(replies={}, log=[]), mode="quote", grader=False,
                    rewrite=False, context=0, trim=False, dalil=True)  # fmt: skip
    assert g.dalil_step == "grade"


def test_has_sign_needs_a_sign_of_a_verse_the_prophet_or_a_companion():
    assert has_sign("جملة تجريبية عن النبي للاختبار فقط.")
    assert has_sign("جملة تجريبية ﷺ للاختبار فقط.")
    assert has_sign("جملة تَعَالَى تجريبية بالتشكيل.")  # matched on normalized letters
    assert not has_sign("قال فلان رحمه الله: جملة للاختبار فقط.")  # «الله» alone is not a sign (developer, option 1)


def test_a_copy_without_a_sign_is_not_evidence(monkeypatch):
    monkeypatch.setattr(dalil_signs, "SIGN_PATTERN", compile_signs(("النبي",)))
    claim = Claim(passage_id=P.id, quote=S[0])
    real = DalilFinder.__new__(DalilFinder)
    real.neighbours, real.max_chars, real.forward = SectionNeighbours([P]), None, 4
    view = real.view(state([claim]), claim)
    assert real._decide(claim, view, [S[0]], H) == (None, None)


# code finds the evidence before the picker (DALIL_STEP "filter", core/rerank_filter_mode.py)


@pytest.fixture
def fifth_is_the_sign(monkeypatch):
    """Only the fifth sentence S[4] («خامسة») carries a sign of evidence in these tests."""
    monkeypatch.setattr(dalil_signs, "SIGN_PATTERN", compile_signs(("خامسه",)))


class FirstN:
    """A ranker that keeps the windows in their order."""

    def top(self, query, windows, n):
        return windows[:n], 0


def filter_graph(chosen: list[int]):
    log: list = []
    judge = SchemaFake(replies={"Selection": call("Selection", {"found": bool(chosen), "chosen": chosen})}, log=log)
    g = BranchGraph(
        SimpleNamespace(passages=[P]), judge, mode="rerank", grader=False, rewrite=False, grader_llm=judge,
        context=0, trim=False, dalil=True, dalil_step="filter", dalil_required=True,
    )  # fmt: skip
    g.mode.ranker = FirstN()
    return g, log


def test_filter_keeps_only_windows_with_a_sign_in_them_or_in_the_sentences_after_them(fifth_is_the_sign):
    g, _ = filter_graph([])
    st = {"question": Q, "branch": "hanbali", "passages": [P]}
    assert g.mode._signed(st, win(1)) and g.mode._signed(st, win(4))  # the sign follows S[1]; S[4] holds it
    assert not g.mode._signed(st, win(5)) and not g.mode._signed(st, win(6))  # nothing after S[4] carries it
    windows = g.mode.prepare(st)["windows"]
    assert windows and all(TEXT.find(w.text) <= TEXT.find(S[4]) for w in windows)


def test_filter_widens_the_quote_to_the_sentence_with_the_sign_and_calls_only_the_picker(fifth_is_the_sign):
    g, log = filter_graph([1])
    out = run_pick(g, pick_state([win(1)]))
    assert out["kept"] == [Claim(passage_id=P.id, quote=" ".join(S[1:5]))] and out["rejected"] == []
    assert names(log) == ["Selection"]


def test_filter_a_quote_with_the_sign_in_it_is_unchanged(fifth_is_the_sign):
    g, _ = filter_graph([1])
    out = run_pick(g, pick_state([win(4)]))
    assert out["kept"] == [Claim(passage_id=P.id, quote=S[4])]


def test_filter_a_chosen_window_with_no_sign_is_rejected_with_no_dalil(fifth_is_the_sign):
    g, _ = filter_graph([1])
    out = run_pick(g, pick_state([win(5)]))
    assert out["kept"] == [] and out["rejected"][0]["reason"] == NO_DALIL


# the code filter, then the picker copies (DALIL_STEP "both", core/rerank_both_mode.py)


def both_graph(reply: dict):
    log: list = []
    judge = SchemaFake(replies={"DalilSelection": call("DalilSelection", reply)}, log=log)
    g = BranchGraph(
        SimpleNamespace(passages=[P]), judge, mode="rerank", grader=False, rewrite=False, grader_llm=judge,
        context=0, trim=False, dalil=True, dalil_step="both", dalil_required=True,
    )  # fmt: skip
    g.mode.ranker = FirstN()
    return g, log


def test_both_filters_the_windows_before_the_picker(fifth_is_the_sign):
    g, _ = both_graph(pick_reply([], []))
    windows = g.mode.prepare({"question": Q, "branch": "hanbali", "passages": [P]})["windows"]
    assert windows and all(TEXT.find(w.text) <= TEXT.find(S[4]) for w in windows)


def test_both_keeps_a_copy_with_a_sign_and_widens_to_it(fifth_is_the_sign):
    g, log = both_graph(pick_reply([1], [{"number": 1, "dalil": S[4]}]))
    out = run_pick(g, pick_state([win(1)]))
    assert out["kept"] == [Claim(passage_id=P.id, quote=" ".join(S[1:5]))] and names(log) == ["DalilSelection"]


def test_both_rejects_a_copy_without_a_sign(fifth_is_the_sign):
    g, _ = both_graph(pick_reply([1], [{"number": 1, "dalil": S[2]}]))  # S[2] exists but carries no sign
    out = run_pick(g, pick_state([win(1)]))
    assert out["kept"] == [] and out["rejected"][0]["reason"] == NO_DALIL


def test_without_context_overlapping_quotes_of_one_passage_are_shown_once():
    """A quote widened to its evidence can contain the next pick of the same passage (core/quote_merge.py)."""
    g = BranchGraph(SimpleNamespace(passages=[P]), SchemaFake(replies={}, log=[]), mode="quote", grader=False,
                    rewrite=False, context=0, trim=False)  # fmt: skip
    wide, inner, other = (
        Claim(passage_id=P.id, quote=" ".join(S[1:4])),
        Claim(passage_id=P.id, quote=S[2]),
        Claim(passage_id=P.id, quote=S[6]),
    )
    out = g.add_context(state([wide, inner, other]))
    assert out["kept"] == [wide, other]


def test_without_context_and_no_overlap_the_quotes_are_unchanged():
    g = BranchGraph(SimpleNamespace(passages=[P]), SchemaFake(replies={}, log=[]), mode="quote", grader=False,
                    rewrite=False, context=0, trim=False)  # fmt: skip
    assert g.add_context(state([Claim(passage_id=P.id, quote=S[1]), Claim(passage_id=P.id, quote=S[4])])) == {}


# a quote with no evidence is kept, after the quotes with evidence (DALIL_REQUIRED False, developer 15 Dec 2026)


def test_keep_unsigned_keeps_a_quote_with_no_evidence_after_the_one_with_evidence():
    finder, _ = finder_for([{"number": 2, "dalil": S[3]}])
    a, b = Claim(passage_id=P.id, quote=S[1]), Claim(passage_id=P.id, quote=S[3])
    st = state([a, b])
    out = finder.apply(st, *finder.ask(st)[:1], finder.views(st, [a, b]), H, None, keep_unsigned=True)
    assert out["kept"] == [b, a] and out["rejected"] == []
    assert out["shown"] == {}  # neither quote was widened, so no passage is recorded for them


def test_keep_unsigned_keeps_the_unsigned_quote_unchanged_and_the_widened_one_first():
    finder, _ = finder_for([{"number": 2, "dalil": S[2]}])
    a, b = Claim(passage_id=P.id, quote=S[0]), Claim(passage_id=P.id, quote=S[1])
    st = state([a, b])
    verdict, error, views = finder.ask(st)
    out = finder.apply(st, verdict, views, H, error, keep_unsigned=True)
    assert out["kept"] == [Claim(passage_id=P.id, quote=f"{S[1]} {S[2]}"), a]
    assert out["rejected"] == []


def test_keep_unsigned_with_no_verdict_keeps_every_quote_and_rejects_none():
    finder, _ = finder_for([])
    a, b = Claim(passage_id=P.id, quote=S[1]), Claim(passage_id=P.id, quote=S[3])
    st = state([a, b])
    out = finder.apply(st, None, finder.views(st, [a, b]), H, "the model failed", keep_unsigned=True)
    assert out["kept"] == [a, b] and out["rejected"] == []


def test_without_keep_unsigned_a_quote_with_no_evidence_is_still_rejected():
    finder, _ = finder_for([{"number": 2, "dalil": S[3]}])
    a, b = Claim(passage_id=P.id, quote=S[1]), Claim(passage_id=P.id, quote=S[3])
    st = state([a, b])
    verdict, error, views = finder.ask(st)
    out = finder.apply(st, verdict, views, H, error)  # the default: the 7 Dec rule
    assert out["kept"] == [b] and [r["quote"] for r in out["rejected"]] == [S[1]]

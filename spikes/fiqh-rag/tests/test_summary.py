"""Step 5e: the summary is written only from the numbered final quotes, code drops it for a bad or missing citation
or an omitted madhhab, the judge drops it for an unsupported sentence, and it runs once after all branches."""

from langgraph.graph import END, START, StateGraph

from core.claim import Claim
from core.fiqh_graph import FiqhGraph
from core.numbered_quotes import numbered_quotes
from core.summarizer import Summarizer
from core.summary import Summary
from core.summary_check import summary_problems
from core.summary_sentence import SummarySentence as S
from core.support_verdict import SupportVerdict

H = Claim(passage_id="badai-1.30-1", quote="ولا ينتقض الوضوء بمس المرأة عندنا لحديث عائشة رضي الله عنها.")
SH = Claim(passage_id="majmu-2.22-1", quote="وأما لمس النساء فإنه ينقض الوضوء لقوله تعالى أو لامستم النساء.")
BRANCHES = {"hanafi": {"kept": [H]}, "shafii": {"kept": [SH]}, "maliki": {"kept": []}}
GOOD = Summary(
    sentences=[
        S(cites=[1, 2], about=["hanafi", "shafii"], text="اختلفوا في نقض الوضوء بلمس المرأة."),
        S(cites=[1], about=["hanafi"], text="عند الحنفية لا ينقض."),
        S(cites=[2], about=["shafii"], text="وعند الشافعية ينقض."),
    ]
)


class Stub:
    def __init__(self, answer=None, error=None):
        self.answer, self.error, self.prompts = answer, error, []

    def call(self, prompt):
        self.prompts.append(prompt)
        return self.answer, self.error


ALL_SUPPORTED = SupportVerdict(unsupported=[])


def summarizer(summary, verdict=ALL_SUPPORTED, judge_error=None) -> Summarizer:
    s = Summarizer.__new__(Summarizer)  # no model needed
    s.writer, s.judge = Stub(summary), Stub(verdict, judge_error)
    return s


def test_quotes_are_numbered_once_in_branch_order():
    assert [(n, b) for n, b, _ in numbered_quotes(BRANCHES)] == [(1, "hanafi"), (2, "shafii")]


def test_code_checks_citations_madhhabs_and_coverage():
    assert summary_problems(GOOD, numbered_quotes(BRANCHES)) == []
    bad = Summary(
        sentences=[
            S(cites=[1, 9], about=["hanafi"], text="x"),  # quote 9 is not shown
            S(cites=[2], about=["hanafi"], text="y [2]"),  # cites Shafi'i, speaks of Hanafi, number in text
        ]
    )
    problems = " | ".join(summary_problems(bad, numbered_quotes(BRANCHES)))
    for part in (
        "not shown [9]",
        "without citing their quotes",
        "does not speak about",
        "numbers inside",
        "not covered: ['shafii']",
    ):
        assert part in problems


def test_a_checked_summary_is_shown_and_the_writer_sees_only_the_final_quotes():
    s = summarizer(GOOD)
    out = s.summarize({"question": "س", "branches": BRANCHES})
    assert out == {"summary": GOOD}
    prompt = s.writer.prompts[0]
    assert "[1] (من كتب الحنفية) " + H.quote in prompt and "[2] (من كتب الشافعية) " + SH.quote in prompt
    assert "[3]" not in prompt
    judged = s.judge.prompts[0]
    assert "جملة 2 (تستند إلى [1]): عند الحنفية لا ينقض." in judged
    assert judged.count(H.quote) == 1 and judged.count(SH.quote) == 1  # each quote once, however many sentences cite it


def test_any_failure_drops_the_whole_summary():
    assert "summary" not in summarizer(GOOD, SupportVerdict(unsupported=[3])).summarize(
        {"question": "س", "branches": BRANCHES}
    )
    assert "summary" not in summarizer(GOOD, None, "model refused").summarize({"question": "س", "branches": BRANCHES})
    out = summarizer(Summary(sentences=[S(cites=[1], about=["hanafi"], text="x")])).summarize(
        {"question": "س", "branches": BRANCHES}
    )
    assert "summary" not in out and "not covered" in out["summary_error"]
    assert summarizer(GOOD).summarize({"question": "س", "branches": {"hanafi": {"kept": []}}}) == {}


def test_cites_sent_as_a_string_are_split():
    assert S(cites="1، 3", about=["hanafi"], text="x").cites == [1, 3]


def test_the_summary_runs_once_after_all_branches():
    class Branch:
        def compile(self):
            g = StateGraph(dict)
            g.add_node("x", lambda st: {"kept": [H] if st["branch"] == "hanafi" else []})
            g.add_edge(START, "x")
            g.add_edge("x", END)
            return g.compile()

    calls = []
    s = summarizer(GOOD)
    s.summarize = lambda state: calls.append(sorted(state["branches"])) or {}
    FiqhGraph(Branch(), s).compile().invoke({"question": "س"})
    assert calls == [["fatwas", "hanafi", "hanbali", "maliki", "shafii"]]


def test_a_lost_connection_drops_only_the_summary():
    class Down:
        def call(self, prompt):
            raise ConnectionError("Name resolution failed")

    s = summarizer(GOOD)
    s.writer = Down()
    out = s.summarize({"question": "س", "branches": BRANCHES})
    assert "summary" not in out and out["summary_error"].startswith("summary not written: ConnectionError")

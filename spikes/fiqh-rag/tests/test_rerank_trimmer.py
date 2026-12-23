"""The rerank trimmer: the range runs from the first relevant sentence to the last; no relevant sentence, an error, or a
text that is not a substring of the quote keeps the quote as it is; a single sentence is not scored; the count and the
order of the claims never change. The reranker is a fake with exact probabilities per sentence. The text is placeholder
(«نص تجريبي N — ليس حكمًا.»). No network."""

import re
import threading

from core.branch_graph import BranchGraph
from core.claim import Claim
from core.config import RELEVANT_PROBABILITY, RERANK_MODEL
from core.passage import Passage
from core.rerank_trimmer import RerankTrimmer, relevant


class FakeReranker:
    """Gives each sentence N of the placeholder text the probability probs[N]. Records each call. With respond set, a call
    raises (the error case)."""

    def __init__(self, probs: dict[int, float], fail: bool = False):
        self.probs, self.fail = probs, fail
        self.calls: list[tuple[str, list[str]]] = []
        self.lock = threading.Lock()

    def scores(self, query: str, texts: list[str]) -> list[float]:
        with self.lock:
            self.calls.append((query, list(texts)))
        if self.fail:
            raise RuntimeError("[503] reranker down")
        return [self.probs[int(re.search(r"تجريبي (\d+)", t)[1])] for t in texts]


def sentence(n: int) -> str:
    return f"نص تجريبي {n} — ليس حكمًا."


def span(*numbers: int) -> str:
    return " ".join(sentence(n) for n in numbers)


def passage(pid: str, count: int) -> Passage:
    text = " ".join(sentence(i) for i in range(count))
    return Passage(
        id=pid, source_type="book", madhhab="hanafi", source="OpenITI", book="كتاب تجريبي", author="مؤلف تجريبي",
        chapter="باب تجريبي", title="", text=text, raw_file="x", volume=1, page_start=1, page_end=1,
    )  # fmt: skip


def claim(p: Passage, quote: str | None = None) -> Claim:
    return Claim(passage_id=p.id, quote=p.text if quote is None else quote)


def test_the_range_runs_from_the_first_relevant_sentence_to_the_last():
    p = passage("p-1", 5)
    reranker = FakeReranker({0: 0.1, 1: 0.9, 2: 0.2, 3: 0.8, 4: 0.3})  # relevant: 1 and 3 (0-based)
    (out,), (st,) = RerankTrimmer(reranker).trim("س", [claim(p)], {"p-1": p})
    assert out.quote == span(1, 2, 3)  # sentence 2 is between two relevant ones, so it is kept
    assert out.quote in p.text
    assert st["range"] == [2, 4] and st["units_before"] == 5 and st["units_kept"] == 3
    assert st["scores"] == [0.1, 0.9, 0.2, 0.8, 0.3]
    assert st["chars_before"] == len(p.text) and st["chars_after"] == len(out.quote) and st["passage_id"] == "p-1"
    assert st["seconds"] >= 0


def test_a_probability_exactly_at_the_boundary_is_relevant():
    p = passage("p-1", 3)
    reranker = FakeReranker({0: 0.1, 1: RELEVANT_PROBABILITY, 2: 0.1})
    (out,), (st,) = RerankTrimmer(reranker).trim("س", [claim(p)], {"p-1": p})
    assert out.quote == span(1) and st["range"] == [2, 2] and st["units_kept"] == 1


def test_the_boundary_is_the_config_constant_and_is_half():
    assert RELEVANT_PROBABILITY == 0.5
    assert relevant([0.49, 0.5, 0.9, 0.1], "absolute") == [1, 2]


def test_no_relevant_sentence_keeps_the_quote_and_reports_its_scores():
    p = passage("p-1", 3)
    reranker = FakeReranker({0: 0.1, 1: 0.2, 2: 0.3})
    (out,), (st,) = RerankTrimmer(reranker, "absolute").trim("س", [claim(p)], {"p-1": p})
    assert out.quote == p.text and st["range"] is None and st["units_kept"] == 3
    assert st["scores"] == [0.1, 0.2, 0.3] and st["chars_after"] == st["chars_before"]


def test_a_reranker_error_keeps_the_quote_and_is_not_raised():
    p = passage("p-1", 3)
    (out,), (st,) = RerankTrimmer(FakeReranker({}, fail=True)).trim("س", [claim(p)], {"p-1": p})
    assert out.quote == p.text and st["range"] is None and st["scores"] == [] and st["units_kept"] == 3


def test_a_single_sentence_is_not_scored():
    p = passage("p-1", 1)
    reranker = FakeReranker({0: 0.0})
    (out,), (st,) = RerankTrimmer(reranker).trim("س", [claim(p)], {"p-1": p})
    assert out.quote == p.text and reranker.calls == [] and st["seconds"] == 0.0 and st["range"] is None


def test_a_quote_that_is_not_in_its_passage_is_kept_and_not_scored():
    p = passage("p-1", 3)
    reranker = FakeReranker({0: 0.9, 1: 0.9, 2: 0.9})
    (out,), (st,) = RerankTrimmer(reranker).trim("س", [claim(p, "نص غير موجود")], {"p-1": p})
    assert out.quote == "نص غير موجود" and reranker.calls == [] and st["units_kept"] == 0


def test_a_range_that_is_not_a_substring_of_the_quote_keeps_the_quote():
    """The quote has a line break where the passage has a space: a slice across that gap is not in the quote."""
    p = passage("p-1", 3)
    quote = p.text.replace(" ", "\n", 1)  # matches the passage in whitespace only
    reranker = FakeReranker({0: 0.9, 1: 0.9, 2: 0.1})  # relevant 0 and 1: the slice has a space there
    (out,), (st,) = RerankTrimmer(reranker).trim("س", [claim(p, quote)], {"p-1": p})
    assert out.quote == quote and st["range"] is None


def test_the_trimmed_quote_is_the_passage_slice_and_only_the_scored_quotes_are_asked():
    p = passage("p-1", 4)
    q = passage("p-2", 1)
    reranker = FakeReranker({0: 0.1, 1: 0.1, 2: 0.1, 3: 0.6})
    claims = [claim(p), claim(q)]
    out, _ = RerankTrimmer(reranker).trim("س", claims, {"p-1": p, "p-2": q})
    assert len(reranker.calls) == 1  # the single-sentence quote is not asked
    assert out[0].quote == span(3) and out[1].quote == q.text


def test_count_and_order_are_kept_across_quotes():
    a, b, c = passage("a", 3), passage("b", 2), passage("c", 3)
    reranker = FakeReranker({0: 0.9, 1: 0.1, 2: 0.1})
    claims = [claim(b), claim(a, "غير موجود"), claim(c), claim(b)]
    out, stats = RerankTrimmer(reranker).trim("س", claims, {"a": a, "b": b, "c": c})
    assert [x.passage_id for x in out] == ["b", "a", "c", "b"]
    assert len(out) == len(stats) == 4
    assert out[0].quote == span(0) and out[2].quote == span(0)
    assert out[3].quote == span(0) and stats[3]["range"] == [1, 1]


def test_the_mapping_form_and_the_function_form_of_passages_for_work_alike():
    p = passage("p-1", 2)
    reranker = FakeReranker({0: 0.9, 1: 0.1})
    by_function, _ = RerankTrimmer(reranker).trim("س", [claim(p)], lambda c: p)
    by_mapping, _ = RerankTrimmer(reranker).trim("س", [claim(p)], {"p-1": p})
    assert by_function == by_mapping


def test_the_check_reverts_a_trim_that_fails_the_quote_check():
    p = passage("p-1", 3)
    trimmer = RerankTrimmer(FakeReranker({0: 0.1, 1: 0.9, 2: 0.1}))
    original = [claim(p)]
    trimmed, stats = trimmer.trim("س", original, {"p-1": p})
    assert trimmed[0].quote == span(1)
    checked, _ = trimmer.check(trimmed, original, stats, {"p-1": p}, {})
    assert checked[0].quote == span(1)  # a substring of the passage passes; nothing to revert here
    bad = [Claim(passage_id="p-1", quote="نص مختلف")]
    reverted, rstats = trimmer.check(bad, original, stats, {"p-1": p}, {})
    assert reverted[0].quote == p.text and rstats[0]["units_kept"] == 3


# the branch graph: the rerank method


class _Model:
    """Never called: the graph is built and inspected. It only has to accept the tool binding."""

    def bind_tools(self, *args, **kwargs):
        return self


def graph(trim: bool, trim_method: str) -> BranchGraph:
    search = type("Search", (), {"passages": []})()
    return BranchGraph(
        search, _Model(), mode="quote", grader=False, rewrite=False, grader_llm=_Model(), extract=False,
        context=0, trim=trim, trim_method=trim_method,
    )  # fmt: skip


def edges(compiled) -> set[tuple[str, str]]:
    return {(e.source, e.target) for e in compiled.get_graph().edges}


def test_rerank_is_a_trim_method_and_the_default_model_is_the_config_constant():
    assert RERANK_MODEL.startswith("deepinfra:")
    assert isinstance(graph(trim=True, trim_method="rerank").trimmer, RerankTrimmer)


def test_with_trim_on_and_the_rerank_method_the_graph_has_a_trim_node_after_context():
    compiled = graph(trim=True, trim_method="rerank").compile()
    assert "trim" in compiled.get_graph().nodes
    assert ("context", "trim") in edges(compiled) and ("trim", "fallback") in edges(compiled)


def test_with_trim_off_the_rerank_method_adds_no_node():
    assert "trim" not in graph(trim=False, trim_method="rerank").compile().get_graph().nodes


def test_relative_rule_keeps_sentences_at_or_above_the_mean_log_odds():
    # log-odds of 0.01, 0.02, 0.9, 0.01 → mean about -2.3; only the 0.9 sentence is at or above it
    assert relevant([0.01, 0.02, 0.9, 0.01], "relative") == [2]


def test_relative_rule_is_unchanged_by_a_shift_of_the_scale():
    # all scores far below 0.5 (an uncalibrated reranker): the relative rule still finds the best part
    assert relevant([0.001, 0.04, 0.03, 0.001], "relative") == [1, 2]


def test_relative_rule_with_equal_scores_keeps_every_sentence():
    assert relevant([0.2, 0.2, 0.2], "relative") == [0, 1, 2]

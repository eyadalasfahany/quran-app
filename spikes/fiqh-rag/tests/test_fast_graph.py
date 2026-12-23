"""Fast mode (ADR 0114, plan step 5): its one search, the split by madhhab, the evidence mark, the graph and its
routing. Stubbed search and models: no network, no index. Placeholder text only."""

import json
from dataclasses import replace
from types import SimpleNamespace

from langgraph.graph import END, START, StateGraph

from core import dalil_signs
from core.answer_payload import AnswerPayload
from core.branches import BRANCHES, FAST, branch_of, labels_of
from core.dalil_signs import compile_signs
from core.evidence_span import evidence_span
from core.fast_graph import FastGraph
from core.fast_search import FastSearch
from core.fast_split import split_fast
from core.multi_query_search import MultiQuerySearch
from core.numbered_quotes import as_text, books_of, numbered_quotes
from core.source_selection import SourceSelection
from tests.fake_graph import PLACEHOLDER, FakeGraph, claim, final, passage, sample_state
from tests.test_serve import call, serving_runner, wait_done


def booked(pid: str, madhhab: str = "hanafi", book: str = "كتاب تجريبي") -> object:
    return replace(passage(pid, madhhab), book=book)


class GroupSearch:
    """Returns the given lists per group and records each call's arguments."""

    def __init__(self, found: dict):
        self.found, self.calls = found, []

    def search_groups(self, query, k, groups, exclude=None, dalil_only=False):
        self.calls.append({"query": query, "k": k, "groups": dict(groups), "exclude": exclude, "dalil": dalil_only})
        return {name: self.found.get(name, [])[:k] for name in groups}


# --- the one search


def test_the_fast_search_asks_for_flagged_passages_and_takes_each_source_s_best_first():
    found = {
        "hanafi": [booked("h1", book="أ"), booked("h2", book="ب")],
        "hanbali": [booked("b1", "hanbali", "ج")],
        "fatwas": [passage("f1", fatwa=True)],
    }
    search = GroupSearch(found)
    merged = FastSearch(search, k=4, per_book=2, total=12, dalil_only=True).find("س", dict(BRANCHES), None)
    assert [p.id for p in merged] == ["h1", "b1", "f1", "h2"]
    assert search.calls[0]["dalil"] is True and search.calls[0]["exclude"] is None


def test_the_fast_search_caps_one_book_and_the_whole_list():
    found = {"hanafi": [booked(f"h{i}", book="أ") for i in range(4)], "maliki": [booked("m1", "maliki", "ب")]}
    merged = FastSearch(GroupSearch(found), k=4, per_book=2, total=12).find("س", dict(BRANCHES), None)
    assert [p.id for p in merged] == ["h0", "m1", "h1"]  # the third and fourth from book «أ» are left out
    capped = FastSearch(GroupSearch(found), k=4, per_book=4, total=2).find("س", dict(BRANCHES), None)
    assert [p.id for p in capped] == ["h0", "m1"]


def test_the_fast_search_passes_the_left_out_sources_on():
    search = GroupSearch({})
    left_out = SourceSelection(excluded_books=frozenset({"أ"}))
    FastSearch(search).find("س", {"hanafi": BRANCHES["hanafi"]}, left_out)
    assert search.calls[0]["exclude"] == left_out and list(search.calls[0]["groups"]) == ["hanafi"]


# --- the split by madhhab


def test_the_split_puts_each_quote_in_its_passage_s_branch_and_keeps_empty_branches():
    passages = [booked("h1"), booked("b1", "hanbali"), passage("f1", fatwa=True)]
    result = {"passages": passages, "kept": [claim("b1"), claim("h1"), claim("f1")], "dropped": [{"x": 1}]}
    out = split_fast(result, list(BRANCHES))
    assert {b: [c.passage_id for c in r["kept"]] for b, r in out.items()} == {
        "hanafi": ["h1"], "maliki": [], "shafii": [], "hanbali": ["b1"], "fatwas": ["f1"],
    }  # fmt: skip
    assert all(r["passages"] == passages for r in out.values())
    assert len(out["hanafi"]["dropped"]) == 1 and out["maliki"]["dropped"] == []


def test_branch_of_and_the_fast_labels():
    assert branch_of(booked("h1")) == "hanafi" and branch_of(passage("f1", fatwa=True)) == "fatwas"
    assert labels_of(FAST) == {} and labels_of("maliki") == {"madhhab": "maliki"}


# --- the evidence mark


def test_the_evidence_is_found_again_inside_the_quote_even_with_other_spaces():
    quote = f"{PLACEHOLDER} جملة   الدليل التجريبية هنا."
    span = evidence_span(claim("h1", quote), [{"passage_id": "h1", "quote": "x", "dalils": ["جملة الدليل التجريبية"]}])
    assert span is not None and quote[span["start"] : span["end"]] == "جملة   الدليل التجريبية"


def test_no_evidence_entry_or_no_match_gives_no_mark():
    assert evidence_span(claim("h1"), []) is None
    assert evidence_span(claim("h1"), [{"passage_id": "h2", "dalils": [PLACEHOLDER]}]) is None
    assert evidence_span(claim("h1"), [{"passage_id": "h1", "dalils": ["ليست في النص"]}]) is None


# --- the graph


class OneRun:
    """Stands in for BranchGraph: keeps one quote of every passage it is given, and records what it got."""

    def __init__(self):
        self.seen: list = []

    def compile(self):
        def run(state):
            self.seen.append(state)
            return {"kept": [claim(p.id) for p in state["passages"]], "passages": state["passages"]}

        g = StateGraph(dict)
        g.add_node("x", run)
        g.add_edge(START, "x")
        g.add_edge("x", END)
        return g.compile()


class Intent:
    def __init__(self, reply=None):
        self.reply = reply or {}

    def check(self, state):
        return self.reply


def test_the_fast_graph_runs_once_over_one_list_and_answers_per_madhhab():
    run = OneRun()
    search = FastSearch(GroupSearch({"hanafi": [booked("h1")], "fatwas": [passage("f1", fatwa=True)]}))
    out = FastGraph(run, None, search, Intent()).compile().invoke({"question": "س"})
    assert len(run.seen) == 1 and run.seen[0]["branch"] == FAST
    assert [p.id for p in run.seen[0]["passages"]] == ["h1", "f1"]
    assert set(out["branches"]) == set(BRANCHES)
    assert [c.passage_id for c in out["branches"]["hanafi"]["kept"]] == ["h1"]


def test_a_question_that_is_not_fiqh_ends_before_the_search():
    run = OneRun()
    search = GroupSearch({})
    reply = {"out_of_scope": {"reply": "نص تجريبي"}}
    out = FastGraph(run, None, FastSearch(search), Intent(reply)).compile().invoke({"question": "س"})
    assert search.calls == [] and run.seen == [] and out["out_of_scope"] == reply["out_of_scope"]


def test_the_fast_graph_searches_only_the_selected_sources_and_passes_the_left_out_ones():
    run, search = OneRun(), GroupSearch({"maliki": [booked("m1", "maliki")]})
    sources = SourceSelection(branches=("maliki",), excluded_authors=frozenset({"مفتٍ"}))
    out = FastGraph(run, None, FastSearch(search), Intent()).compile().invoke({"question": "س", "sources": sources})
    assert list(search.calls[0]["groups"]) == ["maliki"] and run.seen[0]["exclude"] == sources
    assert list(out["branches"]) == ["maliki"]


# --- the summary's sources and the payload


def test_the_fast_summary_reads_each_quote_s_book_or_mufti():
    numbered = numbered_quotes(sample_state()["branches"])
    books = books_of(numbered, sample_state()["branches"])
    assert books == {1: "كتاب تجريبي", 2: "كتاب تجريبي", 3: "مفتٍ تجريبي"}
    text = as_text(numbered, books=books)
    assert "[1] (من كتب الحنفية، كتاب تجريبي)" in text and "[3] (فتوى، مفتٍ تجريبي)" in text
    assert "[1] (من كتب الحنفية) " in as_text(numbered)  # the detailed summary reads as before


def test_a_fast_answer_says_fast_and_marks_the_evidence():
    state = sample_state(fast_passages=[])
    state["branches"]["hanafi"]["evidence"] = [{"passage_id": "h-1", "quote": PLACEHOLDER, "dalils": ["تجريبي"]}]
    payload = AnswerPayload.from_state("س", state, 1.0, 4)
    assert payload["mode"] == "fast" and payload["focus_pending"] is False
    first = payload["sections"][0]["quotes"][0]
    assert first["focus"] == {"start": PLACEHOLDER.find("تجريبي"), "end": PLACEHOLDER.find("تجريبي") + len("تجريبي")}
    assert payload["sections"][0]["quotes"][1]["focus"] is None  # h-2 has no evidence entry


def test_a_detailed_answer_has_no_mode():
    assert "mode" not in AnswerPayload.from_state("س", sample_state(), 1.0, 4)


# --- routing


def test_mode_fast_runs_the_fast_graph_and_detailed_the_other():
    detailed, fast = FakeGraph([final(sample_state())]), FakeGraph([final(sample_state(fast_passages=[]))])
    with serving_runner(detailed, fast_graph=fast) as server:
        status, text = call(server, "POST", "/ask", {"question": "سؤال تجريبي", "mode": "fast"})
        assert status == 202
        answer = wait_done(server, json.loads(text)["id"])
    assert fast.calls[0]["inputs"] == {"question": "سؤال تجريبي"} and detailed.calls == []
    assert answer["answer"]["mode"] == "fast"


def test_without_a_fast_graph_every_question_runs_detailed():
    detailed = FakeGraph([final(sample_state())])
    with serving_runner(detailed) as server:
        status, text = call(server, "POST", "/ask", {"question": "سؤال تجريبي", "mode": "fast"})
        assert status == 202
        wait_done(server, json.loads(text)["id"])
    assert len(detailed.calls) == 1


def test_an_unknown_mode_is_422():
    with serving_runner(FakeGraph([])) as server:
        status, text = call(server, "POST", "/ask", {"question": "سؤال تجريبي", "mode": "slow"})
    assert status == 422 and json.loads(text) == {"error": "invalid_mode"}


# --- the real pieces: the factory, the branch over the fast list, progress


def test_the_factory_builds_the_fast_branch_without_grader_or_rewrite_and_with_the_evidence_step(monkeypatch):
    from core import graph_factory
    from core.graph_factory import GraphFactory

    seen: dict = {}

    class Recorder:
        def compile(self):
            return "compiled"

    def fast_graph(branch, summarizer, search, intent):
        seen.update(summarizer=summarizer, search=search, intent=intent)
        return Recorder()

    monkeypatch.setattr(graph_factory, "chat", lambda **kwargs: object())
    monkeypatch.setattr(graph_factory, "BranchGraph", lambda *args, **kwargs: seen.update(args=args, kw=kwargs))
    monkeypatch.setattr(graph_factory, "FastGraph", fast_graph)
    monkeypatch.setattr(graph_factory, "IntentCheck", lambda llm: "intent")
    monkeypatch.setattr(graph_factory, "Summarizer", lambda *args, fast=False: SimpleNamespace(fast=fast))
    out = GraphFactory(library=False, mode="rerank", grader=True, extract=False, trim=False, rewrite=True, context=2,
                       summary=True, focus=True).build_fast("search")  # fmt: skip
    assert out == "compiled"
    assert seen["args"][2:5] == ("rerank", False, False)  # mode, no grader, no rewrite
    assert seen["args"][7] == 0  # no context sentences, whatever the detailed graph uses (here 2)
    assert seen["kw"]["dalil"] is True and seen["kw"]["dalil_step"] == "both"
    assert seen["kw"]["bounds_llm"] is not None  # each fast quote's start and end is chosen (core/quote_bounds.py)
    assert seen["summarizer"].fast is True and seen["intent"] == "intent"
    assert isinstance(seen["search"], FastSearch)
    shared = seen["search"].search  # multi-query over the plain search (core/multi_query_search.py), on by default
    assert isinstance(shared, MultiQuerySearch) and shared.search == "search"
    monkeypatch.setattr(graph_factory, "USE_MULTI_QUERY", False)  # FIQH_MULTI_QUERY=0: the plain search
    GraphFactory(library=False, mode="rerank", grader=True, extract=False, trim=False, rewrite=True, context=2,
                 summary=True, focus=True).build_fast("search")  # fmt: skip
    assert seen["search"].search == "search"


def test_a_fast_stage_is_sent_without_a_branch(monkeypatch):
    from core import progress as progress_module

    sent = []
    monkeypatch.setattr(progress_module, "get_stream_writer", lambda: sent.append)
    progress_module.progress("generate", FAST)
    progress_module.progress("generate", "hanafi")
    assert sent == [{"stage": "generate", "branch": None}, {"stage": "generate", "branch": "hanafi"}]


def test_the_real_branch_checks_quotes_from_any_source_in_the_fast_run(monkeypatch):
    """BranchGraph with the evidence step over a fast run: labels_of(FAST) asks no madhhab of a passage."""
    from tests import test_dalil_finder as t

    monkeypatch.setattr(dalil_signs, "SIGN_PATTERN", compile_signs(("خامسه",)))
    g, _ = t.both_graph(t.pick_reply([1], [{"number": 1, "dalil": t.S[4]}]))
    state = {**t.pick_state([t.win(1)]), "branch": FAST}
    out = t.run_pick(g, state)
    assert [c.passage_id for c in out["kept"]] == [t.P.id]


def test_the_fast_search_passes_its_dalil_setting_to_the_search_and_defaults_to_the_config():
    from core.config import DALIL_REQUIRED

    for flag in (True, False):
        search = GroupSearch({"hanafi": [booked("h1")]})
        FastSearch(search, dalil_only=flag).find("س", {"hanafi": BRANCHES["hanafi"]}, None)
        assert search.calls[0]["dalil"] is flag
    assert FastSearch(GroupSearch({})).dalil_only is DALIL_REQUIRED

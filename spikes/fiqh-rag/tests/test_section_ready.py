"""ADR 0131: finished sections are published in the answer's order, before the other branches finish."""

import threading

from core.question_runner import QuestionRunner
from core.section_ready import KEY, section_ready
from tests.fake_graph import final, sample_state
from tests.test_question_runner import HeldGraph, wait_for


def ready(branch: str, state: dict) -> dict:
    return {"type": "custom", "data": {KEY: branch, "result": state["branches"][branch]}}


def start_state(state: dict) -> dict:
    """The root state after the search, before any branch has finished."""
    return {k: v for k, v in state.items() if k != "branches"}


def updates_of(runner: QuestionRunner) -> list[dict]:
    seen: list[dict] = []
    original = runner._update

    def record(run_id, **fields):
        original(run_id, **fields)
        if fields.get("status") == "partial":
            seen.append(fields["answer"])

    runner._update = record
    return seen


def run_parts(parts: list, hold_after: int) -> tuple[list[dict], dict]:
    release = threading.Event()
    runner = QuestionRunner(HeldGraph(parts, hold_after=hold_after, release=release), report=lambda _line: None)
    seen = updates_of(runner)
    run_id = runner.submit("سؤال تجريبي")
    wait_for(runner, run_id, statuses=("partial",))
    release.set()
    return seen, wait_for(runner, run_id)


def test_a_section_is_published_once_it_and_every_section_before_it_have_finished():
    full = sample_state()
    parts = [
        final(start_state(full)),
        ready("maliki", full),  # finished before hanafi: held back, so the page never grows above what is shown
        ready("hanafi", full),
        ready("fatwas", full),
        ready("shafii", full),
        ready("hanbali", full),
        final(full),
    ]
    seen, done = run_parts(parts, hold_after=len(parts) - 1)
    published = [([s["branch"] for s in a["sections"]], a["pending_sections"]) for a in seen]
    # fatwas finished early but waits for shafii and hanbali; hanbali, the last, is published with the whole answer
    assert published == [
        (["hanafi", "maliki"], ["shafii", "hanbali", "fatwas"]),
        (["hanafi", "maliki", "shafii"], ["hanbali", "fatwas"]),
        (["hanafi", "maliki", "shafii", "hanbali", "fatwas"], []),
    ]
    assert all(a["summary"] is None and a["summary_pending"] for a in seen)
    assert done["status"] == "done"
    assert done["answer"]["pending_sections"] == []


def test_an_early_section_is_the_same_as_in_the_final_answer():
    full = sample_state()
    parts = [final(start_state(full)), ready("hanafi", full), final(full)]
    seen, done = run_parts(parts, hold_after=1)
    assert seen[0]["sections"][0] == done["answer"]["sections"][0]


def test_no_early_section_without_a_summary_or_focus_step():
    full = sample_state()
    runner = QuestionRunner(
        HeldGraph([final(start_state(full)), ready("hanafi", full), final(full)], hold_after=0, release=threading.Event()),
        report=lambda _line: None,
        summary_expected=False,
    )
    seen = updates_of(runner)
    runner._graph.release.set()
    assert wait_for(runner, runner.submit("سؤال تجريبي"))["status"] == "done"
    assert seen == []


def test_a_section_event_is_not_a_progress_event():
    full = sample_state()
    _seen, done = run_parts([final(start_state(full)), ready("hanafi", full), final(full)], hold_after=1)
    assert done["progress"] == []


def test_section_ready_is_a_no_op_outside_a_graph():
    section_ready("hanafi", {"kept": []})

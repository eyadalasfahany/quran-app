"""QuestionRunner: the stream loop ask.run() uses, statuses, progress, queue limit, timeout, failure codes, retention."""

import threading
import time

from core.question_runner import QuestionRunner
from tests.fake_graph import FakeGraph, ManualClock, custom, final, sample_state


def wait_for(runner: QuestionRunner, run_id: str, statuses=("done", "failed"), seconds: float = 5.0) -> dict:
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        run = runner.get(run_id)
        if run and run["status"] in statuses:
            return run
        time.sleep(0.01)
    raise AssertionError(f"run did not reach {statuses}")


def runner_with(graph, **kwargs) -> tuple[QuestionRunner, list[str]]:
    lines: list[str] = []
    return QuestionRunner(graph, report=lines.append, **kwargs), lines


def test_a_finished_run_has_its_progress_and_answer():
    graph = FakeGraph([custom("retrieve", "hanafi"), custom("context", "hanafi"), final(sample_state())])
    counts = iter([10, 17, 17])  # before the run, after the answer is built, at the report
    runner, lines = runner_with(graph, requests=lambda: next(counts))
    run = wait_for(runner, runner.submit("سؤال تجريبي"))
    assert run["status"] == "done"
    assert run["error_code"] is None
    assert run["progress"] == [{"stage": "retrieve", "branch": "hanafi", "at_ms": run["progress"][0]["at_ms"]}]
    assert run["answer"]["question"] == "سؤال تجريبي"
    assert run["answer"]["api_requests"] == 7
    assert any("done" in line and "API requests 7" in line for line in lines)


def test_the_stream_is_read_the_way_ask_run_reads_it():
    graph = FakeGraph([final(sample_state())])
    runner, _ = runner_with(graph)
    wait_for(runner, runner.submit("سؤال تجريبي"))
    call = graph.calls[0]
    assert call["inputs"] == {"question": "سؤال تجريبي"}
    assert call["stream_mode"] == ["custom", "values"]
    assert call["subgraphs"] is True
    assert call["version"] == "v2"


def test_values_from_a_subgraph_are_not_the_final_state():
    subgraph_values = {"type": "values", "ns": ("branch:1",), "data": {"branches": {}}}
    graph = FakeGraph([subgraph_values, final(sample_state())])
    runner, _ = runner_with(graph)
    run = wait_for(runner, runner.submit("سؤال تجريبي"))
    assert run["status"] == "done"
    assert run["answer"]["sections"][0]["status"] == "answered"


def test_an_exception_fails_the_run_without_a_traceback_or_the_question():
    graph = FakeGraph([custom("retrieve", "hanafi")], error=RuntimeError("سؤال تجريبي secret detail"))
    runner, lines = runner_with(graph)
    run = wait_for(runner, runner.submit("سؤال تجريبي"))
    assert run["status"] == "failed"
    assert run["error_code"] == "run_failed"
    assert run["answer"] is None
    text = str(run)
    assert "Traceback" not in text and "secret detail" not in text
    assert any(line.endswith("failed (RuntimeError)") for line in lines)
    assert not any("secret detail" in line for line in lines)


def test_a_stream_with_no_final_state_fails_the_run():
    runner, _ = runner_with(FakeGraph([custom("retrieve", "hanafi")]))
    run = wait_for(runner, runner.submit("سؤال تجريبي"))
    assert (run["status"], run["error_code"]) == ("failed", "run_failed")


def test_a_run_past_its_time_before_the_branches_finish_fails_with_timeout():
    clock = ManualClock()
    unfinished = {"question": "سؤال تجريبي", "branches": {"hanafi": sample_state()["branches"]["hanafi"]}}
    graph = FakeGraph([custom("retrieve", "hanafi"), final(unfinished)], clock=clock, step=1000.0)
    runner, _ = runner_with(graph, clock=clock, run_timeout=300)
    run = wait_for(runner, runner.submit("سؤال تجريبي"))
    assert (run["status"], run["error_code"], run["answer"]) == ("failed", "timeout", None)


def test_a_run_past_its_time_after_every_branch_gives_the_sections_without_the_summary():
    clock = ManualClock()
    graph = FakeGraph([final(sample_state())], clock=clock, step=1000.0)  # time runs out as the branches finish
    runner, _ = runner_with(graph, clock=clock, run_timeout=300)
    run = wait_for(runner, runner.submit("سؤال تجريبي"))
    assert run["status"] == "done"
    assert run["answer"]["summary"] is None and run["answer"]["summary_dropped"] is True
    assert run["answer"]["sections"][0]["status"] == "answered"


class HangingGraph:
    """Yields its parts, then hangs (like a summary call that never returns) until `release` is set."""

    def __init__(self, parts: list):
        self.parts, self.release = parts, threading.Event()

    def stream(self, inputs: dict, **kwargs):
        yield from self.parts
        self.release.wait(timeout=10)


def test_a_hanging_call_cannot_hold_the_answer_past_the_time_limit():
    graph = HangingGraph([final(sample_state())])
    runner, _ = runner_with(graph, run_timeout=0.2)
    try:
        run = wait_for(runner, runner.submit("سؤال تجريبي"), seconds=3)
        assert run["status"] == "done" and run["answer"]["summary_dropped"] is True
    finally:
        graph.release.set()


def test_a_hang_before_any_branch_finishes_fails_with_timeout():
    graph = HangingGraph([custom("retrieve", "hanafi")])
    runner, _ = runner_with(graph, run_timeout=0.2)
    try:
        run = wait_for(runner, runner.submit("سؤال تجريبي"), seconds=3)
        assert (run["status"], run["error_code"]) == ("failed", "timeout")
    finally:
        graph.release.set()


def test_a_full_queue_refuses_the_question():
    gate = threading.Event()
    runner, _ = runner_with(FakeGraph([final(sample_state())], gate=gate), queue_limit=3)
    try:
        first = runner.submit("سؤال تجريبي")
        wait_for(runner, first, statuses=("running",))  # the worker has taken it: the queue is empty again
        queued = [runner.submit("سؤال تجريبي") for _ in range(3)]
        assert all(queued)
        assert runner.submit("سؤال تجريبي") is None
    finally:
        gate.set()


def test_an_unknown_id_is_not_found():
    runner, _ = runner_with(FakeGraph([]))
    assert runner.get("00000000-0000-0000-0000-000000000000") is None


def test_finished_runs_are_kept_for_an_hour_then_dropped():
    clock = ManualClock()
    runner, _ = runner_with(FakeGraph([final(sample_state())]), clock=clock, keep_seconds=3600)
    run_id = runner.submit("سؤال تجريبي")
    wait_for(runner, run_id)
    clock.advance(3500)
    assert runner.get(run_id) is not None
    clock.advance(101)
    assert runner.get(run_id) is None

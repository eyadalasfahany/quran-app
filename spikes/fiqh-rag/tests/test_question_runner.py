"""QuestionRunner: the stream loop ask.run() uses, statuses, progress, queue limit, timeout, failure codes, retention."""

import threading
import time

import pytest

from core.branches import BRANCHES
from core.limits_config import LimitsConfig
from core.limits_gate import LimitsGate, LimitsRefused
from core.limits_store import LimitsStore
from core.push_target import PushTarget
from core.question_runner import QuestionRunner
from tests.fake_graph import FakeGraph, ManualClock, branch, custom, final, passage, sample_state, summary
from tests.fake_push import SpyPush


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
    # before the run, at the partial answer (step 3 reads the counter once more), after the answer is built, at the report
    counts = iter([10, 12, 17, 17])
    runner, lines = runner_with(graph, requests=lambda: next(counts))
    run = wait_for(runner, runner.submit("سؤال تجريبي"))
    assert run["status"] == "done"
    assert run["error_code"] is None
    assert run["progress"] == [{"stage": "retrieve", "branch": "hanafi", "at_ms": run["progress"][0]["at_ms"]}]
    assert run["answer"]["question"] == "سؤال تجريبي"
    assert run["answer"]["api_requests"] == 7
    assert run["out_of_scope"] is None
    assert any("done" in line and "API requests 7" in line for line in lines)


def test_an_out_of_scope_run_is_done_with_no_answer_and_the_reply():
    reply = {"reply": "رد"}
    graph = FakeGraph([final({"question": "سؤال تجريبي", "out_of_scope": reply})])
    runner, _ = runner_with(graph)
    run = wait_for(runner, runner.submit("سؤال تجريبي"))
    assert (run["status"], run["error_code"], run["answer"], run["out_of_scope"]) == ("done", None, None, reply)


def test_an_out_of_scope_run_past_its_time_is_still_done():
    clock = ManualClock()
    graph = FakeGraph([final({"question": "سؤال تجريبي", "out_of_scope": {"reply": None}})], clock=clock, step=1000.0)
    runner, _ = runner_with(graph, clock=clock, run_timeout=300)
    run = wait_for(runner, runner.submit("سؤال تجريبي"))
    assert (run["status"], run["out_of_scope"]) == ("done", {"reply": None})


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


def test_limits_gate_blocks_a_second_submit_from_the_same_device(tmp_path):
    store = LimitsStore(tmp_path / "limits.sqlite")
    limits = LimitsGate(LimitsConfig(10.0, 1, 0.10), store)
    runner, _ = runner_with(FakeGraph([final(sample_state())]), limits=limits)
    device = "c" * 64
    first = runner.submit("سؤال تجريبي", device_id=device)
    assert first is not None
    wait_for(runner, first)
    assert store.device_count(device) == 1
    with pytest.raises(LimitsRefused) as exc:
        runner.submit("سؤال تجريبي", device_id=device)
    assert exc.value.code == "device_limit"
    assert store.device_count(device) == 1


def test_a_full_queue_with_limits_does_not_count_the_refused_submit(tmp_path):
    store = LimitsStore(tmp_path / "limits.sqlite")
    limits = LimitsGate(LimitsConfig(10.0, 50, 0.10), store)
    gate = threading.Event()
    device = "d" * 64
    runner, _ = runner_with(
        FakeGraph([final(sample_state())], gate=gate),
        queue_limit=1,
        limits=limits,
    )
    try:
        first = runner.submit("سؤال تجريبي", device_id=device)
        second = runner.submit("سؤال تجريبي", device_id=device)
        assert first is not None and second is not None
        assert runner.submit("سؤال تجريبي", device_id=device) is None
        assert store.device_count(device) == 2
    finally:
        gate.set()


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


def statuses_of(runner: QuestionRunner) -> list[str]:
    """Records every status the runner sets for each run (a spy on its status updates)."""
    seen: list[str] = []
    original = runner._update

    def spy(run_id, **fields):
        if "status" in fields:
            seen.append(fields["status"])
        original(run_id, **fields)

    runner._update = spy
    return seen


def with_summary(state: dict) -> dict:
    return {**state, "summary": summary(("نص تجريبي — ليس حكمًا", [1]))}


def no_quotes() -> dict:
    return {"question": "سؤال تجريبي", "branches": {b: branch() for b in BRANCHES}}


class HeldGraph:
    """Yields its parts. After the part at index `hold_after` it waits for `release` (the summary still being
    written); then it yields the rest, or raises `error`."""

    def __init__(self, parts: list, *, hold_after: int, release: threading.Event, error: Exception | None = None):
        self.parts, self.hold_after, self.release, self.error = parts, hold_after, release, error

    def stream(self, inputs: dict, **kwargs):
        for index, part in enumerate(self.parts):
            yield part
            if index == self.hold_after:
                self.release.wait(timeout=10)
        if self.error is not None:
            raise self.error


def test_a_partial_answer_is_published_before_the_summary_and_the_done_answer_keeps_its_quotes():
    release = threading.Event()
    full = sample_state()
    graph = HeldGraph(
        [custom("retrieve", "hanafi"), final(full), custom("summarize"), final(with_summary(full))],
        hold_after=1,
        release=release,
    )
    runner, _ = runner_with(graph)
    run_id = runner.submit("سؤال تجريبي")
    try:
        partial = wait_for(runner, run_id, statuses=("partial",))
        assert partial["answer"]["summary"] is None
        assert partial["answer"]["summary_pending"] is True
        assert partial["answer"]["summary_dropped"] is False
        assert len(partial["answer"]["sections"]) == 5
        assert partial["answer"]["sections"][0]["quotes"]
        assert partial["progress"] == [
            {"stage": "retrieve", "branch": "hanafi", "at_ms": partial["progress"][0]["at_ms"]}
        ]
    finally:
        release.set()
    done = wait_for(runner, run_id)
    assert done["status"] == "done"
    assert done["answer"]["summary"] == {"sentences": [{"text": "نص تجريبي — ليس حكمًا", "cites": [1]}]}
    assert done["answer"]["summary_pending"] is False
    assert done["answer"]["sections"] == partial["answer"]["sections"]


def test_a_dropped_summary_ends_done_with_the_quotes_and_the_dropped_flag():
    graph = FakeGraph([final({**sample_state(), "summary_error": "judge: sentences [1] not fully supported"})])
    runner, _ = runner_with(graph)
    run = wait_for(runner, runner.submit("سؤال تجريبي"))
    assert run["status"] == "done"
    assert run["answer"]["summary"] is None
    assert run["answer"]["summary_dropped"] is True
    assert run["answer"]["summary_pending"] is False
    assert run["answer"]["sections"][0]["quotes"]


def test_no_partial_when_the_summary_is_not_expected():
    runner, _ = runner_with(FakeGraph([final(sample_state())]), summary_expected=False)
    seen = statuses_of(runner)
    run = wait_for(runner, runner.submit("سؤال تجريبي"))
    assert "partial" not in seen
    assert run["status"] == "done"
    assert run["answer"]["summary_pending"] is False


def test_no_partial_when_no_branch_has_a_quote():
    runner, _ = runner_with(FakeGraph([final(no_quotes())]))
    seen = statuses_of(runner)
    run = wait_for(runner, runner.submit("سؤال تجريبي"))
    assert "partial" not in seen
    assert run["status"] == "done"
    assert run["answer"]["sections"][0]["status"] == "none"


def test_an_exception_after_the_partial_keeps_the_quotes_and_never_fails_the_run():
    release = threading.Event()
    graph = HeldGraph([final(sample_state())], hold_after=0, release=release, error=RuntimeError("سؤال تجريبي secret"))
    runner, lines = runner_with(graph)
    run_id = runner.submit("سؤال تجريبي")
    wait_for(runner, run_id, statuses=("partial",))
    release.set()
    run = wait_for(runner, run_id)
    assert run["status"] == "done"
    assert run["error_code"] is None
    assert run["answer"]["summary"] is None
    assert run["answer"]["summary_dropped"] is True
    assert run["answer"]["summary_pending"] is False
    assert run["answer"]["sections"][0]["quotes"]
    assert not any("secret" in line for line in lines)


def test_an_exception_before_the_partial_still_fails_the_run():
    partial_less = {"question": "سؤال تجريبي", "branches": {"hanafi": sample_state()["branches"]["hanafi"]}}
    runner, _ = runner_with(FakeGraph([final(partial_less)], error=RuntimeError("x")))
    seen = statuses_of(runner)
    run = wait_for(runner, runner.submit("سؤال تجريبي"))
    assert "partial" not in seen
    assert (run["status"], run["error_code"], run["answer"]) == ("failed", "run_failed", None)


def test_a_timeout_after_the_partial_gives_done_with_the_quotes():
    release = threading.Event()
    graph = HangingGraph([final(sample_state())])
    runner, _ = runner_with(graph, run_timeout=0.2)
    seen = statuses_of(runner)
    try:
        run = wait_for(runner, runner.submit("سؤال تجريبي"), seconds=3)
        assert "partial" in seen
        assert run["status"] == "done" and run["answer"]["summary_dropped"] is True
        assert run["answer"]["sections"][0]["quotes"]
    finally:
        graph.release.set()
        release.set()


def test_exactly_one_partial_per_run_even_when_the_final_state_repeats_the_branches():
    runner, _ = runner_with(FakeGraph([final(sample_state()), final(sample_state())]))
    seen = statuses_of(runner)
    run = wait_for(runner, runner.submit("سؤال تجريبي"))
    assert seen.count("partial") == 1
    assert run["status"] == "done"


def test_a_values_part_from_a_subgraph_never_publishes_a_partial():
    subgraph_full = {"type": "values", "ns": ("branch:1",), "data": sample_state()}
    runner, _ = runner_with(FakeGraph([subgraph_full, final({"question": "سؤال تجريبي", "branches": {}})]))
    seen = statuses_of(runner)
    run = wait_for(runner, runner.submit("سؤال تجريبي"))
    assert "partial" not in seen
    assert run["status"] == "done"


def test_the_real_compiled_graph_yields_the_branches_before_the_summary_progress():
    from core.fiqh_graph import FiqhGraph
    from core.progress import progress
    from tests.fake_graph import claim

    class FakeBranch:
        """Stands in for BranchGraph: compile() returns a runnable with invoke(state) like the real one."""

        def compile(self):
            return self

        def invoke(self, state):
            return branch(kept=[claim(f"{state['branch']}-1")], passages=[passage(f"{state['branch']}-1")])

    class FakeSummarizer:
        def summarize(self, state):
            progress("summarize")
            return {"summary": summary(("نص تجريبي — ليس حكمًا", [1]))}

    class RecordingGraph:
        """Delegates to the real compiled graph and records the order of the stream parts."""

        def __init__(self, graph):
            self.graph, self.order = graph, []

        def stream(self, inputs, **kwargs):
            for part in self.graph.stream(inputs, **kwargs):
                if part["type"] == "values" and part["ns"] == () and len(part["data"].get("branches", {})) == 5:
                    self.order.append("all-branches")
                elif part["type"] == "custom" and part["data"].get("stage") == "summarize":
                    self.order.append("summarize")
                yield part

    recording = RecordingGraph(FiqhGraph(FakeBranch(), FakeSummarizer()).compile())
    runner, _ = runner_with(recording)
    seen = statuses_of(runner)
    run = wait_for(runner, runner.submit("سؤال تجريبي"))
    # the first all-branches part comes before the summarize progress; the last values part repeats the branches
    assert recording.order[:2] == ["all-branches", "summarize"], recording.order
    # ADR 0131: sections that finish in order are published early, so there can be more than one partial
    assert seen.count("partial") >= 1
    assert run["status"] == "done"
    assert run["answer"]["summary"] is not None
    assert run["answer"]["summary_pending"] is False


def test_history_is_passed_into_the_graph_input():
    graph = FakeGraph([final(sample_state())])
    runner, _ = runner_with(graph)
    wait_for(runner, runner.submit("سؤال تجريبي", history=["س1"]))
    assert graph.calls[0]["inputs"] == {"question": "سؤال تجريبي", "history": ["س1"]}


def test_an_empty_history_is_the_same_as_none():
    graph = FakeGraph([final(sample_state())])
    runner, _ = runner_with(graph)
    run = wait_for(runner, runner.submit("سؤال تجريبي", history=[]))
    assert run["status"] == "done"
    assert graph.calls[0]["inputs"] == {"question": "سؤال تجريبي"}


def test_a_focus_only_graph_publishes_the_quotes_before_the_focus_step():
    release = threading.Event()
    full = sample_state()
    focused = {**full, "focus": {"hanafi": [{"start": 0, "end": 4}, None]}}
    graph = HeldGraph([final(full), final(focused)], hold_after=0, release=release)
    runner, _ = runner_with(graph, summary_expected=False, focus_expected=True)
    run_id = runner.submit("سؤال تجريبي")
    try:
        partial = wait_for(runner, run_id, statuses=("partial",))
        assert partial["answer"]["summary_pending"] is False
        assert partial["answer"]["focus_pending"] is True
        assert partial["answer"]["sections"][0]["quotes"][0]["focus"] is None
    finally:
        release.set()
    done = wait_for(runner, run_id)
    assert done["answer"]["focus_pending"] is False
    assert done["answer"]["sections"][0]["quotes"][0]["focus"] == {"start": 0, "end": 4}
    assert done["answer"]["sections"][0]["quotes"][1]["focus"] is None


def test_no_partial_for_a_focus_only_graph_without_quotes():
    runner, _ = runner_with(FakeGraph([final(no_quotes())]), summary_expected=False, focus_expected=True)
    seen = statuses_of(runner)
    run = wait_for(runner, runner.submit("سؤال تجريبي"))
    assert "partial" not in seen
    assert run["status"] == "done"
    assert run["answer"]["focus_pending"] is False


def test_a_timeout_with_the_branches_done_keeps_whatever_focus_exists():
    clock = ManualClock()
    full = {**sample_state(), "focus": {"hanafi": [{"start": 1, "end": 2}, None]}}
    graph = FakeGraph([final(full)], clock=clock, step=0)
    runner, _ = runner_with(graph, clock=clock, run_timeout=5, summary_expected=False, focus_expected=True)
    clock.advance(10)  # past the run time before the first part is read
    run = wait_for(runner, runner.submit("سؤال تجريبي"))
    assert run["status"] == "done"
    assert run["answer"]["sections"][0]["quotes"][0]["focus"] == {"start": 1, "end": 2}


class StubLinks:
    def for_claim(self, claim, result):
        return [{"kind": "hadith", "start": 0, "end": 2, "collection": "bukhari", "hadith_number": "1"}]


def test_a_finished_run_carries_the_quote_links_it_is_given():
    graph = FakeGraph([final(sample_state())])
    runner, _ = runner_with(graph, quote_links=StubLinks())
    run = wait_for(runner, runner.submit("سؤال تجريبي"))
    quotes = [q for s in run["answer"]["sections"] for q in s["quotes"]]
    assert quotes and all(q["links"][0]["collection"] == "bukhari" for q in quotes)


def test_a_finished_run_without_quote_links_has_no_links():
    runner, _ = runner_with(FakeGraph([final(sample_state())]))
    run = wait_for(runner, runner.submit("سؤال تجريبي"))
    assert all(q["links"] == [] for s in run["answer"]["sections"] for q in s["quotes"])


def test_a_narrowed_run_is_done_when_its_own_sections_are_done():
    state = {**sample_state(), "sections": ["hanbali"]}
    state["branches"] = {"hanbali": sample_state()["branches"]["hanbali"]}
    runner, _ = runner_with(FakeGraph([final(state)]))
    run = wait_for(runner, runner.submit("سؤال تجريبي"))
    assert run["status"] == "done"
    assert [s["branch"] for s in run["answer"]["sections"]] == ["hanbali"]
    assert run["answer"]["narrowed_to"] == ["hanbali"]


TARGET = PushTarget.parse("ExponentPushToken[abc-123_XYZ]", "ar")


def wait_until_reported(lines: list[str], seconds: float = 5.0) -> None:
    """_finish reports last, after its push: once the report is in, the push has been sent (or not)."""
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        if any("API requests" in line for line in lines):
            return
        time.sleep(0.01)
    raise AssertionError("the run did not finish")


class BrokenLimits:
    """The limits recording fails after the answer is set (ADR 0106 gate); the run must still push once."""

    def check(self, device_id):
        return None

    def record_run(self, calls, embeds):
        raise RuntimeError("limits store down")


def test_one_push_is_sent_when_a_done_run_asked_for_one():
    spy = SpyPush()
    runner, lines = runner_with(FakeGraph([final(sample_state())]), push=spy)
    run = wait_for(runner, runner.submit("سؤال تجريبي", push_to=TARGET))
    wait_until_reported(lines)
    assert spy.sent == [(TARGET, "done")]
    assert spy.answers == [run["answer"]]  # the push shows the same checked summary the reader gets


def test_one_push_is_sent_when_a_run_fails():
    spy = SpyPush()
    runner, lines = runner_with(FakeGraph([custom("retrieve", "hanafi")], error=RuntimeError("x")), push=spy)
    run = wait_for(runner, runner.submit("سؤال تجريبي", push_to=TARGET))
    wait_until_reported(lines)
    assert run["status"] == "failed"
    assert spy.sent == [(TARGET, "failed")]


def test_one_push_is_sent_for_an_out_of_scope_run():
    spy = SpyPush()
    graph = FakeGraph([final({"question": "سؤال تجريبي", "out_of_scope": {"reply": "رد"}})])
    runner, lines = runner_with(graph, push=spy)
    wait_for(runner, runner.submit("سؤال تجريبي", push_to=TARGET))
    wait_until_reported(lines)
    assert spy.sent == [(TARGET, "done")]


def test_no_push_is_sent_without_a_token():
    spy = SpyPush()
    runner, lines = runner_with(FakeGraph([final(sample_state())]), push=spy)
    wait_for(runner, runner.submit("سؤال تجريبي"))
    wait_until_reported(lines)
    assert spy.sent == []


def test_no_push_is_sent_when_the_runner_has_no_push():
    runner, lines = runner_with(FakeGraph([final(sample_state())]))
    wait_for(runner, runner.submit("سؤال تجريبي", push_to=TARGET))
    wait_until_reported(lines)
    assert "push" not in str(lines)


def test_no_push_is_sent_at_the_partial_answer_only_at_the_end():
    release = threading.Event()
    full = sample_state()
    graph = HeldGraph(
        [custom("retrieve", "hanafi"), final(full), custom("summarize"), final({**full, "summary": None})],
        hold_after=1,
        release=release,
    )
    spy = SpyPush()
    runner, lines = runner_with(graph, push=spy)
    run_id = runner.submit("سؤال تجريبي", push_to=TARGET)
    try:
        wait_for(runner, run_id, statuses=("partial",))
        assert spy.sent == []
    finally:
        release.set()
    wait_for(runner, run_id)
    wait_until_reported(lines)
    assert spy.sent == [(TARGET, "done")]


def test_the_push_is_sent_even_when_the_limits_recording_raises_and_only_once():
    spy = SpyPush()
    runner, _ = runner_with(FakeGraph([final(sample_state())]), push=spy, limits=BrokenLimits())
    run = wait_for(runner, runner.submit("سؤال تجريبي", push_to=TARGET))
    deadline = time.monotonic() + 5
    while not spy.sent and time.monotonic() < deadline:  # the report never comes: the limits error ends the worker
        time.sleep(0.01)
    time.sleep(0.05)  # a second push, if there were one, would have been sent by now
    assert run["status"] == "done"
    assert spy.sent == [(TARGET, "done")]


def test_the_push_target_is_not_in_the_run_as_the_reader_sees_it():
    spy = SpyPush()
    runner, _ = runner_with(FakeGraph([final(sample_state())]), push=spy)
    run_id = runner.submit("سؤال تجريبي", push_to=TARGET)
    run = wait_for(runner, run_id)
    assert "push_to" not in run
    assert TARGET.token not in str(run)
    assert TARGET.token not in repr(runner._runs[run_id])

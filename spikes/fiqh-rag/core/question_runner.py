"""Runs questions one at a time on one worker thread (the spike's limiter and the local Qdrant store are per process).

submit() queues a question and returns its id, or None when the queue is full. The stream loop is the one ask.run()
uses (same stream mode, subgraphs, version). A run that raises, or runs past its time, is marked failed with a code
only: the client never sees a traceback or the question's text in an error."""

import queue
import threading
import time
import uuid
from collections.abc import Callable
from typing import Any

from core.answer_payload import AnswerPayload
from core.answer_push import AnswerPush
from core.fiqh_state import sections_of
from core.limiter import CountingLimiter
from core.limits_gate import LimitsGate
from core.numbered_quotes import numbered_quotes
from core.progress_collector import ProgressCollector
from core.push_target import PushTarget
from core.run_record import RunRecord
from core.run_report import slowest, summary_outcome
from core.section_ready import KEY as SECTION_KEY
from core.source_selection import SourceSelection
from core.stage_timer import StageTimer

FAST_OPTION = "_fast"  # the run's mode travels with its options through the queue (ADR 0114)


class RunTimeout(Exception):
    pass


class QuestionRunner:
    def __init__(
        self,
        graph: Any,
        *,
        report: Callable[[str], None] = lambda line: None,
        clock: Callable[[], float] = time.monotonic,
        requests: Callable[[], int] = lambda: CountingLimiter.requests,
        queue_limit: int = 3,
        run_timeout: float = 300,
        keep_seconds: float = 3600,
        summary_expected: bool = True,
        focus_expected: bool = False,
        limits: LimitsGate | None = None,
        embed_calls: Callable[[], list] | None = None,
        quote_links=None,
        fast_graph: Any = None,
        push: AnswerPush | None = None,
    ):
        self._graph, self._report, self._clock, self._requests = graph, report, clock, requests
        self._fast_graph = fast_graph  # ADR 0114: fast mode's graph; None = every question runs the detailed one
        self._push = push  # ADR 0132: one push per run that asked for it; None = no pushes
        self._limits = limits
        self._embed_calls = embed_calls
        self._quote_links = quote_links  # core/quote_links.py, or None when USE_QUOTE_LINKS is off
        self._run_timeout, self._keep_seconds = run_timeout, keep_seconds
        self._summary_expected = summary_expected  # a summarizer is wired: the quotes are published before it runs
        self._focus_expected = focus_expected  # the focus step is wired (ADR 0110): published before it runs too
        self._queue: queue.Queue = queue.Queue(maxsize=queue_limit)
        self._runs: dict[str, RunRecord] = {}
        self._lock = threading.Lock()
        threading.Thread(target=self._work, daemon=True, name="fiqh-worker").start()

    def submit(
        self,
        question: str,
        device_id: str | None = None,
        history: list[str] | None = None,
        all_sections: bool = False,
        sources: SourceSelection | None = None,
        fast: bool = False,
        push_to: PushTarget | None = None,
    ) -> str | None:
        # what the graph gets beyond the question and history (ADR 0114): only what differs from a plain question
        options: dict = {}
        if all_sections:  # «ابحث في كل المذاهب»: a section named in the question does not narrow this run
            options["all_sections"] = True
        if sources is not None and not sources.is_everything:  # the source sheet's selection
            options["sources"] = sources
        if fast and self._fast_graph is not None:  # read by _stream to choose the graph; never a graph input
            options[FAST_OPTION] = True
        if self._limits is not None:
            self._limits.check(device_id)
        run_id = str(uuid.uuid4())
        with self._lock:
            self._forget_old()
            self._runs[run_id] = RunRecord(id=run_id, push_to=push_to)
            try:
                self._queue.put_nowait((run_id, question, history, options))
            except queue.Full:
                del self._runs[run_id]
                if self._limits is not None:
                    self._limits.release(device_id)
                return None
        return run_id

    def get(self, run_id: str) -> dict | None:
        with self._lock:
            self._forget_old()
            run = self._runs.get(run_id)
            return run.view() if run else None

    def _forget_old(self) -> None:
        """Finished runs are kept for keep_seconds, then dropped (queued and running runs are never dropped)."""
        now = self._clock()
        for run_id in [
            r
            for r, run in self._runs.items()
            if run.finished_at is not None and now - run.finished_at > self._keep_seconds
        ]:
            del self._runs[run_id]

    def _work(self) -> None:
        while True:
            run_id, question, history, options = self._queue.get()
            try:
                self._run(run_id, question, history, options)
            finally:
                self._queue.task_done()

    def _update(self, run_id: str, **fields) -> None:
        with self._lock:
            for name, value in fields.items():
                setattr(self._runs[run_id], name, value)

    def _run(self, run_id: str, question: str, history: list[str] | None = None, options: dict | None = None) -> None:
        started, requests_before = self._clock(), self._requests()
        embed_before = len(self._embed_calls()) if self._embed_calls is not None else 0
        timer = StageTimer() if self._limits is not None else None
        collector = ProgressCollector(self._clock)
        seen: dict = {}  # "partial": the partial answer was published; "latest": the last root state of the stream
        self._update(run_id, status="running")
        try:
            final = self._stream(run_id, question, started, requests_before, collector, seen, timer, history, options)
            if final.get("out_of_scope"):  # not fiqh: no branch ran, so the reply is the whole result (ADR 0109)
                result = {"answer": None, "out_of_scope": final["out_of_scope"]}
            else:
                result = {
                    "answer": AnswerPayload.from_state(
                        question,
                        final,
                        self._clock() - started,
                        self._requests() - requests_before,
                        quote_links=self._quote_links,
                    )
                }
            self._finish(
                run_id,
                started,
                requests_before,
                embed_before,
                timer=timer,
                note=summary_outcome(final),
                status="done",
                **result,
            )
        except Exception as error:  # noqa: BLE001 (any failure ends the run; the client gets a code only)
            if seen.get("partial"):  # the checked quotes are already shown: the run never fails after them
                self._keep_quotes(run_id, question, started, requests_before, seen, error, timer, embed_before)
            elif isinstance(error, RunTimeout):
                self._finish(
                    run_id, started, requests_before, embed_before, timer=timer, status="failed", error_code="timeout"
                )
            else:
                self._report(f"run {run_id[:8]}: failed ({type(error).__name__})")
                self._finish(
                    run_id,
                    started,
                    requests_before,
                    embed_before,
                    timer=timer,
                    status="failed",
                    error_code="run_failed",
                )

    def _keep_quotes(
        self,
        run_id: str,
        question: str,
        started: float,
        requests_before: int,
        seen: dict,
        error: Exception,
        timer: StageTimer | None,
        embed_before: int,
    ) -> None:
        """After the partial answer: the quotes are checked and stay; only the summary is dropped (the run ends done)."""
        state = dict(seen["latest"])
        if state.get("summary") is None:
            state["summary_error"] = state.get("summary_error") or f"run ended early: {type(error).__name__}"
        answer = AnswerPayload.from_state(
            question,
            state,
            self._clock() - started,
            self._requests() - requests_before,
            quote_links=self._quote_links,
        )
        self._report(f"run {run_id[:8]}: summary dropped ({type(error).__name__})")
        self._finish(
            run_id,
            started,
            requests_before,
            embed_before,
            timer=timer,
            note=summary_outcome(state),
            status="done",
            answer=answer,
        )

    def _stream(
        self,
        run_id: str,
        question: str,
        started: float,
        requests_before: int,
        collector: ProgressCollector,
        seen: dict,
        timer: StageTimer | None,
        history: list[str] | None = None,
        options: dict | None = None,
    ) -> dict:
        """The final state. The stream is read on a helper thread so a call that hangs cannot hold the answer past
        run_timeout: when time runs out after every branch has finished (only the summary is left), the answer is
        given without the summary (summary_error "timeout"); before that, the run fails with "timeout". A helper
        left behind finishes its current call and is then dropped.

        The first root state with every branch finished and some checked quotes is published as a "partial" answer
        (once per run), before the summary is written: the summary itself is never streamed (plan «Contract»)."""
        parts: queue.Queue = queue.Queue()
        stream_kwargs: dict = {"stream_mode": ["custom", "values"], "subgraphs": True, "version": "v2"}
        if timer is not None:
            stream_kwargs["config"] = {"callbacks": [timer]}
        chosen = dict(options or {})
        graph = self._fast_graph if chosen.pop(FAST_OPTION, False) else self._graph
        inputs = {"question": question, **({"history": list(history)} if history else {}), **chosen}
        stream = graph.stream(inputs, **stream_kwargs)
        threading.Thread(target=self._drain, args=(stream, parts), daemon=True, name="fiqh-stream").start()
        final = None
        while True:
            left = self._run_timeout - (self._clock() - started)
            try:
                kind, part = parts.get(timeout=max(left, 0))
            except queue.Empty:
                return self._timed_out(final)
            if kind == "error":
                raise part
            if kind == "end":
                break
            if part["type"] == "custom" and SECTION_KEY in part["data"]:
                self._section_ready(run_id, question, started, requests_before, part["data"], seen)
            elif part["type"] == "custom":
                collector.add(part["data"])
                self._update(run_id, progress=collector.snapshot())
            elif part["type"] == "values" and part["ns"] == ():
                final = part["data"]
                seen["latest"] = final
                if not seen.get("partial") and self._partial_ready(final):
                    seen["partial"] = True
                    self._publish_partial(run_id, question, started, requests_before, final)
            if self._clock() - started > self._run_timeout:
                return self._timed_out(final)
        if final is None:
            raise RuntimeError("the graph gave no final state")
        return final

    def _section_ready(
        self, run_id: str, question: str, started: float, requests_before: int, data: dict, seen: dict
    ) -> None:
        """ADR 0131: a branch has finished. The sections are published in the answer's own order: a section is shown
        once it and every section before it have finished, so the reader's page grows at its end and never moves. The
        last section is left to the root state (_publish_partial), which then publishes the whole answer."""
        ready = seen.setdefault("ready", {})
        ready[data[SECTION_KEY]] = data["result"]
        base = seen.get("latest")
        if seen.get("partial") or base is None or not (self._summary_expected or self._focus_expected):
            return
        order = list(sections_of(base))
        done = 0
        while done < len(order) and order[done] in ready:
            done += 1
        if done == len(order) or done <= seen.get("shown", 0):
            return
        seen["shown"] = done
        state = {**base, "branches": {b: ready[b] for b in order[:done]}}
        answer = AnswerPayload.from_state(
            question,
            state,
            self._clock() - started,
            self._requests() - requests_before,
            summary_pending=self._summary_expected,
            focus_pending=self._focus_expected,
            quote_links=self._quote_links,
            pending_sections=order[done:],
        )
        self._update(run_id, status="partial", answer=answer)

    def _partial_ready(self, state: dict) -> bool:
        """Every branch has finished, there are checked quotes, and a summary or a focus step will run after them. With
        a summarizer the condition is the one under which it reports progress("summarize"); the focus step has no
        progress stage, so a focus-only graph publishes the quotes the same way (ADR 0110)."""
        expected = self._summary_expected or self._focus_expected
        return expected and self._branches_done(state) and bool(numbered_quotes(state["branches"]))

    def _publish_partial(self, run_id: str, question: str, started: float, requests_before: int, state: dict) -> None:
        answer = AnswerPayload.from_state(
            question,
            state,
            self._clock() - started,
            self._requests() - requests_before,
            summary_pending=self._summary_expected,
            focus_pending=self._focus_expected,
            quote_links=self._quote_links,
        )
        self._update(run_id, status="partial", answer=answer)

    @staticmethod
    def _branches_done(state: dict) -> bool:
        # every branch this question searches: all of them, or only the ones the asker named (ADR 0114)
        return set(state.get("branches", {})) == set(sections_of(state))

    @staticmethod
    def _drain(stream, parts: queue.Queue) -> None:
        try:
            for part in stream:
                parts.put(("part", part))
            parts.put(("end", None))
        except Exception as error:  # noqa: BLE001 (handed to the worker, which fails the run with a code only)
            parts.put(("error", error))

    @staticmethod
    def _timed_out(final: dict | None) -> dict:
        """Every branch finished: the sections are the answer, the summary is dropped. Otherwise the run fails."""
        if final is not None and final.get("out_of_scope"):  # no branches by design: the reply is ready
            return final
        if final is None or not QuestionRunner._branches_done(final):
            raise RunTimeout()
        if final.get("summary") is not None:
            return final
        return {**final, "summary_error": final.get("summary_error") or "timeout"}

    def _finish(
        self,
        run_id: str,
        started: float,
        requests_before: int,
        embed_before: int,
        *,
        timer: StageTimer | None = None,
        note: str = "",
        **fields,
    ) -> None:
        seconds = self._clock() - started
        self._update(run_id, finished_at=self._clock(), **fields)
        with self._lock:  # taken once: a run that ends twice (a limits error after its answer) still pushes once
            target = self._runs[run_id].push_to
            self._runs[run_id].push_to = None
        if target is not None and self._push is not None:
            # before the limits recording, which may raise
            self._push.send(target, fields["status"], fields.get("answer"))
        if self._limits is not None:
            calls = timer.calls() if timer is not None else []
            embeds = self._embed_calls()[embed_before:] if self._embed_calls is not None else None
            self._limits.record_run(calls, embeds)
        self._report(
            f"run {run_id[:8]}: {fields['status']}, {seconds:.1f} s, API requests {self._requests() - requests_before}"
            + (f"; {note}" if note else "")
            + (f"; slowest: {slowest(timer.nodes())}" if timer is not None and timer.nodes() else "")
        )

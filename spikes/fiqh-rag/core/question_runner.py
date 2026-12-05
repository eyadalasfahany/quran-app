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
from core.branches import BRANCHES
from core.limiter import CountingLimiter
from core.progress_collector import ProgressCollector
from core.run_record import RunRecord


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
    ):
        self._graph, self._report, self._clock, self._requests = graph, report, clock, requests
        self._run_timeout, self._keep_seconds = run_timeout, keep_seconds
        self._queue: queue.Queue = queue.Queue(maxsize=queue_limit)
        self._runs: dict[str, RunRecord] = {}
        self._lock = threading.Lock()
        threading.Thread(target=self._work, daemon=True, name="fiqh-worker").start()

    def submit(self, question: str) -> str | None:
        run_id = str(uuid.uuid4())
        with self._lock:
            self._forget_old()
            self._runs[run_id] = RunRecord(id=run_id)
            try:
                self._queue.put_nowait((run_id, question))
            except queue.Full:
                del self._runs[run_id]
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
            run_id, question = self._queue.get()
            try:
                self._run(run_id, question)
            finally:
                self._queue.task_done()

    def _update(self, run_id: str, **fields) -> None:
        with self._lock:
            for name, value in fields.items():
                setattr(self._runs[run_id], name, value)

    def _run(self, run_id: str, question: str) -> None:
        started, requests_before = self._clock(), self._requests()
        collector = ProgressCollector(self._clock)
        self._update(run_id, status="running")
        try:
            final = self._stream(run_id, question, started, collector)
            answer = AnswerPayload.from_state(
                question, final, self._clock() - started, self._requests() - requests_before
            )
            self._finish(run_id, started, requests_before, status="done", answer=answer)
        except RunTimeout:
            self._finish(run_id, started, requests_before, status="failed", error_code="timeout")
        except Exception as error:  # noqa: BLE001 (any failure ends the run; the client gets a code only)
            self._report(f"run {run_id[:8]}: failed ({type(error).__name__})")
            self._finish(run_id, started, requests_before, status="failed", error_code="run_failed")

    def _stream(self, run_id: str, question: str, started: float, collector: ProgressCollector) -> dict:
        """The final state. The stream is read on a helper thread so a call that hangs cannot hold the answer past
        run_timeout: when time runs out after every branch has finished (only the summary is left), the answer is
        given without the summary (summary_error "timeout"); before that, the run fails with "timeout". A helper
        left behind finishes its current call and is then dropped."""
        parts: queue.Queue = queue.Queue()
        stream = self._graph.stream(
            {"question": question}, stream_mode=["custom", "values"], subgraphs=True, version="v2"
        )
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
            if part["type"] == "custom":
                collector.add(part["data"])
                self._update(run_id, progress=collector.snapshot())
            elif part["type"] == "values" and part["ns"] == ():
                final = part["data"]
            if self._clock() - started > self._run_timeout:
                return self._timed_out(final)
        if final is None:
            raise RuntimeError("the graph gave no final state")
        return final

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
        if final is None or set(final.get("branches", {})) != set(BRANCHES):
            raise RunTimeout()
        if final.get("summary") is not None:
            return final
        return {**final, "summary_error": final.get("summary_error") or "timeout"}

    def _finish(self, run_id: str, started: float, requests_before: int, **fields) -> None:
        seconds = self._clock() - started
        self._update(run_id, finished_at=self._clock(), **fields)
        self._report(
            f"run {run_id[:8]}: {fields['status']}, {seconds:.1f} s, API requests {self._requests() - requests_before}"
        )

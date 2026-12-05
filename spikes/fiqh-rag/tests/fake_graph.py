"""Test doubles: a fake graph with the stream parts ask.run() consumes, a manual clock, and state built from placeholder
quotes («نص تجريبي — ليس حكمًا»). No API call and no index is ever opened here."""

import threading

from core.branch_state import BranchState
from core.claim import Claim
from core.passage import Passage
from core.summary import Summary
from core.summary_sentence import SummarySentence

PLACEHOLDER = "نص تجريبي — ليس حكمًا"


def custom(stage: str, branch: str | None = None) -> dict:
    return {"type": "custom", "data": {"stage": stage, "branch": branch}}


def final(state: dict) -> dict:
    return {"type": "values", "ns": (), "data": state}


class ManualClock:
    def __init__(self, now: float = 0.0):
        self.now = now

    def __call__(self) -> float:
        return self.now

    def advance(self, seconds: float) -> None:
        self.now += seconds


class FakeGraph:
    """Yields `parts` in order. `gate` (a threading.Event) holds the first part until it is set; `error` is raised
    after the parts; `clock.advance(step)` runs before each part, to test the run timeout."""

    def __init__(
        self,
        parts: list,
        *,
        gate: threading.Event | None = None,
        error: Exception | None = None,
        clock: ManualClock | None = None,
        step: float = 0.0,
    ):
        self.parts, self.gate, self.error, self.clock, self.step = parts, gate, error, clock, step
        self.calls: list[dict] = []

    def stream(self, inputs: dict, **kwargs):
        self.calls.append({"inputs": inputs, **kwargs})
        if self.gate is not None:
            self.gate.wait(timeout=10)
        for part in self.parts:
            if self.clock is not None:
                self.clock.advance(self.step)
            yield part
        if self.error is not None:
            raise self.error


def passage(pid: str, madhhab: str = "hanafi", fatwa: bool = False) -> Passage:
    if fatwa:
        return Passage(
            id=pid,
            source_type="fatwa",
            madhhab="none",
            source="IslamHouse",
            book="",
            author="مفتٍ تجريبي",
            chapter="فتاوى",
            title="عنوان تجريبي",
            text=PLACEHOLDER,
            raw_file="x",
            url="https://example.invalid/fatwa",
        )
    return Passage(
        id=pid,
        source_type="book",
        madhhab=madhhab,
        source="OpenITI",
        book="كتاب تجريبي",
        author="مؤلف تجريبي",
        chapter="باب",
        title="",
        text=PLACEHOLDER,
        raw_file="x",
        volume=2,
        page_start=30,
        page_end=31,
    )


def claim(pid: str, quote: str = PLACEHOLDER) -> Claim:
    return Claim(passage_id=pid, quote=quote)


def branch(kept=(), passages=(), fallback=None, dropped=(), rejected=(), error=None) -> BranchState:
    state: dict = {"passages": list(passages), "kept": list(kept), "dropped": list(dropped), "rejected": list(rejected)}
    if fallback is not None:
        state["fallback"] = list(fallback)
    if error is not None:
        state["error"] = error
    return state


def summary(*sentences: tuple[str, list[int]]) -> Summary:
    return Summary(sentences=[SummarySentence(cites=c, about=["hanafi"], text=t) for t, c in sentences])


def sample_state(**extra) -> dict:
    """Two kept quotes in hanafi and one in fatwas, a fallback-only maliki section, an empty shafii section."""
    p1, p2, p3 = passage("h-1"), passage("h-2"), passage("f-1", fatwa=True)
    state = {
        "question": "سؤال تجريبي",
        "branches": {
            "hanafi": branch(
                kept=[claim("h-1"), claim("h-2", PLACEHOLDER + " ")], passages=[p1, p2], dropped=[{"x": 1}]
            ),
            "maliki": branch(passages=[passage("m-1", "maliki")], fallback=["كتاب تجريبي 2/30 [m-1]"]),
            "shafii": branch(
                passages=[passage("s-1", "shafii")], rejected=[{"passage_id": "s-1"}], error="model refused"
            ),
            "hanbali": branch(),
            "fatwas": branch(kept=[claim("f-1")], passages=[p3]),
        },
    }
    state.update(extra)
    return state

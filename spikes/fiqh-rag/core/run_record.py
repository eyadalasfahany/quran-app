"""One question's run as the service keeps it in memory: the FiqhRun JSON, plus when it finished (for the 1 h keep)."""

from dataclasses import dataclass, field


@dataclass
class RunRecord:
    id: str
    status: str = "queued"  # queued | running | partial | done | failed (partial: quotes ready, summary pending)
    progress: list[dict] = field(default_factory=list)
    answer: dict | None = None
    error_code: str | None = None  # failed only: run_failed | timeout
    out_of_scope: dict | None = None  # done only: the question is not fiqh; {"reply": str | None}, and no answer
    finished_at: float | None = None  # clock seconds when the run ended; None while it is queued or running

    def view(self) -> dict:
        return {
            "id": self.id,
            "status": self.status,
            "progress": [dict(e) for e in self.progress],
            "answer": self.answer,
            "error_code": self.error_code,
            "out_of_scope": self.out_of_scope,
        }

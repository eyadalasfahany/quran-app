"""The FiqhAnswer JSON (plan «Contract»), built from the final graph state. It adds no wording of its own: notices and
progress text live in the app's i18n files, and quote text is copied as it is, never changed."""

from core.branches import BRANCHES
from core.numbered_quotes import numbered_quotes


class AnswerPayload:
    @staticmethod
    def from_state(question: str, state: dict, elapsed: float, requests: int) -> dict:
        branches = state.get("branches", {})
        numbered = numbered_quotes(branches)
        return {
            "question": question,
            "summary": AnswerPayload._summary(state.get("summary")),
            "summary_dropped": bool(state.get("summary_error")),
            "sections": [AnswerPayload._section(b, branches.get(b, {}), numbered) for b in BRANCHES],
            "elapsed_seconds": round(elapsed, 1),
            "api_requests": requests,
        }

    @staticmethod
    def _summary(summary) -> dict | None:
        if summary is None:
            return None
        return {"sentences": [{"text": s.text, "cites": list(s.cites)} for s in summary.sentences]}

    @staticmethod
    def _section(branch: str, result: dict, numbered: list) -> dict:
        kept, fallback = result.get("kept", []), result.get("fallback", [])
        by_id = {p.id: p for p in result.get("passages", [])}
        quotes = [
            {
                "number": n,
                "quote": claim.quote,
                "passage_id": claim.passage_id,
                "citation": by_id[claim.passage_id].citation,
                "book": by_id[claim.passage_id].book,
                "author": by_id[claim.passage_id].author,
                "volume": by_id[claim.passage_id].volume,
                "page_start": by_id[claim.passage_id].page_start,
                "page_end": by_id[claim.passage_id].page_end,
                "url": by_id[claim.passage_id].url,
            }
            for n, b, claim in numbered
            if b == branch
        ]
        status = "answered" if kept else "nearest" if fallback else "none"
        return {
            "branch": branch,
            "status": status,
            "quotes": quotes,
            "nearest": list(fallback),
            "error": result.get("error") or None,
            "counts": {"dropped": len(result.get("dropped", [])), "rejected": len(result.get("rejected", []))},
        }

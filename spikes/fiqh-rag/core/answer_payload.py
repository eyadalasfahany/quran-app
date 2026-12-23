"""The FiqhAnswer JSON (plan «Contract»), built from the final graph state. It adds no wording of its own: notices and
progress text live in the app's i18n files, and quote text is copied as it is, never changed."""

from core.evidence_span import evidence_span
from core.fiqh_state import sections_of, selection_of
from core.numbered_quotes import numbered_quotes


class AnswerPayload:
    @staticmethod
    def from_state(
        question: str,
        state: dict,
        elapsed: float,
        requests: int,
        summary_pending: bool = False,
        focus_pending: bool | None = None,
        quote_links=None,
        pending_sections: list[str] | None = None,
    ) -> dict:
        # while the summary is pending (status "partial") the payload never carries a summary, or a summary error
        # from the state: the reader sees the checked quotes only, and no summary text exists before it is judged
        branches = state.get("branches", {})
        numbered = numbered_quotes(branches)
        fast = "fast_passages" in state  # ADR 0114: a fast answer marks each quote's evidence, not its answer part
        focus = AnswerPayload._evidence_focus(branches) if fast else state.get("focus", {})
        # focus_pending defaults to summary_pending; it is false once the state carries a focus, pending or not
        pending = summary_pending if focus_pending is None else focus_pending
        return {
            "question": question,
            "summary": None if summary_pending else AnswerPayload._summary(state.get("summary")),
            "summary_dropped": False if summary_pending else bool(state.get("summary_error")),
            "sections": [
                AnswerPayload._section(b, branches.get(b, {}), numbered, focus.get(b, []), quote_links)
                for b in sections_of(state)  # every branch, or only those the asker named (ADR 0114)
                if b not in (pending_sections or [])
            ],
            # ADR 0131: sections still being searched while the first ones are shown, in the answer's order
            "pending_sections": list(pending_sections or []),
            "elapsed_seconds": round(elapsed, 1),
            "api_requests": requests,
            "summary_pending": summary_pending,
            # follow-up questions shown as buttons after the answer (core/follow_up_offers.py); none while it is partial
            "offers": [] if summary_pending else list(state.get("offers", [])),
            "focus_pending": pending and "focus" not in state and not fast,
            # ADR 0114: present only when the asker named sections; the answer then lists only those
            **({"narrowed_to": list(state["sections"])} if state.get("sections") else {}),
            # the asker left sources out in the sheet (ADR 0114): the answer says the search was limited
            **({"filtered": True} if not selection_of(state).is_everything else {}),
            **({"mode": "fast"} if fast else {}),  # ADR 0114: absent for a detailed answer, as before
        }

    @staticmethod
    def _evidence_focus(branches: dict) -> dict:
        """Per branch, one {start, end} per kept quote: where its evidence sits (None when it cannot be found again)."""
        out = {}
        for b, result in branches.items():
            evidence = result.get("evidence", [])
            out[b] = [evidence_span(claim, evidence) for claim in result.get("kept", [])]
        return out

    @staticmethod
    def _summary(summary) -> dict | None:
        if summary is None:
            return None
        return {"sentences": [{"text": s.text, "cites": list(s.cites)} for s in summary.sentences]}

    @staticmethod
    def _focus(focus: dict | None) -> dict | None:
        return None if focus is None else {"start": focus["start"], "end": focus["end"]}

    @staticmethod
    def _nearest(passage) -> dict:
        """A nearest place with its whole passage, exactly as stored, so the reader can open it (it is not an answer)."""
        return {
            "passage_id": passage.id,
            "citation": passage.citation,
            "book": passage.book,
            "author": passage.author,
            "volume": passage.volume,
            "page_start": passage.page_start,
            "page_end": passage.page_end,
            "url": passage.url,
            "text": passage.text,
        }

    @staticmethod
    def _section(branch: str, result: dict, numbered: list, focus: list, quote_links=None) -> dict:
        kept, fallback = result.get("kept", []), result.get("fallback", [])
        # a widened quote is cited from the passage it is shown from (its pages cover both passages), else its own
        cited = {**{p.id: p for p in result.get("passages", [])}, **result.get("shown", {})}
        mine = [(n, claim) for n, b, claim in numbered if b == branch]  # in the kept order, as focus is
        quotes = [
            {
                "number": n,
                "quote": claim.quote,
                "focus": AnswerPayload._focus(focus[i]) if i < len(focus) else None,
                "passage_id": claim.passage_id,
                "citation": cited[claim.passage_id].citation,
                "book": cited[claim.passage_id].book,
                "author": cited[claim.passage_id].author,
                "volume": cited[claim.passage_id].volume,
                "page_start": cited[claim.passage_id].page_start,
                "page_end": cited[claim.passage_id].page_end,
                "url": cited[claim.passage_id].url,
                "links": quote_links.for_claim(claim, result) if quote_links is not None else [],
            }
            for i, (n, claim) in enumerate(mine)
        ]
        status = "answered" if kept else "nearest" if fallback else "none"
        return {
            "branch": branch,
            "status": status,
            "quotes": quotes,
            "nearest": list(fallback),
            "nearest_passages": [AnswerPayload._nearest(p) for p in result.get("nearest_passages", [])],
            "error": result.get("error") or None,
            "counts": {"dropped": len(result.get("dropped", [])), "rejected": len(result.get("rejected", []))},
        }

"""What the evidence-mode answer grader returns: each accepted quote with the evidence copied from it.

Why (developer, 5 Dec 2026): graders kept quotes that only mentioned the question's issue and removed some that
answered it. Asking for the evidence first, copied from the quote itself, makes the judge point at the words that
answer the question; core/evidence_check.py then checks the copy letter for letter. The acceptance rule is unchanged."""

from pydantic import BaseModel, Field

from core.graded_quote import GradedQuote


class EvidenceGrade(BaseModel):
    """One entry per accepted quote; the evidence is checked in code, not trusted."""

    accepted: list[GradedQuote] = Field(
        description="one entry per accepted quote: its number and the evidence copied from it; empty if none"
    )

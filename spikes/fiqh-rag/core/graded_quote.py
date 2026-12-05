"""One accepted quote, with the evidence the grader copied from that quote."""

from pydantic import BaseModel, Field


class GradedQuote(BaseModel):
    """An accepted quote's number, and the sentence or sentences of that quote that give the evidence."""

    number: int = Field(description="the quote's number")
    evidence: str = Field(
        description="copied exactly from that quote: the sentence or sentences that give the ruling, the disagreement "
        "or the evidence for the question asked"
    )

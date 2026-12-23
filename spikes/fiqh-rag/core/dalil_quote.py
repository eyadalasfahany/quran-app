"""One quote that has evidence: its number, and the sentence of the quote or of the text after it that holds the
evidence, copied by the model and checked in code (core/dalil_finder.py)."""

from pydantic import BaseModel, Field


class DalilQuote(BaseModel):
    number: int = Field(description="the quote's number")
    dalil: str = Field(
        description="copied exactly from the quote or from the text after it: the sentence that holds the evidence"
    )

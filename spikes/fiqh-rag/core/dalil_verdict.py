"""What the evidence finder returns: each quote that has evidence, with the sentence that holds it."""

from pydantic import BaseModel, Field

from core.dalil_quote import DalilQuote


class DalilVerdict(BaseModel):
    found: list[DalilQuote] = Field(description="one entry per quote that has evidence; empty if none")

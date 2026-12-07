"""What the picker returns when it also copies the evidence (core/rerank_dalil_mode.py)."""

from pydantic import BaseModel, Field

from core.dalil_quote import DalilQuote


class DalilSelection(BaseModel):
    found: bool = Field(
        description="True only if some excerpt directly answers the question and has evidence; otherwise false"
    )
    chosen: list[int] = Field(
        description="Numbers of 1 to 4 excerpts that directly answer the question and have evidence; empty if none"
    )
    evidence: list[DalilQuote] = Field(
        description="for each chosen excerpt: its number and the sentence that holds the evidence, copied exactly"
    )

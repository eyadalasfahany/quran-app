"""What the picker returns when evidence is not required (DALIL_REQUIRED False, core/rerank_both_first_mode.py; developer,
15 Dec 2026): a quote with no evidence may be chosen too, and the quotes with evidence come first."""

from pydantic import BaseModel, Field

from core.dalil_quote import DalilQuote


class DalilSelectionFirst(BaseModel):
    found: bool = Field(description="True only if some excerpt directly answers the question; otherwise false")
    chosen: list[int] = Field(
        description="Numbers of 1 to 4 excerpts that directly answer the question, those with evidence first; empty if none"
    )
    evidence: list[DalilQuote] = Field(
        description="for each chosen excerpt that has evidence: its number and the sentence that holds the evidence, copied exactly; none for an excerpt without evidence"
    )

"""What the span extractor returns: for each candidate block that answers, one range of numbered sentences."""

from pydantic import BaseModel, Field

from core.pointer import Pointer


class Extraction(BaseModel):
    """Sentence ranges that give the ruling, the scholars' disagreement or the evidence for the question asked."""

    spans: list[Pointer] = Field(
        description="One range (first and last sentence number) per block that answers; empty if no block does"
    )

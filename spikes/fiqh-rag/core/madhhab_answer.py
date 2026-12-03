"""What the model returns for one branch: the quotes that answer the question, or none."""

from pydantic import BaseModel, Field

from core.claim import Claim


class MadhhabAnswer(BaseModel):
    """Exact quotes from the given passages that answer the question."""

    claims: list[Claim] = Field(description="1 to 4 exact quotes that answer the question; empty if no passage does")

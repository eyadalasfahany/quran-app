"""What the model returns in rerank mode: whether anything answers, then which numbered windows do."""

from pydantic import BaseModel, Field


class Selection(BaseModel):
    """Numbered excerpts that directly answer the question."""

    found: bool = Field(description="True only if some excerpt directly answers the question; otherwise false")
    chosen: list[int] = Field(description="Numbers of 1 to 4 excerpts that directly answer the question; empty if none")

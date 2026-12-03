"""What the model returns for one branch in pointer mode: first whether anything answers, then the sentence ranges."""

from pydantic import BaseModel, Field

from core.pointer import Pointer


class PointerAnswer(BaseModel):
    """Sentence ranges from the given passages that answer the question."""

    found: bool = Field(description="True only if some sentence directly answers the question; otherwise false")
    pointers: list[Pointer] = Field(
        description="1 to 4 sentence ranges that answer the question; empty if found is false"
    )

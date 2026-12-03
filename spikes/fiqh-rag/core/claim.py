"""One claim in an answer: an exact quote and the passage it was copied from. No words of the model's own."""

from pydantic import BaseModel, Field, field_validator


def clean_id(v: str) -> str:
    """Models often copy the brackets around an id; the id is ours, not source text."""
    return v.strip().strip("[]").strip()


class Claim(BaseModel):
    passage_id: str = Field(description="The id of the passage the quote was copied from, without the square brackets")
    quote: str = Field(description="Copied character for character from that passage, with its tashkeel, unchanged")

    @field_validator("passage_id")
    @classmethod
    def _clean_id(cls, v: str) -> str:
        return clean_id(v)

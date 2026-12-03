"""One claim as a pointer: a range of sentence numbers. Code copies the text, so the model cannot alter it."""

from pydantic import BaseModel, Field, model_validator


class Pointer(BaseModel):
    first: int = Field(description="Number of the first sentence of the quote")
    last: int = Field(description="Number of the last sentence of the quote (same as first for one sentence)")

    @model_validator(mode="before")
    @classmethod
    def _accept_pairs(cls, v):
        """Models sometimes send a pointer as a pair ["26", "27"]; same meaning, so read it."""
        if isinstance(v, (list, tuple)) and len(v) == 2:
            return {"first": v[0], "last": v[1]}
        return v

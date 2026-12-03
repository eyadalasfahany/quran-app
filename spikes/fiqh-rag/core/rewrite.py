"""What the query rewriter returns: the books' own terms for the question. Used only to search again; never shown.
(An `exclude` field was removed on 3 Dec 2026: it caused drift, e.g. excluding the very case asked, and the
research recommends anchoring on the original question instead.)"""

import re

from pydantic import BaseModel, Field, field_validator


class Rewrite(BaseModel):
    """Search terms from classical fiqh books for the exact case asked."""

    terms: list[str] = Field(description="3 to 6 words or short phrases the fiqh books use for exactly this case")

    @field_validator("terms", mode="before")
    @classmethod
    def _accept_one_string(cls, v):
        """Models sometimes send the terms as one string; split it at commas (Arabic or Latin)."""
        return [t.strip() for t in re.split(r"[،,]", v) if t.strip()] if isinstance(v, str) else v

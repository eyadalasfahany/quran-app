"""What the query expander returns: short search phrasings of the question in the books' own vocabulary. Used only to
search (multi-query, RAG-Fusion); never shown, cited or used as an answer."""

import re

from pydantic import BaseModel, Field, field_validator


class SearchQueries(BaseModel):
    """Short search phrasings for the exact case asked, in the wording of fiqh books and fatwas."""

    queries: list[str] = Field(
        description="صيغ بحث قصيرة للمسألة نفسها بألفاظ كتب الفقه والفتاوى، كل صيغة جملة أو عبارة قصيرة"
    )

    @field_validator("queries", mode="before")
    @classmethod
    def _accept_one_string(cls, v):
        """Models sometimes send the phrasings as one string; split it at line breaks or semicolons."""
        return [q.strip() for q in re.split(r"[\n؛;]", v) if q.strip()] if isinstance(v, str) else v

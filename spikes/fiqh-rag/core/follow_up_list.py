"""What the follow-up offer writer returns: short questions the asker may want to ask next («هل تريد أن تعرف أيضًا…»).
They are questions only, shown as buttons; tapping one asks it through the whole checked pipeline."""

import re

from pydantic import BaseModel, Field, field_validator


class FollowUpList(BaseModel):
    """Up to three short follow-up questions about issues the quoted texts themselves mention."""

    questions: list[str] = Field(description="أسئلة متابعة قصيرة، كل سؤال جملة استفهام واحدة تنتهي بعلامة الاستفهام")

    @field_validator("questions", mode="before")
    @classmethod
    def _accept_one_string(cls, v):
        """Models sometimes send the questions as one string; split it at line breaks or semicolons."""
        return [q.strip() for q in re.split(r"[\n؛;]", v) if q.strip()] if isinstance(v, str) else v

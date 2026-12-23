"""One answer of the bounds call (core/quote_bounds.py): for one numbered block, the first and last sentence to show."""

from pydantic import BaseModel, Field


class BlockRange(BaseModel):
    block: int = Field(description="رقم المقطع")
    first: int = Field(description="رقم أول جملة")
    last: int = Field(description="رقم آخر جملة")

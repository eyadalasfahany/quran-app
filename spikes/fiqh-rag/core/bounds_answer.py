"""What the bounds call returns: one sentence range per block (core/quote_bounds.py)."""

from pydantic import BaseModel, Field

from core.block_range import BlockRange


class BoundsAnswer(BaseModel):
    """For each block, the first and last sentence of the connected part that reads on its own."""

    ranges: list[BlockRange] = Field(description="مدى واحد لكل مقطع")

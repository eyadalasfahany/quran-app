"""What the model trimmer returns: the numbers of the first and last sentence of the part that answers the question."""

from pydantic import BaseModel, Field


class TrimRange(BaseModel):
    """The first and last sentence of the connected part that gives the case's ruling, the disagreement or the evidence."""

    first: int = Field(description="رقم أول جملة")
    last: int = Field(description="رقم آخر جملة")

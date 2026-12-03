"""What the support judge returns: the summary sentences its cited quotes do not fully support."""

from pydantic import BaseModel, Field


class SupportVerdict(BaseModel):
    unsupported: list[int] = Field(description="Numbers of the sentences not fully supported; empty if all are")

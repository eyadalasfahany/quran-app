"""One sentence of the machine summary. The fields come in this order on purpose (attribute first, then generate):
the model names the quotes, then the madhhabs the sentence is about, and only then writes the sentence."""

from typing import Literal

from pydantic import BaseModel, Field, field_validator

Branch = Literal["hanafi", "maliki", "shafii", "hanbali", "fatwas"]


class SummarySentence(BaseModel):
    cites: list[int] = Field(description="Numbers of the quotes this sentence is based on; at least one")
    about: list[Branch] = Field(description="The madhhabs (or fatwas) this sentence speaks about")
    text: str = Field(description="The sentence, in Arabic, without quote numbers in it")

    @field_validator("cites", mode="before")
    @classmethod
    def _numbers(cls, v):
        """Models sometimes send the numbers as one string, e.g. "1, 3"."""
        return (
            [int(x) for x in str(v).replace("،", ",").replace("[", "").replace("]", "").split(",") if x.strip()]
            if isinstance(v, str)
            else v
        )

"""What the answer grader returns: which of the numbered quotes answer the exact question asked."""

from pydantic import BaseModel, Field


class Grade(BaseModel):
    """Numbers of the quotes in which some part gives the ruling, the scholars' disagreement or the evidence for the
    question asked (the developer's labelling rubric)."""

    accepted: list[int] = Field(
        description="Numbers of the quotes in which some part gives the ruling, the disagreement or the evidence for "
        "the question asked; empty if none"
    )

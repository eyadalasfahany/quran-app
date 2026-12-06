"""The condenser's answer: one follow-up rewritten as a question that stands on its own (core/query_condenser.py)."""

from pydantic import BaseModel, Field


class StandaloneQuestion(BaseModel):
    question: str = Field(description="السؤال المعاد صياغته ليكون مكتفيًا بذاته، دون أي جواب عنه")

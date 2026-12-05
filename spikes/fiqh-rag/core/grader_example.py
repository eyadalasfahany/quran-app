"""One labelled example for the answer grader's prompt: a question, a quote, and the verdict the developer gave it."""

from pydantic import BaseModel


class GraderExample(BaseModel):
    question: str
    quote: str
    accepted: bool

"""What the summarizer returns: the summary as a list of cited sentences."""

from pydantic import BaseModel, Field

from core.summary_sentence import SummarySentence


class Summary(BaseModel):
    """A short, neutral summary of the numbered quotes, every sentence citing the quotes it rests on."""

    sentences: list[SummarySentence] = Field(description="The summary, one idea per sentence, in the asked order")

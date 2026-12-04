"""One forced tool call to the model, the same way everywhere: free-tier hiccups are retried, and an API refusal
(e.g. 422 content filter) or a malformed reply becomes an error message instead of a crash."""

from langchain_core.language_models import BaseChatModel
from langchain_core.output_parsers.openai_tools import PydanticToolsParser
from pydantic import BaseModel, ValidationError

from core.config import RETRIES
from core.retry import is_api_error, with_retries


class ToolCaller:
    def __init__(self, llm: BaseChatModel, schema: type[BaseModel], attempts: int = RETRIES):
        # A forced tool call, not with_structured_output: NVIDIA rejects the guided_json field that one sends.
        self.llm = llm.bind_tools([schema], tool_choice=schema.__name__)
        self.parser = PydanticToolsParser(tools=[schema], first_tool_only=True)
        self.attempts = attempts

    def call(self, prompt: str) -> tuple[BaseModel | None, str | None]:
        """(answer, None), (None, error), or (None, None) when the model made no tool call."""
        try:
            message = with_retries(self.llm.invoke, prompt, attempts=self.attempts)
        except Exception as error:
            if not is_api_error(error):
                raise
            return None, f"model refused: {str(error)[:200]}"
        try:
            return self.parser.invoke(message), None
        except ValidationError as e:
            return None, f"model output not valid: {e.errors()[0]['msg']}; got {str(message.tool_calls)[:300]}"

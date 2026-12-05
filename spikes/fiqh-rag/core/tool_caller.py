"""One forced tool call to the model, the same way everywhere: free-tier hiccups are retried, and an API refusal
(e.g. 422 content filter) or a malformed reply becomes an error message instead of a crash.

With a `fallback` (a second ToolCaller, e.g. the grader's 550B after DeepSeek, developer 5 Dec 2026), a call that gives
no answer is asked again of the fallback: a refusal, a transient failure that survived the retries, a malformed reply
or no tool call. Programming errors still raise. The fallback's count is kept in `ToolCaller.fallbacks_used`."""

import logging

from langchain_core.language_models import BaseChatModel
from langchain_core.output_parsers.openai_tools import PydanticToolsParser
from pydantic import BaseModel, ValidationError

from core.config import RETRIES
from core.retry import is_api_error, is_transient, with_retries

logger = logging.getLogger(__name__)


class ToolCaller:
    fallbacks_used = 0  # how many times a fallback was asked, for all callers together (runs print it)

    def __init__(
        self,
        llm: BaseChatModel,
        schema: type[BaseModel],
        attempts: int = RETRIES,
        fallback: "ToolCaller | None" = None,
    ):
        # A forced tool call, not with_structured_output: NVIDIA rejects the guided_json field that one sends.
        self.llm = llm.bind_tools([schema], tool_choice=schema.__name__)
        self.parser = PydanticToolsParser(tools=[schema], first_tool_only=True)
        self.attempts = attempts
        self.fallback = fallback

    def call(self, prompt: str) -> tuple[BaseModel | None, str | None]:
        """(answer, None), (None, error), or (None, None) when the model made no tool call."""
        answer, error = self._primary(prompt)
        if answer is not None or self.fallback is None:
            return answer, error
        logger.warning("%s: asking the fallback model", error or "no tool call")
        ToolCaller.fallbacks_used += 1
        try:
            fallback_answer, fallback_error = self.fallback.call(prompt)
        except Exception as failure:
            if not (is_api_error(failure) or is_transient(failure)):
                raise
            fallback_answer, fallback_error = None, f"model unavailable: {str(failure)[:200]}"
        if fallback_answer is not None:
            return fallback_answer, None
        return None, f"{error or 'no tool call'}; fallback: {fallback_error or 'no tool call'}"

    def _primary(self, prompt: str) -> tuple[BaseModel | None, str | None]:
        try:
            message = with_retries(self.llm.invoke, prompt, attempts=self.attempts)
        except Exception as error:
            if is_api_error(error):
                return None, f"model refused: {str(error)[:200]}"
            if self.fallback is not None and is_transient(error):  # a timeout or dropped connection after the retries
                return None, f"model unavailable: {str(error)[:200]}"
            raise
        try:
            return self.parser.invoke(message), None
        except ValidationError as e:
            return None, f"model output not valid: {e.errors()[0]['msg']}; got {str(message.tool_calls)[:300]}"

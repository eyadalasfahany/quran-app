"""Retry free-tier hiccups (timeouts, dropped connections, 429 and 5xx replies) with a pause; anything else fails fast."""

import re
import time

import httpx
import openai
from requests.exceptions import ConnectionError, Timeout

from core.config import RETRIES

TRANSIENT = re.compile(r"^\[(429|5\d\d)\]")  # how langchain-nvidia words HTTP errors, e.g. "[503] Service ..."
API_ERROR = re.compile(r"^\[\d{3}\]")  # any HTTP error reply, e.g. "[422] input rejected by content safety"
# the OpenAI client (langchain-openai, DeepInfra chat) raises its own classes; they carry the HTTP status as status_code
# httpx (core/reranker.py) raises its own transport and timeout errors
CONNECTION_ERRORS = (Timeout, ConnectionError, openai.APITimeoutError, openai.APIConnectionError, httpx.TransportError)
PAUSE = 5  # seconds, times the attempt number


def status_of(error: Exception) -> int | None:
    """The HTTP status of an error that carries one (openai's APIStatusError), else None."""
    status = getattr(error, "status_code", None)
    return status if isinstance(status, int) else None


OUTAGE = re.compile(r"DEGRADED function|cannot be invoked", re.IGNORECASE)  # NVIDIA's 400 for a model it cannot serve
# right now (21 Dec 2026: «Function id '…': DEGRADED function cannot be invoked»); an outage, never a refused text


def is_transient(error: Exception) -> bool:
    if isinstance(error, CONNECTION_ERRORS) or OUTAGE.search(str(error)):
        return True
    status = status_of(error)
    if status is not None:
        return status == 429 or 500 <= status <= 599
    return bool(TRANSIENT.match(str(error)))


def is_api_error(error: Exception) -> bool:
    return status_of(error) is not None or bool(API_ERROR.match(str(error)))


def with_retries(call, *args, attempts: int = RETRIES, **kwargs):
    for attempt in range(1, attempts + 1):
        try:
            return call(*args, **kwargs)
        except Exception as error:
            if attempt == attempts or not is_transient(error):
                raise
            time.sleep(PAUSE * attempt)

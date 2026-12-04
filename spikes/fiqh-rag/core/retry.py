"""Retry free-tier hiccups (timeouts, dropped connections, 429 and 5xx replies) with a pause; anything else fails fast."""

import re
import time

from requests.exceptions import ConnectionError, Timeout

from core.config import RETRIES

TRANSIENT = re.compile(r"^\[(429|5\d\d)\]")  # how langchain-nvidia words HTTP errors, e.g. "[503] Service ..."
API_ERROR = re.compile(r"^\[\d{3}\]")  # any HTTP error reply, e.g. "[422] input rejected by content safety"
PAUSE = 5  # seconds, times the attempt number


def is_transient(error: Exception) -> bool:
    return isinstance(error, (Timeout, ConnectionError)) or bool(TRANSIENT.match(str(error)))


def is_api_error(error: Exception) -> bool:
    return bool(API_ERROR.match(str(error)))


def with_retries(call, *args, attempts: int = RETRIES, **kwargs):
    for attempt in range(1, attempts + 1):
        try:
            return call(*args, **kwargs)
        except Exception as error:
            if attempt == attempts or not is_transient(error):
                raise
            time.sleep(PAUSE * attempt)

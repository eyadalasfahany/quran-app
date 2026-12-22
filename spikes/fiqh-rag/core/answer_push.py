"""The one push a finished fiqh run owes its asker (ADR 0132), sent through Expo's push API on a daemon thread so the
worker never waits. One retry on a transport error or a 5xx reply, then drop. It reports a code only: never the token,
the question, or Expo's message (that message can hold the token)."""

import re
import threading
import time
from collections.abc import Callable
from typing import Any

import httpx

from core.push_target import PushTarget

EXPO_URL = "https://exp.host/--/api/v2/push/send"
TIMEOUT = 10  # seconds per request
CHANNEL = "fiqh"
TITLE = {"ar": "طيبة", "en": "Taybah"}
BODY = {
    "done": {"ar": "إجابة سؤالك جاهزة", "en": "Your answer is ready"},
    "failed": {"ar": "تعذّر إكمال الإجابة، اسأل مرة أخرى", "en": "We couldn't finish the answer. Please ask again."},
}
ERROR_CODE = re.compile(r"[A-Za-z]{1,64}")  # Expo's error names, e.g. InvalidCredentials; anything else is unknown


class AnswerPush:
    def __init__(
        self,
        *,
        access_token: str | None,
        report: Callable[[str], None],
        post: Callable[..., Any] = httpx.post,
        pause: float = 5,
    ):
        self._access_token, self._report, self._post, self._pause = access_token, report, post, pause

    def send(self, target: PushTarget, status: str) -> None:
        """Returns at once. status is the run's: "done" or "failed"."""
        threading.Thread(target=self._deliver, args=(target, status), daemon=True, name="fiqh-push").start()

    def _deliver(self, target: PushTarget, status: str) -> None:
        try:
            line = self._send_with_retry(target, status)
        except Exception as error:  # noqa: BLE001 (no exception leaves the thread; only its type is reported)
            line = f"push: failed ({type(error).__name__})"
        self._report(line)

    def _send_with_retry(self, target: PushTarget, status: str) -> str:
        payload = self._payload(target, status)
        retry, line = self._attempt(payload)
        if retry:
            time.sleep(self._pause)
            _, line = self._attempt(payload)
        return line

    def _attempt(self, payload: dict) -> tuple[bool, str]:
        """One request: whether to retry, and the line to report if not."""
        headers = {"Authorization": f"Bearer {self._access_token}"} if self._access_token else {}
        try:
            reply = self._post(EXPO_URL, json=payload, headers=headers, timeout=TIMEOUT)
        except httpx.TransportError as error:
            return True, f"push: failed ({type(error).__name__})"
        if reply.status_code >= 500:
            return True, f"push: failed ({reply.status_code})"
        if reply.status_code != 200:
            return False, f"push: failed ({reply.status_code})"
        return False, self._outcome(reply)

    @staticmethod
    def _outcome(reply: Any) -> str:
        """Expo answers 200 even when it refuses; the reason is in data, as one item or a list of one."""
        try:
            data = reply.json()["data"]
            if isinstance(data, list) and len(data) == 1:
                data = data[0]
            if data["status"] == "ok":
                return "push: sent"
            details = data.get("details")
            code = details.get("error") if isinstance(details, dict) else None
        except (ValueError, KeyError, TypeError):
            return "push: refused (unknown)"
        if isinstance(code, str) and ERROR_CODE.fullmatch(code):
            return f"push: refused ({code})"
        return "push: refused (unknown)"

    @staticmethod
    def _payload(target: PushTarget, status: str) -> dict:
        kind = "done" if status == "done" else "failed"
        return {
            "to": target.token,
            "title": TITLE[target.locale],
            "body": BODY[kind][target.locale],
            "sound": "default",
            "channelId": CHANNEL,
            "data": {"route": "/fiqh"},
        }

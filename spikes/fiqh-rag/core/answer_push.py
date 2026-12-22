"""The one push a finished fiqh run owes its asker (ADR 0132), sent through Expo's push API on a daemon thread so the
worker never waits. A finished answer shows the start of its machine summary, in whole sentences and labelled as one;
without a summary the text is fixed. One retry on a transport error or a 5xx reply, then drop. It reports a code only:
never the token, the question, the answer, or Expo's message (that message can hold the token)."""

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
SUMMARY_TITLE = {"ar": "ملخص آلي، وليس فتوى", "en": "Automatic summary, not a fatwa"}
# A sentence is never cut: cutting one can drop the condition of a ruling. Sentences are added up to PREVIEW characters.
# A first sentence over LONGEST is not shown: a payload over 4 KB is refused, and Arabic takes 2 bytes a letter.
PREVIEW, LONGEST = 300, 800
ERROR_CODE = re.compile(r"[A-Za-z]{1,64}")  # Expo's error names, e.g. InvalidCredentials; anything else is unknown


def summary_preview(answer: dict | None) -> str | None:
    """The summary's first whole sentences, or None when the answer has no summary to show."""
    summary = (answer or {}).get("summary") or {}
    texts = [t for s in summary.get("sentences", []) if (t := s["text"].strip())]
    if not texts or len(texts[0]) > LONGEST:
        return None
    preview = texts[0]
    for text in texts[1:]:
        if len(preview) + 1 + len(text) > PREVIEW:
            break
        preview += " " + text
    return preview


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

    def send(self, target: PushTarget, status: str, answer: dict | None = None) -> None:
        """Returns at once. status is the run's: "done" or "failed"; answer is the finished answer's payload."""
        threading.Thread(target=self._deliver, args=(target, status, answer), daemon=True, name="fiqh-push").start()

    def _deliver(self, target: PushTarget, status: str, answer: dict | None) -> None:
        try:
            preview = summary_preview(answer) if status == "done" else None
            line = self._send_with_retry(target, status, preview)
        except Exception as error:  # noqa: BLE001 (no exception leaves the thread; only its type is reported)
            line = f"push: failed ({type(error).__name__})"
        self._report(line)

    def _send_with_retry(self, target: PushTarget, status: str, preview: str | None) -> str:
        payload = self._payload(target, status, preview)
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
    def _payload(target: PushTarget, status: str, preview: str | None) -> dict:
        kind = "done" if status == "done" else "failed"
        return {
            "to": target.token,
            "title": (SUMMARY_TITLE if preview else TITLE)[target.locale],
            "body": preview or BODY[kind][target.locale],
            "sound": "default",
            "channelId": CHANNEL,
            "data": {"route": "/fiqh"},
        }

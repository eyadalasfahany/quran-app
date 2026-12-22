"""HTTP routes of the fiqh service (plan «Python service serve.py»). Every reply is JSON; errors carry a code only.

POST /ask {"question", "history"?, "push_token"?, "locale"?} (history: up to 3 earlier {"question"} items, oldest first;
push_token: an Expo token, with locale ar|en, gets one push when the run ends, ADR 0132) with X-Fiqh-Device
(64 lowercase hex) → 202 {"id"}, 422 invalid_history or invalid_push_token, or 429 device_limit/spend_cap;
GET /ask/{id} → the FiqhRun (no device header); GET /sources → the books and muftis of the source sheet (ADR 0114),
503 unavailable when the list could not be read at start; GET /health → {"ok", "passages", "links"} (no key; links = link entries in the store, 0 when off).
Everything except /health needs X-Fiqh-Key, compared in constant time. Questions are never printed."""

import hmac
import json
import re
from http.server import BaseHTTPRequestHandler

from core.config import MAX_HISTORY
from core.limits_gate import DEVICE_ID_RE, LimitsRefused
from core.push_target import PushTarget
from core.source_selection import SourceSelection

RUN_PATH = re.compile(r"/ask/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})")


class FiqhHandler(BaseHTTPRequestHandler):
    MIN_QUESTION, MAX_QUESTION = 3, 500  # characters, after trimming (the same rule as the Laravel request)
    MAX_BODY = 16384  # bytes; a 500-character question with escapes is far below this
    server_version = "fiqh"
    sys_version = ""

    def do_GET(self) -> None:
        if self.path == "/health":
            return self._json(200, {"ok": True, "passages": self.server.passages, "links": self.server.links})
        if not self._authorized():
            return
        if self.path == "/sources":
            sources = self.server.sources
            return self._json(200, sources) if sources is not None else self._json(503, {"error": "unavailable"})
        match = RUN_PATH.fullmatch(self.path)
        run = self.server.runner.get(match.group(1)) if match else None
        if run is None:
            return self._json(404, {"error": "not_found"})
        self._json(200, run)

    def do_POST(self) -> None:
        if self.path != "/ask":
            return self._json(404, {"error": "not_found"})
        if not self._authorized():
            return
        length = self._length()
        if length is None:
            return self._json(422, {"error": "invalid_question"})
        if length > self.MAX_BODY:
            return self._json(413, {"error": "too_large"})
        body = self._body(length)
        question = self._question(body)
        if question is None:
            return self._json(422, {"error": "invalid_question"})
        try:
            history = self._history(body)
        except ValueError:
            return self._json(422, {"error": "invalid_history"})
        all_sections = body.get("all_sections", False)
        if not isinstance(all_sections, bool):
            return self._json(422, {"error": "invalid_all_sections"})
        mode = body.get("mode", "detailed")  # ADR 0114: «سريع» or «مفصّل»; absent = detailed, as before
        if mode not in ("fast", "detailed"):
            return self._json(422, {"error": "invalid_mode"})
        sources = None
        if "sources" in body:  # the source sheet (ADR 0114); absent means every source
            sources = SourceSelection.parse(body["sources"])
            if sources is None:
                return self._json(422, {"error": "invalid_sources"})
        device_id = self._device_id()
        if device_id is None:
            return self._json(422, {"error": "invalid_device"})
        push_to = None
        if body.get("push_token") is not None:  # absent (or null) = no push, as before ADR 0132
            push_to = PushTarget.parse(body["push_token"], body.get("locale"))
            if push_to is None:
                return self._json(422, {"error": "invalid_push_token"})
        extra: dict = {}
        if all_sections:
            extra["all_sections"] = True
        if sources is not None and not sources.is_everything:
            extra["sources"] = sources
        if mode == "fast":
            extra["fast"] = True
        if push_to is not None:
            extra["push_to"] = push_to
        try:
            run_id = self.server.runner.submit(question, device_id=device_id, history=history, **extra)
        except LimitsRefused as refused:
            if refused.code == "invalid_device":
                return self._json(422, {"error": "invalid_device"})
            return self._json(429, {"error": refused.code})
        if run_id is None:
            return self._json(429, {"error": "busy"})
        self._json(202, {"id": run_id})

    def _device_id(self) -> str | None:
        raw = self.headers.get("X-Fiqh-Device")
        if raw is None or DEVICE_ID_RE.fullmatch(raw) is None:
            return None
        return raw

    def log_message(self, format: str, *args) -> None:  # the request line can hold a question's id: no log lines
        pass

    def _authorized(self) -> bool:
        given = self.headers.get("X-Fiqh-Key", "").encode()
        if hmac.compare_digest(given, self.server.key.encode()):
            return True
        self._json(401, {"error": "unauthorized"})
        return False

    def _length(self) -> int | None:
        """The declared body length, or None when it is not a non-negative number."""
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return None
        return length if length >= 0 else None

    def _body(self, length: int) -> dict | None:
        """The JSON object in the body (read once), or None when the body is not one."""
        try:
            body = json.loads(self.rfile.read(length).decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            return None
        return body if isinstance(body, dict) else None

    def _question(self, body: dict | None) -> str | None:
        """The question from the JSON body, or None when the body or the question is not valid."""
        question = body.get("question") if body is not None else None
        if not isinstance(question, str) or not self.MIN_QUESTION <= len(question.strip()) <= self.MAX_QUESTION:
            return None
        return question

    def _history(self, body: dict) -> list[str] | None:
        """The earlier questions, oldest first; None when there are none. Raises ValueError when they are not valid."""
        raw = body.get("history")
        if raw is None or raw == []:
            return None
        if not isinstance(raw, list) or len(raw) > MAX_HISTORY:
            raise ValueError("history")
        texts = []
        for item in raw:
            text = item.get("question") if isinstance(item, dict) else None
            if not isinstance(text, str) or not 1 <= len(text.strip()) <= self.MAX_QUESTION:
                raise ValueError("history")
            texts.append(text)
        return texts

    def _json(self, status: int, payload: dict) -> None:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

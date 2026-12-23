"""Local stand-in for the Itqan API and storage host, served from a thread on 127.0.0.1. No network.

The API answers `/recitations/` (with an `id` filter), `/recitations/{id}/versions/` and `/recitations/{id}/`
from the data set on FakeItqan. Track audio URLs are written with the production origin and rewritten to the fake
origin when served; with a matching X-API-Key they gain `?c=taybah-test`, as Itqan's do. The same host serves the
storage paths for HEAD and GET. Faults: `api_faults` (one status per API request, popped in order) and `api_status`
(every API request). Bytes are placeholders, not audio; tests that run the CLI stub the duration measure.
"""

from __future__ import annotations

import hashlib
import json
import threading
import urllib.parse
from collections.abc import Iterator
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

import pytest

import mp3quran_ingest.itqan as itqan

PROD_ORIGIN = "https://storage.cms.itqan.dev"
HAFS = "حفص عن عاصم"
LAST_MODIFIED = "Wed, 04 Nov 2026 10:00:00 GMT"
CLIENT_TAG = "taybah-test"


def placeholder_audio(label: str, size: int = 2048) -> bytes:
    seed = f"FAKE-MP3|{label}|".encode("utf-8")
    return (seed * (size // len(seed) + 1))[:size]


def recitation_entry(
    recitation_id: int,
    *,
    reciter_id: int = 2,
    surahs_count: int = 3,
    qualities: list[dict[str, Any]] | None = None,
    riwayah_ar: str = HAFS,
    name_ar: str = "تلاوة تجريبية",
    name_en: str = "Test recitation",
    description_ar: str = "مصحف مرتل",
    description_en: str = "Murattal",
) -> dict[str, Any]:
    return {
        "id": recitation_id,
        "name_ar": name_ar,
        "name_en": name_en,
        "description_ar": description_ar,
        "description_en": description_en,
        "reciter": {"id": reciter_id, "name_ar": "قارئ تجريبي للاختبار", "name_en": "Test reciter"},
        "riwayah": {"id": 1, "name_ar": riwayah_ar, "name_en": "Riwayah"},
        "publisher": {"id": 1, "name": "fixture"},
        "surahs_count": surahs_count,
        "qualities": qualities if qualities is not None else [
            {"slug": "default", "is_default": True, "generated": False},
        ],
        "timing_level": "ayah",
    }


def track_raw(
    fake: FakeItqan,
    recitation_id: int,
    version: str,
    surah: int,
    body: bytes,
    *,
    generated: bool = False,
    size_bytes: int | None = None,
    sha256: str | None = None,
) -> dict[str, Any]:
    """One track as the API lists it. The file is stored at its path in the fake (placeholder bytes)."""
    path = f"/media/{recitation_id}/{version}/{surah:03}.mp3"
    fake.files[path] = body
    return {
        "surah_number": surah,
        "audio_url": PROD_ORIGIN + path,
        "duration_ms": 1500,
        "size_bytes": len(body) if size_bytes is None else size_bytes,
        "sha256": hashlib.sha256(body).hexdigest() if sha256 is None else sha256,
        "bitrate_kbps": 128,
        "sample_rate_hz": 44100,
        "channels": 1,
        "generated": generated,
        "ayahs_timings": [],
    }


def stored_url(fake: FakeItqan, raw: dict[str, Any]) -> str:
    """The URL a data file stores for a track: this fake's origin, no `c=` tag."""
    return raw["audio_url"].replace(PROD_ORIGIN, fake.origin)


class FakeItqan:
    def __init__(self) -> None:
        self.recitations: dict[int, dict[str, Any]] = {}
        self.versions: dict[int, list[dict[str, Any]]] = {}
        self.tracks: dict[tuple[int, str], list[dict[str, Any]]] = {}  # (recitation id, version) -> raw tracks
        self.files: dict[str, bytes] = {}  # storage path -> bytes
        # The unversioned listing (no version param) carries sha256 and generated. Unless a test sets it here, it is
        # the newest version's tracks; the versioned listing keeps only the fields the live API keeps (no sha256).
        self.plain_tracks: dict[int, list[dict[str, Any]]] = {}
        self.api_key = ""  # with this key the track URLs gain ?c=taybah-test
        self.api_faults: list[int] = []  # one status per API request, popped in order (429 sends Retry-After: 3)
        self.api_status: int | None = None  # every API request answers this status
        self.requests: list[tuple[str, str, str, dict[str, str]]] = []  # (method, path, query, headers subset)
        self._server = ThreadingHTTPServer(("127.0.0.1", 0), _Handler)
        self._server.fake = self  # type: ignore[attr-defined]
        self._thread = threading.Thread(target=self._server.serve_forever, daemon=True)

    @property
    def origin(self) -> str:
        return f"http://127.0.0.1:{self._server.server_address[1]}"

    @property
    def api_base(self) -> str:
        return self.origin

    def start(self) -> None:
        self._thread.start()

    def stop(self) -> None:
        self._server.shutdown()
        self._server.server_close()

    def count(self, method: str, path: str) -> int:
        return sum(1 for seen_method, seen, _, _ in self.requests if seen_method == method and seen == path)


class _Handler(BaseHTTPRequestHandler):
    server_version = "FakeItqan/1"
    protocol_version = "HTTP/1.1"

    def log_message(self, format: str, *args: Any) -> None:  # keep test output quiet
        return

    def do_HEAD(self) -> None:
        self._serve(head=True)

    def do_GET(self) -> None:
        self._serve(head=False)

    def _send(self, status: int, body: bytes, content_type: str, head: bool, extra: dict[str, str] | None = None) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        for name, value in (extra or {}).items():
            self.send_header(name, value)
        self.end_headers()
        if not head:
            self.wfile.write(body)

    def _serve(self, head: bool) -> None:
        fake: FakeItqan = self.server.fake  # type: ignore[attr-defined]
        parts = urllib.parse.urlsplit(self.path)
        headers = {"x-api-key": self.headers.get("X-API-Key", ""), "accept-language": self.headers.get("Accept-Language", "")}
        fake.requests.append((self.command, parts.path, parts.query, headers))
        if parts.path.startswith("/recitations"):
            self._api(fake, parts, head)
        else:
            self._storage(fake, parts.path, head)

    def _api(self, fake: FakeItqan, parts: urllib.parse.SplitResult, head: bool) -> None:
        if fake.api_faults:
            status = fake.api_faults.pop(0)
            self._send(status, b"{}", "application/json", head, {"Retry-After": "3"} if status == 429 else None)
            return
        if fake.api_status is not None:
            self._send(fake.api_status, b"{}", "application/json", head)
            return
        query = dict(urllib.parse.parse_qsl(parts.query))
        segments = parts.path.strip("/").split("/")
        language = self.headers.get("Accept-Language", "ar")
        if len(segments) == 1:
            found = [r for r in fake.recitations.values() if str(r["id"]) == query.get("id", str(r["id"]))]
            doc: Any = {"count": len(found), "results": [_localise(r, language) for r in found]}
        elif len(segments) == 2:
            recitation_id = int(segments[1])
            if "version" in query:
                raws = [_versioned_view(r) for r in fake.tracks.get((recitation_id, query["version"]), [])]
            else:
                raws = fake.plain_tracks.get(recitation_id) or _newest_tracks(fake, recitation_id)
            tagged = self.headers.get("X-API-Key") == fake.api_key and bool(fake.api_key)
            results = [_tracked(raw, fake, tagged) for raw in raws]
            size, page = int(query.get("page_size", 20)), int(query.get("page", 1))
            doc = {"count": len(results), "results": results[(page - 1) * size:page * size]}
        elif len(segments) == 3 and segments[2] == "versions":
            doc = list(fake.versions.get(int(segments[1]), []))
        else:
            self._send(404, b"{}", "application/json", head)
            return
        self._send(200, json.dumps(doc, ensure_ascii=False).encode("utf-8"), "application/json", head)

    def _storage(self, fake: FakeItqan, path: str, head: bool) -> None:
        body = fake.files.get(path)
        if body is None:
            self._send(404, b"", "text/plain", head)
            return
        self._send(200, body, "audio/mpeg", head, {"ETag": f'"{hashlib.md5(body).hexdigest()}"',
                                                   "Last-Modified": LAST_MODIFIED, "Accept-Ranges": "bytes"})


def _localise(recitation: dict[str, Any], language: str) -> dict[str, Any]:
    ar = language == "ar"
    reciter = recitation["reciter"]
    return {
        "id": recitation["id"],
        "name": recitation["name_ar"] if ar else recitation["name_en"],
        "description": recitation["description_ar"] if ar else recitation["description_en"],
        "reciter": {"id": reciter["id"], "name": reciter["name_ar"] if ar else reciter["name_en"]},
        "riwayah": {"id": recitation["riwayah"]["id"], "name": recitation["riwayah"]["name_ar"]},
        "publisher": recitation["publisher"],
        "surahs_count": recitation["surahs_count"],
        "qualities": recitation["qualities"],
        "timing_level": recitation["timing_level"],
    }


VERSIONED_KEYS = frozenset(
    {"surah_number", "audio_url", "duration_ms", "size_bytes", "ayahs_timings", "surah_name", "surah_name_en"}
)


def _versioned_view(raw: dict[str, Any]) -> dict[str, Any]:
    """The versioned listing keeps only these fields (live, 18 Dec): no sha256, no generated."""
    return {key: value for key, value in raw.items() if key in VERSIONED_KEYS}


def _newest_tracks(fake: FakeItqan, recitation_id: int) -> list[dict[str, Any]]:
    versions = fake.versions.get(recitation_id, [])
    if not versions:
        return []
    newest = max(versions, key=lambda v: (str(v.get("created_at") or ""), str(v.get("name") or "")))
    return list(fake.tracks.get((recitation_id, newest["name"]), []))


def _tracked(raw: dict[str, Any], fake: FakeItqan, tagged: bool) -> dict[str, Any]:
    out = dict(raw)
    url = raw["audio_url"].replace(PROD_ORIGIN, fake.origin)
    out["audio_url"] = url + f"?c={CLIENT_TAG}" if tagged else url
    return out


@pytest.fixture
def itqan_host(monkeypatch: pytest.MonkeyPatch) -> Iterator[FakeItqan]:
    """The fake host, with the storage host and scheme pointed at it (production values are restored after)."""
    fake = FakeItqan()
    fake.start()
    monkeypatch.setattr(itqan, "STORAGE_HOST", f"127.0.0.1:{fake._server.server_address[1]}")
    monkeypatch.setattr(itqan, "STORAGE_SCHEMES", frozenset({"http"}))
    try:
        yield fake
    finally:
        fake.stop()

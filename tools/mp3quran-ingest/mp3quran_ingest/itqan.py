"""Itqan (Fanar) recitations (ADR 0124 decisions 1, 4, 9, 11 and 14; plan step 3).

The lister reads one recitation from the Itqan API and records its surah files in the committed data file
`itqan_recitations.json`, with the stored URL of each file (never its `c=` client tag) and Itqan's sha256 and size.
The ingest copies those files to R2 once (copy only, never the Worker) and checks every byte against that listing.
The API key is optional: storage is public, but with a key the downloads carry Itqan's `c=` tag, which Itqan asks for.
"""

from __future__ import annotations

import http.client
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass, field, replace
from pathlib import Path
from typing import Any

from .api import USER_AGENT
from .config import DEFAULT_ITQAN_API_BASE, DEFAULT_ITQAN_DATA
from .errors import ApiError, IngestError
from .manifest import write_json_atomic
from .way2quran import _refuse_duplicate_keys

SCHEMA = 1
SOURCE = "itqan"
KEY_PREFIX = "audio/itqan"
API_BASE = DEFAULT_ITQAN_API_BASE
STORAGE_HOST = "storage.cms.itqan.dev"
# Tests point these two at a loopback fake; production never changes them.
STORAGE_SCHEMES = frozenset({"https"})
COPY_MODES = frozenset({"s3"})  # the copy Worker is pinned to MP3Quran (ADR 0124 decision 14)
HELD_RECITATIONS = frozenset({18, 20, 26, 29, 34})  # jam' recitations, held back (ADR 0124 decision 9)
SHIPPED_RIWAYAT = frozenset({"حفص عن عاصم", "شعبة عن عاصم", "ورش عن نافع", "قالون عن نافع"})  # ADR 0124 decision 2
SURAH_COUNT = 114
WORDS_PAGE_SIZE = "20"
CLIENT_TAG = "c"
RETRY_AFTER_MAX = 60
RECITATION_KEYS = frozenset(
    {
        "recitation_id", "reciter_id", "name_ar", "name_en", "base_name_ar", "base_name_en", "description_ar",
        "description_en", "riwayah_ar", "quality", "source_version", "tracks",
    }
)
TRACK_KEYS = frozenset({"url", "bytes", "sha256", "duration_ms"})
_HEX64 = re.compile(r"[0-9a-f]{64}")


@dataclass(frozen=True)
class ItqanTrack:
    surah: int
    url: str  # as stored: never carries the `c=` client tag
    bytes: int
    sha256: str
    duration_ms: int


@dataclass(frozen=True)
class ItqanRecitation:
    recitation_id: int
    reciter_id: int
    name_ar: str
    name_en: str  # as written: the base name plus the description when the reciter has several recitations
    base_name_ar: str  # the reciter's name (or the explicit override)
    base_name_en: str
    description_ar: str  # the recitation's own description, or its title when the API gives none
    description_en: str
    riwayah_ar: str
    quality: str
    source_version: str
    tracks: dict[int, ItqanTrack] = field(default_factory=dict)  # surah -> track, sorted by surah

    def to_json(self) -> dict[str, Any]:
        return {
            "recitation_id": self.recitation_id,
            "reciter_id": self.reciter_id,
            "name_ar": self.name_ar,
            "name_en": self.name_en,
            "base_name_ar": self.base_name_ar,
            "base_name_en": self.base_name_en,
            "description_ar": self.description_ar,
            "description_en": self.description_en,
            "riwayah_ar": self.riwayah_ar,
            "quality": self.quality,
            "source_version": self.source_version,
            "tracks": {
                str(surah): {"url": t.url, "bytes": t.bytes, "sha256": t.sha256, "duration_ms": t.duration_ms}
                for surah, t in sorted(self.tracks.items())
            },
        }


def _retry_after(value: str | None) -> float | None:
    if value is not None and value.strip().isdigit() and int(value) <= RETRY_AFTER_MAX:
        return float(int(value))
    return None


class ItqanApi:
    """Itqan API client (stdlib urllib, like api.py). The key is sent only as X-API-Key."""

    def __init__(
        self,
        base_url: str = API_BASE,
        api_key: str = "",
        timeout: float = 60.0,
        *,
        backoff: tuple[float, ...] = (2.0, 4.0, 8.0),
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key
        self.timeout = timeout
        self.backoff = backoff
        self.sleep = sleep

    @property
    def has_key(self) -> bool:
        return bool(self.api_key)

    def get_json(self, path: str, language: str = "ar", **params: str) -> Any:
        query = urllib.parse.urlencode(params)
        url = f"{self.base_url}/{path}" + (f"?{query}" if query else "")
        headers = {"User-Agent": USER_AGENT, "Accept": "application/json", "Accept-Language": language}
        if self.api_key:
            headers["X-API-Key"] = self.api_key
        body = self._send(path, url, headers)
        try:
            return json.loads(body.decode("utf-8"))
        except ValueError:
            raise ApiError(f"Itqan API returned invalid JSON: {path}") from None

    def _send(self, path: str, url: str, headers: dict[str, str]) -> bytes:
        """One request, retried on 429, 5xx, timeouts and connection errors. Errors name the path only."""
        last = len(self.backoff)
        for attempt in range(last + 1):
            try:
                request = urllib.request.Request(url, headers=headers)
                with urllib.request.urlopen(request, timeout=self.timeout) as response:
                    return response.read()
            except urllib.error.HTTPError as exc:  # before URLError: HTTPError is a subclass of it
                status = exc.code
                retry_after = exc.headers.get("Retry-After")
                exc.close()
                if status != 429 and not 500 <= status <= 599:
                    raise ApiError(f"Itqan API request failed: {path}: HTTP {status}") from None
                failure, wait = f"HTTP {status}", _retry_after(retry_after)
            except (urllib.error.URLError, OSError, http.client.HTTPException) as exc:
                failure, wait = type(exc).__name__, None
            if attempt == last:
                raise ApiError(f"Itqan API request failed: {path}: {failure} after {attempt + 1} attempts") from None
            self.sleep(self.backoff[attempt] if wait is None else wait)
        raise AssertionError("unreachable")  # pragma: no cover

    def recitation(self, recitation_id: int, language: str) -> dict[str, Any]:
        data = self.get_json("recitations/", language, id=str(recitation_id), page_size="1")
        results = data.get("results") if isinstance(data, dict) else None
        if not isinstance(data, dict) or data.get("count") != 1 or not isinstance(results, list) or len(results) != 1:
            raise IngestError(f"Itqan does not return exactly one recitation for id {recitation_id}")
        if not isinstance(results[0], dict) or results[0].get("id") != recitation_id:
            raise IngestError(f"Itqan returned another recitation than id {recitation_id}")
        return results[0]

    def versions(self, recitation_id: int, quality: str) -> list[dict[str, Any]]:
        data = self.get_json(f"recitations/{recitation_id}/versions/", quality=quality)
        if not isinstance(data, list):
            raise IngestError(f"recitation {recitation_id}: the versions reply is not a list")
        return data

    def tracks(
        self, recitation_id: int, quality: str, version: str | None, *, words: bool = False
    ) -> list[dict[str, Any]]:
        """`version=None` is the unversioned listing, the only one that carries sha256 and generated (live, 18 Dec)."""
        params = {"quality": quality, "page_size": "200"}
        if version is not None:
            params["version"] = version
        if words:
            # The API needs over a minute for a whole recitation with words, so they are read in pages.
            params.update(include_words="true", page_size=WORDS_PAGE_SIZE)
        data = self.get_json(f"recitations/{recitation_id}/", **params)
        results = data.get("results") if isinstance(data, dict) else None
        page = 1
        while words and isinstance(results, list) and type(data.get("count")) is int and len(results) < data["count"]:
            page += 1
            more = self.get_json(f"recitations/{recitation_id}/", **params, page=str(page))
            rows = more.get("results") if isinstance(more, dict) else None
            if not isinstance(rows, list) or not rows:
                break
            results = results + rows
        if not isinstance(results, list) or data.get("count") != len(results):
            raise IngestError(f"recitation {recitation_id}: the track listing is incomplete or unreadable")
        return results


def strip_client_tag(url: str) -> str:
    """Remove Itqan's `c=` client tag and nothing else; any other query parameter is refused."""
    parts = urllib.parse.urlsplit(url)
    if parts.fragment:
        raise IngestError("an unexpected fragment in an Itqan audio URL")
    others = [k for k, _ in urllib.parse.parse_qsl(parts.query, keep_blank_values=True) if k != CLIENT_TAG]
    if others:
        raise IngestError("an unexpected query parameter in an Itqan audio URL")
    return urllib.parse.urlunsplit((parts.scheme, parts.netloc, parts.path, "", ""))


def _check_url(url: str) -> None:
    """A stored audio URL: https on the Itqan storage host, an .mp3 path, and no query at all (no `c=`)."""
    parts = urllib.parse.urlsplit(url)
    if parts.scheme not in STORAGE_SCHEMES or parts.netloc != STORAGE_HOST:
        raise IngestError(f"the audio URL must be on {STORAGE_HOST} over https")
    if not parts.path.endswith(".mp3"):
        raise IngestError("the audio URL must end in .mp3")
    if parts.query or parts.fragment:
        raise IngestError("the stored audio URL must not carry a query (no c= tag)")


def parse_track(raw: Any, recitation_id: int) -> ItqanTrack:
    """Validate one track of the API listing. Every refusal names the recitation and surah, never a key value."""
    if not isinstance(raw, dict):
        raise IngestError(f"recitation {recitation_id}: a track must be an object")
    surah = raw.get("surah_number")
    if type(surah) is not int or not 1 <= surah <= SURAH_COUNT:
        raise IngestError(f"recitation {recitation_id}: a track has no valid surah_number (1 to {SURAH_COUNT})")
    where = f"recitation {recitation_id}, surah {surah}"
    raw_url = raw.get("audio_url")
    if not isinstance(raw_url, str):
        raise IngestError(f"{where}: audio_url must be text")
    try:
        url = strip_client_tag(raw_url)
        _check_url(url)
    except IngestError as exc:
        raise IngestError(f"{where}: {exc}") from None
    size = raw.get("size_bytes")
    if type(size) is not int or size < 1:
        raise IngestError(f"{where}: size_bytes must be a positive integer")
    digest = raw.get("sha256")
    if not isinstance(digest, str) or not _HEX64.fullmatch(digest):
        raise IngestError(f"{where}: sha256 must be 64 lowercase hex characters")
    duration = raw.get("duration_ms")
    if type(duration) is not int or duration < 1:
        raise IngestError(f"{where}: duration_ms must be a positive integer")
    if raw.get("generated") is not False:
        raise IngestError(f"{where}: the track is generated; only the original is ingested (ADR 0124 decision 14)")
    return ItqanTrack(surah=surah, url=url, bytes=size, sha256=digest, duration_ms=duration)


def _index_tracks(raw_tracks: list[Any], recitation_id: int) -> dict[int, tuple[ItqanTrack, str]]:
    """surah -> (track, the URL as the API returned it, with `c=`), sorted. Two tracks for one surah are refused."""
    out: dict[int, tuple[ItqanTrack, str]] = {}
    for raw in raw_tracks:
        track = parse_track(raw, recitation_id)
        if track.surah in out:
            raise IngestError(f"recitation {recitation_id}: surah {track.surah} is listed twice")
        out[track.surah] = (track, raw["audio_url"])
    return dict(sorted(out.items()))


def _index_pinned(raw_tracks: list[Any], recitation_id: int, version: str) -> dict[int, tuple[str, int]]:
    """The versioned listing: only surah, URL and size are checked (it has no sha256). surah -> (url, bytes)."""
    out: dict[int, tuple[str, int]] = {}
    for raw in raw_tracks:
        surah = raw.get("surah_number") if isinstance(raw, dict) else None
        if type(surah) is not int or not 1 <= surah <= SURAH_COUNT:
            raise IngestError(f"recitation {recitation_id}: a track of version {version} has no valid surah_number")
        where = f"recitation {recitation_id}, surah {surah}"
        raw_url = raw.get("audio_url")
        if not isinstance(raw_url, str):
            raise IngestError(f"{where}: audio_url must be text")
        try:
            url = strip_client_tag(raw_url)
            _check_url(url)
        except IngestError as exc:
            raise IngestError(f"{where}: {exc}") from None
        size = raw.get("size_bytes")
        if type(size) is not int or size < 1:
            raise IngestError(f"{where}: size_bytes must be a positive integer")
        if surah in out:
            raise IngestError(f"recitation {recitation_id}: surah {surah} is listed twice in version {version}")
        out[surah] = (url, size)
    return dict(sorted(out.items()))


def _match_pinned(
    recitation_id: int, version: str, tracks: dict[int, ItqanTrack], pinned: dict[int, tuple[str, int]]
) -> None:
    """Refuse unless the versioned listing has the same surahs, audio URL and size as the unversioned one."""
    for surah in sorted(set(tracks) | set(pinned)):
        where = f"recitation {recitation_id}, surah {surah}"
        if surah not in pinned:
            raise IngestError(f"{where}: the versioned listing {version} has no such surah")
        if surah not in tracks:
            raise IngestError(f"{where}: the versioned listing {version} has a surah the listing does not")
        url, size = pinned[surah]
        if url != tracks[surah].url:
            raise IngestError(f"{where}: the versioned listing {version} has another audio URL")
        if size != tracks[surah].bytes:
            raise IngestError(f"{where}: the versioned listing {version} has another size")


def _text(raw: dict[str, Any], name: str, where: str) -> str:
    value = raw.get(name)
    if not isinstance(value, str) or not value.strip():
        raise IngestError(f"{where}: {name} must be non-empty text")
    return value


def _reciter_name(raw: dict[str, Any], where: str) -> str:
    reciter = raw.get("reciter")
    if not isinstance(reciter, dict):
        raise IngestError(f"{where}: the API gives no reciter")
    return _text(reciter, "name", f"{where}, reciter")


def _description(raw: dict[str, Any], where: str) -> str:
    """The recitation's own description, or its title when the API gives none."""
    value = raw.get("description")
    return value if isinstance(value, str) and value.strip() else _text(raw, "name", where)


def _stored_track(where: str, surah: int, raw: Any) -> ItqanTrack:
    if not isinstance(raw, dict) or set(raw) != TRACK_KEYS:
        raise IngestError(f"{where}, surah {surah}: a track must have exactly the keys {sorted(TRACK_KEYS)}")
    where = f"{where}, surah {surah}"
    if not isinstance(raw["url"], str):
        raise IngestError(f"{where}: url must be text")
    try:
        _check_url(raw["url"])
    except IngestError as exc:
        raise IngestError(f"{where}: {exc}") from None
    size, digest, duration = raw["bytes"], raw["sha256"], raw["duration_ms"]
    if type(size) is not int or size < 1:
        raise IngestError(f"{where}: bytes must be a positive integer")
    if not isinstance(digest, str) or not _HEX64.fullmatch(digest):
        raise IngestError(f"{where}: sha256 must be 64 lowercase hex characters")
    if type(duration) is not int or duration < 1:
        raise IngestError(f"{where}: duration_ms must be a positive integer")
    return ItqanTrack(surah=surah, url=raw["url"], bytes=size, sha256=digest, duration_ms=duration)


def parse_recitation(raw: Any) -> ItqanRecitation:
    """Validate one data-file entry: exact keys, held and unshipped refused, every track checked."""
    if not isinstance(raw, dict) or set(raw) != RECITATION_KEYS:
        raise IngestError(f"a recitation entry must have exactly the keys {sorted(RECITATION_KEYS)}")
    rid = raw["recitation_id"]
    if type(rid) is not int or rid < 1:
        raise IngestError("recitation_id must be an integer of 1 or more")
    if rid in HELD_RECITATIONS:
        raise IngestError(f"recitation {rid} is held back (ADR 0124 decision 9)")
    where = f"recitation {rid}"
    reciter_id = raw["reciter_id"]
    if type(reciter_id) is not int or reciter_id < 1:
        raise IngestError(f"{where}: reciter_id must be an integer of 1 or more")
    if raw["riwayah_ar"] not in SHIPPED_RIWAYAT:
        raise IngestError(f"{where}: riwayah is not shipped (ADR 0124 decision 2)")
    tracks_raw = raw["tracks"]
    if not isinstance(tracks_raw, dict) or not tracks_raw:
        raise IngestError(f"{where}: tracks must be a non-empty object")
    tracks: dict[int, ItqanTrack] = {}
    for key, value in tracks_raw.items():
        if not isinstance(key, str) or not key.isdigit() or str(int(key)) != key or not 1 <= int(key) <= SURAH_COUNT:
            raise IngestError(f"{where}: surah key {key!r} must be a plain integer 1 to {SURAH_COUNT}")
        tracks[int(key)] = _stored_track(where, int(key), value)
    return ItqanRecitation(
        recitation_id=rid,
        reciter_id=reciter_id,
        name_ar=_text(raw, "name_ar", where),
        name_en=_text(raw, "name_en", where),
        base_name_ar=_text(raw, "base_name_ar", where),
        base_name_en=_text(raw, "base_name_en", where),
        description_ar=_text(raw, "description_ar", where),
        description_en=_text(raw, "description_en", where),
        riwayah_ar=raw["riwayah_ar"],
        quality=_text(raw, "quality", where),
        source_version=_text(raw, "source_version", where),
        tracks=dict(sorted(tracks.items())),
    )


def parse_document(doc: Any) -> list[ItqanRecitation]:
    if not isinstance(doc, dict) or set(doc) != {"schema", "recitations"} or doc["schema"] != SCHEMA:
        raise IngestError(f"the Itqan data file must be schema {SCHEMA} with exactly schema and recitations")
    if not isinstance(doc["recitations"], list):
        raise IngestError("recitations must be a list")
    recitations = [parse_recitation(item) for item in doc["recitations"]]
    if len({r.recitation_id for r in recitations}) != len(recitations):
        raise IngestError("a recitation_id appears twice in the Itqan data file")
    return recitations


def load_recitations(path: Path | None = None) -> list[ItqanRecitation]:
    path = DEFAULT_ITQAN_DATA if path is None else path
    if not path.is_file():
        raise IngestError(f"the Itqan recitation data file is missing: {path}")
    try:
        doc = json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=_refuse_duplicate_keys)
    except ValueError as exc:
        raise IngestError(f"{path} is not valid JSON") from exc
    return parse_document(doc)


def find_recitation(recitation_id: int, path: Path | None = None) -> ItqanRecitation:
    for recitation in load_recitations(path):
        if recitation.recitation_id == recitation_id:
            return recitation
    raise IngestError(f"recitation {recitation_id} is not in the Itqan recitation data file")


def stored_recitation(path: Path, recitation_id: int) -> ItqanRecitation | None:
    if not path.is_file():
        return None
    return next((r for r in load_recitations(path) if r.recitation_id == recitation_id), None)


def to_document(recitations: list[ItqanRecitation]) -> dict[str, Any]:
    return {"schema": SCHEMA, "recitations": [r.to_json() for r in sorted(recitations, key=lambda r: r.recitation_id)]}


def variant_label(description: str, riwayah_ar: str) -> str:
    """The text before the first «،», minus «مصحف مرتل برواية <riwayah>» and a leading «المدني»; the head if that is empty."""
    head = description.split("،", 1)[0].strip()
    rest = re.sub(rf"^(ال)?مصحف (ال)?مرتل برواية {re.escape(riwayah_ar)}", "", head, count=1).strip()
    rest = rest.removeprefix("المدني").strip()
    return rest or head


def with_reciter_suffixes(recitations: list[ItqanRecitation]) -> list[ItqanRecitation]:
    """Name each recitation from its base name; when its reciter has several in one riwayah, add a short label in brackets."""
    counts = Counter((r.reciter_id, r.riwayah_ar) for r in recitations)
    out = []
    for r in recitations:
        if counts[(r.reciter_id, r.riwayah_ar)] > 1:
            ar = variant_label(r.description_ar, r.riwayah_ar)
            en = variant_label(r.description_en, r.riwayah_ar)
            r = replace(r, name_ar=f"{r.base_name_ar} ({ar})", name_en=f"{r.base_name_en} ({en})")
        else:
            r = replace(r, name_ar=r.base_name_ar, name_en=r.base_name_en)
        out.append(r)
    return out


def write_recitation(path: Path, recitation: ItqanRecitation) -> None:
    """Add or replace one recitation, keep the others, validate the whole file, then write it atomically."""
    current = load_recitations(path) if path.is_file() else []
    merged = [r for r in current if r.recitation_id != recitation.recitation_id] + [recitation]
    doc = to_document(with_reciter_suffixes(merged))
    parse_document(doc)
    write_json_atomic(path, doc, sort_keys=False)


def list_recitation(
    *,
    recitation_id: int,
    quality: str = "default",
    name_ar: str | None = None,
    name_en: str | None = None,
    api: ItqanApi,
) -> ItqanRecitation:
    """Read one recitation from the API and return the validated entry. Writes nothing."""
    if recitation_id in HELD_RECITATIONS:
        raise IngestError(f"recitation {recitation_id} is held back (ADR 0124 decision 9); it is not listed")
    ar = api.recitation(recitation_id, "ar")
    en = api.recitation(recitation_id, "en")
    where = f"recitation {recitation_id}"
    riwayah = ar.get("riwayah")
    riwayah_ar = riwayah.get("name") if isinstance(riwayah, dict) else None
    if riwayah_ar not in SHIPPED_RIWAYAT:
        raise IngestError(f"{where}: riwayah {riwayah_ar!r} is not shipped (ADR 0124 decision 2)")
    reciter = ar.get("reciter")
    reciter_id = reciter.get("id") if isinstance(reciter, dict) else None
    if type(reciter_id) is not int or reciter_id < 1:
        raise IngestError(f"{where}: the API gives no reciter id")
    by_slug = {q.get("slug"): q for q in ar.get("qualities") or [] if isinstance(q, dict)}
    if quality not in by_slug:
        raise IngestError(f"{where}: quality {quality!r} is not one of its qualities: {', '.join(sorted(by_slug))}")
    if by_slug[quality].get("generated") is not False:
        raise IngestError(f"{where}: quality {quality!r} is generated; only an original quality is listed")
    versions = api.versions(recitation_id, quality)
    if not versions:
        raise IngestError(f"{where}: no versions for quality {quality!r}")
    newest = max(versions, key=lambda v: (str(v.get("created_at") or ""), str(v.get("name") or "")))
    version = newest.get("name")
    if not isinstance(version, str) or not version:
        raise IngestError(f"{where}: the newest version has no name")
    # The unversioned listing carries sha256 and generated; the versioned one must agree with it (ADR 0124 decision 14).
    tracks = {s: t for s, (t, _) in _index_tracks(api.tracks(recitation_id, quality, None), recitation_id).items()}
    surahs_count = ar.get("surahs_count")
    if type(surahs_count) is not int or len(tracks) != surahs_count:
        raise IngestError(f"{where}: {len(tracks)} track(s) listed, the API says {surahs_count} surah(s)")
    pinned = _index_pinned(api.tracks(recitation_id, quality, version), recitation_id, version)
    _match_pinned(recitation_id, version, tracks, pinned)
    base_ar = name_ar or _reciter_name(ar, where)
    base_en = name_en or _reciter_name(en, where)
    return ItqanRecitation(
        recitation_id=recitation_id,
        reciter_id=reciter_id,
        name_ar=base_ar,
        name_en=base_en,
        base_name_ar=base_ar,
        base_name_en=base_en,
        description_ar=_description(ar, where),
        description_en=_description(en, where),
        riwayah_ar=riwayah_ar,
        quality=quality,
        source_version=version,
        tracks=tracks,
    )


@dataclass(frozen=True)
class ItqanSource:
    """The adapter for one Itqan recitation. `download_urls` (with `c=`) is set only when a key is present."""

    recitation: ItqanRecitation
    download_urls: dict[int, str] = field(default_factory=dict)
    source: str = SOURCE
    key_prefix: str = KEY_PREFIX
    copy_modes: frozenset[str] = COPY_MODES
    record_last_modified: bool = True  # ADR 0061 decision 5, as for Way2Quran

    @property
    def meta(self) -> dict[str, Any]:
        r = self.recitation
        return {
            "moshaf_id": r.recitation_id,
            "reciter_id": r.reciter_id,
            "name_ar": r.name_ar,
            "name_en": r.name_en,
            "riwayah": r.riwayah_ar,
            "moshaf_name": r.riwayah_ar,
            "surah_list": sorted(r.tracks),
            "source_version": r.source_version,
            "quality": r.quality,
        }

    def _track(self, surah: int) -> ItqanTrack:
        track = self.recitation.tracks.get(surah)
        if track is None:
            raise IngestError(f"surah {surah} is not in the Itqan listing of recitation {self.recitation.recitation_id}")
        return track

    def source_url(self, surah: int) -> str:
        return self._track(surah).url

    def download_url(self, surah: int) -> str:
        return self.download_urls.get(surah) or self.source_url(surah)

    def expected_file(self, surah: int) -> tuple[int, str]:
        track = self._track(surah)
        return track.bytes, track.sha256


def open_source(recitation: ItqanRecitation, api: ItqanApi) -> ItqanSource:
    """Without a key the stored (public) URLs are used. With a key the unversioned listing is re-read (it carries
    sha256) and must still match the stored entry."""
    if not api.has_key:
        return ItqanSource(recitation=recitation)
    indexed = _index_tracks(api.tracks(recitation.recitation_id, recitation.quality, None), recitation.recitation_id)
    downloads: dict[int, str] = {}
    for surah, stored in recitation.tracks.items():
        found = indexed.get(surah)
        if found is None or (found[0].url, found[0].bytes, found[0].sha256) != (stored.url, stored.bytes, stored.sha256):
            raise IngestError(
                f"the Itqan listing of recitation {recitation.recitation_id} is out of date; run itqan-list again"
            )
        downloads[surah] = found[1]
    return ItqanSource(recitation=recitation, download_urls=downloads)


def fetch_raw_timings(recitation: ItqanRecitation, api: ItqanApi, *, words: bool = False) -> dict[int, dict[str, Any]]:
    """Per stored surah, the raw timing document: bytes, sha256, duration_ms and Itqan's `ayahs_timings` (ADR 0124
    decision 13). One unversioned listing: it is the only one that carries sha256, and it carries the timings too. Every
    surah must still match the stored listing (URL, bytes, sha256), so the timings belong to the bytes we copied.
    With `words`, each document also gets Itqan's `words_timings`, unchecked here (the aligner's gate checks them)."""
    raws = api.tracks(recitation.recitation_id, recitation.quality, None, words=words)
    indexed = _index_tracks(raws, recitation.recitation_id)
    by_surah = {raw["surah_number"]: raw for raw in raws}
    docs: dict[int, dict[str, Any]] = {}
    for surah, stored in recitation.tracks.items():
        found = indexed.get(surah)
        if found is None or (found[0].url, found[0].bytes, found[0].sha256) != (stored.url, stored.bytes, stored.sha256):
            raise IngestError(
                f"the Itqan listing of recitation {recitation.recitation_id} is out of date; run itqan-list again"
            )
        timings = by_surah[surah].get("ayahs_timings") or []
        if not isinstance(timings, list):
            raise IngestError(f"recitation {recitation.recitation_id}, surah {surah}: ayahs_timings must be a list")
        docs[surah] = {
            "surah": surah,
            "bytes": found[0].bytes,
            "sha256": found[0].sha256,
            "duration_ms": found[0].duration_ms,
            "ayahs_timings": timings,
        }
        if words:
            word_timings = by_surah[surah].get("words_timings") or []
            if not isinstance(word_timings, list):
                raise IngestError(f"recitation {recitation.recitation_id}, surah {surah}: words_timings must be a list")
            docs[surah]["words_timings"] = word_timings
    return docs


def write_raw_timings(out_dir: Path, docs: dict[int, dict[str, Any]]) -> None:
    """One NNN.json per surah. The bytes depend only on the documents (sorted keys); no key or URL is written."""
    for surah, doc in sorted(docs.items()):
        write_json_atomic(out_dir / f"{surah:03d}.json", doc, sort_keys=True)

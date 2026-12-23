"""Riwayah text for the aligner: the pinned quran-text per-word files (ADR 0124, plan step 12).

Reads `data/mushaf/{key}.csv.gz` from quran-ws/quran-text at the pinned commit, checks its size and git blob
SHA-1 (ADR 0090 A1), and turns it into a Tanzil-shaped text. Quran text is never committed here and never
stored in the app or the API. The only committed artefact is the numbers file (counts and positions only).

    python -m recitation_align.riwayah_text fetch warsh
    python -m recitation_align.riwayah_text numbers
"""

import argparse
import csv
import gzip
import hashlib
import io
import json
import sys
import urllib.request
from dataclasses import dataclass
from pathlib import Path

from .export import _write_atomic

RIWAYAT = ("shubah", "warsh", "qalun")
HELD = {"duri": "al-Duri's numbering is not decided (plan N2)"}
TOOL_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = Path(__file__).resolve().parents[3]
MANIFEST_PATH = REPO_ROOT / "apps/api/resources/svg-mushaf/quran-text-7bdefde.json"
NUMBERS_PATH = REPO_ROOT / "apps/api/resources/riwayah/ayah-words-7bdefde.json"
COMMIT = "7bdefdead812bc2020644b3be91f22c875a70827"
RAW_BASE = "https://raw.githubusercontent.com/quran-ws/quran-text"
CACHE_DIR = TOOL_DIR / "out" / "quran-text"
TIMEOUT_SECONDS = 60
BASMALA_FREE_SURAHS = (1, 9)
REQUIRED_COLUMNS = ("surah", "ayah", "position_in_ayah", "text")


class RiwayahTextError(ValueError):
    pass


class RiwayahAyahs(dict):
    """The Tanzil-shaped text of a riwayah; `riwayah_key` tells `muqattaat.for_ayahs` which table to use."""

    def __init__(self, riwayah_key, items):
        super().__init__(items)
        self.riwayah_key = riwayah_key


def blob_sha(data: bytes) -> str:
    return hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest()


def _pin(key: str, manifest_path: Path) -> tuple[str, int]:
    """Blob SHA and size pinned for this riwayah. Refuses a manifest at another commit."""
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if manifest.get("commit") != COMMIT:
        raise RiwayahTextError("the quran-text manifest is at another commit than the tool's pin")
    entry = manifest.get("files", {}).get(f"data/mushaf/{key}.csv.gz")
    if entry is None:
        raise RiwayahTextError(f"{key} is not listed in the quran-text manifest")
    return entry[0], entry[1]


def _check_key(key: str) -> None:
    if key == "hafs":
        raise RiwayahTextError("hafs uses the Tanzil file")
    if key in HELD:
        raise RiwayahTextError(f"{key} is held: {HELD[key]}")
    if key not in RIWAYAT:
        raise RiwayahTextError(f"unknown riwayah {key}")


def fetch(key: str, *, offline: bool = False, cache_dir: Path = CACHE_DIR,
          manifest_path: Path = MANIFEST_PATH, opener=urllib.request.urlopen) -> bytes:
    """The verified bytes of the riwayah file: from the cache when it passes, else downloaded and cached."""
    _check_key(key)
    sha, size = _pin(key, manifest_path)
    path = cache_dir / f"{key}.csv.gz"

    def valid(data: bytes) -> bool:
        return len(data) == size and blob_sha(data) == sha

    if path.exists():
        data = path.read_bytes()
        if valid(data):
            return data
        path.unlink()
    if offline:
        raise RiwayahTextError(f"no verified cached copy of {key}; run without --offline")
    url = f"{RAW_BASE}/{COMMIT}/data/mushaf/{key}.csv.gz"
    request = urllib.request.Request(url, headers={"User-Agent": "Taybah/1.0"})
    with opener(request, timeout=TIMEOUT_SECONDS) as response:
        data = response.read()
    if not valid(data):
        raise RiwayahTextError(f"the downloaded {key} file does not match its pinned size and blob SHA")
    cache_dir.mkdir(parents=True, exist_ok=True)
    _write_atomic(path, data)
    return data


@dataclass(frozen=True)
class RiwayahText:
    key: str
    ayahs: RiwayahAyahs  # Tanzil-shaped, with the basmala words written in front of ayah 1 (plan step 12, decision 1)
    first_ayah: dict[int, int]  # surah -> 0 or 1
    words: dict[tuple[int, int], int]  # file word count per (surah, ayah), no prefix
    basmala_key: tuple[int, int]
    basmala_words: int
    blob: str
    size: int

    def counts(self) -> dict[int, int]:
        """Numbered ayahs per surah (ayah 0 not counted)."""
        out: dict[int, int] = {}
        for surah, ayah in self.words:
            if ayah >= 1:
                out[surah] = out.get(surah, 0) + 1
        return out

    def expected_ayahs(self, surah: int) -> list[int]:
        if surah not in self.first_ayah:
            return []
        last = self.counts()[surah]
        return list(range(self.first_ayah[surah], last + 1))

    def prefix_words(self, surah: int) -> int:
        return 0 if surah == 1 or surah in BASMALA_FREE_SURAHS else self.basmala_words

    def total(self) -> int:
        return sum(self.words.values())


def parse(data: bytes, key: str) -> RiwayahText:
    """Turn the riwayah file into a Tanzil-shaped text. Refuses a file that is not a complete, contiguous muṣḥaf."""
    try:
        rows = list(csv.DictReader(io.StringIO(gzip.decompress(data).decode("utf-8"), newline="")))
    except (OSError, UnicodeDecodeError) as err:
        raise RiwayahTextError(f"{key}: not a gzipped UTF-8 CSV: {err}") from err
    if not rows or any(c not in rows[0] for c in REQUIRED_COLUMNS):
        raise RiwayahTextError(f"{key}: the file lacks the columns {', '.join(REQUIRED_COLUMNS)}")

    grouped: dict[tuple[int, int], dict[int, str]] = {}
    for row in rows:
        numbers = {}
        for column in ("surah", "ayah", "position_in_ayah"):
            value = row[column]
            if not value.isdigit():
                raise RiwayahTextError(f"{key}: {column} {value!r} is not a non-negative integer")
            numbers[column] = int(value)
        surah, ayah, position = numbers["surah"], numbers["ayah"], numbers["position_in_ayah"]
        if not 1 <= surah <= 114:
            raise RiwayahTextError(f"{key}: surah {surah} is not in 1..114")
        if ayah == 0 and surah != 1:
            raise RiwayahTextError(f"{key}: ayah 0 outside surah 1")
        if row["text"] == "":
            raise RiwayahTextError(f"{key}: empty text at {surah}:{ayah}")
        words = grouped.setdefault((surah, ayah), {})
        if position in words:
            raise RiwayahTextError(f"{key}: positions of {surah}:{ayah} are not contiguous")
        words[position] = row["text"]

    raw: dict[tuple[int, int], str] = {}
    words_of: dict[tuple[int, int], int] = {}
    for (surah, ayah), words in grouped.items():
        if sorted(words) != list(range(1, len(words) + 1)):
            raise RiwayahTextError(f"{key}: positions of {surah}:{ayah} are not contiguous")
        raw[(surah, ayah)] = " ".join(words[p] for p in range(1, len(words) + 1))
        words_of[(surah, ayah)] = len(words)

    first_ayah = {}
    for surah in range(1, 115):
        numbered = sorted(a for s, a in grouped if s == surah and a >= 1)
        if not numbered:
            raise RiwayahTextError(f"{key}: surah {surah} has no ayah 1")
        if numbered != list(range(1, len(numbered) + 1)):
            raise RiwayahTextError(f"{key}: surah {surah} has a gap in its ayah numbers")
        first_ayah[surah] = 0 if (surah, 0) in grouped else 1

    if (1, 0) in raw:
        basmala_key = (1, 0)
    elif (1, 1) in raw:
        basmala_key = (1, 1)
    else:
        raise RiwayahTextError(f"{key}: the file has no basmala")
    basmala = raw[basmala_key]
    ayahs = RiwayahAyahs(key, raw)
    for surah in range(2, 115):
        if surah not in BASMALA_FREE_SURAHS:
            ayahs[(surah, 1)] = basmala + " " + raw[(surah, 1)]
    return RiwayahText(key=key, ayahs=ayahs, first_ayah=first_ayah, words=words_of,
                       basmala_key=basmala_key, basmala_words=len(basmala.split(" ")),
                       blob=blob_sha(data), size=len(data))


def load(key: str, **fetch_kwargs) -> RiwayahText:
    return parse(fetch(key, **fetch_kwargs), key)


def numbers(text: RiwayahText) -> dict:
    """Counts and first ayah per surah. Numbers only."""
    first = {}
    words = {}
    for surah in range(1, 115):
        first[surah] = text.first_ayah[surah]
        words[surah] = [text.words[(surah, a)] for a in text.expected_ayahs(surah)]
    return {"first": first, "words": words}


def write_numbers(path: Path = NUMBERS_PATH, *, texts: list[RiwayahText]) -> None:
    """Write the committed numbers file: counts and pins only, sorted, minified, LF, no text."""
    riwayat = {}
    for t in texts:
        n = numbers(t)
        riwayat[t.key] = {str(s): {"first": n["first"][s], "words": n["words"][s]} for s in range(1, 115)}
    doc = {
        "format": 1,
        "commit": COMMIT,
        "files": {t.key: [t.blob, t.size] for t in texts},
        "riwayat": riwayat,
    }
    data = json.dumps(doc, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8")
    path.parent.mkdir(parents=True, exist_ok=True)
    _write_atomic(path, data)


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(prog="recitation_align.riwayah_text", description=__doc__.split("\n")[0])
    sub = parser.add_subparsers(dest="command", required=True)
    fetch_cmd = sub.add_parser("fetch", help="verify (and cache) one riwayah file")
    fetch_cmd.add_argument("key", choices=RIWAYAT)
    fetch_cmd.add_argument("--offline", action="store_true")
    numbers_cmd = sub.add_parser("numbers", help="write the committed numbers file")
    numbers_cmd.add_argument("--out", type=Path, default=NUMBERS_PATH)
    args = parser.parse_args(argv if argv is not None else sys.argv[1:])
    try:
        if args.command == "fetch":
            text = load(args.key, offline=args.offline)
            print(f"{args.key}: {sum(text.counts().values())} ayahs, {text.total()} words, blob SHA ok")
            return 0
        texts = [load(key) for key in RIWAYAT]
        write_numbers(args.out, texts=texts)
        for t in texts:
            print(f"{t.key}: {sum(t.counts().values())} ayahs, {t.total()} words")
        print(f"wrote {args.out}")
        return 0
    except RiwayahTextError as err:
        print(f"error: {err}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())

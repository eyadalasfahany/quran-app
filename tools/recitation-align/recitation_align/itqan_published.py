"""Itqan's published ayah (and, when present, word) timings to Taybah format 1 (ADR 0124 decision 13; plan step 5).

Reads the raw per-surah documents that `mp3quran-ingest itqan-timings` writes (`NNN.json`: surah, bytes, sha256,
duration_ms, ayahs_timings and, with `--words`, words_timings) and writes the committed timing file only when the surah
passes the structural gate. An ayah whose words fail the word gate gets no segments; the ayah timing stays.
A surah that fails is refused and gets no file. Standard library only; never touches the network or the Itqan key.

Word slots (version 3): a slot with no position (Itqan could not match the word) is filled from its neighbours when
the Tanzil word count leaves exactly room for it. An ayah listed in the confirmed file (`--confirmed`, default
`checks/itqan-ID.json`) takes its positions from the slot order, labels ignored, when it has one slot per word. The
last word may end after the ayah (clipped to it). A surah listed as a tail has its overrun check skipped.

    uv run python -m recitation_align.itqan_published --recitation-id 11 --in out/itqan-timings/11

The pause audit (ADR 0124 decision 13, A6(c)) is not in this module; it needs the audio and the aligner.
"""

import argparse
import json
import sys
from pathlib import Path

from . import export
from .published import PublishedError, normalise
from .text import basmala_key, load_tanzil, norm

TOOL_VERSION = "itqan-published/1"
WORDS_TOOL_VERSION = "itqan-published/3"  # files that carry word segments; TOOL_VERSION stays for files without
CONFIRMED_SCHEMA = 1
SOURCE = "itqan_published"
HAFS_RIWAYAH_AR = "حفص عن عاصم"
# The same limits as TaybahTimingImporter (PHP): the last end may pass the audio by 2 s, and the tail may be
# max(15 s, 5 %) short. Keep them equal to the importer's constants.
MAX_OVERRUN_MS = 2000
MIN_TAIL_MS = 15000
TAIL_SHARE = 0.05
# Itqan's own duration against the measured one. A first guess: the pilot (plan step 4) sets it from the real spread.
# Do not tune it to make a surah pass.
DURATION_TOLERANCE_MS = 2000


def _int(value, what: str) -> int:
    if type(value) is not int:
        raise export.Refused(f"{what} must be an integer")
    return value


def _ayah_number(row, surah: int, refusal: str) -> int:
    """The ayah of an Itqan row whose ayah_key is `S:A` for this surah; any other row is refused with `refusal`."""
    key = row.get("ayah_key") if isinstance(row, dict) else None
    parts = key.split(":") if isinstance(key, str) else []
    if len(parts) != 2 or parts[0] != str(surah) or not parts[1].isdigit():
        raise export.Refused(refusal)
    return int(parts[1])


def _rows(raw_rows, surah: int) -> list[dict]:
    """Itqan rows `{"ayah_key": "S:A", "start_ms", "end_ms"}` as published.py rows, for this surah only."""
    out = []
    for row in raw_rows:
        ayah = _ayah_number(row, surah, "bad ayah_key")
        out.append({
            "ayah": ayah,
            "start_time": _int(row.get("start_ms"), "start_ms"),
            "end_time": _int(row.get("end_ms"), "end_ms"),
        })
    return out


def _words(text: str) -> list[str]:
    """The normalised, non-empty words of a text."""
    return [w for w in (norm(token) for token in text.split(" ")) if w]


def _word_count(surah: int, ayah: int, text: str, basmala: str | None) -> int:
    """QF word count of one ayah: its normalised words, without the basmala on ayah 1 (not surahs 1 and 9), with the
    vocative «يا» joined to the word after it (export.map_segments)."""
    words = _words(text)
    opening = _words(basmala) if basmala else []
    if ayah == 1 and surah not in (1, 9) and words[:len(opening)] == opening:  # normalised: 95 and 97 spell it differently
        words = words[len(opening):]
    ws = [{"position": i, "word": w, "start_ms": 0, "end_ms": 1} for i, w in enumerate(words, start=1)]
    return len({segment[0] for segment in export.map_segments(ws)})


def _word_counts(ayahs: dict) -> dict[tuple[int, int], int]:
    """QF word count of every ayah of the Tanzil text, keyed (surah, ayah)."""
    basmala = ayahs.get(basmala_key(ayahs))
    return {key: _word_count(key[0], key[1], text, basmala) for key, text in ayahs.items()}


def _fill_blanks(positions: list[int | None], count: int) -> list[int] | None:
    """Fill each run of None from its known neighbours (0 before the first) when they leave exactly room for the run.
    None unless the result is 1..count in order, going back allowed, never a jump of more than 1."""
    result = list(positions)
    i = 0
    while i < len(result):
        if result[i] is not None:
            i += 1
            continue
        j = i
        while j < len(result) and result[j] is None:
            j += 1
        before = result[i - 1] if i > 0 else 0
        after = result[j] if j < len(result) else count + 1
        if after - before - 1 != j - i:
            return None  # the run does not fit the gap between its neighbours
        for k in range(i, j):
            result[k] = before + 1 + (k - i)
        i = j
    if not result or result[0] != 1 or set(result) != set(range(1, count + 1)):
        return None
    if any(result[k] > result[k - 1] + 1 for k in range(1, len(result))):
        return None
    return result


def _ayah_segments(words: list[dict], start: int, end: int, count: int | None,
                   confirmed: bool = False) -> list[list[int]] | None:
    """[position, start_ms, end_ms] in recited order, or None when any word fails. Repeated positions are allowed.

    Confirmed: one slot per word (len == count), position = slot order, labels ignored. Otherwise a slot with no
    position is filled by _fill_blanks (needs count). The last word may end after the ayah: it is clipped to it.
    """
    if confirmed and (count is None or len(words) != count):
        return None
    positions: list[int | None] = []
    for index, word in enumerate(words):
        position, end_position = word.get("position"), word.get("end_position")
        if confirmed:
            positions.append(index + 1)
        elif position is None and end_position is None:
            positions.append(None)
        elif type(position) is int and type(end_position) is int and position == end_position and position >= 1:
            positions.append(position)
        else:
            return None  # joined or one-sided labels, zero-based positions
    if None in positions:
        if count is None:
            return None
        positions = _fill_blanks(positions, count)
        if positions is None:
            return None
    segments: list[list[int]] = []
    previous_start = None
    for index, (word, position) in enumerate(zip(words, positions)):
        word_start, word_end = word.get("start_ms"), word.get("end_ms")
        if type(word_start) is not int or type(word_end) is not int or word_start >= word_end:
            return None  # not integers, or empty words
        if word_start < start:
            return None  # before the normalised ayah window
        if index == len(words) - 1:
            if word_start >= end:
                return None  # the last word starts after the ayah ends
            word_end = min(word_end, end)  # the last word may run past the ayah
        elif word_end > end:
            return None  # outside the normalised ayah window
        if previous_start is not None and word_start < previous_start:
            return None
        previous_start = word_start
        segments.append([position, word_start, word_end])
    if not segments:
        return None
    found = {segment[0] for segment in segments}
    if found != set(range(1, max(found) + 1)):
        return None  # a gap: the word count is checked by the PHP importer, not here
    return segments


def _segments(raw_words, surah: int, starts: dict[int, int], ends: dict[int, int],
              word_counts: dict | None = None, confirmed_ayahs=frozenset()) -> dict[int, list[list[int]]]:
    """Word segments for the ayahs whose words are all usable. An ayah with any unusable word is left out (its ayah
    timing stays). No start is moved; only a last word's end is clipped to its ayah. The word count (when given)
    fills blank positions and checks confirmed ayahs."""
    if not isinstance(raw_words, list):
        raise export.Refused("words_timings must be a list")
    grouped: dict[int, list[dict]] = {}
    for row in raw_words:
        ayah = _ayah_number(row, surah, "bad word ayah_key")
        if ayah not in starts:
            raise export.Refused("bad word ayah_key")
        grouped.setdefault(ayah, []).append(row)
    out = {}
    for ayah, words in grouped.items():
        count = None if word_counts is None else word_counts.get((surah, ayah))
        segments = _ayah_segments(words, starts[ayah], ends[ayah], count, ayah in confirmed_ayahs)
        if segments is not None:
            out[ayah] = segments
    return out


def build_surah(doc, *, surah, recitation_key, manifest_entry, audio_url, verse_ids, counts,
                word_counts=None, confirmed=frozenset(), confirmed_tail=False) -> dict:
    """The gate (sha, timings present, ayah keys and normalisation, tail, duration) and the output object.

    `word_counts` (keyed (surah, ayah)) fills blank word positions; None means no filling. `confirmed` holds
    "S:A" keys whose slots are taken by order. `confirmed_tail` skips the overrun check when the last end passes
    the audio. Raises export.Refused with the reason; the caller prints `NNN: reason` and writes nothing.
    """
    if not isinstance(doc, dict):
        raise export.Refused("the raw timing document must be an object")
    if doc.get("surah") != surah:
        raise export.Refused(f"surah {doc.get('surah')} inside the file does not match its name")
    if doc.get("sha256") != manifest_entry.get("sha256"):
        raise export.Refused("audio sha256 differs from the manifest")
    if doc.get("bytes") != manifest_entry.get("bytes"):
        raise export.Refused("audio bytes differ from the manifest")

    raw_rows = doc.get("ayahs_timings")
    if not isinstance(raw_rows, list) or not raw_rows:
        raise export.Refused("no published timings")

    verse_count = counts.get(surah, 0)
    if verse_count == 0:
        raise export.Refused("surah is not in the Tanzil file")
    measured = manifest_entry.get("duration_ms")
    if type(measured) is not int:
        raise export.Refused("manifest entry has no measured duration")

    try:
        norm = normalise(_rows(raw_rows, surah), surah=surah, verse_count=verse_count, duration_ms=measured)
    except PublishedError as err:
        raise export.Refused(str(err)) from err
    if norm.missing:
        raise export.Refused(f"missing ayahs {norm.missing}")

    last = norm.published_last_end_ms
    overrun = last > measured + MAX_OVERRUN_MS
    if confirmed_tail and last > measured:
        overrun = False  # confirmed to be only an overrun; the last ayah is clipped to the audio
    if overrun or measured - last > max(MIN_TAIL_MS, TAIL_SHARE * measured):
        raise export.Refused("timings do not fit the audio")

    if type(doc.get("duration_ms")) is not int or abs(doc["duration_ms"] - measured) > DURATION_TOLERANCE_MS:
        raise export.Refused("duration differs from the measured duration")

    with_words = "words_timings" in doc
    confirmed_here = {int(key.split(":")[1]) for key in confirmed if key.split(":")[0] == str(surah)}
    words = _segments(doc["words_timings"], surah, norm.starts, norm.ends, word_counts, confirmed_here) \
        if with_words else {}
    rows = []
    for n in range(1, verse_count + 1):
        if (surah, n) not in verse_ids:
            raise export.Refused(f"Tanzil has no ayah {n}")
        rows.append({
            "verse_key": f"{surah}:{n}",
            "verse_id": verse_ids[(surah, n)],
            "start_ms": norm.starts[n],
            "end_ms": norm.ends[n],
            "segments": words.get(n) if with_words else None,
        })

    return {
        "format": export.FORMAT,
        "kind": "itqan",
        "recitation_key": recitation_key,
        "chapter_id": surah,
        "audio": {
            "url": audio_url,
            "bytes": manifest_entry["bytes"],
            "sha256": manifest_entry["sha256"],
            "measured_duration_ms": measured,
        },
        "source": SOURCE,
        "tool_version": WORDS_TOOL_VERSION if with_words else TOOL_VERSION,
        "models": None,
        "original_first_start_ms": norm.ayah1_published_start_ms,
        "ayahs": rows,
    }


def _manifest_entry(manifest: dict, key: str, surah: int) -> dict:
    for moshaf in manifest.get("moshafs", []):
        if str(moshaf.get("moshaf_id")) == key:
            for item in moshaf.get("files", []):
                if item.get("surah") == surah:
                    return item
    raise export.Refused(f"no manifest entry for moshaf {key} surah {surah}")


def _read_confirmed(path: Path, recitation_id: int) -> tuple[frozenset, frozenset]:
    """The confirmed ayah keys ("S:A") and tail surahs from a confirmed file; ValueError on a bad file."""
    doc = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(doc, dict) or doc.get("schema") != CONFIRMED_SCHEMA:
        raise ValueError(f"{path}: schema must be {CONFIRMED_SCHEMA}")
    if doc.get("recitation_id") != recitation_id:
        raise ValueError(f"{path}: recitation_id is not {recitation_id}")
    ayahs, tails = doc.get("ayahs"), doc.get("tails")
    if not isinstance(ayahs, list) or not isinstance(tails, list):
        raise ValueError(f"{path}: ayahs and tails must be lists")
    for key in ayahs:
        parts = key.split(":") if isinstance(key, str) else []
        if len(parts) != 2 or not all(part.isdigit() for part in parts):
            raise ValueError(f"{path}: bad ayah key {key!r}")
    if not all(type(surah) is int for surah in tails):
        raise ValueError(f"{path}: tails must be surah numbers")
    return frozenset(ayahs), frozenset(tails)


def _parse(argv):
    parser = argparse.ArgumentParser(prog="recitation_align.itqan_published",
                                     description="Convert Itqan's published ayah timings to timing files (ADR 0124).")
    parser.add_argument("--recitation-id", required=True, type=int)
    parser.add_argument("--in", dest="in_dir", required=True, type=Path,
                        help="folder of NNN.json raw timing documents (mp3quran-ingest itqan-timings)")
    parser.add_argument("--manifest", type=Path, default=export.DEFAULT_MANIFESTS["itqan"])
    parser.add_argument("--out", type=Path, default=None,
                        help="default: apps/api/resources/recitation-timings/itqan/ID")
    parser.add_argument("--tanzil", type=Path, default=export.DEFAULT_TANZIL)
    parser.add_argument("--surah", type=int, action="append", dest="surahs")
    parser.add_argument("--confirmed", type=Path, default=None,
                        help="confirmed ayahs and tails (default: checks/itqan-ID.json when it exists)")
    args = parser.parse_args(argv)
    if args.out is None:
        args.out = export.DEFAULT_OUT_ROOTS["itqan"] / str(args.recitation_id)
    if args.surahs is not None:
        for surah in args.surahs:
            if not 1 <= surah <= 114:
                parser.error(f"--surah {surah} is not in 1..114")
    return args


def main(argv=None) -> int:
    args = _parse(argv if argv is not None else sys.argv[1:])
    key = str(args.recitation_id)
    default_confirmed = export.TOOL_DIR / "checks" / f"itqan-{key}.json"
    confirmed_path = args.confirmed or (default_confirmed if default_confirmed.is_file() else None)
    try:
        verse_ids, counts = export.tanzil_index(args.tanzil)
        word_counts = _word_counts(load_tanzil(args.tanzil))
        manifest = json.loads(args.manifest.read_text(encoding="utf-8"))
        confirmed, tails = _read_confirmed(confirmed_path, args.recitation_id) if confirmed_path else (frozenset(), frozenset())
    except (OSError, ValueError) as err:
        print(f"error: {err}", file=sys.stderr)
        return 1

    record = next((m for m in manifest.get("moshafs", []) if str(m.get("moshaf_id")) == key), None)
    if record is None:
        print(f"error: no manifest record for recitation {key}", file=sys.stderr)
        return 1
    if record.get("riwayah") != HAFS_RIWAYAH_AR:
        print("error: riwayah is not Hafs; wave 2 needs the riwayah table", file=sys.stderr)
        return 1

    surahs = sorted(set(args.surahs)) if args.surahs else sorted(item["surah"] for item in record.get("files", []))
    args.out.mkdir(parents=True, exist_ok=True)
    written = 0
    failures = []
    for surah in surahs:
        label = f"{surah:03d}"
        path = args.in_dir / f"{label}.json"
        try:
            if not path.is_file():
                raise export.Refused("no raw timing document")
            try:
                doc = json.loads(path.read_text(encoding="utf-8"))
            except ValueError as err:
                raise export.Refused(f"invalid JSON: {err}") from err
            entry = _manifest_entry(manifest, key, surah)
            url = entry.get("url")
            if not isinstance(url, str) or not url.endswith(f"/{surah:03d}-{entry['sha256'][:16]}.mp3"):
                raise export.Refused("manifest URL does not end with the file name and sha256 prefix")
            timing = build_surah(doc, surah=surah, recitation_key=key, manifest_entry=entry, audio_url=url,
                                 verse_ids=verse_ids, counts=counts, word_counts=word_counts,
                                 confirmed=confirmed, confirmed_tail=surah in tails)
        except export.Refused as err:
            failures.append(f"{label}: {err}")
            continue
        export._write_atomic(args.out / f"{label}.json", export.encode(timing))
        written += 1
        if timing["tool_version"] == WORDS_TOOL_VERSION:
            with_words = sum(1 for row in timing["ayahs"] if row["segments"] is not None)
            print(f"{label}: wrote {len(timing['ayahs'])} ayahs, {with_words} with words")
        else:
            print(f"{label}: wrote {len(timing['ayahs'])} ayahs")

    for line in failures:
        print(line, file=sys.stderr)
    print(f"written {written}, refused {len(failures)}")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())

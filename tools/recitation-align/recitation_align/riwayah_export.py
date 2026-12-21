"""Timing files for a riwayah whose text has its own numbering: Itqan's Shu'bah, Warsh and Qalun (ADR 0124, plan step 12).

Format 2 (Hafs and Tanzil stay format 1 in `export.py`, which is not changed). Ayah rows follow the riwayah file's
own ayah numbers (Warsh and Qalun surah 1 has an ayah 0 for the basmala). Segments carry the riwayah file's
`position_in_ayah`, one per aligned word, with no vocative merge. The basmala words that the aligner prefixes to
ayah 1 are never written. Stdlib only, no torch.
"""

from . import export
from .export import Refused

FORMAT = 2
KIND = "itqan"


def build_surah(doc, *, file_surah, kind, key, source, audio_url, text) -> dict:
    """Map one validated aligner document to a format-2 timing object. `text` is a `riwayah_text.RiwayahText`."""
    export.check_aligner(doc, file_surah)
    if kind != KIND:
        raise Refused("riwayah timings exist for itqan only")
    expected = text.expected_ayahs(file_surah)
    if not expected:
        raise Refused(f"surah is not in the {text.key} text")
    audio = doc["audio"]
    duration = audio["duration_ms"]

    spoken = [w for w in doc["words"] if not w.get("basmala", False)]
    by_ayah = {}
    for w in spoken:
        by_ayah.setdefault(w["ayah"], []).append(w)
    for ayah in by_ayah:
        if ayah not in expected:
            raise Refused(f"ayah {ayah} is not in the {text.key} text")
    for n in expected:
        if n not in by_ayah:
            raise Refused(f"missing ayah {n}")

    starts = {expected[0]: 0}
    for n in expected[1:]:
        starts[n] = by_ayah[n][0]["start_ms"]
    ends = {n: starts[expected[i + 1]] for i, n in enumerate(expected[:-1])}
    ends[expected[-1]] = duration

    prefix = text.prefix_words(file_surah)
    rows = []
    previous = None
    for n in expected:
        if starts[n] >= ends[n]:
            raise Refused(f"ayah {n} starts at {starts[n]} ms, not before its end {ends[n]} ms")
        if previous is not None and starts[n] <= starts[previous]:
            raise Refused(f"ayah starts are not strictly increasing at ayah {n}")
        previous = n
        segments = []
        for w in by_ayah[n]:
            position = w["position"] - prefix if n == 1 else w["position"]
            if not 1 <= position <= text.words[(file_surah, n)]:
                raise Refused(f"ayah {n} has a word at position {position} outside 1..{text.words[(file_surah, n)]}")
            segments.append([position, w["start_ms"], w["end_ms"]])
        for _, start, end in segments:
            if start >= end:
                raise Refused(f"ayah {n} has a segment that starts at {start} ms, not before its end {end} ms")
        rows.append({"ayah": n, "start_ms": starts[n], "end_ms": ends[n], "segments": segments})

    align = doc["align_model"]
    asr = doc.get("asr_model")
    return {
        "format": FORMAT,
        "kind": kind,
        "recitation_key": key,
        "riwayah_key": text.key,
        "chapter_id": file_surah,
        "audio": {
            "url": audio_url,
            "bytes": audio["bytes"],
            "sha256": audio["sha256"],
            "measured_duration_ms": duration,
        },
        "source": source,
        "tool_version": doc["tool_version"],
        "models": {
            "align": {"id": align["id"], "revision": align["revision"]},
            "asr": None if asr is None else {"id": asr["id"], "revision": asr["revision"]},
        },
        "original_first_start_ms": None,
        "ayahs": rows,
    }

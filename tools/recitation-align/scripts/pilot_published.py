"""Published ayah timings as fixed marks; words aligned inside each published span (plan B6, pilot).

Usage (from tools/recitation-align):
    uv run python scripts/pilot_published.py --moshaf 86 --surah 1 --surah 18 ...

For each surah: read the published rows (`out/published/MOSHAF/raw-NNN.json`), normalise them to the QF
convention (`recitation_align.published`), then align the words of each ayah inside its own span
[start, next start) with the same forced aligner and window settings as `run`. Basmala is decided
per file as `align_full` does. The first word of every ayah is then set to its published start, and
the previous ayah's last word is clipped to end there (as `apply_marks.realign_range` does), so the
export derives the published starts. Output: aligner-shaped `out/published/MOSHAF/aligned/NNN.json`
with `source: "mp3quran_published"` on the ayah rows. Nothing committed; nothing under resources/.

With --fallback-aligner, a surah whose published timings are refused (they do not fit the audio file)
or that end more than a minute before the audio does (the file holds recitation they do not cover)
is aligned by the whole-surah aligner instead (as `run --no-repair`: windowed alignment, then ayah
boundaries snapped to pauses) and written with `source: "aligner"`. A surah whose published spans leave
many ayahs at low confidence (at least 5 and 5%) is also aligned by the aligner, which is kept only when
it leaves fewer. The printed line says FALLBACK.

With --aligner-only, no published file is read (--raw-dir is not used), there is no normaliser and no
published refusal: every surah is aligned by the whole-surah aligner (`align_full`, then `snap_to_pauses`,
as `run_aligner` does) and written with `source: "aligner"`, and its `published` field says
`{"none": "aligner-only source"}`. Way2Quran publishes no timings, so it always runs this way:
`--source-kind way2quran --moshaf RECITER_ID --aligner-only`. Its caches and outputs are kept apart from
MP3Quran's (see `default_dirs` and `emissions_file`).

Quality check (printed): share of published ayah starts (ayahs 2..N) within 1 s of an audio pause,
and ayahs whose words have a mean confidence below 0.4 (basmala excluded). Keys and counts only.

With --quality (Way2Quran and --aligner-only only, ADR 0077) the run reads a completeness record per surah from
--completeness-dir first. A surah whose record is missing, is not `complete` or is of another sha256 is a tool
error (exit 1, nothing written). The aligned documents carry `tool_version` `0.1.0+<QUALITY_VERSION>`. A surah
the aligner refuses is not a failure: it writes `refused/NNN.json` (--refused-dir) and the run exits 0 (P12).

In quality mode the whole-surah aligner is replaced by the anchored pass (`recitation_align.checkpoints`, plan Q4):
ASR windows on the schedule come through `transcribe.cached_transcribe_at` (--asr-dir, default beside the aligned
folder), reusing the completeness head and tail windows already in `asr/NNN.json`; the surah is cut at ASR
checkpoints and aligned segment by segment; `snap_to_pauses` runs as today; the aligned document gains an
`anchors` key (the export ignores it). When the fail-safe fires, `refused/NNN.json` has stage `anchors`.
"""

import argparse
import json
import sys
import time
from pathlib import Path

import torch

from recitation_align import __version__
from recitation_align import transcribe as asr
from recitation_align import muqattaat, riwayah_text
from recitation_align.align import (LOOKAHEAD_TOKENS, MAX_TOKENS, SLACK, STAR_PENALTY,
                                    _expand_muqattaat, _words, align_emissions, align_full, basmala_word_count,
                                    compute_emissions, decide_basmala, emission_key, load_emissions,
                                    load_vocab, save_emissions, surah_tokens)
from recitation_align.apply_marks import ms_per_frame
from recitation_align.audio import file_sha256, load_wav16k
from recitation_align.checkpoints import AnchorsInsufficient, anchored_align, schedule, skipped_windows
from recitation_align.completeness import head_windows, tail_windows
from recitation_align.models import ALIGN_MODEL, ALIGN_REVISION, SAMPLE_RATE
from recitation_align.pauses import DEFAULT_MIN_SILENCE_S, DEFAULT_NOISE_DB, cached_pauses
from recitation_align.published import Normalised, PublishedError, normalise
from recitation_align.quality import PARAMS as QUALITY_PARAMS
from recitation_align.quality import tool_version as quality_tool_version
from recitation_align.report import SCHEMA as REPORT_SCHEMA
from recitation_align.report import validate_refusal
from recitation_align.snap import SNAP_WINDOW_MS, snap_to_pauses
from recitation_align.text import load_tanzil
from recitation_align.text import norm as normalise_text

TOOL_DIR = Path(__file__).resolve().parents[1]
DEFAULT_TANZIL = (TOOL_DIR / "../../packages/quran-text-check/data/tanzil-quran-simple-1.1.txt").resolve()
INGEST_OUT = (TOOL_DIR / "../mp3quran-ingest/out").resolve()
SOURCE = "mp3quran_published"
FALLBACK_SOURCE = "aligner"
SOURCE_KINDS = ("mp3quran", "way2quran", "itqan")
# Audio this far past the last published ayah end means the published timings miss part of the
# recitation (moshaf 86 surah 89 repeats ayahs 21-26; the timings stop 151 s before the file ends).
# Ordinary tails (closing silence) seen on moshaf 86 stay under 27 s.
MAX_UNPUBLISHED_TAIL_MS = 60_000
# Published spans that leave this many ayahs below LOW_CONFIDENCE are compared with the aligner.
MIN_LOW_FOR_RETRY = 5
RETRY_SHARE = 0.05
LOW_CONFIDENCE = 0.4
TOLERANCE_S = 1.0
SETTINGS = dict(max_tokens=MAX_TOKENS, lookahead_tokens=LOOKAHEAD_TOKENS, slack=SLACK, star_penalty=STAR_PENALTY)


class SurahRefused(Exception):
    """A surah that cannot be produced. Printed as a reason; the batch goes on."""


class AnchorsRefused(SurahRefused):
    """Quality mode: the anchors' fail-safe fired. Recorded with stage `anchors`."""

    stage = "anchors"


class QualityInputError(Exception):
    """Quality mode: the completeness record a surah needs is missing, not complete or of another file.
    A tool error, not a verdict: the run exits non-zero."""


def distance_to_pauses(t: float, pauses: list[tuple[float, float]]) -> float:
    """Seconds from t to the nearest pause (0 when t is inside one). Same rule as scripts/pause_check.py."""
    best = float("inf")
    for s, e in pauses:
        best = min(best, 0.0 if s <= t <= e else min(abs(t - s), abs(t - e)))
    return best


def align_in_spans(surah: int, norm: Normalised, *, ayahs: dict, em: torch.Tensor, mpf: float,
                   vocab: dict, blank: int) -> tuple[list[dict], bool | None]:
    """Word entries aligned inside each published ayah span. Returns (words, basmala_recited or None)."""
    words = _words(surah, ayahs)
    _expand_muqattaat(surah, ayahs, words, muqattaat.for_ayahs(ayahs))
    riwayah = getattr(ayahs, "riwayah_key", None) is not None
    n_basmala = basmala_word_count(surah, ayahs)
    recited = None
    if n_basmala:
        with torch.inference_mode():
            recited = decide_basmala(em, words, vocab, n_basmala, blank, STAR_PENALTY)["recited"]

    frames = em.shape[0]
    out: list[dict] = []
    for a in sorted(norm.starts):
        f0 = round(norm.starts[a] / mpf)
        f1 = min(round(norm.ends[a] / mpf), frames)
        if f1 <= f0:
            raise SurahRefused(f"ayah {a} has no audio frames")
        sw, tokens, wot, aoww = surah_tokens(surah, ayahs, a, a, recited, vocab)
        if not tokens:
            raise SurahRefused(f"ayah {a} has no alignable tokens")
        agg = align_emissions(em[f0:f1], tokens, wot, aoww, blank, leading_star=(a == 1), **SETTINGS)
        if set(agg) != set(range(len(sw))):
            raise SurahRefused(f"ayah {a}: {len(agg)} of {len(sw)} words aligned")
        for wi, (ayah_no, pos, word, key) in enumerate(sw):
            r = agg[wi]
            entry = {
                "surah": surah, "ayah": ayah_no, "position": pos, "word": word,
                "start_ms": round((r["start"] + f0) * mpf),
                "end_ms": round((r["end"] + 1 + f0) * mpf),
                "confidence": round(sum(r["score"]) / len(r["score"]), 3),
            }
            if recited is not None:
                entry["basmala"] = ayah_no == 1 and pos <= n_basmala and bool(recited)
            if riwayah and key != normalise_text(word):  # riwayah only: the spelled opening letters
                entry["opening"] = key
            out.append(entry)
    return out, (None if recited is None else bool(recited))


def force_published_starts(words: list[dict], norm: Normalised) -> int:
    """Set each ayah's first spoken word to its published start; clip the ayah before it to end there.

    Returns the number of previous-ayah words that had to be squeezed to 1 ms because the aligner had
    placed them after the published start. Mutates `words`.
    """
    squeezed = 0
    spoken: dict[int, list[dict]] = {}
    for w in sorted(words, key=lambda w: (w["ayah"], w["position"])):
        if not w.get("basmala"):
            spoken.setdefault(w["ayah"], []).append(w)
    for a in sorted(norm.starts):
        if a == 1:
            continue
        cut = norm.starts[a]
        if a not in spoken:
            raise SurahRefused(f"ayah {a} has no spoken words")
        first = spoken[a][0]
        first["start_ms"] = cut
        first["end_ms"] = max(first["end_ms"], cut + 1)
        prev = spoken[a - 1][-1]
        prev["end_ms"] = min(prev["end_ms"], cut)
        if prev["start_ms"] >= prev["end_ms"]:
            prev["start_ms"] = max(0, prev["end_ms"] - 1)
            squeezed += 1
    return squeezed


def ayah_confidence(words: list[dict]) -> dict[int, float]:
    """Mean word confidence per ayah, basmala words excluded."""
    sums: dict[int, list[float]] = {}
    for w in words:
        if not w.get("basmala"):
            sums.setdefault(w["ayah"], []).append(w["confidence"])
    return {a: sum(v) / len(v) for a, v in sums.items()}


def load_entry(manifest: dict, moshaf: int, surah: int) -> dict:
    for item in manifest.get("moshafs", []):
        if str(item.get("moshaf_id")) == str(moshaf):
            for f in item.get("files", []):
                if f.get("surah") == surah:
                    return f
            raise SurahRefused(f"surah {surah} is not in the ingest manifest for moshaf {moshaf}")
    raise SurahRefused(f"moshaf {moshaf} is not in the ingest manifest")


def default_dirs(source_kind: str, ident: int, *, aligner_only: bool) -> dict[str, Path]:
    """Default folders of one source. `ident` is a moshaf id (mp3quran) or a Way2Quran reciter id.

    mp3quran keeps the folders it has always had. Way2Quran lives under out/way2quran/ID, so its pauses
    and outputs never meet MP3Quran's. An aligner-only MP3Quran run writes beside, not over, the
    published outputs (`aligner-only`).
    """
    if source_kind == "way2quran":
        base = TOOL_DIR / "out" / "way2quran" / str(ident)
        audio = INGEST_OUT / "audio" / f"way2quran-{ident}"
        out = base / "aligned"
    elif source_kind == "itqan":
        base = TOOL_DIR / "out" / "itqan" / str(ident)
        audio = INGEST_OUT / "audio" / f"itqan-{ident}"
        out = base / "aligned"
    else:
        base = TOOL_DIR / "out" / "published" / str(ident)
        audio = INGEST_OUT / "audio" / f"mp3quran-{ident}"
        out = base / ("aligner-only" if aligner_only else "aligned")
    return {"raw": base, "audio": audio, "out": out, "pauses": base / "pauses", "refused": base / "refused",
            "asr": base / "asr"}


def default_manifest(source_kind: str) -> Path:
    """The ingest output the aligner reads for audio hashes (a dry run writes the Way2Quran one)."""
    if source_kind == "itqan":
        return INGEST_OUT / "dry-itqan-manifest.json"
    name = "test-manifest-86.json" if source_kind == "mp3quran" else "dry-way2quran-manifest.json"
    return INGEST_OUT / name


def emissions_file(emissions_dir: Path, source_kind: str, ident: int, surah: int) -> Path:
    """Emissions cache name. mp3quran is `{moshaf}-{surah}.npz` as before; Way2Quran adds its prefix so
    reciter 1 never shares a file with moshaf 1."""
    prefix = str(ident) if source_kind == "mp3quran" else f"{source_kind}-{ident}"
    return emissions_dir / f"{prefix}-{surah:03d}.npz"


def write_surah(surah: int, args, *, audio: Path, entry: dict, duration_ms: int, pauses: list,
                words: list[dict], recited, spans: dict[int, tuple[int, int]], doc_source: str,
                published: dict, stats: dict, anchors: dict | None = None) -> dict:
    """Write the aligned NNN.json for one surah and return its printed summary. `anchors` (quality mode only)
    is added as the last key; without it the document is unchanged."""
    doc = {
        "surah": surah,
        "tool_version": quality_tool_version() if getattr(args, "quality", False) else __version__,
        "align_model": {"id": ALIGN_MODEL, "revision": ALIGN_REVISION},
        "audio": {"file": audio.name, "bytes": entry["bytes"], "sha256": entry["sha256"],
                  "duration_ms": duration_ms},
        "source": doc_source,
        "basmala_recited": recited,
        "published": published,
        "ayahs": [{"ayah": a, "start_ms": spans[a][0], "end_ms": spans[a][1], "source": doc_source}
                  for a in sorted(spans)],
        "words": words,
    }
    if anchors is not None:
        doc["anchors"] = anchors
    args.out_dir.mkdir(parents=True, exist_ok=True)
    (args.out_dir / f"{surah:03d}.json").write_text(
        json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    starts_s = [spans[a][0] / 1000 for a in sorted(spans) if a >= 2]
    within = sum(distance_to_pauses(t, pauses) <= TOLERANCE_S for t in starts_s)
    conf = ayah_confidence(words)
    low = sorted(a for a, c in conf.items() if c < LOW_CONFIDENCE)
    first_spoken = min((w["start_ms"] for w in words if w["ayah"] == 1 and not w.get("basmala")), default=None)
    return {
        "surah": surah, "ayahs": len(spans), "words": len(words), "recited": recited,
        "pauses": len(pauses), "starts_checked": len(starts_s), "within_1s": within,
        "low_conf_ayahs": low, "words_squeezed": stats["squeezed"], "dropped_ayah0": stats["dropped"],
        "end_mismatch": stats["end_mismatch"], "ayah1_first_word_ms": first_spoken,
        "ayah1_published_start_ms": stats["ayah1_published"], "duration_ms": duration_ms,
        "fallback": stats["fallback"],
    }


def check_completeness(surah: int, args, entry: dict) -> None:
    """Quality mode: the surah's completeness record must exist, say `complete` and match the manifest sha256."""
    path = args.completeness_dir / f"{surah:03d}.json"
    if not path.is_file():
        raise QualityInputError(f"no completeness record for surah {surah} in {args.completeness_dir}")
    record = json.loads(path.read_text(encoding="utf-8"))
    if record.get("verdict") != "complete":
        raise QualityInputError(f"surah {surah} is not complete (completeness verdict {record.get('verdict')!r})")
    if record.get("sha256") != entry["sha256"]:
        raise QualityInputError(f"surah {surah}: the completeness record is of another file (sha256 differs)")


def write_refusal(surah: int, args, reason: str, stage: str = "aligner") -> None:
    """Quality mode (P12): a refused surah is a gate verdict (G1), recorded for the report."""
    record = {"schema": REPORT_SCHEMA, "surah": surah, "stage": stage, "reason": reason}
    validate_refusal(record)
    args.refused_dir.mkdir(parents=True, exist_ok=True)
    (args.refused_dir / f"{surah:03d}.json").write_text(
        json.dumps(record, indent=2, sort_keys=True, ensure_ascii=False) + "\n", encoding="utf-8")


def completeness_windows(record: dict) -> tuple[list, list]:
    """The head and tail windows the completeness check transcribed, rebuilt from its record (same keys as
    `asr/NNN.json`)."""
    first, last = record["first_sound_s"], record["last_sound_s"]
    counts = record["windows"]
    return head_windows(first, last)[:counts["head"]], tail_windows(last)[:counts["tail"]]


def run_anchored(surah: int, args, *, sha: str, wav, em, pauses: list, ayahs: dict, vocab: dict,
                 blank: int) -> tuple[list[dict], bool | None, dict]:
    """Quality mode: the anchored pass (plan Q4). ASR windows through `cached_transcribe_at`, then
    `checkpoints.anchored_align`. Raises AnchorsRefused when the fail-safe fires."""
    record = json.loads((args.completeness_dir / f"{surah:03d}.json").read_text(encoding="utf-8"))
    head, tail = completeness_windows(record)
    duration_s = len(wav) / SAMPLE_RATE
    sec_per_frame = duration_s / em.shape[0]  # the time base align_full uses
    windows = schedule(duration_s, head, tail, QUALITY_PARAMS["ASR_EVERY"])
    cache = args.asr_dir / f"{surah:03d}.json"
    asr_seconds = 0.0

    def transcribe_windows(ws):
        nonlocal asr_seconds
        t0 = time.perf_counter()
        texts = [w["text"] for w in asr.cached_transcribe_at(wav, sha, cache, ws)["windows"]]
        asr_seconds += time.perf_counter() - t0
        return texts

    texts = transcribe_windows(windows)
    try:
        words, recited, report = anchored_align(
            em, surah, ayahs, vocab, blank, sec_per_frame=sec_per_frame,
            windows=[{"start_s": s, "end_s": e, "text": t} for (s, e), t in zip(windows, texts)],
            skipped=skipped_windows(duration_s, windows), transcribe_windows=transcribe_windows, pauses=pauses)
    except AnchorsInsufficient as err:
        raise AnchorsRefused(f"anchors insufficient: {err}") from err
    report["seconds"] = {"asr": round(asr_seconds, 1), **report["seconds"]}
    print(f"{surah:03d}: anchors: windows {report['windows']}, checkpoints {len(report['checkpoints'])}, "
          f"cuts {len(report['cuts'])}, merges {len(report['merges'])}, ASR {report['seconds']['asr']} s",
          file=sys.stderr)
    return words, recited, report


def run_surah(surah: int, args, manifest: dict, ayahs: dict, vocab: dict, blank: int) -> dict:
    quality = getattr(args, "quality", False)
    # In quality mode a missing or mismatched input is a tool error; only the aligner's own refusals are verdicts.
    fault = QualityInputError if quality else SurahRefused
    try:
        entry = load_entry(manifest, args.moshaf, surah)
    except SurahRefused as err:
        raise fault(str(err)) from err
    audio = args.audio_dir / f"{surah:03d}.mp3"
    if not audio.is_file():
        raise fault(f"audio not found: {audio.name}")
    sha = file_sha256(audio)
    if sha != entry["sha256"] or audio.stat().st_size != entry["bytes"]:
        raise fault("local audio does not match the ingest manifest (sha256 or bytes)")
    duration_ms = entry["duration_ms"]
    if quality:
        check_completeness(surah, args, entry)

    cache = emissions_file(args.emissions_dir, args.source_kind, args.moshaf, surah)
    key = emission_key(sha)
    em = load_emissions(cache, key)
    wav = None
    if em is None:
        wav = load_wav16k(audio)
        em = compute_emissions(wav)
        save_emissions(cache, key, em)
    mpf = ms_per_frame(duration_ms, em.shape[0])
    pauses = cached_pauses(audio, sha, args.pauses_dir / f"{surah:03d}.pauses.json",
                           DEFAULT_NOISE_DB, DEFAULT_MIN_SILENCE_S)

    def run_aligner():
        nonlocal wav
        if wav is None:
            wav = load_wav16k(audio)
        found, rec, _decision = align_full(wav, surah, ayahs, em=em, pauses=pauses)
        snap_to_pauses(found, pauses, window_ms=SNAP_WINDOW_MS)
        found.sort(key=lambda w: (w["ayah"], w["position"]))
        return found, rec

    if args.aligner_only:
        # No published file is read: the whole-surah aligner is the only source of timings here.
        anchors = None
        try:
            if quality:
                # Quality mode: the anchored pass replaces the whole-surah aligner (never a fallback to it).
                if wav is None:
                    wav = load_wav16k(audio)
                words, recited, anchors = run_anchored(surah, args, sha=sha, wav=wav, em=em, pauses=pauses,
                                                       ayahs=ayahs, vocab=vocab, blank=blank)
            else:
                words, recited = run_aligner()
        except RuntimeError as err:
            raise SurahRefused(f"the aligner cannot fit the file: {err}") from err
        return write_surah(
            surah, args, audio=audio, entry=entry, duration_ms=duration_ms, pauses=pauses,
            words=words, recited=recited, spans=ayah_spans(words, duration_ms), doc_source=FALLBACK_SOURCE,
            published={"none": "aligner-only source"},
            stats={"squeezed": 0, "dropped": None, "end_mismatch": None, "ayah1_published": None,
                   "fallback": None}, anchors=anchors)

    raw_path = args.raw_dir / f"raw-{surah}.json"
    raw = json.loads(raw_path.read_text(encoding="utf-8"))
    verse_count = sum(1 for s, _ in ayahs if s == surah)
    refusal = None
    try:
        norm = normalise(raw, surah=surah, verse_count=verse_count, duration_ms=duration_ms)
        refusal = published_refusal(norm, duration_ms)
    except PublishedError as err:
        refusal = f"published timings refused: {err}"
    if refusal and not args.fallback_aligner:
        raise SurahRefused(refusal)

    if not refusal:
        words, recited = align_in_spans(surah, norm, ayahs=ayahs, em=em, mpf=mpf, vocab=vocab, blank=blank)
        squeezed = force_published_starts(words, norm)
        words.sort(key=lambda w: (w["ayah"], w["position"]))
        if args.fallback_aligner and too_many_low(words):
            # Published spans that leave many ayahs at low confidence may have drifted from the file
            # (moshaf 62 surah 2: from ayah 179 on). Keep the aligner only when it does strictly better.
            try:
                alt, alt_recited = run_aligner()
            except RuntimeError as err:
                # The comparison is optional: when the aligner cannot fit the file (moshaf 12
                # surah 26: CTC targets longer than the frames), keep the published words.
                print(f"{surah:03d}: aligner comparison failed, keeping published spans ({err})",
                      file=sys.stderr)
                alt = None
            low_pub = low_count(words)
            low_alt = low_count(alt) if alt is not None else low_pub
            if low_alt < low_pub:
                refusal = (f"published spans leave {low_pub} ayahs below {LOW_CONFIDENCE}; "
                           f"the aligner leaves {low_alt}")
                words, recited = alt, alt_recited
    if refusal:
        if not words_from_aligner(refusal):
            words, recited = run_aligner()
        return write_surah(
            surah, args, audio=audio, entry=entry, duration_ms=duration_ms, pauses=pauses,
            words=words, recited=recited, spans=ayah_spans(words, duration_ms), doc_source=FALLBACK_SOURCE,
            published={"refused": refusal},
            stats={"squeezed": 0, "dropped": None, "end_mismatch": None, "ayah1_published": None,
                   "fallback": refusal})

    spans = {a: (norm.starts[a], norm.ends[a]) for a in sorted(norm.starts)}
    return write_surah(
        surah, args, audio=audio, entry=entry, duration_ms=duration_ms, pauses=pauses,
        words=words, recited=recited, spans=spans, doc_source=SOURCE,
        published={"ayah1_published_start_ms": norm.ayah1_published_start_ms,
                   "published_last_end_ms": norm.published_last_end_ms,
                   "end_mismatch": norm.end_mismatch, "dropped_ayah0": norm.dropped_ayah0,
                   "words_squeezed": squeezed},
        stats={"squeezed": squeezed, "dropped": norm.dropped_ayah0, "end_mismatch": norm.end_mismatch,
               "ayah1_published": norm.ayah1_published_start_ms, "fallback": None})


def low_count(words: list[dict]) -> int:
    """Ayahs whose mean word confidence is below LOW_CONFIDENCE (basmala excluded)."""
    return sum(1 for c in ayah_confidence(words).values() if c < LOW_CONFIDENCE)


def too_many_low(words: list[dict]) -> bool:
    """Enough low-confidence ayahs to try the aligner: at least 5 and at least 5% of the ayahs."""
    conf = ayah_confidence(words)
    low = sum(1 for c in conf.values() if c < LOW_CONFIDENCE)
    return low >= MIN_LOW_FOR_RETRY and low >= RETRY_SHARE * len(conf)


def words_from_aligner(refusal: str) -> bool:
    """True when the refusal came from comparing with the aligner (its words are already in hand)."""
    return refusal.startswith("published spans leave ")


def published_refusal(norm: Normalised, duration_ms: int) -> str | None:
    """Why normalised published timings can't be used for this file, or None when they can."""
    if norm.missing:
        return f"published timings miss ayah(s) {norm.missing}"
    last = norm.published_last_end_ms
    if last is not None and duration_ms - last > MAX_UNPUBLISHED_TAIL_MS:
        return f"published timings end at {last} ms, {duration_ms - last} ms before the audio ends"
    return None


def ayah_spans(words: list[dict], duration_ms: int) -> dict[int, tuple[int, int]]:
    """Ayah (start, end) from aligned words: each ayah ends where the next begins; the last at the file end."""
    firsts: dict[int, int] = {}
    for w in words:
        if not w.get("basmala"):
            firsts[w["ayah"]] = min(firsts.get(w["ayah"], w["start_ms"]), w["start_ms"])
    order = sorted(firsts)
    return {a: (firsts[a], firsts[order[i + 1]] if i + 1 < len(order) else duration_ms)
            for i, a in enumerate(order)}


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("--source-kind", choices=SOURCE_KINDS, default="mp3quran",
                   help="mp3quran (moshaf ids), way2quran (reciter ids) or itqan (recitation ids); the last two "
                        "need --aligner-only")
    p.add_argument("--moshaf", "--reciter", dest="moshaf", type=int, default=None,
                   help="moshaf id (mp3quran, default 86), Way2Quran reciter id or Itqan recitation id")
    p.add_argument("--surah", type=int, action="append", required=True, dest="surahs")
    p.add_argument("--manifest", type=Path, default=None,
                   help="ingest manifest with the audio hashes (default: the ingest output for the source)")
    p.add_argument("--audio-dir", type=Path, default=None)
    p.add_argument("--raw-dir", type=Path, default=None,
                   help="published rows (not read with --aligner-only)")
    p.add_argument("--out-dir", type=Path, default=None)
    p.add_argument("--emissions-dir", type=Path, default=TOOL_DIR / "out" / "emissions")
    p.add_argument("--pauses-dir", type=Path, default=None)
    p.add_argument("--tanzil", type=Path, default=None)
    p.add_argument("--riwayah-key", choices=riwayah_text.RIWAYAT, default=None,
                   help="read the riwayah's own text (Shu'bah, Warsh, Qalun) instead of --tanzil; itqan only")
    p.add_argument("--fallback-aligner", action="store_true",
                   help="align a surah whose published timings are refused with the whole-surah aligner")
    p.add_argument("--aligner-only", action="store_true",
                   help="no published file: align every surah with the whole-surah aligner (source aligner)")
    p.add_argument("--quality", action="store_true",
                   help="Way2Quran quality mode (needs --aligner-only and --completeness-dir, ADR 0077)")
    p.add_argument("--completeness-dir", type=Path, default=None,
                   help="with --quality: NNN.json completeness records (from w2q_completeness.py)")
    p.add_argument("--refused-dir", type=Path, default=None,
                   help="with --quality: where refused/NNN.json go (default beside the aligned folder)")
    p.add_argument("--asr-dir", type=Path, default=None,
                   help="with --quality: the ASR cache asr/NNN.json shared with completeness (default beside "
                        "the aligned folder)")
    args = p.parse_args(argv)
    if args.quality:
        if args.source_kind not in ("way2quran", "itqan") or not args.aligner_only:
            p.error("--quality needs --source-kind way2quran or itqan, with --aligner-only")
        if args.completeness_dir is None:
            p.error("--quality needs --completeness-dir")
    elif args.completeness_dir is not None or args.refused_dir is not None or args.asr_dir is not None:
        p.error("--completeness-dir, --refused-dir and --asr-dir need --quality")
    if args.aligner_only and args.fallback_aligner:
        p.error("--fallback-aligner has no meaning with --aligner-only")
    if args.source_kind == "way2quran" and not args.aligner_only:
        p.error("--source-kind way2quran needs --aligner-only (Way2Quran publishes no timings)")
    if args.source_kind == "itqan" and not args.aligner_only:
        p.error("--source-kind itqan needs --aligner-only (the workflow aligns every surah itself, ADR 0124)")
    if args.moshaf is None:
        if args.source_kind == "way2quran":
            p.error("--moshaf (the Way2Quran reciter id) is required with --source-kind way2quran")
        if args.source_kind == "itqan":
            p.error("--moshaf (the recitation id) is required with --source-kind itqan")
        args.moshaf = 86
    dirs = default_dirs(args.source_kind, args.moshaf, aligner_only=args.aligner_only)
    args.manifest = args.manifest or default_manifest(args.source_kind)
    args.audio_dir = args.audio_dir or dirs["audio"]
    args.raw_dir = args.raw_dir or dirs["raw"]
    args.out_dir = args.out_dir or dirs["out"]
    args.pauses_dir = args.pauses_dir or dirs["pauses"]
    args.refused_dir = args.refused_dir or dirs["refused"]
    args.asr_dir = args.asr_dir or dirs["asr"]

    if args.riwayah_key is not None:
        if args.tanzil is not None:
            p.error("--riwayah-key replaces --tanzil")
        if args.source_kind != "itqan":
            p.error("--riwayah-key is for --source-kind itqan")
        ayahs = riwayah_text.load(args.riwayah_key).ayahs
    else:
        ayahs = load_tanzil(args.tanzil or DEFAULT_TANZIL)
    manifest = json.loads(args.manifest.read_text(encoding="utf-8"))
    vocab, blank = load_vocab()
    failures = 0
    for surah in sorted(set(args.surahs)):
        try:
            r = run_surah(surah, args, manifest, ayahs, vocab, blank)
        except QualityInputError as err:
            failures += 1
            print(f"{surah:03d}: ERROR: {err}", file=sys.stderr)
            continue
        except SurahRefused as err:
            if getattr(args, "quality", False):
                # P12: a refusal is a verdict (G1), not a crash. The chunk goes on and the report records it.
                write_refusal(surah, args, str(err), getattr(err, "stage", "aligner"))
                print(f"{surah:03d}: REFUSED (recorded): {err}", file=sys.stderr)
                continue
            failures += 1
            print(f"{surah:03d}: REFUSED: {err}", file=sys.stderr)
            continue
        if r["fallback"]:
            print(f"{surah:03d}: FALLBACK to the aligner ({r['fallback']})", file=sys.stderr)
        share = 100 * r["within_1s"] / r["starts_checked"] if r["starts_checked"] else float("nan")
        print(f"{surah:03d}: ayahs {r['ayahs']}, words {r['words']}, basmala recited {r['recited']}, "
              f"ayah starts within 1 s of a pause {r['within_1s']}/{r['starts_checked']} ({share:.1f}%), "
              f"pauses {r['pauses']}, low-confidence ayahs {r['low_conf_ayahs']}, "
              f"words squeezed {r['words_squeezed']}, dropped ayah-0 rows {r['dropped_ayah0']}, "
              f"end mismatches {r['end_mismatch']}, ayah 1 published {r['ayah1_published_start_ms']} ms, "
              f"first spoken word {r['ayah1_first_word_ms']} ms, duration {r['duration_ms']} ms")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())

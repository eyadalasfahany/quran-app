"""Confirm Itqan's mislabelled word slots with the aligner (ADR 0124 decision 13).

    uv run python scripts/itqan_confirm.py --recitation-id 11 --raw DIR [--tail 1] [--resume FILE.jsonl]

For each ayah that `itqan_published` leaves without words although Itqan gives exactly one slot per word, aligns the
ayah's words inside Itqan's own ayah span (the forced aligner and settings of `pilot_published`) and lists the ayah
in `checks/itqan-ID.json` when `itqan_confirm.agrees`. The aligner only confirms: the times that ship are Itqan's.
`--tail` keeps a surah in the file whose last end only overruns the audio; check it with the quality chain first.
Needs the audio in the ingest output, the raw documents of `mp3quran-ingest itqan-timings --words`, and torch.
"""

import argparse
import functools
import json
import sys
from pathlib import Path

TOOL_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(TOOL_DIR))

from recitation_align import align, export, itqan_confirm, itqan_published, muqattaat  # noqa: E402
from recitation_align.audio import load_wav16k  # noqa: E402
from recitation_align.models import SAMPLE_RATE  # noqa: E402
from recitation_align.published import normalise  # noqa: E402
from recitation_align.text import load_tanzil  # noqa: E402

BASMALA_WINDOW_MS = 60_000  # decide_basmala reads the first minute
SETTINGS = dict(max_tokens=align.MAX_TOKENS, lookahead_tokens=align.LOOKAHEAD_TOKENS, slack=align.SLACK,
                star_penalty=align.STAR_PENALTY)


def align_ayah(wav, surah, ayah, start, end, ayahs, vocab, blank):
    """The ayah's QF segments, aligned inside [start, end) ms, or None when a word has no place."""
    n_basmala = align.basmala_word_count(surah, ayahs) if ayah == 1 else 0
    per_ms = SAMPLE_RATE // 1000
    clip = wav[start * per_ms:(max(end, BASMALA_WINDOW_MS) if n_basmala else end) * per_ms]
    em = align.compute_emissions(clip, overlap=True)
    ms_per_frame = len(clip) / per_ms / em.shape[0]
    recited = None
    if n_basmala:
        words = align._words(surah, ayahs)
        align._expand_muqattaat(surah, ayahs, words, muqattaat.for_ayahs(ayahs))
        recited = align.decide_basmala(em, words, vocab, n_basmala, blank, align.STAR_PENALTY)["recited"]
    entries, tokens, word_of_token, ayah_of_word = align.surah_tokens(surah, ayahs, ayah, ayah, recited, vocab)
    found = align.align_emissions(em[:round((end - start) / ms_per_frame)], tokens, word_of_token, ayah_of_word, blank,
                                  leading_star=ayah == 1, **SETTINGS)
    if set(found) != set(range(len(entries))):
        return None
    return export.map_segments([
        {"position": position, "word": word, "start_ms": start + round(found[i]["start"] * ms_per_frame),
         "end_ms": min(end, start + round((found[i]["end"] + 1) * ms_per_frame))}
        for i, (_, position, word, _) in enumerate(entries) if not (recited and position <= n_basmala)])


def candidates(doc, surah, counts, word_counts, duration_ms):
    """(ayah, start, end, slots) of the ayahs with one slot per word whose labels the converter cannot use."""
    norm = normalise(itqan_published._rows(doc["ayahs_timings"], surah), surah=surah, verse_count=counts[surah],
                     duration_ms=duration_ms)
    slots = {}
    for row in doc["words_timings"]:
        slots.setdefault(int(row["ayah_key"].split(":")[1]), []).append(row)
    for ayah, words in sorted(slots.items()):
        count = word_counts[(surah, ayah)]
        start, end = norm.starts[ayah], norm.ends[ayah]
        if len(words) == count and itqan_published._ayah_segments(words, start, end, count) is None:
            yield ayah, start, end, words


def main(argv=None) -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--recitation-id", type=int, required=True)
    p.add_argument("--raw", type=Path, required=True, help="folder of NNN.json documents with words")
    p.add_argument("--audio-dir", type=Path, default=None)
    p.add_argument("--tail", type=int, action="append", default=[])
    p.add_argument("--resume", type=Path, default=None, help="JSON lines of aligned ayahs, read first and appended to")
    p.add_argument("--out", type=Path, default=None)
    args = p.parse_args(argv)
    ident = args.recitation_id
    audio_dir = args.audio_dir or TOOL_DIR / f"../mp3quran-ingest/out/audio/itqan-{ident}"
    out = args.out or TOOL_DIR / "checks" / f"itqan-{ident}.json"

    ayahs = load_tanzil(export.DEFAULT_TANZIL)
    _, counts = export.tanzil_index(export.DEFAULT_TANZIL)
    word_counts = itqan_published._word_counts(ayahs)
    manifest = json.loads(export.DEFAULT_MANIFESTS["itqan"].read_text(encoding="utf-8"))
    done = {}
    if args.resume and args.resume.is_file():
        for line in args.resume.read_text(encoding="utf-8").splitlines():
            row = json.loads(line)
            done[row["k"]] = row["seg"]
    align._load = functools.cache(align._load)  # one model load for all the ayahs
    vocab = blank = None

    confirmed, rejected = [], []
    for path in sorted(args.raw.glob("[0-9][0-9][0-9].json")):
        surah = int(path.stem)
        doc = json.loads(path.read_text(encoding="utf-8"))
        entry = itqan_published._manifest_entry(manifest, str(ident), surah)
        if doc["sha256"] != entry["sha256"]:
            raise SystemExit(f"{path.name}: audio sha256 differs from the manifest")
        try:
            todo = list(candidates(doc, surah, counts, word_counts, entry["duration_ms"]))
        except ValueError as err:  # PublishedError: the converter refuses this surah too
            print(f"{path.stem}: {err}", file=sys.stderr)
            continue
        wav = None
        for ayah, start, end, slots in todo:
            key = f"{surah}:{ayah}"
            if key not in done:
                if vocab is None:
                    vocab, blank = align.load_vocab()
                if wav is None:
                    wav = load_wav16k(audio_dir / f"{path.stem}.mp3")
                done[key] = align_ayah(wav, surah, ayah, start, end, ayahs, vocab, blank)
                if args.resume:
                    with args.resume.open("a", encoding="utf-8") as f:
                        f.write(json.dumps({"k": key, "seg": done[key]}) + "\n")
            (confirmed if itqan_confirm.agrees(slots, done[key]) else rejected).append(key)
    itqan_confirm.write(out, ident, confirmed, args.tail)
    print(f"confirmed {len(confirmed)}, not confirmed {len(rejected)}: {rejected}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

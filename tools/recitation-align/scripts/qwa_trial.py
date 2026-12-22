"""quran-word-align trial (developer, 21 Dec 2026): its output as one of our aligned documents, so our own gate and
QF comparisons score it exactly as they score our aligner. An evaluation only, never a tool dependency.

quran-word-align (MIT, voltarostudio, 0.4.0) writes {ayah: [[word, start_ms, end_ms, confidence], ...]} per surah,
the words in the order heard (a reciter who goes back is followed, so a word may come again) and numbered from 1 in
each ayah as the King Fahd Complex's mushaf numbers them.

    qwa_trial.py --qwa QWA/NNN.json --template OURS/NNN.json --out OUT/NNN.json
    qwa_trial.py --qwa QWA/NNN.json --manifest M.json --surah N --out OUT/NNN.json   (our aligner refused the surah)

The template is our aligned document of the same audio: its audio record, basmala words and ASR anchors are kept (the
anchors come from Whisper, not from either aligner, so G5 tests the trial's word starts against them). Its words and
ayah spans are replaced. An ayah whose word count differs from our text's is listed in `trial.numbering_mismatch`.
"""

import argparse
import json
import sys
from pathlib import Path


def to_aligned(qwa: dict, template: dict) -> dict:
    surah = template["surah"]
    text = {(w["ayah"], w["position"]): w["word"] for w in template["words"] if not w.get("basmala")}
    counts: dict[int, int] = {}
    for a, _ in text:
        counts[a] = counts.get(a, 0) + 1
    words, seen, mismatch = [], {}, []
    for key, heard in qwa.items():
        a = int(key)
        if a < 1 or not heard:
            continue
        if counts and max(w[0] for w in heard) != counts.get(a):
            mismatch.append(a)
        for pos, start, end, conf in heard:
            seen[(a, pos)] = seen.get((a, pos), 0) + 1
            words.append({"surah": surah, "ayah": a, "position": pos, "word": text.get((a, pos), ""),
                          "start_ms": int(start), "end_ms": max(int(end), int(start) + 1),
                          "confidence": round(conf, 3), "occurrence": seen[(a, pos)]})
    repeated = {k for k, v in seen.items() if v > 1}
    for w in words:  # only a repeated word carries `occurrence` (from 1), as repeats.py writes it
        if (w["ayah"], w["position"]) not in repeated:
            del w["occurrence"]
    basmala = [w for w in template["words"] if w.get("basmala")]
    words = basmala + sorted(words, key=lambda w: (w["ayah"], w["start_ms"]))
    starts: dict[int, int] = {}
    for w in words:
        if not w.get("basmala"):
            starts.setdefault(w["ayah"], w["start_ms"])
    order = sorted(starts)
    duration = template["audio"]["duration_ms"]
    ayahs = [{"ayah": a, "start_ms": starts[a], "end_ms": starts[order[i + 1]] if i + 1 < len(order) else duration,
              "source": template.get("source", "aligner")} for i, a in enumerate(order)]
    doc = {**template, "ayahs": ayahs, "words": words,
           "trial": {"aligner": "quran-word-align 0.4.0", "numbering_mismatch": sorted(mismatch),
                     "repeated_words": len(repeated), "ayahs_heard": len(order)}}
    return doc


def blank_template(manifest: dict, surah: int, file_name: str) -> dict:
    """Our aligner refused the surah: a template from the manifest alone (no basmala words, no anchors)."""
    f = next(f for f in manifest["moshafs"][0]["files"] if f["surah"] == surah)
    return {"surah": surah, "tool_version": "trial", "audio": {"file": file_name, "bytes": f["bytes"],
            "sha256": f["sha256"], "duration_ms": f["duration_ms"]}, "source": "aligner", "basmala_recited": None,
            "published": None, "ayahs": [], "words": []}


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--qwa", type=Path, required=True)
    ap.add_argument("--template", type=Path, default=None)
    ap.add_argument("--manifest", type=Path, default=None)
    ap.add_argument("--surah", type=int, default=None)
    ap.add_argument("--out", type=Path, required=True)
    args = ap.parse_args(argv)
    if args.template and args.template.is_file():
        template = json.loads(args.template.read_text(encoding="utf-8"))
    else:
        template = blank_template(json.loads(args.manifest.read_text(encoding="utf-8")), args.surah,
                                  f"{args.surah:03d}.mp3")
    doc = to_aligned(json.loads(args.qwa.read_text(encoding="utf-8")), template)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(json.dumps(doc["trial"]))
    return 0


if __name__ == "__main__":
    sys.exit(main())

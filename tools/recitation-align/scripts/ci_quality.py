"""Quality table for the PR body: per surah counts and lowest ayah confidence (no text).

    python3 scripts/ci_quality.py --moshaf 86 --aligned DIR --out PATH
    python3 scripts/ci_quality.py --source way2quran --moshaf 1 --aligned DIR --out PATH
    python3 scripts/ci_quality.py --source itqan --moshaf 11 --aligned DIR --gate DIR --out PATH
"""

import argparse
import json
import sys
from pathlib import Path

TOOL = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(TOOL))

from recitation_align import ci  # noqa: E402

REPO = TOOL.parents[1]


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("--source", choices=ci.SOURCES, default=ci.MANIFEST_SOURCE)
    p.add_argument("--moshaf", type=int, required=True)
    p.add_argument("--aligned", type=Path, required=True)
    p.add_argument("--manifest", type=Path, default=None,
                   help="committed manifest of the source (default: its path in the repository)")
    p.add_argument("--gate", type=Path, default=None,
                   help="itqan: folder of gate records NNN.json (required for itqan, refused otherwise)")
    p.add_argument("--out", type=Path, required=True)
    args = p.parse_args(argv)
    if (args.gate is not None) != (args.source == ci.ITQAN_SOURCE):
        p.error("--gate is for --source itqan, and required there")
    manifest_path = args.manifest or REPO / ci.MANIFEST_PATHS[args.source]
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    record = next(r for r in manifest["moshafs"] if int(r["moshaf_id"]) == args.moshaf)
    surahs = [int(s) for s in record["surah_list"]]
    try:
        if args.source == ci.ITQAN_SOURCE:
            text = ci.itqan_quality_summary(args.aligned, args.gate, surahs)
        else:
            text = ci.quality_summary(args.aligned, surahs)
    except (OSError, ValueError, KeyError) as err:
        print(f"::error::quality summary failed: {err}", file=sys.stderr)
        return 1
    ci.write_text_atomic(args.out, text)
    print(f"quality summary written for {len(surahs)} surah(s)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

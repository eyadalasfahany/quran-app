"""Check that the Itqan audio downloaded now matches the committed Itqan manifest (ADR 0124, decision 5).

    python3 scripts/ci_itqan_check_manifest.py --recitation 11 --dry DRY.json --committed apps/api/resources/itqan/manifest.json

Exit 1 with `::error::` when a surah present in both has another sha256 or byte count. A missing committed file
passes (nothing was copied yet). A surah absent from the committed record is new and passes.
"""

import argparse
import json
import sys
from pathlib import Path

TOOL = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(TOOL))

from recitation_align import ci  # noqa: E402


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("--recitation", type=int, required=True)
    p.add_argument("--dry", type=Path, required=True, help="the dry-ingest manifest of this chunk")
    p.add_argument("--committed", type=Path, required=True, help="the committed Itqan manifest")
    args = p.parse_args(argv)
    try:
        dry = json.loads(args.dry.read_text(encoding="utf-8"))
        committed = ci.load_json_or_none(args.committed)
        ci.itqan_check_manifest(committed, dry, args.recitation)
    except ci.CiError as err:
        print(f"::error::{err}", file=sys.stderr)
        return 1
    print("Itqan audio matches the committed manifest")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

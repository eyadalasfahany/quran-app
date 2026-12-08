"""Step 7 (docs/plans/fiqh-quote-links.md §4.6, §6): resolves links for every library passage and writes the links store,
its manifest and its report. Nothing is sent to any API, and no model runs.

Usage:
  .venv/bin/python build_links.py                  the whole library → links/ (git-ignored store)
  .venv/bin/python build_links.py --limit 2000 --out-dir DIR    a slice, for a check
Prints the thresholds used (links/thresholds.json, or the defaults), the counts, the time and the peak memory.
"""

import argparse
import json
import resource
import sys
import time
from pathlib import Path

from core.config import LIBRARY_PASSAGES_FILE, ROOT
from core.file_sha256 import FileSha256
from core.hadith_config import HadithConfig
from core.hadith_corpus import FAWAZ_DIR, OPENITI_DIR, HadithCorpus
from core.hadith_order import HadithOrder
from core.link_store_build import LinkStoreBuild
from core.link_threshold_file import LinkThresholdFile
from core.passage_lines import PassageLines
from core.quran_corpus import TANZIL, QuranCorpus


def corpora_manifest() -> tuple[dict, str]:
    """The sha256 of the Quran file and of every hadith file the build read, and whether the ten fawazahmed0 files match
    the pins in apps/api/config/hadith.php."""
    hadith = {path.stem.removeprefix("ara-"): FileSha256.of(path) for path in sorted(FAWAZ_DIR.glob("ara-*.json"))}
    hadith.update({path.stem: FileSha256.of(path) for path in sorted(OPENITI_DIR.glob("*.json"))})
    pins = HadithConfig().fawazahmed0_pins()
    matched = sum(1 for stem in pins if hadith.get(stem) == pins[stem])
    corpora = {"quran": {"file": TANZIL.name, "sha256": FileSha256.of(TANZIL)}, "hadith": hadith}
    return corpora, f"{matched} of {len(pins)} fawazahmed0 files match their pins in hadith.php"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--limit", type=int, default=None, help="only the first N passages of the library file")
    parser.add_argument("--out-dir", type=Path, default=ROOT / "links")
    parser.add_argument("--passages", type=Path, default=LIBRARY_PASSAGES_FILE)
    args = parser.parse_args()
    started = time.monotonic()
    thresholds = LinkThresholdFile(ROOT / "links" / "thresholds.json").load()
    print(f"thresholds: {thresholds['source']}: n_quran={thresholds['n_quran']}, n_hadith={thresholds['n_hadith']}, "
          f"max_hadith_spread={thresholds['max_hadith_spread']}, hadith_links={thresholds['hadith_links']}", flush=True)  # fmt: skip
    corpora, pins = corpora_manifest()
    print(f"corpora: {pins}", flush=True)
    passages_sha = FileSha256.of(args.passages) if args.limit is None else None
    build = LinkStoreBuild(
        args.out_dir,
        thresholds,
        list(QuranCorpus()),
        list(HadithCorpus()),
        PassageLines(args.passages, args.limit),
        order=HadithOrder(),
        corpora=corpora,
        passages_sha256=passages_sha,
        limit=args.limit,
    )
    manifest = build.run()
    report = json.loads((args.out_dir / "build_report.json").read_text(encoding="utf-8"))
    print(f"passages: {report['passages']}, with links: {report['passages_with_links']}", flush=True)
    print(f"links: {report['links']}", flush=True)
    print(f"by madhhab: {report['by_madhhab']}", flush=True)
    print(f"by collection: {report['by_collection']}", flush=True)
    print(f"books with links: {len(report['by_book'])}", flush=True)
    print(f"ambiguous runs dropped: {report['ambiguous_runs_dropped']}, "
          f"split run pairs (approx.): {report['split_run_pairs_approx']}", flush=True)  # fmt: skip
    print(f"store: {manifest['store_bytes']} bytes, sha256 {manifest['store_sha256']}", flush=True)
    peak_mb = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024  # Linux: kilobytes
    print(f"time: {manifest['build_seconds']} s in the build, {time.monotonic() - started:.1f} s in all; "
          f"peak RSS {peak_mb:.0f} MB", flush=True)  # fmt: skip
    return 0


if __name__ == "__main__":
    sys.exit(main())

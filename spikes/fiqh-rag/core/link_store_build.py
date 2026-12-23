"""One link build (plan §4.3, step 7): every passage is resolved with the matchers, the links go into the store, and the
manifest and the report are written beside it. Inputs are passed in, so the same code builds the real library and a
test's placeholder fixtures. The manifest carries the store's sha256, which the boot check verifies (core/link_store_fetch.py)."""

import datetime
import json
import time
from collections.abc import Iterable
from pathlib import Path

from core.corpus_entry import CorpusEntry
from core.file_sha256 import FileSha256
from core.hadith_order import HadithOrder
from core.link_build import LinkBuild
from core.link_report import LinkReport
from core.link_store_writer import LinkStoreWriter
from core.passage import Passage

STORE_NAME = "passage_links.sqlite"
MANIFEST_NAME = "manifest.json"
REPORT_NAME = "build_report.json"
FORMAT = 1


class LinkStoreBuild:
    def __init__(
        self,
        out_dir: Path,
        thresholds: dict,
        quran: Iterable[CorpusEntry],
        hadith: Iterable[CorpusEntry],
        passages: Iterable[Passage],
        *,
        order: HadithOrder | None = None,
        corpora: dict | None = None,
        passages_sha256: str | None = None,
        limit: int | None = None,
    ) -> None:
        self.out_dir = out_dir
        self.thresholds = thresholds
        self.quran, self.hadith, self.passages = quran, hadith, passages
        self.order = order or HadithOrder()
        self.corpora = corpora or {}
        self.passages_sha256 = passages_sha256
        self.limit = limit

    def run(self) -> dict:
        """Writes store, manifest and report; returns the manifest."""
        started = time.monotonic()
        build = LinkBuild(self.quran, self.hadith, self.thresholds, self.order)
        store_path = self.out_dir / STORE_NAME
        writer = LinkStoreWriter(store_path)
        report = LinkReport()
        for passage in self.passages:
            found = build.resolve(passage.text)
            report.add(passage, found.links, found.ambiguous_runs)
            writer.add(passage, found.links)
        writer.close()
        seconds = time.monotonic() - started
        manifest = self._manifest(report, store_path, seconds)
        self._write_json(self.out_dir / MANIFEST_NAME, manifest)
        detail = {**report.as_dict(), "store_bytes": store_path.stat().st_size, "build_seconds": round(seconds, 1)}
        self._write_json(self.out_dir / REPORT_NAME, detail)
        return manifest

    def _manifest(self, report: LinkReport, store_path: Path, seconds: float) -> dict:
        counts = report.as_dict()
        return {
            "format": FORMAT,
            "built": datetime.date.today().isoformat(),
            "passages": counts["passages"],
            "passages_with_links": counts["passages_with_links"],
            "links": counts["links"],
            "corpora": self.corpora,
            "passages_sha256": self.passages_sha256,
            "thresholds": {
                key: self.thresholds[key] for key in ("n_quran", "n_hadith", "max_hadith_spread", "hadith_links")
            },
            "thresholds_measured_from": self.thresholds["source"],
            "limit": self.limit,
            "store_sha256": FileSha256.of(store_path),
            "store_bytes": store_path.stat().st_size,
            "build_seconds": round(seconds, 1),
        }

    @staticmethod
    def _write_json(path: Path, data: dict) -> None:
        path.write_text(json.dumps(data, ensure_ascii=False, indent=2, sort_keys=True) + "\n", encoding="utf-8")

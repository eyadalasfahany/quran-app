"""Download once into data/raw/; later runs reuse the file."""

import urllib.request
from pathlib import Path

from core.config import ROOT

RAW = ROOT / "data" / "raw"


def download(url: str, name: str) -> Path:
    dest = RAW / name
    if not dest.exists():
        dest.parent.mkdir(parents=True, exist_ok=True)
        request = urllib.request.Request(
            url, headers={"User-Agent": "fiqh-rag-spike/0.1"}
        )  # some hosts refuse Python's default
        with urllib.request.urlopen(request, timeout=60) as r:
            dest.write_bytes(r.read())
    return dest

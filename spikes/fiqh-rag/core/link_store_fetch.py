"""At boot: fetches the links store from QUOTE_LINKS_URL to the data volume and checks its sha256 against
QUOTE_LINKS_SHA256 (plan §4.6, step 10). Any failure (URL or SHA256 unset or malformed, offline, a wrong sha256) gives
no store, is reported once, and never raises: the answer goes on without links.

A file already at the path with the right sha256 is used as it is (no download). A download is written to a temporary
name and moved into place only after its sha256 matches, so a partial or wrong file is never used."""

import re
import shutil
import urllib.request
from collections.abc import Callable, Mapping
from pathlib import Path

from core.file_sha256 import FileSha256

SHA256 = re.compile(r"[0-9a-f]{64}")
TIMEOUT = 120  # seconds for the whole connection; a store of a few MB downloads well inside it


class LinkStoreFetch:
    def __init__(self, url: str, sha256: str, path: Path, report: Callable[[str], None] = print) -> None:
        self.url, self.sha256, self.path, self.report = url, sha256, path, report

    @classmethod
    def from_env(
        cls, env: Mapping[str, str], path: Path, report: Callable[[str], None] = print
    ) -> "LinkStoreFetch | None":
        """None (and a report line) when QUOTE_LINKS_URL or QUOTE_LINKS_SHA256 is unset or the sha256 is not 64 hex."""
        url, sha256 = env.get("QUOTE_LINKS_URL", "").strip(), env.get("QUOTE_LINKS_SHA256", "").strip().lower()
        if not url or not sha256:
            report("quote links: off (QUOTE_LINKS_URL or QUOTE_LINKS_SHA256 not set)")
            return None
        if not SHA256.fullmatch(sha256):
            report("quote links: off (QUOTE_LINKS_SHA256 is not a sha256)")
            return None
        return cls(url, sha256, path, report)

    def fetch(self) -> Path | None:
        """The path of the verified store, or None."""
        if self.path.is_file() and FileSha256.of(self.path) == self.sha256:
            self.report(f"quote links: store present and verified at {self.path}")
            return self.path
        partial = self.path.with_name(self.path.name + ".part")
        try:
            self.path.parent.mkdir(parents=True, exist_ok=True)
            with urllib.request.urlopen(self.url, timeout=TIMEOUT) as response, partial.open("wb") as out:
                shutil.copyfileobj(response, out)
        except (OSError, ValueError) as error:  # URLError is an OSError; a bad URL is a ValueError
            partial.unlink(missing_ok=True)
            self.report(f"quote links: off (download failed: {type(error).__name__})")
            return None
        if FileSha256.of(partial) != self.sha256:
            partial.unlink(missing_ok=True)
            self.report("quote links: off (sha256 does not match QUOTE_LINKS_SHA256)")
            return None
        partial.replace(self.path)
        self.report(f"quote links: store downloaded and verified at {self.path}")
        return self.path

"""The sha256 of a whole file, read in chunks (the store, the corpora, the passages file)."""

import hashlib
from pathlib import Path

CHUNK = 1 << 20


class FileSha256:
    @staticmethod
    def of(path: Path) -> str:
        digest = hashlib.sha256()
        with path.open("rb") as f:
            while chunk := f.read(CHUNK):
                digest.update(chunk)
        return digest.hexdigest()

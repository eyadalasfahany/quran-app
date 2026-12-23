"""The short hash that ties a stored link row to the exact passage text it was built from (plan §4.3: `h`).

First 12 hex characters of the sha256 of the text's UTF-8 bytes. A passage whose text changes gets another hash, so its
stored links are ignored (core/passage_links.py)."""

import hashlib


class PassageHash:
    LENGTH = 12

    @staticmethod
    def of(text: str) -> str:
        return hashlib.sha256(text.encode("utf-8")).hexdigest()[: PassageHash.LENGTH]

"""Raised by ShamelaLoader for a book it will not read: hidden, a file that fails its checksum, missing, or with no pages."""


class ShamelaRefused(Exception):
    def __init__(self, reason: str, detail: str = ""):
        super().__init__(f"{reason}: {detail}" if detail else reason)
        self.reason = reason  # "hidden" | "sha mismatch" | "missing file" | "no pages"

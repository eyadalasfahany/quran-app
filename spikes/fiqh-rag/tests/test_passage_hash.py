"""PassageHash: the short hash a link row is checked against (first 12 hex of the sha256 of the UTF-8 text)."""

import hashlib

from core.file_sha256 import FileSha256
from core.passage_hash import PassageHash


def test_twelve_lowercase_hex_characters_of_the_sha256_of_the_utf8_text():
    text = "نص تجريبي"
    expected = hashlib.sha256(text.encode("utf-8")).hexdigest()[:12]
    assert PassageHash.of(text) == expected
    assert len(PassageHash.of(text)) == 12


def test_a_changed_text_gets_another_hash_and_a_non_bmp_character_is_hashed_as_utf8():
    assert PassageHash.of("كلمة") != PassageHash.of("كلمة ")
    assert PassageHash.of("𝒜 كلمة") == hashlib.sha256("𝒜 كلمة".encode()).hexdigest()[:12]


def test_file_sha256_reads_the_whole_file_in_chunks(tmp_path):
    path = tmp_path / "f.bin"
    path.write_bytes(b"x" * (3 * (1 << 20) + 5))
    assert FileSha256.of(path) == hashlib.sha256(path.read_bytes()).hexdigest()

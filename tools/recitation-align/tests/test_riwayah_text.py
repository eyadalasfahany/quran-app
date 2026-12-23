"""Riwayah text loader (plan step 12). Placeholder words only (`W1`, `B1`); no network, no Quran text.

The real-file checks need the three pinned files in the git-ignored cache; they run only with RIWAYAH_REAL_TEXT=1.
"""

import csv
import gzip
import io
import json
import os
import re
from pathlib import Path

import pytest

from recitation_align import riwayah_text
from recitation_align.riwayah_text import COMMIT, RiwayahTextError

REPO = Path(__file__).resolve().parents[3]
HEADER = ["position", "surah", "ayah", "position_in_ayah", "page", "line", "juz", "number", "number_last", "text",
          "rasm_imlai", "marks", "resegmented"]


def gz_file(rows):
    """A gzipped riwayah CSV with the real header. `rows` is a list of (surah, ayah, position_in_ayah, text)."""
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\n")
    writer.writerow(HEADER)
    for n, (surah, ayah, position, text) in enumerate(rows, start=1):
        writer.writerow([n, surah, ayah, position, 1, 1, 1, n, n, text, text, "", "0"])
    return gzip.compress(buf.getvalue().encode("utf-8"), mtime=0)


def rows_of(words):
    """Expand {(surah, ayah): [words]} and fill surahs 1..114 that the dict leaves out with one word at ayah 1."""
    full = dict(words)
    for surah in range(1, 115):
        if not any(s == surah and a >= 1 for s, a in full):
            full[(surah, 1)] = ["W1"]
    return [(s, a, p, w) for (s, a), ws in sorted(full.items()) for p, w in enumerate(ws, start=1)]


def warsh_rows():
    """Warsh style: 1:0 is the basmala (2 words), 1:1 is the first real ayah."""
    return rows_of({(1, 0): ["B1", "B2"], (1, 1): ["W1"], (2, 1): ["W1", "W2"], (2, 2): ["W3"], (9, 1): ["W1"]})


def shubah_rows():
    """Shu'bah style: 1:1 is the basmala (2 words) and 1:2 the first real ayah. No ayah 0."""
    return rows_of({(1, 1): ["B1", "B2"], (1, 2): ["W1"], (2, 1): ["W1", "W2"], (2, 2): ["W3"], (9, 1): ["W1"]})


def manifest_for(tmp_path, data_by_key, *, commit=COMMIT):
    files = {f"data/mushaf/{key}.csv.gz": [riwayah_text.blob_sha(data), len(data)]
             for key, data in data_by_key.items()}
    path = tmp_path / "manifest.json"
    path.write_text(json.dumps({"commit": commit, "files": files}), encoding="utf-8")
    return path


def opener_returning(data):
    calls = []

    def opener(request, timeout):
        calls.append(request)
        return io.BytesIO(data)
    opener.calls = calls
    return opener


def test_blob_sha_matches_git_for_a_known_input():
    # `printf 'hello\n' | git hash-object --stdin`
    assert riwayah_text.blob_sha(b"hello\n") == "ce013625030ba8dba906f756967f9e9ca394464a"


def test_fetch_returns_a_valid_cached_copy_without_downloading(tmp_path):
    data = gz_file(warsh_rows())
    manifest = manifest_for(tmp_path, {"warsh": data})
    cache = tmp_path / "cache"
    cache.mkdir()
    (cache / "warsh.csv.gz").write_bytes(data)
    opener = opener_returning(b"")
    assert riwayah_text.fetch("warsh", cache_dir=cache, manifest_path=manifest, opener=opener) == data
    assert opener.calls == []


def test_fetch_deletes_a_corrupt_cache_and_downloads_again(tmp_path):
    data = gz_file(warsh_rows())
    manifest = manifest_for(tmp_path, {"warsh": data})
    cache = tmp_path / "cache"
    cache.mkdir()
    (cache / "warsh.csv.gz").write_bytes(b"not the file")
    opener = opener_returning(data)
    assert riwayah_text.fetch("warsh", cache_dir=cache, manifest_path=manifest, opener=opener) == data
    assert len(opener.calls) == 1
    assert opener.calls[0].get_header("User-agent") == "Taybah/1.0"
    assert opener.calls[0].full_url == f"{riwayah_text.RAW_BASE}/{COMMIT}/data/mushaf/warsh.csv.gz"
    assert (cache / "warsh.csv.gz").read_bytes() == data


def test_fetch_refuses_a_download_that_fails_the_pin_and_caches_nothing(tmp_path):
    data = gz_file(warsh_rows())
    manifest = manifest_for(tmp_path, {"warsh": data})
    cache = tmp_path / "cache"
    with pytest.raises(RiwayahTextError, match="does not match its pinned size and blob SHA"):
        riwayah_text.fetch("warsh", cache_dir=cache, manifest_path=manifest, opener=opener_returning(b"x" * 9))
    assert not (cache / "warsh.csv.gz").exists()


def test_fetch_offline_without_a_verified_cache_fails(tmp_path):
    data = gz_file(warsh_rows())
    manifest = manifest_for(tmp_path, {"warsh": data})
    with pytest.raises(RiwayahTextError, match="no verified cached copy of warsh"):
        riwayah_text.fetch("warsh", offline=True, cache_dir=tmp_path / "cache", manifest_path=manifest)


@pytest.mark.parametrize("key, message", [
    ("hafs", "hafs uses the Tanzil file"),
    ("duri", "duri is held"),
    ("nonesuch", "unknown riwayah nonesuch"),
])
def test_fetch_refuses_hafs_held_and_unknown_keys(tmp_path, key, message):
    manifest = manifest_for(tmp_path, {"warsh": b"x"})
    with pytest.raises(RiwayahTextError, match=re.escape(message)):
        riwayah_text.fetch(key, cache_dir=tmp_path, manifest_path=manifest, opener=opener_returning(b""))


def test_fetch_refuses_a_manifest_at_another_commit(tmp_path):
    manifest = manifest_for(tmp_path, {"warsh": b"x"}, commit="0" * 40)
    with pytest.raises(RiwayahTextError, match="another commit"):
        riwayah_text.fetch("warsh", offline=True, cache_dir=tmp_path, manifest_path=manifest)


def test_parse_joins_words_in_position_order_even_when_rows_are_shuffled():
    rows = list(reversed(warsh_rows()))
    text = riwayah_text.parse(gz_file(rows), "warsh")
    assert text.ayahs[(1, 0)] == "B1 B2"
    assert text.ayahs[(2, 1)] == "B1 B2 W1 W2"  # the basmala prefix, then the file's own words
    assert text.words[(2, 1)] == 2


@pytest.mark.parametrize("extra, message", [
    ([(3, 1, 1, "W1"), (3, 1, 3, "W2")], "positions of 3:1 are not contiguous"),
    ([(2, 0, 1, "W1")], "ayah 0 outside surah 1"),
    ([(3, 3, 1, "W1")], "surah 3 has a gap in its ayah numbers"),
    ([(3, 1, 1, "")], "empty text at 3:1"),
])
def test_parse_refuses_a_file_that_is_not_complete_and_contiguous(extra, message):
    rows = [row for row in warsh_rows() if row[0] != 3] + extra
    with pytest.raises(RiwayahTextError, match=re.escape(message)):
        riwayah_text.parse(gz_file(rows), "warsh")


def test_parse_refuses_a_missing_surah():
    rows = [row for row in warsh_rows() if row[0] != 114]
    with pytest.raises(RiwayahTextError, match="surah 114 has no ayah 1"):
        riwayah_text.parse(gz_file(rows), "warsh")


def test_parse_keeps_every_word_byte_for_byte():
    marked = "W\u0651\u0670 W\u0870"  # shadda and superscript alef, Warsh alef: kept as they are
    rows = [row for row in warsh_rows() if row[0] != 3] + [(3, 1, 1, marked.split(" ")[0]), (3, 1, 2, "W\u0870")]
    text = riwayah_text.parse(gz_file(rows), "warsh")
    assert text.ayahs[(3, 1)] == "B1 B2 W\u0651\u0670 W\u0870"  # plus the basmala prefix


def test_warsh_style_basmala_prefixes_ayah_one_except_surahs_one_and_nine():
    text = riwayah_text.parse(gz_file(warsh_rows()), "warsh")
    assert text.basmala_key == (1, 0)
    assert text.basmala_words == 2
    assert text.prefix_words(2) == 2
    assert text.prefix_words(1) == 0
    assert text.prefix_words(9) == 0
    assert text.ayahs[(9, 1)] == "W1"
    assert text.ayahs[(1, 1)] == "W1"  # surah 1 keeps its file text
    assert text.ayahs.riwayah_key == "warsh"


def test_shubah_style_basmala_is_ayah_one_of_surah_one():
    text = riwayah_text.parse(gz_file(shubah_rows()), "shubah")
    assert text.basmala_key == (1, 1)
    assert text.prefix_words(2) == 2
    assert text.first_ayah[1] == 1
    assert text.expected_ayahs(1) == [1, 2]


def test_expected_ayahs_and_counts_for_both_styles():
    warsh = riwayah_text.parse(gz_file(warsh_rows()), "warsh")
    assert warsh.expected_ayahs(1) == [0, 1]
    assert warsh.expected_ayahs(2) == [1, 2]
    assert warsh.counts()[2] == 2
    assert warsh.counts()[1] == 1  # ayah 0 is not counted
    assert warsh.total() == sum(warsh.words.values())


def test_numbers_and_write_numbers_have_the_exact_shape_and_repeat_byte_for_byte(tmp_path):
    text = riwayah_text.parse(gz_file(warsh_rows()), "warsh")
    numbers = riwayah_text.numbers(text)
    assert numbers["first"][1] == 0 and numbers["first"][2] == 1
    assert numbers["words"][1] == [2, 1]  # the file's own word counts: 1:0 (2 words) and 1:1 (1 word)
    assert numbers["words"][2] == [2, 1]
    out = tmp_path / "numbers.json"
    riwayah_text.write_numbers(out, texts=[text])
    first = out.read_bytes()
    riwayah_text.write_numbers(out, texts=[text])
    assert out.read_bytes() == first
    doc = json.loads(first)
    assert doc["format"] == 1 and doc["commit"] == COMMIT
    assert doc["files"] == {"warsh": [text.blob, text.size]}
    assert doc["riwayat"]["warsh"]["2"] == {"first": 1, "words": [2, 1]}
    assert b"\n" not in first and b" " not in first  # minified, LF only
    assert not re.search(r"[\u0600-\u06FF]", first.decode("utf-8"))


def test_the_align_basmala_count_follows_the_riwayah_prefix():
    pytest.importorskip("torch", exc_type=ImportError)  # align imports torch; skip when it cannot load here
    from recitation_align import align
    text = riwayah_text.parse(gz_file(warsh_rows()), "warsh")
    assert align.basmala_word_count(2, text.ayahs) == 2
    assert align.basmala_word_count(1, text.ayahs) == 0
    assert align.basmala_word_count(9, text.ayahs) == 0


@pytest.mark.skipif(os.environ.get("RIWAYAH_REAL_TEXT") != "1", reason="needs the pinned files (RIWAYAH_REAL_TEXT=1)")
def test_real_files_give_the_counts_of_the_committed_numbers_file():
    committed = json.loads(riwayah_text.NUMBERS_PATH.read_text(encoding="utf-8"))
    texts = [riwayah_text.load(key) for key in riwayah_text.RIWAYAT]
    totals = {t.key: sum(t.counts().values()) for t in texts}
    assert totals == {"shubah": 6236, "warsh": 6214, "qalun": 6214}
    assert [t.total() for t in texts] == [77432, 77431, 77431]
    for t in texts:
        assert riwayah_text.numbers(t) == {
            "first": {int(s): v["first"] for s, v in committed["riwayat"][t.key].items()},
            "words": {int(s): v["words"] for s, v in committed["riwayat"][t.key].items()},
        }


# The committed numbers file (apps/api/resources/riwayah/ayah-words-7bdefde.json)

def committed():
    return json.loads(riwayah_text.NUMBERS_PATH.read_text(encoding="utf-8"))


def test_committed_numbers_file_is_pinned_to_the_quran_text_manifest():
    manifest = json.loads(riwayah_text.MANIFEST_PATH.read_text(encoding="utf-8"))
    doc = committed()
    assert doc["commit"] == manifest["commit"] == COMMIT
    php = (REPO / "apps/api/config/mushaf.php").read_text(encoding="utf-8")
    assert COMMIT in php
    for key in riwayah_text.RIWAYAT:
        assert doc["files"][key] == manifest["files"][f"data/mushaf/{key}.csv.gz"]


def test_committed_numbers_file_has_every_surah_and_the_expected_totals():
    doc = committed()
    assert set(doc["riwayat"]) == set(riwayah_text.RIWAYAT)
    for key, surahs in doc["riwayat"].items():
        assert sorted(int(s) for s in surahs) == list(range(1, 115))
        first_zero = sorted(int(s) for s, v in surahs.items() if v["first"] == 0)
        assert first_zero == ([1] if key in ("warsh", "qalun") else [])
    # numbered ayahs: the words list also holds ayah 0 of surah 1 for warsh and qalun
    totals = {key: sum(len(v["words"]) - (v["first"] == 0) for v in surahs.values())
              for key, surahs in doc["riwayat"].items()}
    assert totals == {"shubah": 6236, "warsh": 6214, "qalun": 6214}
    words = {key: sum(sum(v["words"]) for v in surahs.values()) for key, surahs in doc["riwayat"].items()}
    assert words == {"shubah": 77432, "warsh": 77431, "qalun": 77431}


def test_committed_numbers_file_has_no_arabic_letters():
    assert not re.search(r"[\u0600-\u06FF]", riwayah_text.NUMBERS_PATH.read_text(encoding="utf-8"))

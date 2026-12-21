"""Riwayah timing files, format 2 (plan step 12). Placeholder words only; no network, no torch.

The riwayah text is parsed from an invented gzipped CSV (test_riwayah_text.py), so the basmala prefix and the
ayah-0 rule are the real ones.
"""

import dataclasses
import json

import pytest

from recitation_align import export, gated_export, riwayah_export, riwayah_text
from recitation_align.export import Refused
from recitation_align.quality import PARAMS
from test_export import SHA, make_doc, write_inputs
from test_report import gate as make_gate
from test_riwayah_text import gz_file, shubah_rows, warsh_rows

KEY = "11"
KEYS = ["format", "kind", "recitation_key", "riwayah_key", "chapter_id", "audio", "source", "tool_version",
        "models", "original_first_start_ms", "ayahs"]


def W(surah, ayah, position, start, end, word="w", **extra):
    return {"surah": surah, "ayah": ayah, "position": position, "word": word, "start_ms": start, "end_ms": end,
            "confidence": 0.9, **extra}


def warsh_text():
    return riwayah_text.parse(gz_file(warsh_rows()), "warsh")


def shubah_text():
    return riwayah_text.parse(gz_file(shubah_rows()), "shubah")


def build(doc, surah, text, *, kind="itqan"):
    return riwayah_export.build_surah(doc, file_surah=surah, kind=kind, key=KEY, source="aligner",
                                      audio_url="https://example.test/a.mp3", text=text)


def warsh_surah_one_doc():
    words = [W(1, 0, 1, 0, 300), W(1, 0, 2, 300, 600), W(1, 1, 1, 700, 900)]
    return make_doc(1, words, duration_ms=1000)


def warsh_surah_two_doc():
    # 2:1 carries the basmala words (positions 1 and 2, flagged) and the file's words at 3 and 4
    words = [W(2, 1, 1, 0, 100, basmala=True), W(2, 1, 2, 100, 200, basmala=True),
             W(2, 1, 3, 200, 300), W(2, 1, 4, 300, 400), W(2, 2, 1, 450, 500)]
    return make_doc(2, words, duration_ms=1000)


def test_warsh_surah_one_has_an_ayah_zero_row_that_ends_where_ayah_one_starts():
    timing = build(warsh_surah_one_doc(), 1, warsh_text())
    assert [row["ayah"] for row in timing["ayahs"]] == [0, 1]
    assert timing["ayahs"][0] == {"ayah": 0, "start_ms": 0, "end_ms": 700,
                                  "segments": [[1, 0, 300], [2, 300, 600]]}
    assert timing["ayahs"][1] == {"ayah": 1, "start_ms": 700, "end_ms": 1000, "segments": [[1, 700, 900]]}


def test_a_surah_with_the_basmala_prefix_gets_file_positions_and_no_basmala_words():
    timing = build(warsh_surah_two_doc(), 2, warsh_text())
    ayah1 = timing["ayahs"][0]
    assert ayah1["ayah"] == 1 and ayah1["start_ms"] == 0 and ayah1["end_ms"] == 450
    assert ayah1["segments"] == [[1, 200, 300], [2, 300, 400]]  # raw positions 3 and 4 become 1 and 2
    assert timing["ayahs"][1]["segments"] == [[1, 450, 500]]


def test_a_shubah_surah_has_rows_from_one_and_no_ayah_zero():
    words = [W(1, 1, 1, 0, 200), W(1, 1, 2, 200, 400), W(1, 2, 1, 600, 800)]
    timing = build(make_doc(1, words, duration_ms=1000), 1, shubah_text())
    assert [row["ayah"] for row in timing["ayahs"]] == [1, 2]
    assert timing["ayahs"][0]["end_ms"] == 600 and timing["ayahs"][1]["end_ms"] == 1000


@pytest.mark.parametrize("words, message", [
    ([W(2, 1, 3, 200, 300), W(2, 1, 4, 300, 400)], "missing ayah 2"),
    ([W(2, 1, 3, 200, 300), W(2, 1, 4, 300, 400), W(2, 2, 1, 450, 500), W(2, 3, 1, 600, 700)],
     "ayah 3 is not in the warsh text"),
    ([W(2, 0, 1, 0, 100), W(2, 1, 3, 200, 300), W(2, 1, 4, 300, 400), W(2, 2, 1, 450, 500)],
     "ayah 0 is not in the warsh text"),
    ([W(2, 1, 3, 200, 300), W(2, 1, 4, 300, 400), W(2, 2, 2, 450, 500)], "ayah 2 has a word at position 2 outside 1..1"),
    ([W(2, 1, 3, 200, 300), W(2, 1, 4, 300, 400), W(2, 2, 1, 450, 450)],
     "ayah 2 has a segment that starts at 450 ms, not before its end 450 ms"),
])
def test_a_surah_that_does_not_match_the_riwayah_text_is_refused(words, message):
    with pytest.raises(Refused, match=message):
        build(make_doc(2, words, duration_ms=1000), 2, warsh_text())


def test_only_itqan_has_riwayah_timings():
    words = [W(2, 1, 3, 200, 300), W(2, 1, 4, 300, 400), W(2, 2, 1, 450, 500)]
    with pytest.raises(Refused, match="riwayah timings exist for itqan only"):
        build(make_doc(2, words, duration_ms=1000), 2, warsh_text(), kind="qf")


def test_a_surah_missing_from_the_text_is_refused():
    text = warsh_text()
    text = dataclasses.replace(text, first_ayah={s: v for s, v in text.first_ayah.items() if s != 3})
    with pytest.raises(Refused, match="surah is not in the warsh text"):
        build(make_doc(3, [W(3, 1, 1, 0, 100)], duration_ms=1000), 3, text)


def test_the_key_order_and_the_row_shape_are_the_committed_ones():
    timing = build(warsh_surah_two_doc(), 2, warsh_text())
    assert list(timing) == KEYS
    assert timing["format"] == 2 and timing["riwayah_key"] == "warsh" and timing["chapter_id"] == 2
    assert list(timing["audio"]) == ["url", "bytes", "sha256", "measured_duration_ms"]
    assert list(timing["ayahs"][0]) == ["ayah", "start_ms", "end_ms", "segments"]
    assert "verse_key" not in timing["ayahs"][0] and "verse_id" not in timing["ayahs"][0]


def test_encode_is_minified_utf8_and_two_runs_give_identical_bytes():
    first = export.encode(build(warsh_surah_two_doc(), 2, warsh_text()))
    second = export.encode(build(warsh_surah_two_doc(), 2, warsh_text()))
    assert first == second
    assert b'"format":2' in first and b": " not in first and b", " not in first
    assert first.decode("utf-8")


# gated export with --riwayah-key

def gated_setup(tmp_path, verdict="pass", segments_null=()):
    aligned = {2: warsh_surah_two_doc()}
    write_inputs(tmp_path / "aligned", aligned)
    gates = tmp_path / "gate"
    gates.mkdir()
    record = make_gate(2, verdict, segments_null=segments_null, reasons=(), stored=False)
    record["sha256"] = SHA
    (gates / "002.json").write_text(json.dumps(record), encoding="utf-8")
    manifest = {"moshafs": [{"moshaf_id": 11, "files": [{
        "surah": 2, "sha256": SHA, "bytes": 1234,
        "url": f"https://audio.test/audio/itqan/11/002-{SHA[:16]}.mp3"}]}]}
    (tmp_path / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
    return tmp_path


def run_gated(base, out, *extra):
    return gated_export.main([
        "--kind", "itqan", "--recitation-key", KEY, "--in", str(base / "aligned"),
        "--gate-dir", str(base / "gate"), "--out", str(out), "--manifest", str(base / "manifest.json"),
        "--riwayah-key", "warsh", *extra])


@pytest.fixture
def warsh_loaded(monkeypatch):
    monkeypatch.setattr(riwayah_text, "load", lambda key, **kwargs: warsh_text())


def test_gated_export_writes_format_two_with_nulls_and_the_word_start_shift(tmp_path, warsh_loaded, monkeypatch):
    monkeypatch.setitem(PARAMS, "WORD_START_SHIFT_MS", -80)
    base = gated_setup(tmp_path, segments_null=[2])
    assert run_gated(base, tmp_path / "out") == 0
    got = json.loads((tmp_path / "out" / "002.json").read_text(encoding="utf-8"))
    assert got["format"] == 2 and got["riwayah_key"] == "warsh"
    assert got["ayahs"][1]["segments"] is None
    # ayah 1: the first word starts at 200 and moves 80 ms earlier, not before the ayah start (0)
    assert got["ayahs"][0]["segments"] == [[1, 120, 300], [2, 220, 400]]


def test_gated_export_nulls_ayah_zero_too(tmp_path, warsh_loaded, monkeypatch):
    monkeypatch.setitem(PARAMS, "WORD_START_SHIFT_MS", 0)
    words = [W(1, 0, 1, 0, 300), W(1, 0, 2, 300, 600), W(1, 1, 1, 700, 900)]
    write_inputs(tmp_path / "aligned", {1: make_doc(1, words, duration_ms=1000)})
    gates = tmp_path / "gate"
    gates.mkdir()
    record = make_gate(1, "pass", segments_null=[0], reasons=(), stored=False)
    record["sha256"] = SHA
    (gates / "001.json").write_text(json.dumps(record), encoding="utf-8")
    manifest = {"moshafs": [{"moshaf_id": 11, "files": [{
        "surah": 1, "sha256": SHA, "bytes": 1234, "url": f"https://audio.test/x/001-{SHA[:16]}.mp3"}]}]}
    (tmp_path / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
    base = tmp_path
    assert run_gated(base, tmp_path / "out") == 0
    got = json.loads((tmp_path / "out" / "001.json").read_text(encoding="utf-8"))
    assert got["ayahs"][0] == {"ayah": 0, "start_ms": 0, "end_ms": 700, "segments": None}
    assert got["ayahs"][1]["segments"] == [[1, 700, 900]]


def test_gated_export_leaves_a_no_highlight_file_byte_identical(tmp_path, warsh_loaded):
    base = gated_setup(tmp_path, verdict="no_highlight")
    out = tmp_path / "out"
    out.mkdir()
    existing = b'{"existing":true}'
    (out / "002.json").write_bytes(existing)
    assert run_gated(base, out) == 0
    assert (out / "002.json").read_bytes() == existing


def test_riwayah_key_needs_kind_itqan(tmp_path, warsh_loaded):
    base = gated_setup(tmp_path)
    with pytest.raises(SystemExit):
        gated_export.main(["--kind", "way2quran", "--recitation-key", KEY, "--in", str(base / "aligned"),
                           "--gate-dir", str(base / "gate"), "--out", str(tmp_path / "o"),
                           "--manifest", str(base / "manifest.json"), "--riwayah-key", "warsh"])


def test_null_segments_identifies_format_two_rows_by_their_ayah_number():
    timing = build(warsh_surah_one_doc(), 1, warsh_text())
    gated_export.null_segments(timing, [0])
    assert timing["ayahs"][0]["segments"] is None and timing["ayahs"][1]["segments"] is not None


def test_format_one_rows_are_still_identified_by_verse_key():
    timing = {"ayahs": [{"verse_key": "2:1", "start_ms": 0, "end_ms": 5, "segments": [[1, 0, 5]]}]}
    gated_export.null_segments(timing, [1])
    assert timing["ayahs"][0]["segments"] is None


def test_the_committed_format_one_path_is_not_read_when_a_riwayah_is_given(tmp_path, warsh_loaded):
    # --tanzil points at nothing here: the riwayah path never reads it
    base = gated_setup(tmp_path)
    assert run_gated(base, tmp_path / "out", "--tanzil", str(tmp_path / "missing.txt")) == 0
    assert (tmp_path / "out" / "002.json").exists()

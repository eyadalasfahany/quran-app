"""Itqan published timings: the structural gate and the committed file. Placeholder text, numbers only, no network."""

import json

import pytest

from recitation_align import export, itqan_published
from recitation_align.export import Refused
from recitation_align.itqan_published import TOOL_VERSION, _fill_blanks, _word_count, _word_counts, build_surah, main
from recitation_align.text import load_tanzil, norm

SHA = "f0" * 32
HAFS = "حفص عن عاصم"
# Placeholder letters, one word each (norm() drops Latin text). The first ayah of surah 1 is the basmala letter.
TANZIL_LINES = ["1|1|ب", "1|2|ث", "2|1|ث", "2|2|ث", "2|3|ث", "3|1|ث", "3|2|ث"]
URL_PREFIX = "https://audio.test/audio/itqan/11/"


def rows(*triples, surah=2):
    """Itqan rows as the API sends them: (ayah, start_ms, end_ms)."""
    return [{"ayah_key": f"{surah}:{a}", "start_ms": s, "end_ms": e} for a, s, e in triples]


def entry(surah=2, sha=SHA, nbytes=1234, duration=9000):
    return {"surah": surah, "sha256": sha, "bytes": nbytes, "duration_ms": duration,
            "url": URL_PREFIX + f"{surah:03d}-{sha[:16]}.mp3"}


def raw(surah=2, ayahs=None, duration=9000, sha=SHA, nbytes=1234):
    ayahs = rows((1, 0, 3000), (2, 3000, 6000), (3, 6000, 9000), surah=surah) if ayahs is None else ayahs
    return {"surah": surah, "bytes": nbytes, "sha256": sha, "duration_ms": duration, "ayahs_timings": ayahs}


@pytest.fixture
def index(tmp_path):
    path = tmp_path / "tanzil.txt"
    path.write_text("\n".join(TANZIL_LINES) + "\n", encoding="utf-8")
    return export.tanzil_index(path)


def convert(doc, index, surah=2, manifest=None, **extra):
    verse_ids, counts = index
    return build_surah(doc, surah=surah, recitation_key="11", manifest_entry=manifest or entry(surah),
                       audio_url=(manifest or entry(surah))["url"], verse_ids=verse_ids, counts=counts, **extra)


def test_converts_a_valid_surah_with_contiguous_ayahs_and_the_committed_keys(index):
    doc = raw(ayahs=rows((1, 500, 3000), (2, 3000, 6100), (3, 6100, 8000)))
    obj = convert(doc, index)
    rows_out = obj["ayahs"]
    assert [r["verse_key"] for r in rows_out] == ["2:1", "2:2", "2:3"]
    assert [r["start_ms"] for r in rows_out] == [0, 3000, 6100]
    assert [r["end_ms"] for r in rows_out] == [3000, 6100, 9000]
    assert rows_out[0]["verse_id"] == 3 and rows_out[2]["verse_id"] == 5
    assert all(r["segments"] is None for r in rows_out)
    assert obj["original_first_start_ms"] == 500
    assert obj["source"] == "itqan_published" and obj["kind"] == "itqan"
    assert obj["tool_version"] == TOOL_VERSION and obj["models"] is None
    assert obj["audio"] == {"url": entry()["url"], "bytes": 1234, "sha256": SHA, "measured_duration_ms": 9000}


def test_original_first_start_is_zero_when_the_published_start_was_zero(index):
    obj = convert(raw(), index)
    assert obj["original_first_start_ms"] == 0
    assert isinstance(obj["original_first_start_ms"], int)


def test_an_ayah_key_for_another_surah_or_a_non_integer_ayah_is_refused(index):
    with pytest.raises(Refused, match="bad ayah_key"):
        convert(raw(ayahs=rows((1, 0, 3000), (2, 3000, 6000), (3, 6000, 9000), surah=3)), index)
    with pytest.raises(Refused, match="bad ayah_key"):
        convert(raw(ayahs=[{"ayah_key": "2:x", "start_ms": 0, "end_ms": 1}]), index)


def test_a_boolean_start_is_refused(index):
    bad = raw(ayahs=[{"ayah_key": "2:1", "start_ms": True, "end_ms": 3000}])
    with pytest.raises(Refused, match="start_ms must be an integer"):
        convert(bad, index)


def test_an_ayah_zero_row_is_dropped_and_not_counted(index):
    ayahs = [{"ayah_key": "2:0", "start_ms": 0, "end_ms": 100}] + rows((1, 0, 3000), (2, 3000, 6000), (3, 6000, 9000))
    obj = convert(raw(ayahs=ayahs), index)
    assert len(obj["ayahs"]) == 3


def test_a_missing_ayah_is_refused_with_its_number(index):
    with pytest.raises(Refused, match=r"missing ayahs \[3\]"):
        convert(raw(ayahs=rows((1, 0, 3000), (2, 3000, 6000))), index)


def test_an_extra_ayah_beyond_the_chapter_count_is_refused(index):
    with pytest.raises(Refused, match="ayah 4 is not in surah 2"):
        convert(raw(ayahs=rows((1, 0, 3000), (2, 3000, 6000), (3, 6000, 9000), (4, 9000, 9500))), index)


def test_a_repeated_ayah_is_refused(index):
    with pytest.raises(Refused, match="appears twice"):
        convert(raw(ayahs=rows((1, 0, 3000), (1, 100, 3000), (3, 6000, 9000))), index)


def test_non_increasing_starts_are_refused(index):
    with pytest.raises(Refused, match="not strictly increasing"):
        convert(raw(ayahs=rows((1, 0, 3000), (2, 6000, 7000), (3, 5000, 8000))), index)


def test_a_start_at_or_after_the_duration_is_refused(index):
    with pytest.raises(Refused, match="not before the duration"):
        convert(raw(ayahs=rows((1, 0, 3000), (2, 9000, 9500), (3, 9100, 9200))), index)


def test_a_last_end_more_than_2000_ms_past_the_duration_is_refused_and_exactly_2000_is_accepted(index):
    with pytest.raises(Refused, match="timings do not fit the audio"):
        convert(raw(ayahs=rows((1, 0, 3000), (2, 3000, 6000), (3, 6000, 11001))), index)
    obj = convert(raw(ayahs=rows((1, 0, 3000), (2, 3000, 6000), (3, 6000, 11000))), index)
    assert obj["ayahs"][-1]["end_ms"] == 9000


def test_a_long_tail_is_refused_and_exactly_the_limit_is_accepted(index):
    long_manifest = entry(duration=100000)
    verse_ids, counts = index
    tail_too_long = raw(ayahs=rows((1, 0, 3000), (2, 3000, 6000), (3, 6000, 80000 - 1)), duration=100000)
    with pytest.raises(Refused, match="timings do not fit the audio"):
        build_surah(tail_too_long, surah=2, recitation_key="11", manifest_entry=long_manifest,
                    audio_url=long_manifest["url"], verse_ids=verse_ids, counts=counts)
    at_limit = raw(ayahs=rows((1, 0, 3000), (2, 3000, 6000), (3, 6000, 85000)), duration=100000)
    obj = build_surah(at_limit, surah=2, recitation_key="11", manifest_entry=long_manifest,
                      audio_url=long_manifest["url"], verse_ids=verse_ids, counts=counts)
    assert obj["ayahs"][-1]["end_ms"] == 100000


def test_a_five_percent_tail_on_a_long_audio_is_refused_just_past_the_limit(index):
    long_manifest = entry(duration=400000)
    verse_ids, counts = index
    ayahs = rows((1, 0, 3000), (2, 3000, 6000), (3, 6000, 379999))
    with pytest.raises(Refused, match="timings do not fit the audio"):
        build_surah(raw(ayahs=ayahs, duration=400000), surah=2, recitation_key="11", manifest_entry=long_manifest,
                    audio_url=long_manifest["url"], verse_ids=verse_ids, counts=counts)


@pytest.mark.parametrize(("itqan_duration", "accepted"), [(9000 + 2000, True), (9000 - 2000, True), (9000 + 2001, False)])
def test_itqan_duration_must_agree_with_the_measured_one_within_the_tolerance(index, itqan_duration, accepted):
    doc = raw(duration=itqan_duration)
    if accepted:
        assert convert(doc, index)["audio"]["measured_duration_ms"] == 9000
    else:
        with pytest.raises(Refused, match="duration differs from the measured duration"):
            convert(doc, index)


@pytest.mark.parametrize(("field", "message"), [("sha", "audio sha256 differs from the manifest"),
                                                ("bytes", "audio bytes differ from the manifest")])
def test_a_sha_or_bytes_difference_from_the_manifest_is_refused(index, field, message):
    doc = raw(sha="e0" * 32) if field == "sha" else raw(nbytes=999)
    with pytest.raises(Refused, match=message):
        convert(doc, index)


@pytest.mark.parametrize("ayahs", [[], None])
def test_an_empty_or_missing_timing_list_is_refused(index, ayahs):
    doc = raw(ayahs=ayahs)
    if ayahs is None:
        del doc["ayahs_timings"]
    with pytest.raises(Refused, match="no published timings"):
        convert(doc, index)


def test_a_surah_missing_from_the_document_name_is_refused(index):
    with pytest.raises(Refused, match="does not match its name"):
        convert(dict(raw(), surah=3), index)


# main(): files, exit codes, idempotence


def write_manifest(path, riwayah=HAFS, surahs=(2,)):
    manifest = {"moshafs": [{"moshaf_id": 11, "riwayah": riwayah,
                             "files": [entry(surah) for surah in surahs]}]}
    path.write_text(json.dumps(manifest), encoding="utf-8")
    return path


def write_raw(folder, surah, doc):
    folder.mkdir(parents=True, exist_ok=True)
    (folder / f"{surah:03d}.json").write_text(json.dumps(doc, ensure_ascii=False), encoding="utf-8")


def write_tanzil(tmp_path):
    path = tmp_path / "tanzil.txt"
    path.write_text("\n".join(TANZIL_LINES) + "\n", encoding="utf-8")
    return path


def run(tmp_path, *extra, manifest=None, folder=None, out=None):
    return main(["--recitation-id", "11", "--in", str(folder or tmp_path / "in"),
                 "--out", str(out or tmp_path / "out"), "--tanzil", str(write_tanzil(tmp_path)),
                 "--manifest", str(manifest or write_manifest(tmp_path / "m.json")), *extra])


def test_main_writes_a_surah_and_exits_zero(tmp_path, capsys):
    write_raw(tmp_path / "in", 2, raw())
    assert run(tmp_path) == 0
    assert "002: wrote 3 ayahs" in capsys.readouterr().out
    assert (tmp_path / "out" / "002.json").is_file()


def test_main_writes_identical_bytes_on_rerun(tmp_path):
    write_raw(tmp_path / "in", 2, raw())
    assert run(tmp_path) == 0
    first = (tmp_path / "out" / "002.json").read_bytes()
    assert run(tmp_path) == 0
    assert (tmp_path / "out" / "002.json").read_bytes() == first


def test_main_output_is_minified_utf8_with_the_committed_key_order(tmp_path):
    write_raw(tmp_path / "in", 2, raw())
    assert run(tmp_path) == 0
    text = (tmp_path / "out" / "002.json").read_bytes().decode("utf-8")
    assert not text.endswith("\n") and "\n" not in text and ": " not in text and ", " not in text
    obj = json.loads(text)
    assert list(obj.keys()) == ["format", "kind", "recitation_key", "chapter_id", "audio", "source",
                                "tool_version", "models", "original_first_start_ms", "ayahs"]
    assert list(obj["ayahs"][0].keys()) == ["verse_key", "verse_id", "start_ms", "end_ms", "segments"]


def test_the_key_order_matches_the_aligner_builder_for_the_same_surah(tmp_path, index):
    words = [{"surah": 2, "ayah": a, "position": 1, "word": "w", "start_ms": s, "end_ms": s + 500, "confidence": 0.9}
             for a, s in ((1, 0), (2, 3000), (3, 6000))]
    aligner = {"tool_version": "0.1.0", "asr_model": None, "align_model": {"id": "m", "revision": "r"},
               "audio": {"file": "002.mp3", "bytes": 1234, "sha256": SHA, "duration_ms": 9000},
               "surah": 2, "identify": None, "words": words}
    verse_ids, counts = index
    built = export.build_surah(aligner, file_surah=2, kind="itqan", key="11", source="aligner",
                               audio_url=entry()["url"], verse_ids=verse_ids, counts=counts)
    published = convert(raw(), index)
    assert list(published.keys()) == list(built.keys())
    assert list(published["audio"].keys()) == list(built["audio"].keys())
    assert list(published["ayahs"][0].keys()) == list(built["ayahs"][0].keys())


def test_a_refused_surah_is_reported_and_leaves_an_existing_file_untouched(tmp_path, capsys):
    write_raw(tmp_path / "in", 2, raw(ayahs=rows((1, 0, 3000), (2, 3000, 6000))))
    write_raw(tmp_path / "in", 3, raw(surah=3, ayahs=rows((1, 0, 3000), (2, 3000, 6000), surah=3)))
    (tmp_path / "out").mkdir()
    (tmp_path / "out" / "002.json").write_text("keep", encoding="utf-8")
    assert run(tmp_path, "--surah", "2", "--surah", "3", manifest=write_manifest(tmp_path / "m.json", surahs=(2, 3))) == 1
    captured = capsys.readouterr()
    assert "002: missing ayahs [3]" in captured.err
    assert (tmp_path / "out" / "002.json").read_text(encoding="utf-8") == "keep"
    assert "written 1, refused 1" in captured.out


def test_a_surah_with_no_raw_document_is_refused(tmp_path, capsys):
    (tmp_path / "in").mkdir()
    assert run(tmp_path) == 1
    assert "002: no raw timing document" in capsys.readouterr().err


def test_a_non_hafs_recitation_is_refused_before_any_file_is_written(tmp_path, capsys):
    write_raw(tmp_path / "in", 2, raw())
    assert run(tmp_path, manifest=write_manifest(tmp_path / "m.json", riwayah="ورش عن نافع")) == 1
    assert "riwayah is not Hafs; wave 2 needs the riwayah table" in capsys.readouterr().err
    assert not (tmp_path / "out").exists()


def test_the_export_parser_accepts_the_itqan_kind_and_both_sources():
    assert export._parse(["--kind", "itqan", "--recitation-key", "11", "--in", "x"]).manifest == \
        export.REPO_ROOT / "apps/api/resources/itqan/manifest.json"
    assert export._parse(["--kind", "itqan", "--recitation-key", "11", "--in", "x",
                          "--source", "itqan_published"]).source == "itqan_published"
    assert export._parse(["--kind", "itqan", "--recitation-key", "11", "--in", "x", "--source", "aligner"]).source == "aligner"
    assert export.DEFAULT_OUT_ROOTS["itqan"] == export.REPO_ROOT / "apps/api/resources/recitation-timings/itqan"


def test_way2quran_still_refuses_published_timings_from_itqan(tmp_path, capsys):
    in_dir, out = tmp_path / "in", tmp_path / "out"
    doc = dict(TANZIL_DOC_FOR_WAY2QURAN, source="itqan_published")
    in_dir.mkdir()
    (in_dir / "002.json").write_text(json.dumps(doc), encoding="utf-8")
    manifest = tmp_path / "w.json"
    manifest.write_text(json.dumps({"moshafs": [{"moshaf_id": 7, "files": [{
        "surah": 2, "sha256": SHA, "bytes": 1234, "duration_ms": 9000,
        "url": f"https://audio.test/audio/way2quran/7/002-{SHA[:16]}.mp3"}]}]}), encoding="utf-8")
    code = export.main(["--kind", "way2quran", "--recitation-key", "7", "--in", str(in_dir), "--out", str(out),
                        "--tanzil", str(write_tanzil(tmp_path)), "--manifest", str(manifest)])
    assert code == 1
    assert "002: way2quran has no published timings" in capsys.readouterr().err


TANZIL_DOC_FOR_WAY2QURAN = {
    "tool_version": "0.1.0", "asr_model": None, "align_model": {"id": "m", "revision": "r"},
    "audio": {"file": "002.mp3", "bytes": 1234, "sha256": SHA, "duration_ms": 9000}, "surah": 2,
    "identify": None,
    "words": [{"surah": 2, "ayah": a, "position": 1, "word": "w", "start_ms": s, "end_ms": s + 500, "confidence": 0.9}
              for a, s in ((1, 0), (2, 3000), (3, 6000))],
}


def test_the_module_constants_are_the_importer_limits():
    assert (itqan_published.MAX_OVERRUN_MS, itqan_published.MIN_TAIL_MS, itqan_published.TAIL_SHARE) == (2000, 15000, 0.05)
    assert itqan_published.DURATION_TOLERANCE_MS == 2000


# word segments (WORDS_TOOL_VERSION): an unusable ayah gets no segments; the ayah timing stays


def word(ayah, position, start, stop, end_position="same", surah=2):
    """One Itqan word entry; end_position defaults to position (the usual single word)."""
    return {"ayah_key": f"{surah}:{ayah}", "order": 1, "position": position,
            "end_position": position if end_position == "same" else end_position,
            "text": "w", "start_ms": start, "end_ms": stop, "repetition_type": None}


def with_words(words, ayahs=None):
    doc = raw(ayahs=ayahs)
    doc["words_timings"] = words
    return doc


def test_valid_words_become_segments_and_the_words_tool_version(index):
    words = [word(1, 1, 0, 1000), word(1, 2, 1000, 2500), word(2, 1, 3000, 4000)]
    obj = convert(with_words(words), index)
    assert obj["tool_version"] == itqan_published.WORDS_TOOL_VERSION
    assert obj["ayahs"][0]["segments"] == [[1, 0, 1000], [2, 1000, 2500]]
    assert obj["ayahs"][1]["segments"] == [[1, 3000, 4000]]
    assert obj["ayahs"][2]["segments"] is None


def test_a_repeated_word_is_kept_in_recited_order(index):
    words = [word(1, 1, 0, 500), word(1, 2, 500, 900), word(1, 1, 900, 1200)]
    obj = convert(with_words(words), index)
    assert obj["ayahs"][0]["segments"] == [[1, 0, 500], [2, 500, 900], [1, 900, 1200]]


@pytest.mark.parametrize(("bad", "why"), [
    ([word(1, None, 0, 500)], "null position"),
    ([word(1, 1, 0, 500, end_position=2)], "joined words"),
    ([word(1, 1, 500, 500)], "start equals end"),
    ([word(1, 1, 0, 3500), word(1, 2, 1000, 2000)], "word outside the ayah window"),
    ([word(1, 1, 0, 300), word(1, 3, 300, 600)], "gap in the positions"),
    ([word(1, 1, 500, 900), word(1, 2, 100, 400)], "start going backwards"),
    ([word(1, 0, 0, 500)], "position below 1"),
])
def test_an_unusable_word_nulls_only_its_own_ayah(index, bad, why):
    obj = convert(with_words(bad + [word(2, 1, 3000, 4000)]), index)
    assert obj["ayahs"][0]["segments"] is None, why
    assert obj["ayahs"][1]["segments"] == [[1, 3000, 4000]], why
    assert (obj["ayahs"][0]["start_ms"], obj["ayahs"][0]["end_ms"]) == (0, 3000), why
    assert obj["tool_version"] == itqan_published.WORDS_TOOL_VERSION


def test_an_ayah_with_no_words_gets_null_segments(index):
    obj = convert(with_words([word(2, 1, 3000, 4000)]), index)
    assert [r["segments"] for r in obj["ayahs"]] == [None, [[1, 3000, 4000]], None]


def test_a_word_with_another_surahs_key_refuses_the_surah(index):
    with pytest.raises(Refused, match="bad word ayah_key"):
        convert(with_words([word(1, 1, 0, 500, surah=3)]), index)


def test_words_that_are_not_a_list_refuse_the_surah(index):
    with pytest.raises(Refused, match="words_timings must be a list"):
        convert(with_words({"1:1": []}), index)


def test_main_reports_how_many_ayahs_carry_words(tmp_path, capsys):
    write_raw(tmp_path / "in", 2, with_words([word(1, 1, 0, 1000), word(2, 1, 3000, 4000)]))
    assert run(tmp_path) == 0
    assert "002: wrote 3 ayahs, 2 with words" in capsys.readouterr().out
    assert json.loads((tmp_path / "out" / "002.json").read_text(encoding="utf-8"))["tool_version"] == \
        itqan_published.WORDS_TOOL_VERSION


# v3: blank positions filled from the Tanzil word count, confirmed ayahs, the clipped last word, confirmed tails


@pytest.mark.parametrize(("positions", "count", "expected"), [
    ([1, None, 3], 3, [1, 2, 3]),  # one blank in the middle
    ([None, 2, 3], 3, [1, 2, 3]),  # at the start
    ([1, 2, None], 3, [1, 2, 3]),  # at the end
    ([1, None, None, 4], 4, [1, 2, 3, 4]),  # two in a row
    ([1, 2, 3, 1, 2, 3, None, 5], 5, [1, 2, 3, 1, 2, 3, 4, 5]),  # a repeat elsewhere in the ayah
    ([1, None, 4], 4, None),  # the gap does not fit the run
    ([1, 2, None], 4, None),  # the run does not reach the count
    ([1, 2, None, 1, 3], 3, None),  # blank before a jump back
    ([1, 3], 3, None),  # no blank, but the positions are not 1..count
])
def test_fill_blanks_fills_only_runs_that_fit_their_gap(positions, count, expected):
    assert _fill_blanks(positions, count) == expected


def test_word_count_joins_a_standalone_vocative_with_the_word_after_it():
    ayahs = load_tanzil(export.DEFAULT_TANZIL)
    words = [t for t in (norm(x) for x in ayahs[(2, 21)].split(" ")) if t]
    assert "يا" in words
    assert _word_count(2, 21, ayahs[(2, 21)], None) == len(words) - 1


def test_word_count_drops_the_basmala_on_ayah_one_except_in_surahs_one_and_nine():
    ayahs = load_tanzil(export.DEFAULT_TANZIL)
    basmala = ayahs[(1, 1)]
    assert _word_count(2, 1, ayahs[(2, 1)], None) == 5
    assert _word_count(2, 1, ayahs[(2, 1)], basmala) == 1  # the basmala's four words go, the next word stays
    assert _word_count(1, 1, basmala, basmala) == 4  # surah 1 keeps its basmala


def test_word_counts_cover_every_ayah_of_the_tanzil_text():
    counts = _word_counts(load_tanzil(export.DEFAULT_TANZIL))
    assert len(counts) == 6236
    assert counts[(2, 1)] == 1 and counts[(1, 1)] == 4


def test_a_blank_in_the_middle_is_filled_from_its_neighbours(index):
    words = [word(2, 1, 3000, 3500), word(2, None, 3500, 4000), word(2, 3, 4000, 5000)]
    obj = convert(with_words(words), index, word_counts={(2, 2): 3})
    assert obj["ayahs"][1]["segments"] == [[1, 3000, 3500], [2, 3500, 4000], [3, 4000, 5000]]


def test_blanks_at_the_start_and_at_the_end_are_filled(index):
    words = [word(2, None, 3000, 3500), word(2, 2, 3500, 4000), word(2, None, 4000, 5000)]
    obj = convert(with_words(words), index, word_counts={(2, 2): 3})
    assert obj["ayahs"][1]["segments"] == [[1, 3000, 3500], [2, 3500, 4000], [3, 4000, 5000]]


def test_two_blanks_in_a_row_are_filled(index):
    words = [word(2, 1, 3000, 3500), word(2, None, 3500, 4000), word(2, None, 4000, 4500), word(2, 4, 4500, 5000)]
    obj = convert(with_words(words), index, word_counts={(2, 2): 4})
    assert [s[0] for s in obj["ayahs"][1]["segments"]] == [1, 2, 3, 4]


def test_a_blank_with_a_repeat_elsewhere_in_the_ayah_is_filled(index):
    positions = [1, 2, 3, 1, 2, 3, None, 5]
    words = [word(2, p, 3000 + 100 * i, 3100 + 100 * i) for i, p in enumerate(positions)]
    obj = convert(with_words(words), index, word_counts={(2, 2): 5})
    assert [s[0] for s in obj["ayahs"][1]["segments"]] == [1, 2, 3, 1, 2, 3, 4, 5]


def test_a_blank_whose_gap_does_not_fit_gives_null(index):
    words = [word(2, 1, 3000, 3500), word(2, None, 3500, 4000), word(2, 4, 4000, 5000)]
    obj = convert(with_words(words), index, word_counts={(2, 2): 3})
    assert obj["ayahs"][1]["segments"] is None


def test_a_blank_before_a_jump_back_gives_null(index):
    words = [word(2, 1, 3000, 3300), word(2, 2, 3300, 3600), word(2, None, 3600, 4000),
             word(2, 1, 4000, 4300), word(2, 3, 4300, 5000)]
    obj = convert(with_words(words), index, word_counts={(2, 2): 3})
    assert obj["ayahs"][1]["segments"] is None


def test_a_blank_gives_null_when_there_is_no_word_count(index):
    words = [word(2, 1, 3000, 3500), word(2, None, 3500, 4000), word(2, 3, 4000, 5000)]
    obj = convert(with_words(words), index)
    assert obj["ayahs"][1]["segments"] is None
    assert obj["tool_version"] == itqan_published.WORDS_TOOL_VERSION


def test_a_joined_label_is_null_unless_the_ayah_is_confirmed_and_then_slots_take_their_order(index):
    words = [word(2, 4, 3000, 3500, end_position=5), word(2, 5, 3500, 4000)]
    assert convert(with_words(words), index, word_counts={(2, 2): 2})["ayahs"][1]["segments"] is None
    obj = convert(with_words(words), index, word_counts={(2, 2): 2}, confirmed=frozenset({"2:2"}))
    assert obj["ayahs"][1]["segments"] == [[1, 3000, 3500], [2, 3500, 4000]]


def test_a_confirmed_ayah_with_another_slot_count_is_null(index):
    words = [word(2, 1, 3000, 3500), word(2, 2, 3500, 4000)]
    obj = convert(with_words(words), index, word_counts={(2, 2): 3}, confirmed=frozenset({"2:2"}))
    assert obj["ayahs"][1]["segments"] is None
    obj = convert(with_words(words), index, confirmed=frozenset({"2:2"}))
    assert obj["ayahs"][1]["segments"] is None


def test_the_last_word_is_clipped_to_the_ayah_end(index):
    words = [word(2, 1, 3000, 4000), word(2, 2, 5500, 6400)]
    obj = convert(with_words(words), index)
    assert obj["ayahs"][1]["segments"] == [[1, 3000, 4000], [2, 5500, 6000]]


@pytest.mark.parametrize("start", [6000, 6100])
def test_a_last_word_starting_at_or_after_the_ayah_end_is_null(index, start):
    words = [word(2, 1, 3000, 4000), word(2, 2, start, start + 100)]
    assert convert(with_words(words), index)["ayahs"][1]["segments"] is None


def test_a_confirmed_tail_skips_only_the_overrun_check(index):
    doc = raw(ayahs=rows((1, 0, 3000), (2, 3000, 6000), (3, 6000, 11500)))
    with pytest.raises(Refused, match="timings do not fit the audio"):
        convert(doc, index)
    obj = convert(doc, index, confirmed_tail=True)
    assert (obj["ayahs"][2]["start_ms"], obj["ayahs"][2]["end_ms"]) == (6000, 9000)


def test_a_confirmed_tail_keeps_the_duration_and_short_tail_checks(index):
    doc = raw(ayahs=rows((1, 0, 3000), (2, 3000, 6000), (3, 6000, 11500)), duration=9000 + 2001)
    with pytest.raises(Refused, match="duration differs from the measured duration"):
        convert(doc, index, confirmed_tail=True)
    verse_ids, counts = index
    long_manifest = entry(duration=100000)
    short = raw(ayahs=rows((1, 0, 3000), (2, 3000, 6000), (3, 6000, 80000 - 1)), duration=100000)
    with pytest.raises(Refused, match="timings do not fit the audio"):
        build_surah(short, surah=2, recitation_key="11", manifest_entry=long_manifest,
                    audio_url=long_manifest["url"], verse_ids=verse_ids, counts=counts, confirmed_tail=True)


# main(): the confirmed file and the tail list


@pytest.fixture
def tool_dir(tmp_path, monkeypatch):
    """Point the default checks folder at a temporary one so the real repository is never read."""
    folder = tmp_path / "tool"
    monkeypatch.setattr(export, "TOOL_DIR", folder)
    return folder


def write_confirmed(path, recitation_id=11, schema=1, ayahs=(), tails=()):
    path.write_text(json.dumps({"schema": schema, "recitation_id": recitation_id,
                                "ayahs": list(ayahs), "tails": list(tails)}), encoding="utf-8")
    return path


def out_ayahs(tmp_path):
    return json.loads((tmp_path / "out" / "002.json").read_text(encoding="utf-8"))["ayahs"]


def test_main_takes_a_confirmed_ayahs_slots_by_order(tmp_path, tool_dir):
    doc = with_words([word(2, 4, 3000, 4000, end_position=5)], ayahs=rows((1, 0, 3000), (2, 3000, 6000), (3, 6000, 9000)))
    write_raw(tmp_path / "in", 2, doc)
    assert run(tmp_path) == 0
    assert out_ayahs(tmp_path)[1]["segments"] is None
    assert run(tmp_path, "--confirmed", str(write_confirmed(tmp_path / "c.json", ayahs=["2:2"]))) == 0
    assert out_ayahs(tmp_path)[1]["segments"] == [[1, 3000, 4000]]


def test_main_uses_the_default_confirmed_file_when_it_exists(tmp_path, tool_dir):
    doc = with_words([word(2, 4, 3000, 4000, end_position=5)], ayahs=rows((1, 0, 3000), (2, 3000, 6000), (3, 6000, 9000)))
    write_raw(tmp_path / "in", 2, doc)
    (tool_dir / "checks").mkdir(parents=True)
    write_confirmed(tool_dir / "checks" / "itqan-11.json", ayahs=["2:2"])
    assert run(tmp_path) == 0
    assert out_ayahs(tmp_path)[1]["segments"] == [[1, 3000, 4000]]


def test_main_skips_the_overrun_check_for_a_listed_tail(tmp_path, tool_dir):
    write_raw(tmp_path / "in", 2, raw(ayahs=rows((1, 0, 3000), (2, 3000, 6000), (3, 6000, 11500))))
    assert run(tmp_path) == 1
    assert run(tmp_path, "--confirmed", str(write_confirmed(tmp_path / "c.json", tails=[2]))) == 0
    assert out_ayahs(tmp_path)[2]["end_ms"] == 9000


@pytest.mark.parametrize("bad", [{"recitation_id": 12}, {"schema": 2}])
def test_main_refuses_a_confirmed_file_with_the_wrong_schema_or_recitation_id(tmp_path, tool_dir, capsys, bad):
    write_raw(tmp_path / "in", 2, raw())
    assert run(tmp_path, "--confirmed", str(write_confirmed(tmp_path / "c.json", **bad))) == 1
    assert "error:" in capsys.readouterr().err


def test_word_count_drops_a_basmala_that_is_spelled_with_other_marks():
    counts = itqan_published._word_counts(load_tanzil(export.DEFAULT_TANZIL))
    assert counts[(95, 1)] == 2
    assert counts[(97, 1)] == 5

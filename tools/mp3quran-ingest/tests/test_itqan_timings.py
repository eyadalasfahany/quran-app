"""Itqan raw timing documents (ADR 0124 decision 13; plan step 5): one NNN.json per surah, stale listings refused,
no key in the folder, identical bytes on a rerun. Fakes only: the local Itqan host, no network."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest

import mp3quran_ingest.itqan as itqan
from mp3quran_ingest.cli import main
from mp3quran_ingest.errors import IngestError
from mp3quran_ingest.itqan import ItqanApi, fetch_raw_timings, find_recitation, list_recitation, write_recitation

from .fake_itqan import FakeItqan, itqan_host  # noqa: F401 - fixture
from .test_itqan_list import KEY, seed

TIMINGS = [
    {"ayah_key": "1:1", "start_ms": 0, "end_ms": 1500},
    {"ayah_key": "1:2", "start_ms": 1500, "end_ms": 2900},
]


def no_env(tmp_path: Path) -> str:
    return str(tmp_path / "none.env")


@pytest.fixture
def listed(itqan_host: FakeItqan, tmp_path: Path) -> dict[str, Any]:
    seed(itqan_host, recitation_id=11, surahs=(1, 3))
    itqan_host.tracks[(11, "1.0")][0]["ayahs_timings"] = TIMINGS
    data = tmp_path / "itqan.json"
    api = ItqanApi(itqan_host.api_base, "", sleep=lambda _: None)
    write_recitation(data, list_recitation(recitation_id=11, quality="128kbps", api=api))
    return {"data": data, "fake": itqan_host, "out": tmp_path / "timings" / "11"}


def test_writes_one_document_per_surah_with_the_expected_keys(listed: dict[str, Any]) -> None:
    recitation = find_recitation(11, listed["data"])
    docs = fetch_raw_timings(recitation, ItqanApi(listed["fake"].api_base, "", sleep=lambda _: None))

    assert sorted(docs) == [1, 3]
    first = docs[1]
    assert set(first) == {"surah", "bytes", "sha256", "duration_ms", "ayahs_timings"}
    assert first["bytes"] == recitation.tracks[1].bytes and first["sha256"] == recitation.tracks[1].sha256
    assert first["ayahs_timings"] == TIMINGS
    assert docs[3]["ayahs_timings"] == []


def test_the_cli_writes_nnn_json_files_with_sorted_keys(listed: dict[str, Any], tmp_path: Path, capsys) -> None:
    code = main(["itqan-timings", "--recitation", "11", "--out", str(listed["out"]),
                 "--itqan-data", str(listed["data"]), "--api-base", listed["fake"].api_base,
                 "--env-file", no_env(tmp_path)])

    assert code == 0
    out = capsys.readouterr().out
    assert "001: 2 ayah(s)" in out and "003: 0 ayah(s)" in out
    assert sorted(p.name for p in listed["out"].iterdir()) == ["001.json", "003.json"]
    text = (listed["out"] / "001.json").read_text(encoding="utf-8")
    assert list(json.loads(text).keys()) == ["ayahs_timings", "bytes", "duration_ms", "sha256", "surah"]


def test_a_stale_listing_is_refused_and_no_file_is_written(listed: dict[str, Any], tmp_path: Path, capsys) -> None:
    listed["fake"].tracks[(11, "1.0")][0]["sha256"] = "cd" * 32
    code = main(["itqan-timings", "--recitation", "11", "--out", str(listed["out"]),
                 "--itqan-data", str(listed["data"]), "--api-base", listed["fake"].api_base,
                 "--env-file", no_env(tmp_path)])

    assert code == 1
    assert "out of date; run itqan-list again" in capsys.readouterr().err
    assert not listed["out"].exists()


def test_a_surah_that_is_not_stored_is_refused(listed: dict[str, Any], tmp_path: Path) -> None:
    code = main(["itqan-timings", "--recitation", "11", "--out", str(listed["out"]), "--surah", "2",
                 "--itqan-data", str(listed["data"]), "--api-base", listed["fake"].api_base,
                 "--env-file", no_env(tmp_path)])

    assert code == 1
    assert not listed["out"].exists()


def test_the_key_never_appears_in_the_folder_and_a_rerun_writes_equal_bytes(
    listed: dict[str, Any], tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    listed["fake"].api_key = KEY
    monkeypatch.setenv("ITQAN_API_KEY", KEY)
    argv = ["itqan-timings", "--recitation", "11", "--out", str(listed["out"]),
            "--itqan-data", str(listed["data"]), "--api-base", listed["fake"].api_base, "--env-file", no_env(tmp_path)]

    assert main(argv) == 0
    first = {p.name: p.read_bytes() for p in listed["out"].iterdir()}
    assert main(argv) == 0

    assert {p.name: p.read_bytes() for p in listed["out"].iterdir()} == first
    for content in first.values():
        assert KEY.encode("utf-8") not in content
        assert b"c=" not in content


WORDS = [
    {"ayah_key": "1:1", "order": 1, "position": 1, "end_position": 1, "text": "w", "start_ms": 0, "end_ms": 500,
     "repetition_type": None},
]


def listing_queries(fake: FakeItqan) -> list[str]:
    return [query for _, path, query, _ in fake.requests if path.endswith("/recitations/11/")]


def test_with_words_the_document_carries_words_timings_and_the_query_asks_for_them(
    listed: dict[str, Any], tmp_path: Path, capsys
) -> None:
    listed["fake"].tracks[(11, "1.0")][0]["words_timings"] = WORDS
    code = main(["itqan-timings", "--recitation", "11", "--out", str(listed["out"]), "--words",
                 "--itqan-data", str(listed["data"]), "--api-base", listed["fake"].api_base,
                 "--env-file", no_env(tmp_path)])

    assert code == 0
    assert "001: 2 ayah(s), 1 word(s)" in capsys.readouterr().out
    doc = json.loads((listed["out"] / "001.json").read_text(encoding="utf-8"))
    assert doc["words_timings"] == WORDS
    assert any("include_words=true" in query for query in listing_queries(listed["fake"]))


def test_without_words_the_query_and_the_document_have_no_words(listed: dict[str, Any], tmp_path: Path) -> None:
    listed["fake"].tracks[(11, "1.0")][0]["words_timings"] = WORDS
    code = main(["itqan-timings", "--recitation", "11", "--out", str(listed["out"]),
                 "--itqan-data", str(listed["data"]), "--api-base", listed["fake"].api_base,
                 "--env-file", no_env(tmp_path)])

    assert code == 0
    assert not any("include_words" in query for query in listing_queries(listed["fake"]))
    assert "words_timings" not in json.loads((listed["out"] / "001.json").read_text(encoding="utf-8"))


def test_a_non_list_words_timings_is_refused_and_no_file_is_written(
    listed: dict[str, Any], tmp_path: Path, capsys
) -> None:
    listed["fake"].tracks[(11, "1.0")][0]["words_timings"] = {"1:1": []}
    code = main(["itqan-timings", "--recitation", "11", "--out", str(listed["out"]), "--words",
                 "--itqan-data", str(listed["data"]), "--api-base", listed["fake"].api_base,
                 "--env-file", no_env(tmp_path)])

    assert code == 1
    assert "words_timings must be a list" in capsys.readouterr().err
    assert not listed["out"].exists()


def test_words_are_read_in_pages_and_every_surah_arrives(listed: dict[str, Any], monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(itqan, "WORDS_PAGE_SIZE", "1")
    api = ItqanApi(listed["fake"].api_base, "", sleep=lambda _: None)
    listed["fake"].requests.clear()

    docs = fetch_raw_timings(find_recitation(11, listed["data"]), api, words=True)

    assert sorted(docs) == [1, 3]
    assert listed["fake"].count("GET", "/recitations/11/") == 2

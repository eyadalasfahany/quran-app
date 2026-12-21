"""Itqan lister against the fake host (ADR 0124 decisions 6, 7, 9 and 14; plan step 3). No network.

The key tests use a sentinel value: it must never reach stdout, stderr, the data file, an exception or a URL.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest

from mp3quran_ingest.cli import main
from mp3quran_ingest.config import ItqanSettings, load_itqan_settings
from mp3quran_ingest.errors import ApiError, IngestError
from mp3quran_ingest.itqan import (
    ItqanApi,
    find_recitation,
    list_recitation,
    load_recitations,
    write_recitation,
)

from .fake_itqan import FakeItqan, itqan_host, placeholder_audio, recitation_entry, track_raw  # noqa: F401
from .conftest import HAFS

KEY = "ITQAN-KEY-DO-NOT-LEAK-5d2c19"
QUALITIES = [
    {"slug": "128kbps", "is_default": False, "generated": False},
    {"slug": "with-fx", "is_default": False, "generated": False},
]


def seed(
    fake: FakeItqan,
    recitation_id: int = 11,
    *,
    surahs: tuple[int, ...] = (1, 3, 59),
    version: str = "1.0",
    created: str = "2026-01-01T00:00:00Z",
    qualities: list[dict[str, Any]] | None = None,
    surahs_count: int | None = None,
    riwayah_ar: str = HAFS,
    reciter_id: int = 2,
    description_ar: str = "مصحف مرتل",
    description_en: str = "Murattal",
) -> None:
    fake.recitations[recitation_id] = recitation_entry(
        recitation_id,
        reciter_id=reciter_id,
        surahs_count=len(surahs) if surahs_count is None else surahs_count,
        qualities=QUALITIES if qualities is None else qualities,
        riwayah_ar=riwayah_ar,
        description_ar=description_ar,
        description_en=description_en,
    )
    fake.versions.setdefault(recitation_id, []).append({"name": version, "created_at": created, "tracks_count": len(surahs)})
    fake.tracks[(recitation_id, version)] = [
        track_raw(fake, recitation_id, version, s, placeholder_audio(f"{recitation_id}-{version}-{s}")) for s in surahs
    ]


def no_env(tmp_path: Path) -> str:
    return str(tmp_path / "none.env")


def lister(fake: FakeItqan, data: Path, *extra: str, recitation: int = 11, quality: str | None = None) -> list[str]:
    args = ["itqan-list", "--recitation", str(recitation), "--data", str(data), "--api-base", fake.api_base]
    if quality is not None:
        args += ["--quality", quality]
    return [*args, *extra]


def test_lists_every_track_with_the_stored_url_and_no_client_tag(itqan_host: FakeItqan) -> None:
    seed(itqan_host)
    api = ItqanApi(itqan_host.api_base, "", sleep=lambda _: None)
    result = list_recitation(recitation_id=11, quality="128kbps", api=api)
    assert sorted(result.tracks) == [1, 3, 59]
    assert result.source_version == "1.0"
    assert result.riwayah_ar == HAFS
    assert result.name_ar == "قارئ تجريبي للاختبار"  # the reciter's name, not the recitation title
    assert result.name_en == "Test reciter"
    assert all("?" not in track.url and "c=" not in track.url for track in result.tracks.values())


def test_an_explicit_name_overrides_the_reciter_name(itqan_host: FakeItqan) -> None:
    seed(itqan_host)
    api = ItqanApi(itqan_host.api_base, "", sleep=lambda _: None)
    result = list_recitation(recitation_id=11, quality="128kbps", name_ar="اسم مخصص", name_en="Custom", api=api)
    assert (result.name_ar, result.name_en) == ("اسم مخصص", "Custom")
    assert (result.base_name_ar, result.base_name_en) == ("اسم مخصص", "Custom")


def test_a_missing_reciter_name_is_refused_with_its_recitation(itqan_host: FakeItqan) -> None:
    seed(itqan_host)
    itqan_host.recitations[11]["reciter"]["name_ar"] = "  "
    api = ItqanApi(itqan_host.api_base, "", sleep=lambda _: None)
    with pytest.raises(IngestError, match="recitation 11, reciter: name must be non-empty text"):
        list_recitation(recitation_id=11, quality="128kbps", api=api)


def test_two_recitations_of_one_reciter_get_their_description_in_brackets(itqan_host: FakeItqan, tmp_path: Path) -> None:
    seed(itqan_host, recitation_id=11, description_ar="حفص - مرتل", description_en="Hafs - murattal")
    seed(itqan_host, recitation_id=12, surahs=(2,), description_ar="حفص - مجود", description_en="Hafs - mujawwad")
    api = ItqanApi(itqan_host.api_base, "", sleep=lambda _: None)
    data = tmp_path / "data.json"
    write_recitation(data, list_recitation(recitation_id=11, quality="128kbps", api=api))
    assert load_recitations(data)[0].name_ar == "قارئ تجريبي للاختبار"  # alone: no suffix yet
    write_recitation(data, list_recitation(recitation_id=12, quality="128kbps", api=api))
    by_id = {r.recitation_id: r for r in load_recitations(data)}
    assert by_id[11].name_ar == "قارئ تجريبي للاختبار (حفص - مرتل)"
    assert by_id[11].name_en == "Test reciter (Hafs - murattal)"
    assert by_id[12].name_ar == "قارئ تجريبي للاختبار (حفص - مجود)"
    assert by_id[12].base_name_ar == "قارئ تجريبي للاختبار"  # the base stays, so a rewrite never doubles the suffix
    write_recitation(data, list_recitation(recitation_id=11, quality="128kbps", api=api))
    assert {r.recitation_id: r.name_ar for r in load_recitations(data)} == {
        11: "قارئ تجريبي للاختبار (حفص - مرتل)",
        12: "قارئ تجريبي للاختبار (حفص - مجود)",
    }


def test_a_duplicate_without_a_description_uses_the_recitation_title(itqan_host: FakeItqan, tmp_path: Path) -> None:
    seed(itqan_host, recitation_id=11, description_ar="", description_en="")
    seed(itqan_host, recitation_id=12, surahs=(2,))
    api = ItqanApi(itqan_host.api_base, "", sleep=lambda _: None)
    data = tmp_path / "data.json"
    write_recitation(data, list_recitation(recitation_id=11, quality="128kbps", api=api))
    write_recitation(data, list_recitation(recitation_id=12, quality="128kbps", api=api))
    by_id = {r.recitation_id: r for r in load_recitations(data)}
    assert by_id[11].description_ar == "تلاوة تجريبية"
    assert by_id[11].name_en == "Test reciter (Test recitation)"


def test_the_newest_version_by_created_at_is_listed_and_requested(itqan_host: FakeItqan) -> None:
    seed(itqan_host, version="1.1", created="2026-06-01T00:00:00Z")  # the newer one is added first on purpose
    seed(itqan_host, version="1.0", created="2026-01-01T00:00:00Z")
    api = ItqanApi(itqan_host.api_base, "", sleep=lambda _: None)
    result = list_recitation(recitation_id=11, quality="128kbps", api=api)
    assert result.source_version == "1.1"
    assert {version for (_, version) in itqan_host.tracks} == {"1.0", "1.1"}
    listed = [query for method, path, query, _ in itqan_host.requests if path == "/recitations/11/"]
    assert any("version=1.1" in query for query in listed)  # the versioned check
    assert any("version=" not in query for query in listed)  # the unversioned listing (sha256 source)


def test_the_sha256_comes_from_the_unversioned_listing_and_the_match_passes(itqan_host: FakeItqan) -> None:
    seed(itqan_host)
    api = ItqanApi(itqan_host.api_base, "", sleep=lambda _: None)
    result = list_recitation(recitation_id=11, quality="128kbps", api=api)
    expected = itqan_host.tracks[(11, "1.0")][0]
    assert result.tracks[1].sha256 == expected["sha256"]
    assert result.tracks[1].bytes == expected["size_bytes"]


def test_the_versioned_listing_c_tag_is_ignored_in_the_match(itqan_host: FakeItqan) -> None:
    seed(itqan_host)
    itqan_host.api_key = KEY  # both listings then carry ?c= on their URLs
    api = ItqanApi(itqan_host.api_base, KEY, sleep=lambda _: None)
    assert len(list_recitation(recitation_id=11, quality="128kbps", api=api).tracks) == 3


def _plain_copy(fake: FakeItqan, recitation_id: int = 11) -> list[dict[str, Any]]:
    fake.plain_tracks[recitation_id] = [dict(t) for t in fake.tracks[(recitation_id, "1.0")]]
    return fake.plain_tracks[recitation_id]


def test_a_versioned_url_that_differs_is_refused(itqan_host: FakeItqan) -> None:
    seed(itqan_host)
    _plain_copy(itqan_host)
    itqan_host.tracks[(11, "1.0")][1]["audio_url"] = itqan_host.tracks[(11, "1.0")][1]["audio_url"].replace("/1.0/", "/9.9/")
    api = ItqanApi(itqan_host.api_base, "", sleep=lambda _: None)
    with pytest.raises(IngestError, match="recitation 11, surah 3: the versioned listing 1.0 has another audio URL"):
        list_recitation(recitation_id=11, quality="128kbps", api=api)


def test_a_versioned_size_that_differs_is_refused(itqan_host: FakeItqan) -> None:
    seed(itqan_host)
    _plain_copy(itqan_host)
    itqan_host.tracks[(11, "1.0")][0]["size_bytes"] += 1
    api = ItqanApi(itqan_host.api_base, "", sleep=lambda _: None)
    with pytest.raises(IngestError, match="recitation 11, surah 1: the versioned listing 1.0 has another size"):
        list_recitation(recitation_id=11, quality="128kbps", api=api)


def test_a_surah_missing_from_the_versioned_listing_is_refused(itqan_host: FakeItqan) -> None:
    seed(itqan_host)
    _plain_copy(itqan_host)
    itqan_host.tracks[(11, "1.0")] = [t for t in itqan_host.tracks[(11, "1.0")] if t["surah_number"] != 59]
    api = ItqanApi(itqan_host.api_base, "", sleep=lambda _: None)
    with pytest.raises(IngestError, match="recitation 11, surah 59: the versioned listing 1.0 has no such surah"):
        list_recitation(recitation_id=11, quality="128kbps", api=api)


def test_default_quality_is_refused_and_the_message_lists_the_slugs(itqan_host: FakeItqan) -> None:
    seed(itqan_host)
    api = ItqanApi(itqan_host.api_base, "", sleep=lambda _: None)
    with pytest.raises(IngestError, match=r"quality 'default' is not one of its qualities: 128kbps, with-fx"):
        list_recitation(recitation_id=11, api=api)


def test_an_explicit_quality_is_accepted(itqan_host: FakeItqan, tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    seed(itqan_host)
    data = tmp_path / "data.json"
    assert main(lister(itqan_host, data, "--env-file", no_env(tmp_path), quality="128kbps")) == 0
    out = capsys.readouterr().out
    assert "3 track(s) listed, quality 128kbps, version 1.0" in out
    assert "surah_list: 1,3,59" in out
    assert "dry: nothing written" in out
    assert not data.exists()


def test_a_generated_quality_is_refused(itqan_host: FakeItqan) -> None:
    seed(itqan_host, qualities=[{"slug": "ai-fx", "is_default": False, "generated": True}])
    api = ItqanApi(itqan_host.api_base, "", sleep=lambda _: None)
    with pytest.raises(IngestError, match="is generated"):
        list_recitation(recitation_id=11, quality="ai-fx", api=api)


def test_a_generated_track_is_refused_with_its_surah(itqan_host: FakeItqan) -> None:
    seed(itqan_host, surahs=(1,))
    itqan_host.tracks[(11, "1.0")][0]["generated"] = True
    api = ItqanApi(itqan_host.api_base, "", sleep=lambda _: None)
    with pytest.raises(IngestError, match="recitation 11, surah 1: the track is generated"):
        list_recitation(recitation_id=11, quality="128kbps", api=api)


@pytest.mark.parametrize("held", [18, 20, 26, 29, 34])
def test_a_held_recitation_is_refused_before_any_request(itqan_host: FakeItqan, held: int) -> None:
    seed(itqan_host, recitation_id=held)
    api = ItqanApi(itqan_host.api_base, "", sleep=lambda _: None)
    with pytest.raises(IngestError, match="held back"):
        list_recitation(recitation_id=held, quality="128kbps", api=api)
    assert itqan_host.requests == []


def test_a_listing_with_fewer_tracks_than_surahs_count_is_refused(itqan_host: FakeItqan) -> None:
    seed(itqan_host, surahs=(1, 3), surahs_count=3)
    api = ItqanApi(itqan_host.api_base, "", sleep=lambda _: None)
    with pytest.raises(IngestError, match="2 track\\(s\\) listed, the API says 3 surah"):
        list_recitation(recitation_id=11, quality="128kbps", api=api)


def test_a_partial_recitation_is_accepted_with_only_its_listed_surahs(itqan_host: FakeItqan) -> None:
    seed(itqan_host, surahs=(1, 2), surahs_count=2)
    api = ItqanApi(itqan_host.api_base, "", sleep=lambda _: None)
    result = list_recitation(recitation_id=11, quality="128kbps", api=api)
    assert sorted(result.tracks) == [1, 2]


def test_a_recitation_without_versions_is_refused(itqan_host: FakeItqan) -> None:
    seed(itqan_host)
    itqan_host.versions[11] = []
    api = ItqanApi(itqan_host.api_base, "", sleep=lambda _: None)
    with pytest.raises(IngestError, match="no versions"):
        list_recitation(recitation_id=11, quality="128kbps", api=api)


@pytest.mark.parametrize("riwayah_ar", ["شعبة عن عاصم", "ورش عن نافع", "قالون عن نافع"])
def test_shubah_warsh_and_qalun_are_shipped(itqan_host: FakeItqan, riwayah_ar: str) -> None:
    seed(itqan_host, riwayah_ar=riwayah_ar)
    api = ItqanApi(itqan_host.api_base, "", sleep=lambda _: None)
    assert list_recitation(recitation_id=11, quality="128kbps", api=api).riwayah_ar == riwayah_ar


def test_a_riwayah_that_is_not_shipped_is_refused(itqan_host: FakeItqan) -> None:
    seed(itqan_host, riwayah_ar="الدوري عن أبي عمرو")  # al-Duri stays held (plan N2)
    api = ItqanApi(itqan_host.api_base, "", sleep=lambda _: None)
    with pytest.raises(IngestError, match="is not shipped \\(ADR 0124 decision 2\\)"):
        list_recitation(recitation_id=11, quality="128kbps", api=api)


def test_write_merges_is_byte_idempotent_and_keeps_the_other_recitation(
    itqan_host: FakeItqan, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    seed(itqan_host, recitation_id=11)
    seed(itqan_host, recitation_id=12, surahs=(2,))
    data = tmp_path / "data.json"
    env = no_env(tmp_path)
    base = ["itqan-list", "--data", str(data), "--api-base", itqan_host.api_base, "--env-file", env, "--quality", "128kbps"]
    assert main([*base, "--recitation", "11", "--write"]) == 0
    assert main([*base, "--recitation", "12", "--write"]) == 0
    first = data.read_bytes()
    assert main([*base, "--recitation", "11", "--write"]) == 0
    assert data.read_bytes() == first
    assert [r.recitation_id for r in load_recitations(data)] == [11, 12]
    assert find_recitation(12, data).tracks[2].url.endswith("/media/12/1.0/002.mp3")
    assert "written:" in capsys.readouterr().out


def test_the_data_file_entry_has_no_key_no_client_tag_and_no_timings(itqan_host: FakeItqan, tmp_path: Path) -> None:
    seed(itqan_host)
    data = tmp_path / "data.json"
    api = ItqanApi(itqan_host.api_base, "", sleep=lambda _: None)
    write_recitation(data, list_recitation(recitation_id=11, quality="128kbps", api=api))
    text = data.read_text(encoding="utf-8")
    assert "?" not in text and "c=" not in text and "ayahs_timings" not in text
    assert json.loads(text)["recitations"][0]["tracks"]["1"].keys() == {"url", "bytes", "sha256", "duration_ms"}


def test_the_key_never_reaches_output_the_data_file_or_an_error(
    itqan_host: FakeItqan, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    seed(itqan_host)
    itqan_host.api_key = KEY
    monkeypatch.setenv("ITQAN_API_KEY", KEY)
    data = tmp_path / "data.json"
    assert main(lister(itqan_host, data, "--write", quality="128kbps")) == 0
    itqan_host.api_status = 403
    assert main(lister(itqan_host, tmp_path / "other.json", quality="128kbps")) == 1
    captured = capsys.readouterr()
    assert KEY not in captured.out and KEY not in captured.err
    assert KEY not in data.read_text(encoding="utf-8")
    assert all(KEY not in path and KEY not in query for _, path, query, _ in itqan_host.requests)
    assert "HTTP 403" in captured.err


def test_the_settings_repr_hides_the_key() -> None:
    settings = ItqanSettings(api_key=KEY)
    assert KEY not in repr(settings) and "<hidden>" in repr(settings)


def test_the_key_is_optional_and_read_from_the_environment_first(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    assert load_itqan_settings(environ={}, env_file=tmp_path / "none.env").api_key == ""
    file = tmp_path / "x.env"
    file.write_text("ITQAN_API_KEY=from-file\n", encoding="utf-8")
    assert load_itqan_settings(environ={}, env_file=file).api_key == "from-file"
    assert load_itqan_settings(environ={"ITQAN_API_KEY": "from-env"}, env_file=file).api_key == "from-env"


def test_a_keyless_run_prints_the_no_key_line(itqan_host: FakeItqan, tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    seed(itqan_host)
    assert main(lister(itqan_host, tmp_path / "d.json", quality="128kbps")) == 0
    assert "itqan: no API key set; downloads carry no client tag" in capsys.readouterr().out


def test_a_429_then_200_is_retried_and_honours_retry_after(itqan_host: FakeItqan) -> None:
    seed(itqan_host)
    itqan_host.api_faults = [429]
    sleeps: list[float] = []
    api = ItqanApi(itqan_host.api_base, "", sleep=sleeps.append)
    assert len(list_recitation(recitation_id=11, quality="128kbps", api=api).tracks) == 3
    assert sleeps == [3.0]


def test_a_5xx_is_retried_with_the_backoff_then_fails_with_the_path_only(itqan_host: FakeItqan) -> None:
    seed(itqan_host)
    itqan_host.api_faults = [503, 503]
    sleeps: list[float] = []
    api = ItqanApi(itqan_host.api_base, "", backoff=(1.0, 2.0), sleep=sleeps.append)
    assert len(list_recitation(recitation_id=11, quality="128kbps", api=api).tracks) == 3
    assert sleeps == [1.0, 2.0]
    itqan_host.api_faults = [503, 503, 503]
    with pytest.raises(ApiError, match=r"recitations/: HTTP 503 after 3 attempts"):
        ItqanApi(itqan_host.api_base, "", backoff=(1.0, 2.0), sleep=sleeps.append).recitation(11, "ar")


def test_a_403_is_not_retried_and_names_no_header(itqan_host: FakeItqan) -> None:
    seed(itqan_host)
    itqan_host.api_status = 403
    api = ItqanApi(itqan_host.api_base, KEY, sleep=lambda _: None)
    with pytest.raises(ApiError) as caught:
        api.recitation(11, "ar")
    assert str(caught.value) == "Itqan API request failed: recitations/: HTTP 403"
    assert len(itqan_host.requests) == 1

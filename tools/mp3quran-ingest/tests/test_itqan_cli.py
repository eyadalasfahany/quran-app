"""Itqan ingest through the CLI (ADR 0124 decisions 1, 4, 9, 14; plan step 3): copy only, verified bytes, c= rule.

The data file is built by the lister against the fake host; the duration measure is stubbed, the bytes are placeholders.
"""

from __future__ import annotations

import dataclasses
import json
from functools import partial
from pathlib import Path
from typing import Any

import pytest

import mp3quran_ingest.cli as cli
from mp3quran_ingest.cli import main
from mp3quran_ingest.errors import IngestError
from mp3quran_ingest.itqan import (
    ItqanApi,
    ItqanRecitation,
    ItqanSource,
    find_recitation,
    list_recitation,
    open_source,
    write_recitation,
)
from mp3quran_ingest.manifest import load_manifest
from mp3quran_ingest.pipeline import run_ingest, select_surahs
from mp3quran_ingest.store import R2Store

from .conftest import BUCKET, SECRET
from .fake_itqan import FakeItqan, itqan_host  # noqa: F401 - fixture
from .test_itqan_list import KEY, seed

ACCOUNT = "acct123"
AKID = "AKIDTEST"
PUBLIC = "https://audio.taybah-app.com"
TAG = "c=taybah-test"


def no_env(tmp_path: Path) -> str:
    return str(tmp_path / "none.env")


def stub_measure(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(cli, "run_ingest", partial(run_ingest, measure=lambda _path: 1500))


def build_data(fake: FakeItqan, path: Path, recitation: ItqanRecitation | None = None) -> ItqanRecitation:
    """Write the data file the way the lister does (no key, so stored URLs carry no tag)."""
    api = ItqanApi(fake.api_base, "", sleep=lambda _: None)
    recitation = recitation or list_recitation(recitation_id=11, quality="128kbps", api=api)
    write_recitation(path, recitation)
    return recitation


@pytest.fixture
def listed(itqan_host: FakeItqan, tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> dict[str, Any]:
    seed(itqan_host, recitation_id=11, surahs=(1, 3))
    stub_measure(monkeypatch)
    data = tmp_path / "itqan.json"
    build_data(itqan_host, data)
    return {"data": data, "fake": itqan_host, "work": tmp_path / "work", "manifest": tmp_path / "m.json"}


def ingest_args(state: dict[str, Any], tmp_path: Path, *extra: str) -> list[str]:
    return ["ingest", "--source", "itqan", "--recitation", "11", "--itqan-data", str(state["data"]),
            "--itqan-api-base", state["fake"].api_base, "--work-dir", str(state["work"]),
            "--manifest", str(state["manifest"]), "--env-file", no_env(tmp_path), *extra]


def use_r2(monkeypatch: pytest.MonkeyPatch, s3_client: Any) -> None:
    monkeypatch.setenv("R2_ACCOUNT_ID", ACCOUNT)
    monkeypatch.setenv("R2_ACCESS_KEY_ID", AKID)
    monkeypatch.setenv("R2_SECRET_ACCESS_KEY", SECRET)
    monkeypatch.setattr(cli, "make_store", lambda settings: R2Store(settings, client=s3_client))


def manifest_of(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def test_a_dry_run_downloads_hashes_and_writes_the_manifest_without_uploading(
    listed: dict[str, Any], tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    def no_client(settings: Any) -> None:
        raise AssertionError("a dry run must not build an S3 client")

    monkeypatch.setattr(cli, "make_store", no_client)
    assert main(ingest_args(listed, tmp_path)) == 0
    record = manifest_of(listed["manifest"])["moshafs"][0]
    assert record["moshaf_id"] == 11
    assert record["surah_list"] == [1, 3]
    assert record["source_version"] == "1.0" and record["quality"] == "128kbps"
    assert [f["surah"] for f in record["files"]] == [1, 3]
    assert all("?" not in f["source_url"] for f in record["files"])
    assert "dry-run 2, nothing uploaded" in capsys.readouterr().out


def test_upload_copies_with_s3_and_records_the_entry(
    listed: dict[str, Any], tmp_path: Path, s3_client: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    use_r2(monkeypatch, s3_client)
    assert main(ingest_args(listed, tmp_path, "--upload", "--via", "s3")) == 0
    manifest = manifest_of(listed["manifest"])
    assert manifest["source"] == "itqan"
    first = manifest["moshafs"][0]["files"][0]
    assert first["key"].startswith("audio/itqan/11/001-") and first["key"].endswith(".mp3")
    assert first["key"] == f"audio/itqan/11/001-{first['sha256'][:16]}.mp3"
    assert set(first) >= {"source_url", "source_etag", "source_last_modified", "bytes", "sha256", "key", "url"}
    assert "?" not in first["source_url"]
    listed_keys = sorted(item["Key"] for item in s3_client.list_objects_v2(Bucket=BUCKET, Prefix="audio/itqan/11/")["Contents"])
    assert listed_keys == sorted(f["key"] for f in manifest["moshafs"][0]["files"])


def test_with_a_key_the_storage_requests_carry_the_client_tag(
    listed: dict[str, Any], tmp_path: Path, s3_client: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    use_r2(monkeypatch, s3_client)
    monkeypatch.setenv("ITQAN_API_KEY", KEY)
    state_fake = listed["fake"]
    state_fake.api_key = KEY
    assert main(ingest_args(listed, tmp_path, "--upload")) == 0
    storage = [(m, q) for m, p, q, _ in state_fake.requests if p.startswith("/media/11/")]
    assert storage and all(query == TAG for _, query in storage)
    assert {m for m, _ in storage} == {"HEAD", "GET"}
    assert all("?" not in url for url in (f["source_url"] for f in manifest_of(listed["manifest"])["moshafs"][0]["files"]))


def test_without_a_key_the_storage_requests_carry_no_tag(
    listed: dict[str, Any], tmp_path: Path, s3_client: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    use_r2(monkeypatch, s3_client)
    monkeypatch.delenv("ITQAN_API_KEY", raising=False)
    assert main(ingest_args(listed, tmp_path, "--upload")) == 0
    storage = [q for _, p, q, _ in listed["fake"].requests if p.startswith("/media/11/")]
    assert storage and all(query == "" for query in storage)


def test_via_worker_is_refused_with_the_adr_message_and_no_request_is_made(
    listed: dict[str, Any], tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    listed["fake"].requests.clear()  # the fixture's own lister calls are not part of this run
    assert main(ingest_args(listed, tmp_path, "--upload", "--via", "worker")) == 1
    err = capsys.readouterr().err
    assert "ADR 0124" in err and "pinned to MP3Quran" in err
    assert listed["fake"].requests == []


@pytest.mark.parametrize(
    ("argv", "message"),
    [
        (["ingest", "--source", "itqan", "--recitation", "11", "--moshaf", "253"],
         "--moshaf and --reciter do not apply"),
        (["ingest", "--source", "itqan", "--recitation", "11", "--reciter", "1"],
         "--moshaf and --reciter do not apply"),
        (["ingest", "--source", "itqan"], "--recitation is required with --source itqan"),
        (["ingest", "--moshaf", "253", "--recitation", "11"], "--recitation applies only to --source itqan"),
        (["ingest", "--source", "way2quran", "--reciter", "1", "--recitation", "11"],
         "--recitation applies only to --source itqan"),
    ],
)
def test_the_source_switches_refuse_each_other(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], argv: list[str], message: str
) -> None:
    assert main([*argv, "--env-file", no_env(tmp_path)]) == 1
    assert message in capsys.readouterr().err


def test_a_sha256_mismatch_is_refused_and_nothing_is_uploaded(
    listed: dict[str, Any], tmp_path: Path, s3_client: Any, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    use_r2(monkeypatch, s3_client)
    fake = listed["fake"]
    original = fake.files["/media/11/1.0/001.mp3"]
    fake.files["/media/11/1.0/001.mp3"] = b"X" * len(original)  # same size, other bytes
    assert main(ingest_args(listed, tmp_path, "--upload")) == 1
    assert "downloaded file differs from the listed size or sha256" in capsys.readouterr().err
    assert "Contents" not in s3_client.list_objects_v2(Bucket=BUCKET, Prefix="audio/itqan/")


def test_a_size_mismatch_is_refused_before_the_download(
    itqan_host: FakeItqan, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    seed(itqan_host, recitation_id=11, surahs=(1,))
    stub_measure(monkeypatch)
    api = ItqanApi(itqan_host.api_base, "", sleep=lambda _: None)
    recitation = list_recitation(recitation_id=11, quality="128kbps", api=api)
    bigger = dataclasses.replace(recitation.tracks[1], bytes=recitation.tracks[1].bytes + 1)
    data = tmp_path / "itqan.json"
    build_data(itqan_host, data, dataclasses.replace(recitation, tracks={1: bigger}))
    state = {"data": data, "fake": itqan_host, "work": tmp_path / "work", "manifest": tmp_path / "m.json"}
    assert main(ingest_args(state, tmp_path)) == 1
    assert "differs from the listed" in capsys.readouterr().err
    assert itqan_host.count("GET", "/media/11/1.0/001.mp3") == 0


def test_a_stale_listing_is_refused_when_keyed(
    listed: dict[str, Any], tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    fake = listed["fake"]
    fake.api_key = KEY
    monkeypatch.setenv("ITQAN_API_KEY", KEY)
    fake.tracks[(11, "1.0")][0]["sha256"] = "cd" * 32
    assert main(ingest_args(listed, tmp_path)) == 1
    err = capsys.readouterr().err
    assert "out of date; run itqan-list again" in err
    assert KEY not in err


def test_a_rerun_uploads_nothing_and_leaves_the_manifest_bytes_equal(
    listed: dict[str, Any], tmp_path: Path, s3_client: Any, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    use_r2(monkeypatch, s3_client)
    assert main(ingest_args(listed, tmp_path, "--upload")) == 0
    first = listed["manifest"].read_bytes()
    capsys.readouterr()
    assert main(ingest_args(listed, tmp_path, "--upload")) == 0
    assert listed["manifest"].read_bytes() == first
    assert "uploaded 0, already in R2 2" in capsys.readouterr().out


def test_select_surahs_refuses_a_surah_that_is_not_listed(listed: dict[str, Any]) -> None:
    recitation = find_recitation(11, listed["data"])
    source = open_source(recitation, ItqanApi(listed["fake"].api_base, "", sleep=lambda _: None))
    assert isinstance(source, ItqanSource)
    with pytest.raises(IngestError, match="not in moshaf 11's surah_list"):
        select_surahs(source.meta, (2,))
    assert select_surahs(source.meta, (3,)) == [3]


def test_the_manifest_loads_for_itqan_and_is_refused_as_mp3quran(
    listed: dict[str, Any], tmp_path: Path, s3_client: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    use_r2(monkeypatch, s3_client)
    assert main(ingest_args(listed, tmp_path, "--upload")) == 0
    assert load_manifest(listed["manifest"], PUBLIC, "itqan")["source"] == "itqan"
    with pytest.raises(IngestError):
        load_manifest(listed["manifest"], PUBLIC, "mp3quran")


def test_a_dry_run_leaves_a_populated_committed_manifest_and_builds_no_store(
    listed: dict[str, Any], tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # ADR 0124 step 6: the workflow's dry run writes its own file; the committed manifest is never its target.
    for name in ("R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"):
        monkeypatch.delenv(name, raising=False)
    committed = tmp_path / "committed.json"
    committed.write_bytes(b'{"schema": 1, "source": "itqan", "moshafs": []}\n')

    def no_client(settings: Any) -> None:
        raise AssertionError("a dry run must not build an S3 client")

    monkeypatch.setattr(cli, "make_store", no_client)
    assert main(ingest_args(listed, tmp_path)) == 0
    assert committed.read_bytes() == b'{"schema": 1, "source": "itqan", "moshafs": []}\n'


def test_the_itqan_key_never_appears_in_the_output_or_the_manifest(
    listed: dict[str, Any], tmp_path: Path, s3_client: Any, monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    sentinel = "sentinel-itqan-key-not-printed-7f3a"
    use_r2(monkeypatch, s3_client)
    monkeypatch.setenv("ITQAN_API_KEY", sentinel)
    assert main(ingest_args(listed, tmp_path, "--upload")) == 0
    captured = capsys.readouterr()
    assert sentinel not in captured.out
    assert sentinel not in captured.err
    assert sentinel not in listed["manifest"].read_text(encoding="utf-8")

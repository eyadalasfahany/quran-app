"""LinkStoreFetch on local files through file:// URLs (no network): verified download, wrong sha256, offline, unset
variables, an already verified file. Nothing here raises; every failure gives None and one report line."""

import hashlib

from core.link_store_fetch import LinkStoreFetch

BODY = b"placeholder store bytes, not a database"
SHA = hashlib.sha256(BODY).hexdigest()


def source(folder, body=BODY):
    path = folder / "remote.sqlite"
    path.write_bytes(body)
    return path.as_uri()


def test_unset_variables_mean_no_store_and_a_line_saying_so(tmp_path):
    lines: list[str] = []
    assert LinkStoreFetch.from_env({}, tmp_path / "s.sqlite", report=lines.append) is None
    assert lines and "off" in lines[0]


def test_a_malformed_sha256_means_no_store(tmp_path):
    lines: list[str] = []
    env = {"QUOTE_LINKS_URL": source(tmp_path), "QUOTE_LINKS_SHA256": "not-a-sha"}
    assert LinkStoreFetch.from_env(env, tmp_path / "s.sqlite", report=lines.append) is None
    assert "sha256" in lines[0]


def test_a_verified_download_is_moved_into_place_and_no_partial_file_is_left(tmp_path):
    target = tmp_path / "volume" / "passage_links.sqlite"
    fetch = LinkStoreFetch(source(tmp_path), SHA, target, report=lambda line: None)
    assert fetch.fetch() == target
    assert target.read_bytes() == BODY
    assert not list(target.parent.glob("*.part"))


def test_a_wrong_sha256_gives_no_store_and_leaves_nothing_behind(tmp_path):
    lines: list[str] = []
    target = tmp_path / "passage_links.sqlite"
    fetch = LinkStoreFetch(source(tmp_path), "0" * 64, target, report=lines.append)
    assert fetch.fetch() is None
    assert not target.exists()
    assert not list(tmp_path.glob("*.part"))
    assert any("does not match" in line for line in lines)


def test_an_unreachable_source_gives_no_store_and_is_reported_not_raised(tmp_path):
    lines: list[str] = []
    target = tmp_path / "passage_links.sqlite"
    fetch = LinkStoreFetch((tmp_path / "absent.sqlite").as_uri(), SHA, target, report=lines.append)
    assert fetch.fetch() is None
    assert not target.exists()
    assert any("download failed" in line for line in lines)


def test_a_url_scheme_that_cannot_be_opened_gives_no_store(tmp_path):
    fetch = LinkStoreFetch("nosuchscheme://example", SHA, tmp_path / "s.sqlite", report=lambda line: None)
    assert fetch.fetch() is None


def test_a_verified_file_already_in_place_is_used_without_a_download(tmp_path):
    target = tmp_path / "passage_links.sqlite"
    target.write_bytes(BODY)
    fetch = LinkStoreFetch("nosuchscheme://never-opened", SHA, target, report=lambda line: None)
    assert fetch.fetch() == target


def test_from_env_reads_the_two_variables_and_the_sha_is_lower_case(tmp_path):
    env = {"QUOTE_LINKS_URL": source(tmp_path), "QUOTE_LINKS_SHA256": SHA.upper()}
    fetch = LinkStoreFetch.from_env(env, tmp_path / "s.sqlite", report=lambda line: None)
    assert fetch is not None and fetch.sha256 == SHA
    assert fetch.fetch() is not None

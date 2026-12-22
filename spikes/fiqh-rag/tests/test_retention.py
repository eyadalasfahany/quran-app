from datetime import UTC, date, datetime, timedelta

import pytest

from core.limits_store import LimitsStore
from core.retention import Retention
from core.store import PURGE_BATCH, Store


def day(ago: int) -> str:
    return (datetime.now(UTC).date() - timedelta(days=ago)).isoformat()


@pytest.fixture
def stores(tmp_path):
    return Store(tmp_path / "nv.sqlite"), LimitsStore(tmp_path / "limits.sqlite")


def age(store: Store, key: str, ago: int) -> None:
    store.db.execute("UPDATE kv_day SET day = ? WHERE k = ?", (day(ago), key))
    store.db.commit()


def test_deletes_at_thirty_days_and_keeps_newer(stores):
    cache, limits = stores
    for key, ago in (("new", 0), ("29", 29), ("30", 30), ("45", 45)):
        cache.put(key, "v")
        age(cache, key, ago)
        limits.increment_device("d", day(ago))
    limits.add_spend(0.5, day(45))
    lines = []
    Retention(30, cache, limits, report=lines.append).run_once()
    assert [k for k in ("new", "29", "30", "45") if cache.get(k)] == ["new", "29"]
    assert [limits.device_count("d", day(a)) for a in (0, 29, 30, 45)] == [1, 1, 0, 0]
    assert limits.spend_today(day(45)) == 0.5
    assert lines == ["retention: 2 cached results deleted", "retention: 2 device counts deleted"]


def test_entries_of_an_older_build_count_from_the_first_service_day(stores):
    cache, _ = stores
    cache.db.execute("INSERT INTO kv VALUES ('old', 'v')")
    cache.db.commit()
    assert cache.purge(date(2026, 12, 5)) == 0
    assert cache.get("old") == "v"
    assert cache.purge(date(2026, 12, 6)) == 1
    assert cache.get("old") is None


def test_an_entry_written_again_starts_a_new_period(stores):
    cache, _ = stores
    cache.put("k", "v1")
    age(cache, "k", 40)
    cache.put("k", "v2")
    assert cache.purge(date.fromisoformat(day(30))) == 0
    assert cache.get("k") == "v2"


def test_purges_more_than_one_batch(stores):
    cache, _ = stores
    for i in range(PURGE_BATCH + 3):
        cache.db.execute("INSERT INTO kv VALUES (?, ?)", (str(i), "v"))
    cache.db.commit()
    assert cache.purge(date(2026, 12, 31)) == PURGE_BATCH + 3
    assert cache.db.execute("SELECT count(*) FROM kv").fetchone() == (0,)


def test_a_deleted_result_is_overwritten_in_the_file(tmp_path):
    path = tmp_path / "nv.sqlite"
    cache = Store(path)
    for i in range(20):
        cache.put(str(i), f"SECRETQUESTION{i} " * 200)
    assert b"SECRETQUESTION" in path.read_bytes()
    assert cache.purge(date(2099, 1, 1)) == 20
    assert b"SECRETQUESTION" not in path.read_bytes()


def test_a_failure_is_reported_by_type_and_the_rest_still_runs(stores):
    _, limits = stores
    limits.increment_device("d", day(31))

    class Broken:
        def purge(self, last_day):
            raise RuntimeError("a question")

    lines = []
    Retention(30, Broken(), limits, report=lines.append).run_once()
    assert lines == ["retention: cached results failed: RuntimeError", "retention: 1 device counts deleted"]


def test_off_without_the_variable_and_never_zero(stores, monkeypatch):
    monkeypatch.delenv("FIQH_RETENTION_DAYS", raising=False)
    assert Retention.from_env(*stores, report=print) is None
    monkeypatch.setenv("FIQH_RETENTION_DAYS", "0")
    with pytest.raises(ValueError):
        Retention.from_env(*stores, report=print)

"""Parity of (collection, hadith number) between this spike's corpora and the app's hadith_entries (read-only SELECT).

Prints counts per collection and the first differing keys (slug and number only, never text). Rows with empty text
are the app's «unavailable» placeholders and are not in the spike's corpora by design; they are counted apart.
Credentials come from the environment (MYSQL_PWD); nothing is printed or stored.
Usage: uv run python check_hadith_numbers.py [--host 127.0.0.1] [--user quran] [--db quran]
"""

import argparse
import os
import subprocess
from collections import Counter, defaultdict

from core.hadith_corpus import HadithCorpus

QUERY = (
    "SELECT c.slug, e.hadith_number, IF(e.text_ar = '', 0, 1) "
    "FROM hadith_entries e JOIN hadith_collections c ON c.resource_id = e.resource_id"
)


def db_rows(host: str, user: str, db: str) -> list[tuple[str, str, bool]]:
    env = {**os.environ, "MYSQL_PWD": os.environ.get("MYSQL_PWD", "quran")}
    out = subprocess.run(
        ["mysql", "-h", host, "-u", user, db, "-N", "-B", "-e", QUERY],
        env=env, capture_output=True, text=True, check=True,
    ).stdout  # fmt: skip
    rows = []
    for line in out.splitlines():
        slug, number, has_text = line.split("\t")
        rows.append((slug, number, has_text == "1"))
    return rows


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--host", default="127.0.0.1")
    p.add_argument("--user", default="quran")
    p.add_argument("--db", default="quran")
    opts = p.parse_args()

    spike = {(e.collection, e.number) for e in HadithCorpus()}
    db_all = db_rows(opts.host, opts.user, opts.db)
    db = {(s, n) for s, n, t in db_all if t}
    db_empty = {(s, n) for s, n, t in db_all if not t}

    per = defaultdict(Counter)
    for k in spike:
        per[k[0]]["spike"] += 1
        per[k[0]]["match" if k in db else "spike_only"] += 1
    for k in db:
        if k not in spike:
            per[k[0]]["db_only"] += 1
    for k in db_empty:
        per[k[0]]["db_empty_text"] += 1

    print(f"{'collection':<16}{'spike':>8}{'match':>8}{'spike_only':>12}{'db_only':>9}{'db_empty':>10}")
    for slug in sorted(per):
        c = per[slug]
        print(f"{slug:<16}{c['spike']:>8}{c['match']:>8}{c['spike_only']:>12}{c['db_only']:>9}{c['db_empty_text']:>10}")
    tot = Counter()
    for c in per.values():
        tot.update(c)
    print(
        f"{'TOTAL':<16}{tot['spike']:>8}{tot['match']:>8}{tot['spike_only']:>12}{tot['db_only']:>9}{tot['db_empty_text']:>10}"
    )
    for label, keys in (("spike_only", sorted(spike - db)), ("db_only", sorted(db - spike))):
        print(f"first {label} keys (slug, number): {keys[:10]}")


if __name__ == "__main__":
    main()

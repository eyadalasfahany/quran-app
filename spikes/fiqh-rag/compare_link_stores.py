"""The gate before a new quote-link store goes live (fiqh-links.yml): every passage in the live store must keep exactly
its row (link count, hash and links) in the new one. New passages may add rows; none may change or vanish. No API.

    uv run python compare_link_stores.py OLD.sqlite NEW.sqlite
"""

import sqlite3
import sys

COLUMNS = "passage_id, n, h, links"


def main(old_path: str, new_path: str) -> int:
    db = sqlite3.connect(new_path)
    db.execute("ATTACH ? AS old", (old_path,))
    old = db.execute("SELECT COUNT(*) FROM old.passage_links").fetchone()[0]
    new = db.execute("SELECT COUNT(*) FROM passage_links").fetchone()[0]
    differ = db.execute(
        f"SELECT COUNT(*) FROM (SELECT {COLUMNS} FROM old.passage_links EXCEPT SELECT {COLUMNS} FROM passage_links)"
    ).fetchone()[0]
    print(f"live store {old:,} passages with links; new store {new:,}; live rows missing or changed in the new: {differ:,}")
    return 1 if differ else 0


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    sys.exit(main(sys.argv[1], sys.argv[2]))

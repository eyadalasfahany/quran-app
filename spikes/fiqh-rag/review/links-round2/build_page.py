"""Builds the developer's round 2 review page (review/links-round2-review.html) from items.json and scores.json.
One card per link: the passage words around it with the linked words marked, the ayah it opens, the readers'
outcome; the developer marks each link right or wrong (saved by the page's db). The page holds no secret."""

import json
from pathlib import Path

HERE = Path(__file__).parent
OUT = HERE.parent / "links-round2-review.html"


def main() -> None:
    items = json.loads((HERE / "items.json").read_text(encoding="utf-8"))
    outcome = json.loads((HERE / "scores.json").read_text(encoding="utf-8"))["outcome"]
    data = [{"id": i["id"], "book": i["book"], "ref": i["pieces"][0]["verse_key"], "split": "split_runs" in i["strata"],
             "before": i["context_before"], "linked": i["linked_text"], "after": i["context_after"],
             "ayah": i["pieces"][0]["target_text"], "readers": outcome[i["id"]]} for i in items]
    payload = json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")
    html = (HERE / "page_template.html").read_text(encoding="utf-8").replace("__DATA__", payload)
    OUT.write_text(html, encoding="utf-8")
    print(f"{OUT.name}: {len(data)} links, {OUT.stat().st_size} bytes")


if __name__ == "__main__":
    main()

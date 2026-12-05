"""The developer's review of the library labels: one item per reader pick (an expected entry with «labelled_by»), which
the developer marks PASS or FAIL, as grader_labels.json does for quotes.

A FAIL mark removes that pick from the library sets when build_library_labels.py rebuilds them. A confirmed entry (no
«labelled_by») is never touched. Keys are «<set tag><case number, 2 digits>-<branch>-<passage id>», the set tag being
«d» for the evalset-based set and «h» for the heldout-based one.
"""

from copy import deepcopy

BRANCH_ORDER = ("hanafi", "maliki", "shafii", "hanbali")


def entry_key(tag: str, number: int, branch: str, passage_id: str) -> str:
    return f"{tag}{number:02d}-{branch}-{passage_id}"


def review_items(cases_by_set: dict[str, list]) -> list[dict]:
    """One item per expected entry with «labelled_by», across the sets, sorted: unsure first, then set, case number,
    branch (hanafi, maliki, shafii, hanbali), then the entry's place in the expected list."""
    found = []
    for tag in sorted(cases_by_set):
        for number, case in enumerate(cases_by_set[tag], start=1):
            for branch in BRANCH_ORDER:
                for position, entry in enumerate(case["expected"].get(branch, [])):
                    if "labelled_by" not in entry:
                        continue
                    item = {
                        "key": entry_key(tag, number, branch, entry["id"]),
                        "label": None,
                        "developer_note": "",
                        "proposed_label": "PASS",
                        "unsure": bool(entry.get("unsure", False)),
                        "via": entry.get("via", "reader pick"),
                        "question": case["question"],
                        "branch": branch,
                        "citation": f"{entry['book']} {entry['volume']}/{entry['page']}",
                        "passage_id": entry["id"],
                        "reason": entry["reason"],
                        "answer": entry["answer"],
                        "web_sources": entry.get("web_sources", []),
                    }
                    found.append(((not item["unsure"], tag, number, BRANCH_ORDER.index(branch), position), item))
    keys = [item["key"] for _, item in found]
    if len(keys) != len(set(keys)):
        raise ValueError(
            "two reader picks share a review key: " + ", ".join(sorted({k for k in keys if keys.count(k) > 1}))
        )
    return [item for _, item in sorted(found, key=lambda pair: pair[0])]


def merge_marks(items: list[dict], previous: list[dict]) -> list[dict]:
    """The items with the developer's label and note kept from the previous file. A previous item whose key is no
    longer produced is kept at the end with «stale»: true only if it has a label; an unmarked one is dropped."""
    marks = {old["key"]: old for old in previous}
    merged = []
    for item in items:
        old = marks.get(item["key"])
        if old is not None:
            item = {**item, "label": old.get("label"), "developer_note": old.get("developer_note", "")}
        merged.append(item)
    produced = {item["key"] for item in items}
    for old in previous:
        if old["key"] not in produced and old.get("label") is not None:
            merged.append({**old, "stale": True})
    return merged


def apply_marks(cases_by_set: dict[str, list], items: list[dict]) -> tuple[dict[str, list], int]:
    """A copy of the sets without every reader pick the developer marked FAIL, and how many were removed. PASS and
    unmarked picks stay; entries without «labelled_by» are never removed. The input is not changed."""
    fails = {item["key"] for item in items if item.get("label") == "FAIL"}
    out = deepcopy(cases_by_set)
    removed = 0
    for tag, cases in out.items():
        for number, case in enumerate(cases, start=1):
            for branch in list(case["expected"]):
                kept = []
                for entry in case["expected"][branch]:
                    if "labelled_by" in entry and entry_key(tag, number, branch, entry["id"]) in fails:
                        removed += 1
                    else:
                        kept.append(entry)
                case["expected"][branch] = kept
    return out, removed

"""The developer's review of the library labels: items, key format, sort order, marks kept across rebuilds, FAIL picks
removed and nothing else. In-memory sets with placeholder text only; no network, no index."""

import json
from copy import deepcopy

from core.label_review import apply_marks, entry_key, merge_marks, review_items

TEXT = "نص تجريبي — ليس حكمًا"
LABEL = {"labelled_by": "fixture reader"}


def pick(pid, **extra):
    return {
        "id": pid,
        "volume": "1",
        "page": "2",
        "book": "tiny",
        "reason": TEXT,
        "answer": [TEXT],
        "unsure": False,
        **LABEL,
        **extra,
    }


def confirmed(pid):
    return {"id": pid, "volume": "1", "page": "3", "reason": TEXT, "answer": [TEXT], "unsure": False}


def sets():
    case1 = {
        "question": "سؤال تجريبي ١",
        "expected": {
            "hanafi": [confirmed("tiny-1.3-1"), pick("tiny-1.2-1", unsure=True), pick("tiny-1.4-1")],
            "maliki": [],
            "shafii": [pick("tiny-1.5-1", via="found by reading")],
            "hanbali": [],
        },
    }
    case2 = {
        "question": "سؤال تجريبي ٢",
        "expected": {
            "hanafi": [pick("tiny-2.1-1")],
            "maliki": [pick("tiny-2.6-1", unsure=True)],
            "shafii": [],
            "hanbali": [],
        },
    }
    return {"d": [case1, case2], "h": [deepcopy(case2)]}


def test_items_only_for_labelled_entries():
    items = review_items(sets())
    ids = [i["passage_id"] for i in items]
    assert "tiny-1.3-1" not in ids  # the confirmed entry
    assert len(items) == 7
    assert all(i["label"] is None and i["proposed_label"] == "PASS" and i["developer_note"] == "" for i in items)


def test_key_format_and_fields():
    items = {i["key"]: i for i in review_items(sets())}
    assert entry_key("d", 1, "hanafi", "tiny-1.4-1") == "d01-hanafi-tiny-1.4-1"
    item = items["d01-hanafi-tiny-1.4-1"]
    assert item["citation"] == "tiny 1/2"
    assert item["question"] == "سؤال تجريبي ١"
    assert item["branch"] == "hanafi" and item["passage_id"] == "tiny-1.4-1"
    assert item["via"] == "reader pick" and item["web_sources"] == []
    assert item["answer"] == [TEXT] and item["reason"] == TEXT
    assert items["d01-shafii-tiny-1.5-1"]["via"] == "found by reading"
    assert "h01-hanafi-tiny-2.1-1" in items


def test_sort_puts_unsure_first_then_set_case_branch_and_list_order():
    keys = [i["key"] for i in review_items(sets())]
    assert keys == [
        "d01-hanafi-tiny-1.2-1",  # unsure first
        "d02-maliki-tiny-2.6-1",
        "h01-maliki-tiny-2.6-1",
        "d01-hanafi-tiny-1.4-1",
        "d01-shafii-tiny-1.5-1",
        "d02-hanafi-tiny-2.1-1",
        "h01-hanafi-tiny-2.1-1",
    ]


def test_merge_keeps_marks_flags_a_marked_stale_item_and_drops_an_unmarked_one():
    items = review_items(sets())
    previous = [
        {**items[0], "label": "FAIL", "developer_note": "ملاحظة تجريبية"},
        {**items[1], "label": None},
        {**items[2], "key": "d09-hanafi-gone", "label": "PASS", "developer_note": "x"},
        {**items[3], "key": "d09-maliki-gone", "label": None},
    ]
    merged = merge_marks(items, previous)
    first = merged[0]
    assert first["key"] == items[0]["key"]
    assert first["label"] == "FAIL" and first["developer_note"] == "ملاحظة تجريبية"
    assert merged[1]["label"] is None
    stale = [m for m in merged if m.get("stale")]
    assert [m["key"] for m in stale] == ["d09-hanafi-gone"]
    assert stale[0]["label"] == "PASS" and merged[-1] is stale[0]
    assert not any(m["key"] == "d09-maliki-gone" for m in merged)


def test_apply_marks_removes_only_fail_marked_reader_picks_and_does_not_mutate():
    cases = sets()
    before = deepcopy(cases)
    items = review_items(cases)
    for item in items:
        if item["key"] in ("d01-hanafi-tiny-1.4-1", "d01-hanafi-tiny-1.2-1"):
            item["label"] = "FAIL"
        elif item["key"] == "d02-maliki-tiny-2.6-1":
            item["label"] = "PASS"
    out, removed = apply_marks(cases, items)
    assert removed == 2
    assert cases == before  # input unchanged
    assert [e["id"] for e in out["d"][0]["expected"]["hanafi"]] == ["tiny-1.3-1"]  # the confirmed entry stays
    assert [e["id"] for e in out["d"][0]["expected"]["shafii"]] == ["tiny-1.5-1"]
    assert [e["id"] for e in out["d"][1]["expected"]["maliki"]] == ["tiny-2.6-1"]
    assert [e["id"] for e in out["h"][0]["expected"]["hanafi"]] == ["tiny-2.1-1"]  # other set, no mark


def test_apply_marks_never_removes_a_confirmed_entry_even_with_a_matching_key():
    cases = sets()
    fake = [{"key": "d01-hanafi-tiny-1.3-1", "label": "FAIL"}]
    out, removed = apply_marks(cases, fake)
    assert removed == 0
    assert out == cases


def test_rebuilding_twice_without_marks_gives_the_same_file_content():
    first = merge_marks(review_items(sets()), [])
    text_one = json.dumps(first, ensure_ascii=False, indent=2) + "\n"
    previous = json.loads(text_one)
    second = merge_marks(review_items(sets()), previous)
    text_two = json.dumps(second, ensure_ascii=False, indent=2) + "\n"
    assert text_one == text_two

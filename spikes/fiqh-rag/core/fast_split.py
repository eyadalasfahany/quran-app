"""Fast mode's quotes, split back by madhhab (ADR 0114): the one fast run becomes one result per selected branch.

Each kept quote goes to its passage's branch (core/branches.py `branch_of`), in the order the picker kept them, with
the evidence lookup. So numbering, the summary check, the payload and the app read a fast answer as they read a detailed one,
and a branch with no quote is present and empty. Nothing in a quote is changed.
"""

from core.branches import branch_of

# lookups every split result needs to cite its quotes; `evidence` is keyed by passage and quote, not by position
SHARED = ("passages", "shown", "shown_parts", "windows", "evidence", "before")


def split_fast(result: dict, sections: list[str]) -> dict[str, dict]:
    """{branch: result} for every selected section, from the fast run's result."""
    passages = {**{p.id: p for p in result.get("passages", [])}, **result.get("shown", {})}
    kept = result.get("kept", [])
    out = {
        b: {"question": result.get("question", ""), "branch": b, "kept": [], "dropped": [], "rejected": []}
        for b in sections
    }
    for b in sections:
        out[b].update({key: result[key] for key in SHARED if key in result})
    for claim in kept:
        branch = branch_of(passages[claim.passage_id])
        if branch not in out:  # a quote from a source outside the selection cannot be shown (never expected)
            continue
        out[branch]["kept"].append(claim)
    if sections:  # the run's own counts and error stay visible once, on the first section
        first = out[sections[0]]
        first["dropped"], first["rejected"] = list(result.get("dropped", [])), list(result.get("rejected", []))
        if result.get("error"):
            first["error"] = result["error"]
    return out

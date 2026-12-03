"""The summary checks that need no model: every sentence cites shown quotes, a sentence about a madhhab cites that
madhhab's quotes and no other's, and every branch with quotes is covered (a per-sentence check cannot see an
omitted view). Returns the problems; any problem drops the whole summary."""

import re

from core.claim import Claim
from core.summary import Summary


def summary_problems(summary: Summary, numbered: list[tuple[int, str, Claim]]) -> list[str]:
    branch_of = {n: b for n, b, _ in numbered}
    problems: list[str] = []
    if not summary.sentences:
        return ["empty summary"]
    for i, s in enumerate(summary.sentences, 1):
        if not s.cites:
            problems.append(f"sentence {i}: no citation")
        if not s.about:
            problems.append(f"sentence {i}: names no madhhab")
        unknown = [n for n in s.cites if n not in branch_of]
        if unknown:
            problems.append(f"sentence {i}: cites quotes not shown {unknown}")
        cited = {branch_of[n] for n in s.cites if n in branch_of}
        if missing := [b for b in s.about if b not in cited]:
            problems.append(f"sentence {i}: speaks about {missing} without citing their quotes")
        if extra := sorted(cited - set(s.about)):
            problems.append(f"sentence {i}: cites quotes of {extra} it does not speak about")
        if re.search(r"\[\s*\d", s.text):
            problems.append(f"sentence {i}: quote numbers inside the text")
    covered = {b for s in summary.sentences for b in s.about}
    if left := sorted(set(branch_of.values()) - covered):
        problems.append(f"not covered: {left}")
    return problems

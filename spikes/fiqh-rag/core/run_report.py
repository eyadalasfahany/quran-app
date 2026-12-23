"""The extra words on a run's report line (serve.py prints it): where the time went and what became of the summary.
Codes and seconds only: never the question, a quote or the summary's text (the error's first words are its kind)."""

from core.node_timing import NodeTiming


def slowest(nodes: list[NodeTiming], top: int = 6) -> str:
    """Each graph node's longest run (branches run in parallel, so the longest is what the reader waits for)."""
    longest: dict[str, float] = {}
    for n in nodes:
        longest[n.node] = max(longest.get(n.node, 0.0), n.seconds)
    ranked = sorted(longest.items(), key=lambda item: -item[1])[:top]
    return ", ".join(f"{name} {seconds:.1f}s" for name, seconds in ranked)


def summary_outcome(state: dict) -> str:
    if state.get("summary") is not None:
        return "summary shown"
    error = state.get("summary_error")
    if not error:
        return "no summary"
    return f"summary dropped ({error.split(':')[0][:40]})"

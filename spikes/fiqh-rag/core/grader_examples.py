"""Labelled examples for the answer grader's prompt: few-shot examples drawn from the developer's own labels.

Why (developer, 5 Dec 2026): the grader kept too few right quotes. Option 2 is few-shot examples: the grader sees
labelled examples of the same rubric before it judges. Research: in-context examples (Brown et al. 2020,
arXiv 2005.14165); balance the labels and fix their order, since models lean to the majority label and to the last
example (Zhao et al. 2021, arXiv 2102.09690); few-shot judge prompts (Zheng et al. 2023, arXiv 2306.05685).

Two conditions from the developer: a question is never shown its own examples, and held-out questions get examples
only from the dev labels (grader_labels.json), and are measured once. Examples are drawn at random with a fixed seed,
never picked by which ones help: that would tune on the answers. Same inputs give the same examples on every run."""

import random
from itertools import zip_longest

from core.grader_example import GraderExample


class GraderExamples:
    def __init__(self, rows: list[dict], per_label: int = 3, seed: int = 0):
        self.rows = rows
        self.per_label = per_label
        self.seed = seed

    def _draw(self, pool: list[dict], label: str, asked: str) -> list[GraderExample]:
        """`per_label` rows with this label (fewer if the pool has fewer), drawn with a seed made from the seed
        and the question. The pool is sorted by id first, so the same inputs always give the same draw."""
        same = sorted((r for r in pool if r["label"] == label), key=lambda r: r["id"])
        rng = random.Random(f"{self.seed}|{asked}")
        picked = rng.sample(same, min(self.per_label, len(same)))
        return [GraderExample(question=r["question"], quote=r["quote"], accepted=label == "PASS") for r in picked]

    def for_question(self, question: str) -> list[GraderExample]:
        """The examples for one question: never a row of the same question, alternating FAIL and PASS (leftovers
        of the longer list come last)."""
        asked = question.strip()
        pool = [r for r in self.rows if r["question"].strip() != asked]
        fails = self._draw(pool, "FAIL", asked)
        passes = self._draw(pool, "PASS", asked)
        return [e for pair in zip_longest(fails, passes) for e in pair if e is not None]

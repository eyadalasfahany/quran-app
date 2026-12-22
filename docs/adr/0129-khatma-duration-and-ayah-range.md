# 0129 — Khatma: keep progress on a duration change, and show today's ayahs

Date: 2026-12-22 · Status: accepted (developer, 22 Dec 2026) · Amends `docs/plans/phase-4/step-03-khatma-planner.md`. Items 1 and 5 amended by ADR 0130.

## Context

Changing the duration of an active khatma started a new plan and abandoned the old one, so the reader lost their progress. The daily card gave only a page count. The daily target also shrank as the reader logged pages, and marking any ayah on page 604 completed the khatma.

## Decision

1. **A duration change keeps the plan.** Only `duration_days` changes; the start date and logs stay. The chosen number of days counts from today, so the stored value is the days already elapsed plus the chosen days. On day 12 of a plan, choosing 60 stores 71. Changing the start point still starts a new plan.
2. **The daily card shows today's ayahs**: the ayah count, and the range from the first ayah to the last. Frame: `KhatmaWirdRange`.
3. **The target stays in pages.** Ayah lengths vary too much for an even daily split. The range runs from the ayah after the last marker set before today to the last ayah of today's final page.
4. **The target and the range are fixed for the day.** They are set by what was left at the start of the day.
5. **Only the last ayah (An-Nas 114:6) completes a khatma.** Marking a later ayah on a page already counted moves the marker without adding pages.

## Consequences

- No schema change and no native change, so this can ship as an EAS Update.
- After a duration change the total may match none of the duration options, so none is selected, and the plan is named by its total («ختمة ٧١ يومًا»).
- A khatma can show 100% while still active, until its last ayah is marked.

# Rules for every rewards brief (R4 to R10)

- Branch `feature/rewards`. **Do not commit, push, install a package, or run `expo install`.** No native change.
- `export PATH="/opt/node26/bin:$PATH"` first (the default node is too old). Work from `apps/mobile`.
- Other agents work in the same tree at the same time. **Edit only the files your brief lists.** If you need another
  file changed, say so in your report. Never run `git stash`, `git checkout` or `git reset`.
- Read `apps/mobile/CLAUDE.md`, then follow the patterns of the files next to yours. TypeScript strict, no `any`.
- Local only (ADR 0027): no sync columns, no outbox, no network.
- Data access: raw SQL through `SqlExecutor` with an injectable `RewardsStore` (`features/rewards/data/activity-repository.ts`).
  Tests use `jest/azkar-test-db.ts` (`openAzkarUserDb()`, `at()`), as `activity-repository.test.ts` does.
- Metric names come only from `features/rewards/data/metrics.ts`.
- A recording failure is caught and `console.warn`ed. It never breaks the feature that reported it.
- UI strings only in `src/core/i18n/locales/{ar,en}.json`; numbers through `formatNumber`.
- Gates before you report: `npx tsc --noEmit`, `npx eslint <your files>`, `npx jest <your folders>`. Report the real output,
  every deviation from the brief, and everything you were not able to do.

import { i18n } from '@/core/i18n';

import { buildGuideIndex, type GuideIndex } from './guideIndex';
import { searchGuides } from './guideSearch';
import { queryWords } from './normalizedText';

// The speed budget (ADR 0159 §5): no slice of the index build holds the JS thread for long, and a search of the guides is
// quick once the index is ready. The numbers are printed so a slowdown shows in the log.
// The ceilings are loose on purpose: a busy CI machine must not fail the run. Measured alone, a slice takes a few ms.
const SLICE_BUDGET_MS = 150;
const SEARCH_BUDGET_MS = 50;

/** Times the gaps between the build's yields: each gap is one slice of work on the thread. */
async function buildTimed(): Promise<{ index: GuideIndex; slices: number[] }> {
  const slices: number[] = [];
  let last = performance.now();
  const index = await buildGuideIndex((key) => String(i18n.t(key as never)), {
    yieldTurn: async () => {
      const now = performance.now();
      slices.push(now - last);
      last = performance.now();
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    },
  });
  slices.push(performance.now() - last);
  return { index, slices };
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

describe('global search speed', () => {
  let built: { index: GuideIndex; slices: number[] };

  beforeAll(async () => {
    await i18n.changeLanguage('ar');
    built = await buildTimed();
  });

  it('builds the guide index in slices, none longer than the budget', () => {
    const longest = Math.max(...built.slices);
    console.log(
      `guide index: ${built.index.entries.length} entries, ${built.slices.length} slices, longest slice ${longest.toFixed(1)} ms, total ${built.slices.reduce((sum, value) => sum + value, 0).toFixed(1)} ms`,
    );
    expect(built.slices.length).toBeGreaterThan(1);
    expect(longest).toBeLessThanOrEqual(SLICE_BUDGET_MS);
  });

  it('searches the guides in under the budget (median of 20)', () => {
    const tokens = queryWords('الحج');
    const times: number[] = [];
    for (let run = 0; run < 20; run += 1) {
      const start = performance.now();
      searchGuides(built.index, tokens, 50);
      times.push(performance.now() - start);
    }
    const middle = median(times);
    console.log(`guides search: median ${middle.toFixed(2)} ms of 20 runs, ${built.index.entries.length} entries`);
    expect(middle).toBeLessThan(SEARCH_BUDGET_MS);
  });
});

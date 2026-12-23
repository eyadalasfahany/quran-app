import { act, render } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import type { Celebration, RewardsView, StreaksView } from './contract';

import { createHarness, type Harness } from './__fixtures__/engine-harness';
import { finishCelebration, resetRewardsStore, useCelebration, useRewards, useStreaks } from './rewards-store';
import { currentEngine } from './hub';
import { startRewards } from './runtime';

/** Lets the engine's start-up (a few promise hops) and React's re-render finish inside `act`. */
async function flush(): Promise<void> {
  await act(async () => {
    for (let i = 0; i < 10; i += 1) {
      await Promise.resolve();
    }
  });
}

type Seen = { rewards: RewardsView | null; streaks: StreaksView | null; celebration: Celebration | null };

/** Renders the three hooks and hands what the render read to `onRead`. */
function Probe({ onRead }: { onRead: (values: Seen) => void }): ReactElement | null {
  onRead({ rewards: useRewards(), streaks: useStreaks(), celebration: useCelebration() });
  return null;
}

describe('startRewards and the hooks', () => {
  let h: Harness;
  let seen: { current: Seen };

  // Real timers: these tests read the views through React's scheduler, and need no clock.
  beforeEach(() => {
    h = createHarness();
    seen = { current: { rewards: null, streaks: null, celebration: null } };
  });

  afterEach(() => {
    h.database.close();
  });

  async function mount(): Promise<void> {
    await act(async () => {
      await render(<Probe onRead={(values) => (seen.current = values)} />);
    });
  }

  it('is idempotent: a second start keeps the running runtime, and its stop ends it', async () => {
    const stop = startRewards(h.deps);
    const engine = currentEngine();
    await flush();
    const again = startRewards(h.deps);
    expect(currentEngine()).toBe(engine);

    again();
    expect(engine?.isRunning()).toBe(false);
    expect(currentEngine()).toBeNull();
    stop();
  });

  it('gives the screens nothing until the runtime is up, then the views', async () => {
    await mount();
    expect(seen.current.rewards).toBeNull();
    expect(seen.current.streaks).toBeNull();

    const stop = startRewards(h.deps);
    await flush();
    expect(seen.current.rewards).not.toBeNull();
    expect(seen.current.streaks?.reading.current).toBe(0);
    stop();
  });

  it('shows the backfill summary through useCelebration until it is finished', async () => {
    h.completeSession('morning', new Date(2026, 0, 7, 8, 0).getTime(), '2026-01-07');
    await mount();
    const stop = startRewards(h.deps);
    await flush();
    const shown = seen.current.celebration;
    expect(shown?.kind).toBe('backfill');

    finishCelebration(shown as Celebration);
    await flush();
    expect(seen.current.celebration).toBeNull();
    stop();
  });

  it('forgets the views on reset, and reads the empty state again', async () => {
    await mount();
    const stop = startRewards(h.deps);
    await flush();
    expect(seen.current.rewards?.earnedCount).toBe(0);

    h.database.exec('DELETE FROM activity_days; DELETE FROM badges_earned;');
    resetRewardsStore();
    await flush();
    await flush();
    expect(seen.current.rewards?.earnedCount).toBe(0);
    stop();
  });
});

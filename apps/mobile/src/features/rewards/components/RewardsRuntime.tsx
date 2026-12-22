import { useEffect } from 'react';

import { startRewards } from '../state/runtime';

type Props = {
  /** True once the databases are ready. */
  enabled: boolean;
};

/** Runs the rewards runtime while mounted and enabled. It renders nothing. */
export function RewardsRuntime({ enabled }: Props): null {
  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    try {
      return startRewards();
    } catch (error) {
      // A database that does not open leaves the rewards empty; it never stops the app.
      console.warn('Rewards did not start.', error);
      return undefined;
    }
  }, [enabled]);
  return null;
}

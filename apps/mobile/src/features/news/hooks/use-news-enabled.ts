import { useEffect, useState } from 'react';

import { isNewsEnabled, subscribeNewsEnabled } from '../state';

/** The reader's «أخبار طيبة» choice, kept in step with every change made on this phone. */
export function useNewsEnabled(): boolean {
  const [enabled, setEnabled] = useState(isNewsEnabled);
  useEffect(() => subscribeNewsEnabled(() => setEnabled(isNewsEnabled())), []);
  return enabled;
}

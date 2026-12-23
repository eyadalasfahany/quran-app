import { useMemo } from 'react';

import { useKhatmaViews } from '@/features/khatma/hooks/useKhatmaViews';

import { homeWirdFor, type HomeWird } from '../data/home-wird';

export type { HomeWird } from '../data/home-wird';

/** The leading khatma's wird. Null without a started khatma, or while the content database is not open. */
export function useHomeWird(): HomeWird | null {
  const views = useKhatmaViews();

  return useMemo(() => homeWirdFor(views), [views]);
}

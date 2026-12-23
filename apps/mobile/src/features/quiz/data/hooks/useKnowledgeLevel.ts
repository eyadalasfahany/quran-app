import { useMemo } from 'react';

import { useRewards } from '@/features/rewards/state/rewards-store';
import type { BadgeTier } from '@/features/rewards/data/catalog-types';

import { knowledgeLevel, type KnowledgeLevel } from '../level';

/** The knowledge level from the earned quiz medals (`quiz.` ids in the rewards view). */
export function useKnowledgeLevel(): KnowledgeLevel {
  const rewards = useRewards();
  return useMemo(() => {
    const tiers: BadgeTier[] = (rewards?.badges ?? [])
      .filter((badge) => badge.state === 'earned' && badge.def.id.startsWith('quiz.'))
      .map((badge) => badge.def.tier);
    return knowledgeLevel(tiers);
  }, [rewards]);
}

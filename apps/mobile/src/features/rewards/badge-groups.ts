import type { V2Tone } from '@/shared/ui/v2-tone';
import type { BadgeFamily } from './data/catalog-types';
import { BADGE_GROUPS, type BadgeGroupId } from './state/contract';

/** The filter group a family is shown under. Every family is in exactly one group (`contract.test.ts`). */
export function groupOfFamily(family: BadgeFamily): BadgeGroupId {
  const found = (Object.keys(BADGE_GROUPS) as BadgeGroupId[]).find((group) =>
    (BADGE_GROUPS[group] as readonly BadgeFamily[]).includes(family),
  );
  if (found === undefined) {
    throw new Error(`Badge family "${family}" is in no group.`);
  }
  return found;
}

export const BADGE_GROUP_IDS = Object.keys(BADGE_GROUPS) as BadgeGroupId[];

/** The tone of each group's section title (the frames' dot colours). */
export const GROUP_TONE: Record<BadgeGroupId, V2Tone> = {
  quran: 'green',
  streaks: 'gold',
  azkar: 'blue',
  hadith: 'rose',
  seerah: 'neutral',
  occasions: 'gold',
  explore: 'green',
};

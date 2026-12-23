import { renderHook } from '@testing-library/react-native';

import type { BadgeTier } from '@/features/rewards/data/catalog-types';
import { useRewards } from '@/features/rewards/state/rewards-store';

import { useKnowledgeLevel } from './useKnowledgeLevel';

jest.mock('@/features/rewards/state/rewards-store', () => ({ useRewards: jest.fn() }));

function badge(id: string, tier: BadgeTier, earned: boolean) {
  return { def: { id, tier }, state: earned ? 'earned' : 'locked', progress: { value: 0, target: 1, earned }, earnedAt: null };
}

describe('useKnowledgeLevel', () => {
  it('is level 1 with no rewards read yet', async () => {
    jest.mocked(useRewards).mockReturnValue(null);
    const { result } = await renderHook(() => useKnowledgeLevel());
    expect(result.current.level).toBe(1);
  });

  it('counts only the earned quiz medals', async () => {
    jest.mocked(useRewards).mockReturnValue({
      badges: [
        badge('quiz.run.3', 'bronze', true),
        badge('quiz.total.10', 'bronze', true),
        badge('quiz.run.5', 'bronze', false),
        badge('pages.total.1', 'gold', true),
      ],
    } as never);
    const { result } = await renderHook(() => useKnowledgeLevel());
    expect(result.current.counts).toEqual({ bronze: 2, silver: 0, gold: 0, platinum: 0 });
    expect(result.current.level).toBe(1);
    expect(result.current.fraction).toBeCloseTo(2 / 3);
  });
});

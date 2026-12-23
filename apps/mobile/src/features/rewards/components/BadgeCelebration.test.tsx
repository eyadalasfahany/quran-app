import * as Haptics from 'expo-haptics';
import { useReducedMotion } from 'react-native-reanimated';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { BadgeCelebration } from './BadgeCelebration';

jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success' },
}));
jest.mock('expo-file-system', () => jest.requireActual<typeof import('@/core/cache/cache-fake-file-system')>('@/core/cache/cache-fake-file-system'));
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual('react-native-reanimated'),
  __esModule: true,
  useReducedMotion: jest.fn(() => false),
}));

const reducedMotion = jest.mocked(useReducedMotion);
const HIDDEN = { includeHiddenElements: true } as const;

describe('BadgeCelebration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    reducedMotion.mockReturnValue(false);
  });

  it('shows the medal over the burst, with no label of its own (the sheet title is announced)', async () => {
    const view = await renderUi(<BadgeCelebration art="streak" testID="stage" tier="gold" />);

    expect(view.getByTestId('stage-medal', HIDDEN)).toBeTruthy();
    expect(view.getByTestId('stage-burst', HIDDEN)).toBeTruthy();
    expect(view.queryByRole('image')).toBeNull();
  });

  it('plays one success haptic when it appears', async () => {
    await renderUi(<BadgeCelebration art="streak" tier="gold" />);

    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.notificationAsync).toHaveBeenCalledWith('success');
  });

  it('keeps the haptic under Reduce Motion', async () => {
    reducedMotion.mockReturnValue(true);
    const view = await renderUi(<BadgeCelebration art="streak" testID="stage" tier="gold" />);

    expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
    expect(view.getByTestId('stage-medal', HIDDEN)).toBeTruthy();
  });

  it('does not throw when it unmounts while the pop is running', async () => {
    const view = await renderUi(<BadgeCelebration art="streak" tier="silver" />);

    expect(() => view.unmount()).not.toThrow();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/rewards/components/BadgeCelebration.tsx')).toEqual([]);
  });
});

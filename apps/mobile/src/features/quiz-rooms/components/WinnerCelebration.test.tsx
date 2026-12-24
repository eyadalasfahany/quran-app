import { screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { Text } from 'react-native';

import { renderUi } from '../../../../jest/render-ui';

import { WinnerCelebration } from './WinnerCelebration';

describe('WinnerCelebration', () => {
  it('draws the burst behind the trophy, and gives one success tap', async () => {
    const tap = jest.spyOn(Haptics, 'notificationAsync').mockResolvedValue();
    await renderUi(
      <WinnerCelebration testID="win">
        <Text>كأس</Text>
      </WinnerCelebration>,
    );
    expect(screen.getByText('كأس')).toBeTruthy();
    expect(screen.getByTestId('win')).toBeTruthy();
    expect(tap).toHaveBeenCalledTimes(1);
    expect(tap).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Success);
  });
});

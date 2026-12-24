import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { RoomSummaryRow } from './RoomSummaryRow';

describe('RoomSummaryRow', () => {
  it('shows the title and the game’s summary line, and opens on press', async () => {
    const onPress = jest.fn();
    await renderUi(<RoomSummaryRow onPress={onPress} summary="فردي · ضد الوقت · ١٠ أسئلة · ١٠ ثوانٍ" testID="row" title="خيارات اللعب" />);
    expect(screen.getByText('خيارات اللعب')).toBeTruthy();
    expect(screen.getByText('فردي · ضد الوقت · ١٠ أسئلة · ١٠ ثوانٍ')).toBeTruthy();
    fireEvent.press(screen.getByTestId('row'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

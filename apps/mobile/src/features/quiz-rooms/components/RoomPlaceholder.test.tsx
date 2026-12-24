import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { RoomPlaceholder } from './RoomPlaceholder';

describe('RoomPlaceholder', () => {
  it('renders a spinner with its test id by default', async () => {
    await renderUi(<RoomPlaceholder />);
    expect(screen.getByTestId('room-placeholder')).toBeTruthy();
  });

  it('takes its own test id', async () => {
    await renderUi(<RoomPlaceholder testID="other" />);
    expect(screen.getByTestId('other')).toBeTruthy();
  });
});

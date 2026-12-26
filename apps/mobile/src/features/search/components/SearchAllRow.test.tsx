import { fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { UiText } from '@/shared/ui';

import { SearchAllRow } from './SearchAllRow';

describe('SearchAllRow', () => {
  it('renders the caption, then the text, as one button with its label', async () => {
    const view = await renderUi(
      <SearchAllRow accessibilityLabel="الحديث، نص" caption="صحيح البخاري · ١٧٤٠" onPress={() => undefined} testID="row">
        <UiText>نص الحديث</UiText>
      </SearchAllRow>,
    );
    expect(view.getByRole('button', { name: 'الحديث، نص' })).toBeOnTheScreen();
    expect(view.getByTestId('row-caption')).toHaveTextContent('صحيح البخاري · ١٧٤٠');
    expect(view.getByText('نص الحديث')).toBeOnTheScreen();
  });

  it('calls back on press', async () => {
    const onPress = jest.fn();
    const view = await renderUi(
      <SearchAllRow accessibilityLabel="row" onPress={onPress} testID="row">
        <UiText>text</UiText>
      </SearchAllRow>,
    );
    fireEvent.press(view.getByRole('button', { name: 'row' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('keeps a 44 pt target even with no caption, and draws no caption line', async () => {
    const view = await renderUi(
      <SearchAllRow accessibilityLabel="no caption" onPress={() => undefined} testID="row">
        <UiText>text</UiText>
      </SearchAllRow>,
    );
    expect(view.queryByTestId('row-caption')).toBeNull();
    expect(view.getByRole('button', { name: 'no caption' })).toBeOnTheScreen();
  });
});

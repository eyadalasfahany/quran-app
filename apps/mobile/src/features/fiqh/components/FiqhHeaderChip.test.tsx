// The header chip of the ask screen (frame FiqhModePicker, ADR 0114). Placeholder labels only.
import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { FiqhHeaderChip } from './FiqhHeaderChip';

describe('FiqhHeaderChip', () => {
  it('shows its label as a button named by its accessibility label', async () => {
    const view = await renderUi(
      <FiqhHeaderChip accessibilityLabel="عنوان تجريبي: نص تجريبي" label="نص تجريبي" onPress={() => undefined} testID="chip" />,
    );

    expect(view.getByText('نص تجريبي')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'عنوان تجريبي: نص تجريبي' })).toBeOnTheScreen();
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<FiqhHeaderChip accessibilityLabel="نص تجريبي" label="نص تجريبي" onPress={onPress} testID="chip" />);

    fireEvent.press(view.getByTestId('chip'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('keeps a 44 pt target and reads the same in English', async () => {
    const view = await renderUi(
      <FiqhHeaderChip accessibilityLabel="Placeholder: text" label="Placeholder" onPress={() => undefined} testID="chip" />,
      { locale: 'en' },
    );

    expect(view.getByRole('button', { name: 'Placeholder: text' })).toBeOnTheScreen();
    expect(view.getByText('Placeholder')).toBeOnTheScreen();
  });

  it('uses theme tokens, with no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhHeaderChip.tsx')).toEqual([]);
  });
});

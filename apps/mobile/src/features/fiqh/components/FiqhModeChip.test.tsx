// The header chip that shows the answer mode (frame FiqhModePicker, ADR 0114).
import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { FiqhModeChip } from './FiqhModeChip';

describe('FiqhModeChip', () => {
  it('shows «مفصّل» and names the mode and that it opens the menu', async () => {
    const view = await renderUi(<FiqhModeChip mode="detailed" onPress={() => undefined} />);

    expect(view.getByText('مفصّل')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'طريقة الإجابة: مفصّل' })).toBeOnTheScreen();
  });

  it('shows «سريع» for the fast mode', async () => {
    const view = await renderUi(<FiqhModeChip mode="fast" onPress={() => undefined} />);

    expect(view.getByText('سريع')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'طريقة الإجابة: سريع' })).toBeOnTheScreen();
  });

  it('opens the menu when pressed', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<FiqhModeChip mode="fast" onPress={onPress} testID="mode-chip" />);

    fireEvent.press(view.getByRole('button', { name: 'طريقة الإجابة: سريع' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('reads in English', async () => {
    const view = await renderUi(<FiqhModeChip mode="detailed" onPress={() => undefined} />, { locale: 'en' });

    expect(view.getByText('Detailed')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Answer mode: Detailed' })).toBeOnTheScreen();
  });

  it('uses theme tokens, with no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhModeChip.tsx')).toEqual([]);
  });
});

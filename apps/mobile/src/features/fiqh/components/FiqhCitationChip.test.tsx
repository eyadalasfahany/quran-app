// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, renderUi } from '../../../../jest/render-ui';

import { FiqhCitationChip } from './FiqhCitationChip';

const CITATION = 'كتاب تجريبي ٣/١٢٤';

describe('FiqhCitationChip', () => {
  it('renders the citation as plain text when it has no handler', async () => {
    const view = await renderUi(<FiqhCitationChip label={CITATION} />);

    expect(view.getByText(CITATION)).toBeOnTheScreen();
    expect(view.queryByRole('button')).toBeNull();
  });

  it('is a button with the open-passage label when it has a handler', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<FiqhCitationChip label={CITATION} onPress={onPress} />);

    const button = view.getByRole('button', { name: `فتح المقطع: ${CITATION}` });
    fireEvent.press(button);

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('keeps a 44 pt hit area around the pill', async () => {
    const view = await renderUi(<FiqhCitationChip label={CITATION} onPress={() => undefined} testID="chip" />);

    expect(flatStyle(view.getByTestId('chip').props.style).minHeight).toBe(44);
  });

  it('reads the citation in English too', async () => {
    const view = await renderUi(<FiqhCitationChip label="Test book 3/124" onPress={() => undefined} />, { locale: 'en' });

    expect(view.getByRole('button', { name: 'Open the passage: Test book 3/124' })).toBeOnTheScreen();
  });

  it('draws its pill in theme tokens, not raw colours', async () => {
    await await renderUi(<FiqhCitationChip label={CITATION} />);

    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhCitationChip.tsx')).toEqual([]);
  });
});

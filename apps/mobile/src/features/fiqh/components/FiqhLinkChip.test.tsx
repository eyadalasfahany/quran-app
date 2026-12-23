// Frame FiqhChatAnswerLinks (screens/frames/fiqh).
import { act, fireEvent } from '@testing-library/react-native';

import { themes } from '@/core/theme';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, renderUi } from '../../../../jest/render-ui';

import { FiqhLinkChip } from './FiqhLinkChip';

// Placeholder labels only (ADR 0106).
const LABEL = 'آية · فصل تجريبي ١';
const colors = themes.light.colors;

describe('FiqhLinkChip', () => {
  it('is a button named by its label', async () => {
    const view = await renderUi(<FiqhLinkChip label={LABEL} onPress={() => undefined} />);

    expect(view.getByRole('button', { name: LABEL })).toBeOnTheScreen();
    expect(view.getByText(LABEL)).toBeOnTheScreen();
  });

  it('keeps a 44 pt hit area', async () => {
    const view = await renderUi(<FiqhLinkChip label={LABEL} onPress={() => undefined} testID="chip" />);

    const style = flatStyle(view.getByTestId('chip').props.style);
    expect(style.minHeight).toBe(44);
    expect(style.minWidth).toBe(44);
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<FiqhLinkChip label={LABEL} onPress={onPress} />);

    fireEvent.press(view.getByRole('button', { name: LABEL }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('draws the pressed look of the frame: fill-secondary and a brand border, then back', async () => {
    const view = await renderUi(<FiqhLinkChip label={LABEL} onPress={() => undefined} testID="chip" />);

    expect(flatStyle(view.getByTestId('chip-pill').props.style).backgroundColor).toBe(colors.surfaceRaised);

    await act(async () => {
      fireEvent(view.getByTestId('chip'), 'pressIn');
    });
    const pressed = flatStyle(view.getByTestId('chip-pill').props.style);
    expect(pressed.backgroundColor).toBe(colors.fillSecondary);
    expect(pressed.borderColor).toBe(colors.brand);

    await act(async () => {
      fireEvent(view.getByTestId('chip'), 'pressOut');
    });
    expect(flatStyle(view.getByTestId('chip-pill').props.style).backgroundColor).toBe(colors.surfaceRaised);
  });

  it('renders in English as well', async () => {
    const view = await renderUi(<FiqhLinkChip label="Verse · Test 1" onPress={() => undefined} />, { locale: 'en' });

    expect(view.getByRole('button', { name: 'Verse · Test 1' })).toBeOnTheScreen();
  });

  it('draws in theme tokens, not raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhLinkChip.tsx')).toEqual([]);
  });
});

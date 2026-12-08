// Frame FiqhChatAnswerLinks (screens/frames/fiqh).
import { act, fireEvent } from '@testing-library/react-native';

import { themes } from '@/core/theme';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, renderUi } from '../../../../jest/render-ui';

import { FiqhQuoteLink } from './FiqhQuoteLink';

// Placeholder text only (ADR 0106).
const TEXT = 'كلمات تجريبية';
const LABEL = 'آية · فصل تجريبي ١';
const colors = themes.light.colors;

describe('FiqhQuoteLink', () => {
  it('renders the linked words with the given colour and the brand underline', async () => {
    const view = await renderUi(
      <FiqhQuoteLink color={colors.ink} label={LABEL} onPress={() => undefined} testID="link" text={TEXT} />,
    );

    const style = flatStyle(view.getByTestId('link').props.style);
    expect(view.getByTestId('link').props.children).toBe(TEXT);
    expect(style.color).toBe(colors.ink);
    expect(style.textDecorationLine).toBe('underline');
    expect(style.textDecorationColor).toBe(colors.brand);
    expect(style.backgroundColor).toBeUndefined();
  });

  it('is a link with the reference label, not the quote text', async () => {
    const view = await renderUi(<FiqhQuoteLink color={colors.ink} label={LABEL} onPress={() => undefined} text={TEXT} />);

    expect(view.getByRole('link', { name: LABEL })).toBeOnTheScreen();
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<FiqhQuoteLink color={colors.ink} label={LABEL} onPress={onPress} text={TEXT} />);

    fireEvent.press(view.getByRole('link', { name: LABEL }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('takes the active highlight while pressed, and drops it on release', async () => {
    const view = await renderUi(
      <FiqhQuoteLink color={colors.ink} label={LABEL} onPress={() => undefined} testID="link" text={TEXT} />,
    );

    await act(async () => {
      view.getByTestId('link').props.onPressIn();
    });
    expect(flatStyle(view.getByTestId('link').props.style).backgroundColor).toBe(colors.highlightActive);

    await act(async () => {
      view.getByTestId('link').props.onPressOut();
    });
    expect(flatStyle(view.getByTestId('link').props.style).backgroundColor).toBeUndefined();
  });

  it('renders in Arabic and in English', async () => {
    const view = await renderUi(
      <FiqhQuoteLink color={colors.inkMuted} label="Verse · Test 1" onPress={() => undefined} testID="link" text="Test words" />,
      { locale: 'en' },
    );

    expect(view.getByRole('link', { name: 'Verse · Test 1' })).toBeOnTheScreen();
    expect(flatStyle(view.getByTestId('link').props.style).color).toBe(colors.inkMuted);
  });

  it('draws in theme tokens, not raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhQuoteLink.tsx')).toEqual([]);
  });
});

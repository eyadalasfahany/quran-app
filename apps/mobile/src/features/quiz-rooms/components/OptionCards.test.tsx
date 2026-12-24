import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { themes } from '@/core/theme';

import { renderUi } from '../../../../jest/render-ui';

import { OptionCards } from './OptionCards';

const ITEMS = [
  { key: 'timed' as const, title: 'ضد الوقت', line: 'لكل إجابة صحيحة نقطة' },
  { key: 'fastest' as const, title: 'الأسرع', line: 'أول إجابة صحيحة تأخذ النقطة' },
];

describe('OptionCards', () => {
  it('is a radio group of cards, with the chosen one checked', async () => {
    await renderUi(<OptionCards items={ITEMS} label="طريقة اللعب" onChange={() => undefined} value="timed" />);
    expect(screen.getByLabelText('طريقة اللعب')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'ضد الوقت، لكل إجابة صحيحة نقطة' }).props.accessibilityState.checked).toBe(true);
    expect(screen.getByRole('radio', { name: 'الأسرع، أول إجابة صحيحة تأخذ النقطة' }).props.accessibilityState.checked).toBe(false);
  });

  it('reports the card pressed', async () => {
    const onChange = jest.fn();
    await renderUi(<OptionCards items={ITEMS} label="طريقة اللعب" onChange={onChange} value="timed" />);
    fireEvent.press(screen.getByRole('radio', { name: 'الأسرع، أول إجابة صحيحة تأخذ النقطة' }));
    expect(onChange).toHaveBeenCalledWith('fastest');
  });
});

describe('OptionCards look', () => {
  it('draws the chosen card with the brand border and the others with the card stroke', async () => {
    await renderUi(<OptionCards items={ITEMS} label="طريقة اللعب" onChange={() => undefined} value="timed" />);
    const chosen = screen.getByTestId('option-cards-timed');
    const other = screen.getByTestId('option-cards-fastest');
    expect(StyleSheet.flatten(chosen.props.style).borderColor).toBe(themes.light.colors.brand);
    expect(StyleSheet.flatten(other.props.style).borderColor).toBe(themes.light.colors.cardStroke);
  });

  it('has no check circle, and speaks the choice in English too', async () => {
    await renderUi(<OptionCards items={[{ key: 'a' as const, title: 'Private', line: 'Only with the code' }]} label="Who" onChange={() => undefined} value="a" />, { locale: 'en' });
    expect(screen.getByRole('radio', { name: 'Private, Only with the code' }).props.accessibilityState.checked).toBe(true);
    expect(screen.queryByTestId('option-cards-a-check')).toBeNull();
  });
});

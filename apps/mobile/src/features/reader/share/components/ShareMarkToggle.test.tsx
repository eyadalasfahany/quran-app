import { act, fireEvent } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../../../jest/render-ui';

import { ShareMarkToggle } from './ShareMarkToggle';

const titles = {
  ar: 'إضافة «بواسطة تطبيق طيبة»',
  en: 'Add “via the Taybah app”',
} as const;

describe('ShareMarkToggle', () => {
  it.each(locales)('renders the title as a switch in %s', async (locale) => {
    const view = await renderUi(<ShareMarkToggle onChange={() => undefined} value />, { locale });

    expect(view.getByRole('switch', { name: titles[locale] })).toBeOnTheScreen();
  });

  it('sits in a card at least 52 points tall, with 14 points of side padding and none above or below', async () => {
    const view = await renderUi(<ShareMarkToggle onChange={() => undefined} value />, { locale: 'en' });
    const style = flatStyle(view.getByTestId('share-mark-card').props.style);

    expect(style.minHeight).toBe(52);
    expect(style.paddingHorizontal).toBe(14);
    expect(style.paddingVertical).toBe(0);
  });

  it('shows the switch on when the value is true', async () => {
    const view = await renderUi(<ShareMarkToggle onChange={() => undefined} value />, { locale: 'en' });

    expect(view.getByRole('switch', { checked: true })).toBeOnTheScreen();
  });

  it('shows the switch off when the value is false', async () => {
    const view = await renderUi(<ShareMarkToggle onChange={() => undefined} value={false} />, { locale: 'en' });

    expect(view.getByRole('switch', { checked: false })).toBeOnTheScreen();
  });

  it('calls onChange with the new value when toggled', async () => {
    const onChange = jest.fn();
    const view = await renderUi(<ShareMarkToggle onChange={onChange} value />, { locale: 'en' });

    await act(async () => {
      fireEvent(view.getByRole('switch', { name: 'Add “via the Taybah app”' }), 'valueChange', false);
    });

    expect(onChange).toHaveBeenCalledWith(false);
  });

  it('passes its test id to the switch', async () => {
    const view = await renderUi(<ShareMarkToggle onChange={() => undefined} testID="mark-x" value />, { locale: 'en' });

    expect(view.getByTestId('mark-x')).toBeOnTheScreen();
  });
});

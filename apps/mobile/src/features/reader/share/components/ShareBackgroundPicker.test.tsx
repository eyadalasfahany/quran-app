import { shareCardBackgroundKeys } from '@quran/design-tokens';
import { act, fireEvent } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../../../jest/render-ui';

import { ShareBackgroundPicker } from './ShareBackgroundPicker';

const names = {
  ar: ['أبيض', 'أسود', 'أخضر', 'كحلي', 'كريمي', 'خوخي'],
  en: ['White', 'Black', 'Green', 'Navy', 'Cream', 'Peach'],
} as const;

describe('ShareBackgroundPicker', () => {
  it('renders six radio buttons in the order of the background keys', async () => {
    const view = await renderUi(<ShareBackgroundPicker onChange={() => undefined} value="green" />, { locale: 'en' });

    const radios = view.getAllByRole('radio');
    expect(radios).toHaveLength(shareCardBackgroundKeys.length);
    expect(radios.map((radio) => radio.props.accessibilityLabel)).toEqual(names.en);
  });

  it('marks only the selected background as checked', async () => {
    const view = await renderUi(<ShareBackgroundPicker onChange={() => undefined} value="navy" />, { locale: 'en' });

    expect(view.getByRole('radio', { name: 'Navy', checked: true })).toBeOnTheScreen();
    expect(view.getAllByRole('radio', { checked: true })).toHaveLength(1);
  });

  it('calls onChange with the key of the background pressed', async () => {
    const onChange = jest.fn();
    const view = await renderUi(<ShareBackgroundPicker onChange={onChange} value="green" />, { locale: 'en' });

    await act(async () => {
      fireEvent.press(view.getByRole('radio', { name: 'Peach' }));
    });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('peach');
  });

  it('draws the selected swatch with the gold ring and the others without it', async () => {
    const view = await renderUi(<ShareBackgroundPicker onChange={() => undefined} value="white" />, { locale: 'en' });

    expect(flatStyle(view.getByTestId('share-background-white-swatch').props.style).boxShadow).toBe(
      '0 0 0 3px #fffdf8, 0 0 0 5px #a07c33',
    );
    expect(flatStyle(view.getByTestId('share-background-green-swatch').props.style).boxShadow).toBeUndefined();
  });

  it('draws the peach swatch with its gradient and the green swatch with the player gradient', async () => {
    const view = await renderUi(<ShareBackgroundPicker onChange={() => undefined} value="white" />, { locale: 'en' });

    expect(flatStyle(view.getByTestId('share-background-peach-swatch').props.style).backgroundImage).toBe(
      'linear-gradient(160deg, #f4c3a4 0%, #e08f69 100%)',
    );
    expect(flatStyle(view.getByTestId('share-background-green-swatch').props.style).backgroundImage).toBe(
      'linear-gradient(138deg, #2c6a57 0%, #112c25 71%)',
    );
  });

  it('draws each swatch 34 points across, inside its 44 point target', async () => {
    const view = await renderUi(<ShareBackgroundPicker onChange={() => undefined} value="green" />, { locale: 'en' });

    expect(flatStyle(view.getByTestId('share-background-green-swatch').props.style).width).toBe(34);
  });

  it('puts the swatches in a card under a gold group title', async () => {
    const view = await renderUi(<ShareBackgroundPicker onChange={() => undefined} value="green" />, { locale: 'en' });

    expect(view.getByTestId('share-background-card')).toBeOnTheScreen();
    expect(view.getByText('Background')).toHaveProp('accessibilityRole', 'header');
  });

  it.each(locales)('labels the group and each background in %s', async (locale) => {
    const view = await renderUi(<ShareBackgroundPicker onChange={() => undefined} value="green" />, { locale });

    expect(view.getByLabelText(locale === 'ar' ? 'الخلفية' : 'Background')).toHaveProp('accessibilityRole', 'radiogroup');
    names[locale].forEach((name) => expect(view.getByRole('radio', { name })).toBeOnTheScreen());
  });

  it('gives each swatch a 44 point target', async () => {
    const view = await renderUi(<ShareBackgroundPicker onChange={() => undefined} value="green" />, { locale: 'en' });

    const style = flatStyle(view.getByRole('radio', { name: 'Green' }).props.style);
    expect(style.width).toBe(44);
    expect(style.height).toBe(44);
  });
});

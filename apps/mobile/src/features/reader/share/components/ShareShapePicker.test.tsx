import { act, fireEvent } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../../../jest/render-ui';

import { ShareShapePicker } from './ShareShapePicker';

const words = {
  ar: { label: 'شكل الصورة', portrait: 'طولية ٩:١٦', landscape: 'عرضية ١٦:٩' },
  en: { label: 'Image shape', portrait: 'Portrait 9:16', landscape: 'Landscape 16:9' },
} as const;

describe('ShareShapePicker', () => {
  it.each(locales)('lists both shapes with their ratio in %s, and marks the chosen one', async (locale) => {
    const view = await renderUi(<ShareShapePicker onChange={() => undefined} value="landscape" />, { locale });

    expect(view.getByLabelText(words[locale].label)).toBeOnTheScreen();
    expect(view.getByRole('tab', { name: words[locale].landscape })).toBeSelected();
    expect(view.getByRole('tab', { name: words[locale].portrait })).not.toBeSelected();
  });

  it('calls onChange with the other shape, and not with the one already chosen', async () => {
    const onChange = jest.fn();
    const view = await renderUi(<ShareShapePicker onChange={onChange} value="portrait" />, { locale: 'en' });

    await act(async () => {
      fireEvent.press(view.getByTestId('share-shape-portrait'));
      fireEvent.press(view.getByTestId('share-shape-landscape'));
    });

    expect(onChange.mock.calls).toEqual([['landscape']]);
  });

  it('draws each shape as a small outline, hidden from assistive technology', async () => {
    const view = await renderUi(<ShareShapePicker onChange={() => undefined} value="portrait" />, { locale: 'en' });
    const tall = view.getByTestId('share-shape-portrait-glyph', { includeHiddenElements: true });
    const wide = view.getByTestId('share-shape-landscape-glyph', { includeHiddenElements: true });

    expect(flatStyle(tall.props.style)).toMatchObject({ height: 16, width: 9 });
    expect(flatStyle(wide.props.style)).toMatchObject({ height: 9, width: 16 });
    expect(wide.props.importantForAccessibility).toBe('no-hide-descendants');
  });
});

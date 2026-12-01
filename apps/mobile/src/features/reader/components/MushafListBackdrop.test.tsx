import { StyleSheet } from 'react-native';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { MushafListBackdrop } from './MushafListBackdrop';

const hidden = { includeHiddenElements: true } as const;

describe('MushafListBackdrop', () => {
  it('fills the list behind it with one page skeleton, the page wide and centred', async () => {
    const view = await renderUi(<MushafListBackdrop testID="backdrop" width={374} />);

    expect(flatStyle(view.getByTestId('backdrop', hidden).props.style)).toMatchObject({ ...flatStyle(StyleSheet.absoluteFill), alignItems: 'center' });
    const skeleton = view.getByTestId('backdrop-skeleton', hidden);
    expect(flatStyle(skeleton.parent!.props.style)).toMatchObject({ flex: 1, width: 374 });
    expect(view.getByTestId('backdrop-skeleton-line-0', hidden)).toBeTruthy();
  });

  it('follows the width it is given', async () => {
    const view = await renderUi(<MushafListBackdrop testID="backdrop" width={858} />);

    expect(flatStyle(view.getByTestId('backdrop-skeleton', hidden).parent!.props.style).width).toBe(858);
  });

  it('never takes a touch: the list above it scrolls and the rows get the taps', async () => {
    const view = await renderUi(<MushafListBackdrop testID="backdrop" width={374} />);

    expect(view.getByTestId('backdrop', hidden).props.pointerEvents).toBe('none');
  });

  it.each(locales)('is decorative, hidden from screen readers, in %s', async (locale) => {
    const view = await renderUi(<MushafListBackdrop testID="backdrop" width={374} />, { locale });

    const backdrop = view.getByTestId('backdrop', hidden);
    expect(backdrop.props.accessibilityElementsHidden).toBe(true);
    expect(backdrop.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(view.queryByTestId('backdrop')).toBeNull();
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/reader/components/MushafListBackdrop.tsx')).toEqual([]);
  });
});

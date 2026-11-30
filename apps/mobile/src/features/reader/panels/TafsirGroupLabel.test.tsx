import { I18nManager } from 'react-native';

import { themes } from '@/core/theme';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { TafsirGroupLabel } from './TafsirGroupLabel';

const label = (locale: (typeof locales)[number]) =>
  locale === 'ar' ? 'التفسير بالإنجليزية' : 'English tafsir';

describe('TafsirGroupLabel', () => {
  it.each(locales)('renders the group label under %s', async (locale) => {
    const view = await renderUi(<TafsirGroupLabel />, { locale });

    expect(view.getByText(label(locale))).toBeOnTheScreen();
    expect(I18nManager.isRTL).toBe(locale === 'ar');
  });

  it('is a header with the label as its accessible name', async () => {
    const view = await renderUi(<TafsirGroupLabel />);

    expect(
      view.getByRole('header', { name: 'التفسير بالإنجليزية' }),
    ).toBeOnTheScreen();
  });

  it('is not tappable', async () => {
    const view = await renderUi(<TafsirGroupLabel />);

    expect(view.queryByRole('button')).toBeNull();
    expect(view.queryByRole('radio')).toBeNull();
  });

  it('is a caption-sized muted line at the touch height in the sheet', async () => {
    const view = await renderUi(
      <TafsirGroupLabel layout='sheet' testID='label' />,
    );
    const style = flatStyle(view.getByTestId('label').props.style);

    expect(style.minHeight).toBe(themes.light.size.touchTarget);
    expect(style.flexBasis).toBeUndefined();
    expect(flatStyle(view.getByText(label('ar')).props.style).color).toBe(
      themes.light.colors.inkMuted,
    );
  });

  it('takes a full-width line of its own in the side panel', async () => {
    const view = await renderUi(
      <TafsirGroupLabel layout='panel' testID='label' />,
    );

    expect(flatStyle(view.getByTestId('label').props.style).flexBasis).toBe(
      '100%',
    );
  });

  it('has no raw colour literals', () => {
    expect(
      featureComponentLiterals('features/reader/panels/TafsirGroupLabel.tsx'),
    ).toEqual([]);
  });
});

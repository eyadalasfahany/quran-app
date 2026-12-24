import { fireEvent } from '@testing-library/react-native';

import { themes } from '@/core/theme';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { SalahLinkRow } from './SalahLinkRow';

const ICON = { ios: 'safari', android: 'explore' } as const;

describe('SalahLinkRow', () => {
  it('shows the title and the subtitle in the row', async () => {
    const view = await renderUi(
      <SalahLinkRow icon={ICON} onPress={() => undefined} subtitle="وصف الصف" testID="row" title="عنوان الصف" />,
    );

    expect(view.getByText('عنوان الصف')).toBeOnTheScreen();
    expect(view.getByTestId('row-subtitle')).toHaveTextContent('وصف الصف');
  });

  it('pads with the card size token and fills the card with the raised surface', async () => {
    const view = await renderUi(<SalahLinkRow icon={ICON} onPress={() => undefined} subtitle="s" testID="row" title="t" />);

    const style = flatStyle(view.getByTestId('row').props.style);
    expect(style.paddingHorizontal).toBe(themes.light.space[4]);
    expect(style.backgroundColor).toBe(themes.light.colors.surfaceRaised);
  });

  it.each(locales)('is a button named by its title, hinted by its subtitle, and presses (%s)', async (locale) => {
    const onPress = jest.fn();
    const view = await renderUi(
      <SalahLinkRow icon={ICON} onPress={onPress} subtitle="hint text" testID="row" title="title text" />,
      { locale },
    );

    const row = view.getByTestId('row');
    expect(row.props.accessibilityRole).toBe('button');
    expect(row.props.accessibilityLabel).toBe('title text');
    expect(row.props.accessibilityHint).toBe('hint text');

    fireEvent.press(row);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/salah/components/SalahLinkRow.tsx')).toEqual([]);
  });
});

import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';

import { MuhasabaAboutSheet } from './MuhasabaAboutSheet';

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
}));

describe('MuhasabaAboutSheet', () => {
  it.each(locales)('shows the deed, its section and its meaning, and closes (%s)', async (locale) => {
    const onDismiss = jest.fn();
    const view = await renderUi(<MuhasabaAboutSheet group="الفجر" onDismiss={onDismiss} text="ركعتان قبل صلاة الفجر." title="السنة القبلية" visible />, { locale });
    expect(view.getByText('السنة القبلية')).toBeOnTheScreen();
    expect(view.getByText('الفجر')).toBeOnTheScreen();
    expect(view.getByText('ركعتان قبل صلاة الفجر.')).toBeOnTheScreen();
    expect(view.queryByTestId('muhasaba-about-rows')).toBeNull();
    await fireEvent.press(view.getByTestId('muhasaba-about-ok'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('takes its colours from the theme', () => {
    expect(rawColorLiteralsInFeature('src/features/muhasaba/components/MuhasabaAboutSheet.tsx')).toEqual([]);
  });
});

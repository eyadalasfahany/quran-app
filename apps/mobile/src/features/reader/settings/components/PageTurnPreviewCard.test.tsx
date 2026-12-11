import { fireEvent } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../../jest/feature-ui-source';
import { PageTurnPreviewCard } from './PageTurnPreviewCard';

describe('PageTurnPreviewCard', () => {
  it.each(locales)('labels vertical and horizontal in %s', async (locale) => {
    const view = await renderUi(
      <>
        <PageTurnPreviewCard kind="vertical" onPress={() => undefined} selected={false} testID="pt-vertical" />
        <PageTurnPreviewCard kind="horizontal" onPress={() => undefined} selected={false} testID="pt-horizontal" />
      </>,
      { locale },
    );
    expect(view.getByText(locale === 'ar' ? 'عمودي' : 'Vertical')).toBeOnTheScreen();
    expect(view.getByText(locale === 'ar' ? 'أفقي' : 'Horizontal')).toBeOnTheScreen();
  });

  it('is a radio with checked state', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<PageTurnPreviewCard kind="horizontal" onPress={onPress} selected testID="pt" />);
    expect(view.getByTestId('pt').props.accessibilityRole).toBe('radio');
    expect(view.getByTestId('pt').props.accessibilityState).toEqual({ checked: true });
    await fireEvent.press(view.getByTestId('pt'));
    expect(onPress).toHaveBeenCalled();
  });

  it('uses theme tokens only', () => {
    expect(rawColorLiteralsInFeature('src/features/reader/settings/components/PageTurnPreviewCard.tsx')).toEqual([]);
  });
});
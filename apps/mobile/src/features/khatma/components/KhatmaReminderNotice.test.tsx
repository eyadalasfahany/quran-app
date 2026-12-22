import { fireEvent } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { KhatmaReminderNotice } from './KhatmaReminderNotice';

describe('KhatmaReminderNotice', () => {
  it.each(locales)('shows the budget notice with its one button (%s)', async (locale) => {
    const onClose = jest.fn();
    const view = await renderUi(<KhatmaReminderNotice notice={{ kind: 'limit', open: true }} onClose={onClose} testID="n" />, { locale });

    fireEvent.press(view.getByText(locale === 'en' ? 'Done' : 'تم'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it.each(locales)('offers Settings when notifications are refused (%s)', async (locale) => {
    const onClose = jest.fn();
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    const view = await renderUi(<KhatmaReminderNotice notice={{ kind: 'denied', open: true }} onClose={onClose} testID="n" />, { locale });

    fireEvent.press(view.getByText(locale === 'en' ? 'Open Settings' : 'فتح الإعدادات'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(openSettings).toHaveBeenCalledTimes(1);
    openSettings.mockRestore();
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/khatma/components/KhatmaReminderNotice.tsx')).toEqual([]);
  });
});

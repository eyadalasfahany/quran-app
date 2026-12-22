import { fireEvent, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { featureComponentLiterals } from '../../../../jest/ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';

import { KhatmaDatePicker } from './KhatmaDatePicker';

const VALUE = new Date(2027, 1, 8, 12, 0, 0, 0);
const MINIMUM = new Date(2026, 11, 22, 12, 0, 0, 0);

describe('KhatmaDatePicker by platform (ReminderTimeSheet pattern)', () => {
  let platform: { restore: () => void } | undefined;

  afterEach(() => {
    platform?.restore();
    platform = undefined;
  });

  it.each(locales)('draws the spinner inline on iOS with Cancel and Done, and the minimum date (%s)', async (locale) => {
    platform = jest.replaceProperty(Platform, 'OS', 'ios');
    const onPick = jest.fn();
    const onClose = jest.fn();
    const view = await renderUi(
      <KhatmaDatePicker minimumDate={MINIMUM} onClose={onClose} onPick={onPick} testID="picker" value={VALUE} />,
      { locale },
    );

    expect(view.getByTestId('picker').props.display).toBe('spinner');
    expect(view.getByTestId('picker').props.minimumDate).toBe(MINIMUM);
    expect(view.getByTestId('picker').props.locale).toBe(locale);
    await fireEvent.press(view.getByRole('button', { name: locale === 'ar' ? 'إلغاء' : 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('commits the draft on Done', async () => {
    platform = jest.replaceProperty(Platform, 'OS', 'ios');
    const onPick = jest.fn();
    const view = await renderUi(
      <KhatmaDatePicker minimumDate={MINIMUM} onClose={jest.fn()} onPick={onPick} testID="picker" value={VALUE} />,
    );

    const chosen = new Date(2027, 2, 9, 12, 0, 0, 0);
    await fireEvent(view.getByTestId('picker'), 'change', { type: 'set' }, chosen);
    await waitFor(() => expect(view.getByTestId('picker').props.value).toBe(chosen));
    await fireEvent.press(view.getByRole('button', { name: 'تم' }));

    expect(onPick).toHaveBeenCalledWith(chosen);
  });

  it('opens the native date dialog on Android and commits the date as soon as it is set', async () => {
    platform = jest.replaceProperty(Platform, 'OS', 'android');
    const onPick = jest.fn();
    const view = await renderUi(
      <KhatmaDatePicker minimumDate={MINIMUM} onClose={jest.fn()} onPick={onPick} testID="picker" value={VALUE} />,
    );

    expect(view.getByTestId('picker').props.mode).toBe('date');
    expect(view.queryByRole('button', { name: 'تم' })).toBeNull();
    const chosen = new Date(2027, 3, 1, 12, 0, 0, 0);
    await fireEvent(view.getByTestId('picker'), 'change', { type: 'set' }, chosen);

    expect(onPick).toHaveBeenCalledWith(chosen);
  });

  it('closes on Android when the dialog is dismissed', async () => {
    platform = jest.replaceProperty(Platform, 'OS', 'android');
    const onClose = jest.fn();
    const view = await renderUi(
      <KhatmaDatePicker minimumDate={MINIMUM} onClose={onClose} onPick={jest.fn()} testID="picker" value={VALUE} />,
    );

    await fireEvent(view.getByTestId('picker'), 'change', { type: 'dismissed' }, undefined);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/khatma/components/KhatmaDatePicker.tsx')).toEqual([]);
  });
});

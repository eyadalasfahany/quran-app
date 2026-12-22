import { fireEvent } from '@testing-library/react-native';

import { featureComponentLiterals } from '../../../../jest/ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';

import { KhatmaPaceControl } from './KhatmaPaceControl';

const handlers = () => ({
  onModeChange: jest.fn(),
  onDaysChange: jest.fn(),
  onEndDatePress: jest.fn(),
  onPagesPerDayChange: jest.fn(),
});

const base = {
  days: 29,
  endDate: '2027-01-19',
  pagesPerDay: 21,
  maxPagesPerDay: 555,
};

describe('KhatmaPaceControl', () => {
  it.each(locales)('shows the three modes and the days stepper in days mode (%s)', async (locale) => {
    const view = await renderUi(<KhatmaPaceControl {...base} {...handlers()} mode="days" />, { locale });

    expect(view.getByRole('tab', { name: locale === 'ar' ? 'المدة' : 'Duration' })).toBeOnTheScreen();
    expect(view.getByRole('tab', { name: locale === 'ar' ? 'تاريخ الختم' : 'End date' })).toBeOnTheScreen();
    expect(view.getByRole('tab', { name: locale === 'ar' ? 'صفحات يوميًا' : 'Pages a day' })).toBeOnTheScreen();
    expect(view.getByTestId('khatma-pace-value')).toHaveTextContent(locale === 'ar' ? '٢٩ يومًا' : '29 days');
  });

  it('steps the days by one, both ways', async () => {
    const h = handlers();
    const view = await renderUi(<KhatmaPaceControl {...base} {...h} mode="days" />);

    await fireEvent.press(view.getByRole('button', { name: 'أكثر' }));
    expect(h.onDaysChange).toHaveBeenLastCalledWith(30);
    await fireEvent.press(view.getByRole('button', { name: 'أقل' }));
    expect(h.onDaysChange).toHaveBeenLastCalledWith(28);
  });

  it('stops the days stepper at 1', async () => {
    const view = await renderUi(<KhatmaPaceControl {...base} {...handlers()} days={1} mode="days" />);
    expect(view.getByRole('button', { name: 'أقل' }).props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('stops the days stepper at 730', async () => {
    const view = await renderUi(<KhatmaPaceControl {...base} {...handlers()} days={730} mode="days" />);
    expect(view.getByRole('button', { name: 'أكثر' }).props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('shows the end date as a row that opens the picker', async () => {
    const h = handlers();
    const view = await renderUi(<KhatmaPaceControl {...base} {...h} mode="endDate" />);

    expect(view.getByText('١٩ يناير ٢٠٢٧')).toBeOnTheScreen();
    await fireEvent.press(view.getByTestId('khatma-pace-end-date'));
    expect(h.onEndDatePress).toHaveBeenCalledTimes(1);
  });

  it('steps the pages a day between 1 and the pages left', async () => {
    const h = handlers();
    const view = await renderUi(<KhatmaPaceControl {...base} {...h} mode="pages" maxPagesPerDay={2} pagesPerDay={2} />);

    expect(view.getByTestId('khatma-pace-value')).toHaveTextContent('صفحتان');
    expect(view.getByRole('button', { name: 'أكثر' }).props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(view.getByRole('button', { name: 'أقل' }));
    expect(h.onPagesPerDayChange).toHaveBeenCalledWith(1);
  });

  it('switches mode through the tabs', async () => {
    const h = handlers();
    const view = await renderUi(<KhatmaPaceControl {...base} {...h} mode="days" />);

    await fireEvent.press(view.getByRole('tab', { name: 'صفحات يوميًا' }));
    expect(h.onModeChange).toHaveBeenCalledWith('pages');
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/khatma/components/KhatmaPaceControl.tsx')).toEqual([]);
  });
});

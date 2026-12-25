import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { PrayerGuideStepHeader } from './PrayerGuideStepHeader';

describe('PrayerGuideStepHeader', () => {
  it('shows the step number, the title as a header and the body', async () => {
    await renderUi(<PrayerGuideStepHeader body="نص الشرح" number={5} title="الركوع" />);

    expect(screen.getByText('الخطوة ٥')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'الركوع' })).toBeOnTheScreen();
    expect(screen.getByText('نص الشرح')).toBeOnTheScreen();
  });

  it('shows the repeat count in Arabic digits', async () => {
    await renderUi(<PrayerGuideStepHeader body="b" number={2} repeat={3} title="غسل الكفين" />);

    expect(screen.getByText('٣ مرات')).toBeOnTheScreen();
  });

  it('reads a single repeat as once', async () => {
    await renderUi(<PrayerGuideStepHeader body="b" number={7} repeat={1} title="مسح الرأس" />);

    expect(screen.getByText('مرة واحدة')).toBeOnTheScreen();
  });

  it('shows no chip when the step has no repeat', async () => {
    await renderUi(<PrayerGuideStepHeader body="b" number={5} title="الركوع" />);

    expect(screen.queryByTestId('prayer-guide-chip')).toBeNull();
  });

  it('renders in English with Latin digits', async () => {
    await renderUi(<PrayerGuideStepHeader body="Body" number={2} repeat={3} title="Washing hands" />, { locale: 'en' });

    expect(screen.getByText('Step 2')).toBeOnTheScreen();
    expect(screen.getByText('3 times')).toBeOnTheScreen();
  });

  it('takes its own caption and may have no body (أحكام topics)', async () => {
    await renderUi(<PrayerGuideStepHeader body={null} caption="الموضوع ٣" number={3} title="سنن الصلاة" />);

    expect(screen.getByText('الموضوع ٣')).toBeOnTheScreen();
    expect(screen.queryByText('الخطوة ٣')).toBeNull();
    expect(screen.getByRole('header', { name: 'سنن الصلاة' })).toBeOnTheScreen();
  });

  it('draws no caption when it is null (النوافل)', async () => {
    await renderUi(<PrayerGuideStepHeader body="b" caption={null} number={1} title="صلاة الاستخارة" />);

    expect(screen.queryByText('الخطوة ١')).toBeNull();
    expect(screen.getByRole('header', { name: 'صلاة الاستخارة' })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/prayer-guide/components/PrayerGuideStepHeader.tsx')).toEqual([]);
  });
});

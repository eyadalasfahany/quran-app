import { themes } from '@/core/theme';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { ExactAlarmSteps } from './ExactAlarmSteps';

describe('ExactAlarmSteps', () => {
  it('shows three numbered steps in Arabic-Indic digits', async () => {
    const view = await renderUi(<ExactAlarmSteps />);

    expect(view.getByTestId('exact-alarm-step-1')).toBeOnTheScreen();
    expect(view.getByTestId('exact-alarm-step-2')).toBeOnTheScreen();
    expect(view.getByTestId('exact-alarm-step-3')).toBeOnTheScreen();
    expect(view.getByText('١.')).toBeOnTheScreen();
    expect(view.getByText('٣.')).toBeOnTheScreen();
    expect(view.getByText('اضغط «فتح الإعدادات»')).toBeOnTheScreen();
    expect(view.getByText('شغّل خيار السماح بضبط المنبّهات والتذكيرات')).toBeOnTheScreen();
  });

  it('shows the steps in English with Western digits', async () => {
    const view = await renderUi(<ExactAlarmSteps />, { locale: 'en' });

    expect(view.getByText('1.')).toBeOnTheScreen();
    expect(view.getByText('Tap “Open Settings”')).toBeOnTheScreen();
    expect(view.getByText('Return to Taybah. Your alerts are set automatically')).toBeOnTheScreen();
  });

  it.each(locales)('reads each step as one element for a screen reader (%s)', async (locale) => {
    const view = await renderUi(<ExactAlarmSteps />, { locale });

    const step = view.getByTestId('exact-alarm-step-2');
    expect(step.props.accessible).toBe(true);
    expect(step.props.accessibilityLabel).toBe(
      locale === 'ar'
        ? '٢. شغّل خيار السماح بضبط المنبّهات والتذكيرات'
        : '2. Turn on the option to allow alarms and reminders',
    );
  });

  it('starts each row on the start edge with the theme gap', async () => {
    const view = await renderUi(<ExactAlarmSteps />);

    const style = flatStyle(view.getByTestId('exact-alarm-step-1').props.style);
    expect(style.flexDirection).toBe('row');
    expect(style.gap).toBe(themes.light.space[2]);
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/salah/components/ExactAlarmSteps.tsx')).toEqual([]);
  });
});

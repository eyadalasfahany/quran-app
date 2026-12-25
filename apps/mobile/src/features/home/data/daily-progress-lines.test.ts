import { i18n } from '@/core/i18n';

import type { DailyProgress } from './daily-progress';
import { dailyProgressLines } from './daily-progress-lines';

const misbaha = (completed: number, total: number, done: boolean): DailyProgress => ({
  percent: 0,
  rows: [{ completed, done, fraction: done ? 1 : completed / total, key: 'misbaha', kind: 'misbaha', total }],
});

describe('dailyProgressLines for the misbaha goal', () => {
  it('says complete when it is marked done by hand before the taps reach the target', () => {
    const t = i18n.getFixedT('ar');
    const [line] = dailyProgressLines(misbaha(40, 100, true), [], t, 'ar');

    expect(line).toMatchObject({ done: true, value: t('home.dailyProgress.complete') });
  });

  it('keeps the count once the taps reach the target', () => {
    const t = i18n.getFixedT('en');
    const [line] = dailyProgressLines(misbaha(100, 100, true), [], t, 'en');

    expect(line).toMatchObject({ done: true, value: '100 of 100' });
  });

  it('shows the count while it is not done', () => {
    const t = i18n.getFixedT('ar');
    const [line] = dailyProgressLines(misbaha(40, 100, false), [], t, 'ar');

    expect(line).toMatchObject({ done: false, value: '٤٠ من ١٠٠' });
  });
});

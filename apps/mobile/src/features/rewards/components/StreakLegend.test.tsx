import { renderUi } from '../../../../jest/render-ui';

import { StreakLegend } from './StreakLegend';

describe('StreakLegend', () => {
  it('explains each reading mark, including the made-up day before noon', async () => {
    const screen = await renderUi(<StreakLegend streak="reading" testID="legend" />);
    expect(screen.getByLabelText('قرأت')).toBeTruthy();
    expect(screen.getByLabelText('عوّضت قبل الظهر')).toBeTruthy();
    expect(screen.getByLabelText('عذر')).toBeTruthy();
    expect(screen.getByLabelText('لم تقرأ')).toBeTruthy();
  });

  it('explains Azkar with «أتممت» and «لم تتم» and no made-up mark', async () => {
    const screen = await renderUi(<StreakLegend streak="azkar" testID="legend" />);
    expect(screen.getByLabelText('أتممت')).toBeTruthy();
    expect(screen.getByLabelText('لم تتم')).toBeTruthy();
    expect(screen.queryByLabelText('عوّضت قبل الظهر')).toBeNull();
    expect(screen.queryByLabelText('قرأت')).toBeNull();
  });
});

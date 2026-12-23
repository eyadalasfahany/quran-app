import { renderUi } from '../../../../jest/render-ui';

import { BadgeNextLevel } from './BadgeNextLevel';

describe('BadgeNextLevel', () => {
  it('shows the heading with the next title, the progress in words, and the bar', async () => {
    const screen = await renderUi(<BadgeNextLevel fraction={0.7} line="المستوى التالي: جزءان في يوم" progressLabel="٢٨ من ٤٠" />);
    expect(screen.getByText('المستوى التالي: جزءان في يوم')).toBeTruthy();
    expect(screen.getByText('٢٨ من ٤٠')).toBeTruthy();
    expect(screen.getByTestId('next-level-bar').props.accessibilityValue.now).toBe(70);
  });

  it('clamps the bar between empty and full', async () => {
    const screen = await renderUi(<BadgeNextLevel fraction={3} line="Next: Two" progressLabel="40 of 40" />, { locale: 'en' });
    expect(screen.getByTestId('next-level-bar').props.accessibilityValue.now).toBe(100);
  });
});

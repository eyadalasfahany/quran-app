import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { themes } from '@/core/theme';

import { PrayerRowIcon } from './PrayerRowIcon';

describe('PrayerRowIcon', () => {
  it('renders a 40 pt glyph square', async () => {
    const view = await renderUi(<PrayerRowIcon prayerKey="fajr" testID="icon" />);

    // Glyph is decorative (accessibilityElementsHidden); assert the square only.
    expect(view.getByTestId('icon')).toBeTruthy();
    expect(flatStyle(view.getByTestId('icon').props.style).width).toBe(40);
    expect(flatStyle(view.getByTestId('icon').props.style).borderRadius).toBe(12);
  });

  it('uses the worship gold tone for a prayer', async () => {
    const view = await renderUi(<PrayerRowIcon prayerKey="asr" testID="icon" />);

    expect(flatStyle(view.getByTestId('icon').props.style).backgroundColor).toBe(themes.light.colors.tileGold);
  });

  it('uses the neutral tone when muted', async () => {
    const view = await renderUi(<PrayerRowIcon muted prayerKey="sunrise" testID="icon" />);

    expect(flatStyle(view.getByTestId('icon').props.style).backgroundColor).toBe(themes.light.colors.tileNeutral);
  });

  it.each(['taraweeh', 'zakatFitr', 'eid', 'lastThird'] as const)('draws a glyph square for the seasonal row %s (ADR 0150)', async (key) => {
    const view = await renderUi(<PrayerRowIcon prayerKey={key} testID="icon" />);

    expect(flatStyle(view.getByTestId('icon').props.style).width).toBe(40);
    expect(view.getByTestId('icon-glyph', { includeHiddenElements: true })).toBeTruthy();
  });
});

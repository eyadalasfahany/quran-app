import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { themes } from '@/core/theme';

import { flatStyle, locales, renderUi } from '../../../../../jest/render-ui';
import { TajweedLegendRow } from './TajweedLegendRow';

const SOURCE = join(__dirname, 'TajweedLegendRow.tsx');

describe('TajweedLegendRow', () => {
  it.each(locales)('draws the colour dot, title and subtitle in %s', async (locale) => {
    const view = await renderUi(
      <TajweedLegendRow colour="darkred" subtitle="FIXTURE subtitle 1" testID="row" title="FIXTURE title 1" />,
      { locale },
    );

    expect(view.getByText('FIXTURE title 1')).toBeOnTheScreen();
    expect(view.getByText('FIXTURE subtitle 1')).toBeOnTheScreen();
    expect(flatStyle(view.getByTestId('row-dot', { includeHiddenElements: true }).props.style)).toMatchObject({
      backgroundColor: themes.light.tajweed.darkred,
      borderRadius: 8,
      height: 16,
      width: 16,
    });
  });

  it('uses the dark theme colour for the dot', async () => {
    const view = await renderUi(
      <TajweedLegendRow colour="lightblue" subtitle="FIXTURE subtitle 2" testID="row" title="FIXTURE title 2" />,
      { theme: 'dark' },
    );

    expect(flatStyle(view.getByTestId('row-dot', { includeHiddenElements: true }).props.style)).toMatchObject({
      backgroundColor: themes.dark.tajweed.lightblue,
    });
  });

  it('reads as one label made of the title and subtitle, and hides the dot', async () => {
    const view = await renderUi(
      <TajweedLegendRow colour="grey" subtitle="FIXTURE subtitle 3" testID="row" title="FIXTURE title 3" />,
    );

    expect(view.getByLabelText('FIXTURE title 3, FIXTURE subtitle 3')).toBeOnTheScreen();
    expect(view.queryByTestId('row-dot')).toBeNull();
    expect(view.getByTestId('row-dot', { includeHiddenElements: true }).props.accessibilityElementsHidden).toBe(true);
  });

  it('has no raw hex colours in its file', () => {
    expect(readFileSync(SOURCE, 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\(/);
  });
});

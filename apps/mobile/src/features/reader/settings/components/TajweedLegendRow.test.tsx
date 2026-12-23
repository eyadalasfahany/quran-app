import { fireEvent } from '@testing-library/react-native';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { themes } from '@/core/theme';

import { flatStyle, locales, renderUi } from '../../../../../jest/render-ui';
import { TajweedLegendRow } from './TajweedLegendRow';

const SOURCE = join(__dirname, 'TajweedLegendRow.tsx');

describe('TajweedLegendRow', () => {
  it.each(locales)('draws the colour dot, title and subtitle in %s', async (locale) => {
    const view = await renderUi(
      <TajweedLegendRow colour="darkred" onShownChange={() => undefined} shown subtitle="FIXTURE subtitle 1" testID="row" title="FIXTURE title 1" />,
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
      <TajweedLegendRow colour="lightblue" onShownChange={() => undefined} shown subtitle="FIXTURE subtitle 2" testID="row" title="FIXTURE title 2" />,
      { theme: 'dark' },
    );

    expect(flatStyle(view.getByTestId('row-dot', { includeHiddenElements: true }).props.style)).toMatchObject({
      backgroundColor: themes.dark.tajweed.lightblue,
    });
  });

  it('reads the text as one label made of the title and subtitle, and hides the dot', async () => {
    const view = await renderUi(
      <TajweedLegendRow colour="grey" onShownChange={() => undefined} shown subtitle="FIXTURE subtitle 3" testID="row" title="FIXTURE title 3" />,
    );

    expect(view.getByLabelText('FIXTURE title 3, FIXTURE subtitle 3')).toBeOnTheScreen();
    expect(view.queryByTestId('row-dot')).toBeNull();
    expect(view.getByTestId('row-dot', { includeHiddenElements: true }).props.accessibilityElementsHidden).toBe(true);
  });

  it('gives the switch its own role, label and checked state, separate from the text', async () => {
    const view = await renderUi(
      <TajweedLegendRow colour="green" onShownChange={() => undefined} shown subtitle="FIXTURE subtitle 4" testID="row" title="FIXTURE title 4" />,
    );

    const toggle = view.getByRole('switch', { name: 'FIXTURE title 4' });
    expect(toggle.props.testID).toBe('row-switch');
    expect(toggle.props.accessibilityState).toEqual({ checked: true });
    expect(view.getByLabelText('FIXTURE title 4, FIXTURE subtitle 4').props.testID).toBe('row-text');
  });

  it('reflects a colour that is switched off', async () => {
    const view = await renderUi(
      <TajweedLegendRow colour="green" onShownChange={() => undefined} shown={false} subtitle="FIXTURE subtitle 5" testID="row" title="FIXTURE title 5" />,
    );

    expect(view.getByTestId('row-switch').props.value).toBe(false);
    expect(view.getByRole('switch', { name: 'FIXTURE title 5' }).props.accessibilityState).toEqual({ checked: false });
  });

  it('reports the new state when the switch is toggled', async () => {
    const onShownChange = jest.fn();
    const view = await renderUi(
      <TajweedLegendRow colour="red" onShownChange={onShownChange} shown subtitle="FIXTURE subtitle 6" testID="row" title="FIXTURE title 6" />,
    );

    fireEvent(view.getByTestId('row-switch'), 'valueChange', false);
    expect(onShownChange).toHaveBeenLastCalledWith(false);

    const off = await renderUi(
      <TajweedLegendRow colour="red" onShownChange={onShownChange} shown={false} subtitle="FIXTURE subtitle 6" testID="row2" title="FIXTURE title 6" />,
    );
    fireEvent(off.getByTestId('row2-switch'), 'valueChange', true);
    expect(onShownChange).toHaveBeenLastCalledWith(true);
  });

  it('has no raw hex colours in its file', () => {
    expect(readFileSync(SOURCE, 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\(/);
  });
});

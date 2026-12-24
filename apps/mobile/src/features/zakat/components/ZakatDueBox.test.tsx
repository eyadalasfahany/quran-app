import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';
import { ZakatDueBox } from './ZakatDueBox';

describe('ZakatDueBox', () => {
  it('shows the label and the amount', async () => {
    const view = await renderUi(<ZakatDueBox label="زكاة الفطر" testID="due" value="٧٫٦ كغ" />);

    expect(view.getByText('زكاة الفطر')).toBeOnTheScreen();
    expect(view.getByText('٧٫٦ كغ')).toBeOnTheScreen();
    expect(view.getByTestId('due')).toBeOnTheScreen();
  });

  it('shows the note under the amount when one is given', async () => {
    const view = await renderUi(<ZakatDueBox label="Expected" note="Expected at the year's end" value="5 EGP" />, {
      locale: 'en',
    });

    expect(view.getByText("Expected at the year's end")).toBeOnTheScreen();
  });

  it('shows no note when none is given', async () => {
    const view = await renderUi(<ZakatDueBox label="Due now" value="5 EGP" />, { locale: 'en' });

    expect(view.getByText('Due now')).toBeOnTheScreen();
    expect(view.queryByText("Expected at the year's end")).toBeNull();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/zakat/components/ZakatDueBox.tsx')).toEqual([]);
  });
});

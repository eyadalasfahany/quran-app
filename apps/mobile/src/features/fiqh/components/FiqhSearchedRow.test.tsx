// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { renderUi } from '../../../../jest/render-ui';

import { FiqhSearchedRow } from './FiqhSearchedRow';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

describe('FiqhSearchedRow', () => {
  it('says how many sections were searched, in Arabic digits', async () => {
    const view = await renderUi(<FiqhSearchedRow count={5} />);

    expect(view.getByText('بحثنا في ٥ أقسام من الكتب')).toBeOnTheScreen();
  });

  it('says it in English with the count', async () => {
    const view = await renderUi(<FiqhSearchedRow count={5} />, { locale: 'en' });

    expect(view.getByText('Searched 5 sections of the books')).toBeOnTheScreen();
  });

  it('is announced as text', async () => {
    const view = await renderUi(<FiqhSearchedRow count={2} testID="row" />);

    expect(view.getByTestId('row')).toHaveProp('accessibilityRole', 'text');
  });

  it('draws in theme tokens, not raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhSearchedRow.tsx')).toEqual([]);
  });
});

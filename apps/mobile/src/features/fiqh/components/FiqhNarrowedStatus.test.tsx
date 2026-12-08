// The narrowed answer's status row (frame FiqhNarrowedAnswer). Placeholder data only (ADR 0106).
import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { FiqhNarrowedStatus } from './FiqhNarrowedStatus';

describe('FiqhNarrowedStatus', () => {
  it('names the one madhhab the question asked about', async () => {
    const view = await renderUi(<FiqhNarrowedStatus branches={['hanbali']} />);

    expect(view.getByText('حسب المذهب الذي سألت عنه: الحنابلة')).toBeOnTheScreen();
  });

  it('joins several madhhabs with an Arabic comma', async () => {
    const view = await renderUi(<FiqhNarrowedStatus branches={['hanafi', 'shafii']} />);

    expect(view.getByText('حسب المذهب الذي سألت عنه: الحنفية، الشافعية')).toBeOnTheScreen();
  });

  it('names the fatwas source', async () => {
    const view = await renderUi(<FiqhNarrowedStatus branches={['fatwas']} />);

    expect(view.getByText('حسب المذهب الذي سألت عنه: فتاوى')).toBeOnTheScreen();
  });

  it('reads in English, with a comma between sources', async () => {
    const view = await renderUi(<FiqhNarrowedStatus branches={['maliki', 'hanbali']} />, { locale: 'en' });

    expect(view.getByText('Based on the madhhab you asked about: Maliki, Hanbali')).toBeOnTheScreen();
  });

  it('is one accessible text row labelled with the whole sentence', async () => {
    const view = await renderUi(<FiqhNarrowedStatus branches={['hanbali']} testID="status" />);

    const row = view.getByTestId('status');
    expect(row).toHaveProp('accessibilityRole', 'text');
    expect(row).toHaveProp('accessible', true);
    expect(row).toHaveProp('accessibilityLabel', 'حسب المذهب الذي سألت عنه: الحنابلة');
  });

  it('draws in theme tokens, not raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhNarrowedStatus.tsx')).toEqual([]);
  });
});

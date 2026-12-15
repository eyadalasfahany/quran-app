import { featureComponentLiterals } from '../../../../jest/ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { CountingNote } from './CountingNote';

describe('CountingNote', () => {
  it('says only the pages logged from Your reading on Home count, in Arabic', async () => {
    const view = await renderUi(<CountingNote />);

    expect(view.getByText('تُحسب الصفحات التي تسجّلها بنفسك من «قراءتك» في الرئيسية.')).toBeOnTheScreen();
  });

  it('reads the same note in English', async () => {
    const view = await renderUi(<CountingNote />, { locale: 'en' });

    expect(view.getByText('Only the pages you log from «Your reading» on Home count.')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(featureComponentLiterals('features/reading-stats/components/CountingNote.tsx')).toEqual([]);
  });
});

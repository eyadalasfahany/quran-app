// The answer of a filtered question with no text in its sources (frame FiqhFilteredEmpty, ADR 0114).
import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { FiqhFilteredEmpty } from './FiqhFilteredEmpty';

describe('FiqhFilteredEmpty', () => {
  it('names the sources that were searched, joined as the frame joins them', async () => {
    const view = await renderUi(<FiqhFilteredEmpty branches={['hanafi', 'fatwas']} />);

    expect(view.getByText('بحثنا في المصادر التي اخترتها: الحنفية والفتاوى')).toBeOnTheScreen();
  });

  it('joins three or more with commas', async () => {
    const view = await renderUi(<FiqhFilteredEmpty branches={['hanafi', 'maliki', 'fatwas']} />);

    expect(view.getByText('بحثنا في المصادر التي اخترتها: الحنفية، المالكية، الفتاوى')).toBeOnTheScreen();
  });

  it('shows a line per branch that found no text', async () => {
    const view = await renderUi(<FiqhFilteredEmpty branches={['hanafi', 'fatwas']} testID="empty" />);

    expect(view.getByRole('header', { name: 'الحنفية' })).toBeOnTheScreen();
    expect(view.getByRole('header', { name: 'الفتاوى' })).toBeOnTheScreen();
    expect(view.getAllByText('لم نجد نصًا في هذا الفرع')).toHaveLength(2);
  });

  it('gives the note that the other sources may have it', async () => {
    const view = await renderUi(<FiqhFilteredEmpty branches={['hanbali']} />);

    expect(view.getByText('لم نجد نصًا في المصادر التي اخترتها. قد نجده في المصادر الأخرى.')).toBeOnTheScreen();
  });

  it('searches every source from its button', async () => {
    const onSearchAll = jest.fn();
    const view = await renderUi(<FiqhFilteredEmpty branches={['hanbali']} onSearchAll={onSearchAll} />);

    fireEvent.press(view.getByRole('button', { name: 'ابحث في كل المصادر' }));

    expect(onSearchAll).toHaveBeenCalledTimes(1);
  });

  it('shows no button without onSearchAll', async () => {
    const view = await renderUi(<FiqhFilteredEmpty branches={['hanbali']} />);

    expect(view.queryByRole('button', { name: 'ابحث في كل المصادر' })).toBeNull();
  });

  it('reads in English', async () => {
    const view = await renderUi(<FiqhFilteredEmpty branches={['hanafi', 'fatwas']} onSearchAll={() => undefined} />, { locale: 'en' });

    expect(view.getByText('We searched the sources you chose: Hanafi and Fatwas')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Search all sources' })).toBeOnTheScreen();
  });

  it('uses theme tokens, with no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhFilteredEmpty.tsx')).toEqual([]);
  });
});

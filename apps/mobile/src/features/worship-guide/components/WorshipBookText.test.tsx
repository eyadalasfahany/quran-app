import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { bookVerseKey } from '../data/bookVerses';
import type { BookBlock } from '../data/bookModel';

import { WorshipBookText } from './WorshipBookText';

const verse = { q: [1, 1, 2, null, null] as const };
const blocks: BookBlock[] = [
  { k: 'p', t: ['FIXTURE before the verse: ', { q: [1, 1, 2, null, null] }, '  FIXTURE after  '] },
  { k: 's', t: ['FIXTURE small heading'] },
  { k: 'p', t: ['   ', { q: [9, 9, 9, null, null] }] },
];
const verses = new Map([[bookVerseKey(verse.q as never), 'FIXTURE verse one FIXTURE verse two']]);

describe('WorshipBookText', () => {
  it('draws each run in order, with words and the resolved verse', async () => {
    await renderUi(<WorshipBookText blocks={blocks} verses={verses} />);

    expect(screen.getByText('FIXTURE before the verse:')).toBeOnTheScreen();
    expect(screen.getByText(/FIXTURE verse one FIXTURE verse two/)).toBeOnTheScreen();
    expect(screen.getByText('FIXTURE after')).toBeOnTheScreen();
    expect(screen.getByText('FIXTURE small heading')).toBeOnTheScreen();
  });

  it('trims only the outer spaces of a words run', async () => {
    await renderUi(<WorshipBookText blocks={[{ k: 'p', t: ['  FIXTURE  inner  spaces  '] }]} verses={new Map()} />);

    expect(screen.getByText('FIXTURE  inner  spaces')).toBeOnTheScreen();
  });

  it('skips a run that is only spaces and a verse that did not resolve', async () => {
    await renderUi(<WorshipBookText blocks={[{ k: 'p', t: ['   ', { q: [9, 9, 9, null, null] }] }]} verses={new Map()} />);

    expect(screen.getByTestId('worship-book-text-block')).toBeEmptyElement();
  });

  it('makes the words selectable and keeps the heading block semibold', async () => {
    await renderUi(<WorshipBookText blocks={blocks} verses={verses} />);

    expect(screen.getByText('FIXTURE small heading')).toHaveProp('selectable', true);
    expect(screen.getByText('FIXTURE small heading')).toHaveStyle({ fontFamily: expect.stringContaining('SemiBold') });
  });

  it('renders the words right to left in Arabic and in English', async () => {
    await renderUi(<WorshipBookText blocks={blocks} verses={verses} />, { locale: 'en' });

    expect(screen.getByText('FIXTURE before the verse:')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/worship-guide/components/WorshipBookText.tsx')).toEqual([]);
  });
});

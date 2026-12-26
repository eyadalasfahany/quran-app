import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { bookVerseKey } from '../data/bookVerses';

import { WorshipBookNotes } from './WorshipBookNotes';

const verses = new Map([[bookVerseKey([3, 4, 4, null, null]), 'FIXTURE note verse']]);

describe('WorshipBookNotes', () => {
  it('draws nothing when the chapter has no notes', async () => {
    await renderUi(<WorshipBookNotes first={1} notes={[]} verses={verses} />);

    expect(screen.queryByTestId('worship-book-notes')).toBeNull();
  });

  it('draws the gold label, then each note numbered from the first, in Western digits', async () => {
    await renderUi(
      <WorshipBookNotes first={7} notes={[[{ q: [3, 4, 4, null, null] }, ' FIXTURE note body '], ['FIXTURE second note']]} verses={verses} />,
    );

    expect(screen.getByText('الحواشي')).toBeOnTheScreen();
    expect(screen.getByText(/FIXTURE note verse/)).toBeOnTheScreen();
    expect(screen.getByText('(7)')).toBeOnTheScreen();
    expect(screen.getByText('FIXTURE note body')).toBeOnTheScreen();
    expect(screen.getByText('(8) FIXTURE second note')).toBeOnTheScreen();
  });

  it('shows the label in English', async () => {
    await renderUi(<WorshipBookNotes first={1} notes={[['FIXTURE note']]} verses={verses} />, { locale: 'en' });

    expect(screen.getByText('Footnotes')).toBeOnTheScreen();
    expect(screen.getByText('(1) FIXTURE note')).toBeOnTheScreen();
  });

  it('numbers a note that opens with a verse on its own line', async () => {
    await renderUi(<WorshipBookNotes first={3} notes={[[{ q: [3, 4, 4, null, null] }, 'FIXTURE after']]} verses={verses} />);

    expect(screen.getByText('(3)')).toBeOnTheScreen();
  });

  it('makes each note selectable and draws a verse that did not resolve as nothing', async () => {
    await renderUi(<WorshipBookNotes first={1} notes={[[{ q: [9, 9, 9, null, null] }, 'FIXTURE tail']]} verses={verses} />);

    expect(screen.getByText('FIXTURE tail')).toHaveProp('selectable', true);
    expect(screen.queryByText(/FIXTURE note verse/)).toBeNull();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/worship-guide/components/WorshipBookNotes.tsx')).toEqual([]);
  });
});

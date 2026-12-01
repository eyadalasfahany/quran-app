import { fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import type { DuaSearchCategory, DuaSearchHit } from '../data/search';
import { DuaSearchResults } from './DuaSearchResults';

// Placeholder names and text only: no dua or Quran text is used here.
const category: DuaSearchCategory = {
  category: { id: 'topic:fixture-topic', kind: 'topic', titleKey: null, title: 'FIXTURE topic', count: 3, sourceKind: 'azkar' },
  label: 'FIXTURE topic',
  highlight: { start: 0, end: 7 },
};
const quranHit: DuaSearchHit = { kind: 'quran', key: 'quran:q1', duaKey: 'quran:1:1', categoryId: 'quran', surah: 1, verseFrom: 1, verseTo: 1 };
const sourcedHit: DuaSearchHit = {
  kind: 'sourced',
  key: 'sourced:s1',
  duaKey: 'masnun:fixture-1',
  categoryId: 'masnun:20',
  preview: 'نص تجريبي ١ — ليس دعاءً',
  highlight: { start: 0, end: 4 },
};
const captions = new Map([['masnun:20', 'FIXTURE masnun category']]);
const reference = () => 'FIXTURE reference';

describe('DuaSearchResults', () => {
  it('shows the categories block then the duas block, each under its heading', async () => {
    const view = await renderUi(
      <DuaSearchResults categories={[category]} duas={[sourcedHit]} captions={captions} quranReference={reference} onOpenCategory={jest.fn()} onOpenHit={jest.fn()} />,
    );

    expect(view.getByTestId('search-duas-results-categories')).toHaveTextContent('التصنيفات');
    expect(view.getByTestId('search-duas-results-duas')).toHaveTextContent('الأدعية');
    expect(view.getByText('FIXTURE topic')).toBeOnTheScreen();
    expect(view.getByText('FIXTURE masnun category')).toBeOnTheScreen();
  });

  it('shows a Quranic dua by its reference, never its verse text', async () => {
    const view = await renderUi(
      <DuaSearchResults categories={[]} duas={[quranHit]} captions={captions} quranReference={reference} onOpenCategory={jest.fn()} onOpenHit={jest.fn()} />,
    );

    expect(view.getByText('FIXTURE reference')).toBeOnTheScreen();
  });

  it('opens a category by its route id, and a dua at its detail route', async () => {
    const onOpenCategory = jest.fn();
    const onOpenHit = jest.fn();
    const view = await renderUi(
      <DuaSearchResults categories={[category]} duas={[sourcedHit]} captions={captions} quranReference={reference} onOpenCategory={onOpenCategory} onOpenHit={onOpenHit} />,
    );

    await fireEvent.press(view.getByTestId('search-duas-results-category-topic:fixture-topic'));
    await fireEvent.press(view.getByTestId('search-duas-results-result-1'));

    expect(onOpenCategory).toHaveBeenCalledWith('topic:fixture-topic');
    expect(onOpenHit).toHaveBeenCalledWith('/duas/sourced/masnun%3Afixture-1');
  });

  it('exposes each category and dua as a button named for its text', async () => {
    const view = await renderUi(
      <DuaSearchResults categories={[category]} duas={[sourcedHit]} captions={captions} quranReference={reference} onOpenCategory={jest.fn()} onOpenHit={jest.fn()} />,
    );

    expect(view.getByRole('button', { name: /FIXTURE topic/ })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: /FIXTURE masnun category/ })).toBeOnTheScreen();
  });

  it('renders nothing for an empty result', async () => {
    const view = await renderUi(
      <DuaSearchResults categories={[]} duas={[]} captions={captions} quranReference={reference} onOpenCategory={jest.fn()} onOpenHit={jest.fn()} />,
    );

    expect(view.queryByTestId('search-duas-results-categories')).toBeNull();
    expect(view.queryByTestId('search-duas-results-duas')).toBeNull();
  });
});

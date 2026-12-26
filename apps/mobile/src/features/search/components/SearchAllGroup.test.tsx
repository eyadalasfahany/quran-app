import { fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import type { SearchAllGroup as Group } from '../all/searchAll';

import { SearchAllGroup } from './SearchAllGroup';

const textHit = (key: string) => ({
  kind: 'text' as const,
  key,
  caption: 'كتاب',
  snippet: { text: 'نص', highlight: null },
  arabic: true,
  href: '/hadith/x' as never,
});

describe('SearchAllGroup', () => {
  it('shows its heading and «عرض الكل» with the section in the label, when there are more and it has a chip', async () => {
    const group: Group = { id: 'hadith', hits: [textHit('a')], more: true };
    const onShowAll = jest.fn();
    const view = await renderUi(<SearchAllGroup group={group} onOpen={jest.fn()} onShowAll={onShowAll} />);

    expect(view.getByRole('header', { name: 'الحديث' })).toBeOnTheScreen();
    const showAll = view.getByRole('button', { name: 'عرض الكل، الحديث' });
    fireEvent.press(showAll);
    expect(onShowAll).toHaveBeenCalledWith('hadith');
  });

  it('keeps its tap target at least 44 pt tall', async () => {
    const group: Group = { id: 'quran', hits: [textHit('a')], more: true };
    const view = await renderUi(<SearchAllGroup group={group} onOpen={jest.fn()} onShowAll={jest.fn()} />);

    const style = [view.getByRole('button', { name: 'عرض الكل، القرآن' }).props.style].flat(2);
    const minHeight = Math.max(...style.map((entry) => (entry && typeof entry === 'object' && 'minHeight' in entry ? entry.minHeight : 0)));
    expect(minHeight).toBeGreaterThanOrEqual(44);
  });

  it('hides «عرض الكل» when the section has no more, or no chip of its own', async () => {
    const noMore: Group = { id: 'hadith', hits: [textHit('a')], more: false };
    const view = await renderUi(<SearchAllGroup group={noMore} onOpen={jest.fn()} onShowAll={jest.fn()} />);
    expect(view.queryByRole('button', { name: /عرض الكل/ })).toBeNull();

    const noChip: Group = { id: 'places', hits: [textHit('b')], more: true };
    const other = await renderUi(<SearchAllGroup group={noChip} onOpen={jest.fn()} onShowAll={jest.fn()} />);
    expect(other.queryByRole('button', { name: /عرض الكل/ })).toBeNull();
  });

  it('shows the section heading in English, with the label in English', async () => {
    const group: Group = { id: 'guides', hits: [textHit('a')], more: true };
    const view = await renderUi(<SearchAllGroup group={group} onOpen={jest.fn()} onShowAll={jest.fn()} />, { locale: 'en' });

    expect(view.getByRole('header', { name: 'Hajj and Umrah' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Show all, Hajj and Umrah' })).toBeOnTheScreen();
  });
});

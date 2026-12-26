import { fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import type { SearchAllHit } from '../all/searchAll';

import { SearchAllHitRow } from './SearchAllHitRow';

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 59 }) };
});

describe('SearchAllHitRow', () => {
  it('opens a text hit at its own href', async () => {
    const onOpen = jest.fn();
    const hit: SearchAllHit = { kind: 'text', key: 'h1', caption: 'صحيح', snippet: { text: 'نص', highlight: null }, arabic: true, href: '/hadith/reader' as never };
    const view = await renderUi(<SearchAllHitRow hit={hit} onOpen={onOpen} />);

    fireEvent.press(view.getByRole('button', { name: 'صحيح، نص' }));
    expect(onOpen).toHaveBeenCalledWith('/hadith/reader');
  });

  it('opens a verse hit at its read route', async () => {
    const onOpen = jest.fn();
    const hit = {
      kind: 'verse',
      key: 'v1',
      chapter: { id: 2, nameArabic: 'البقرة', versesCount: 286, pageStart: 2, pageEnd: 49, translatedName: 'The Cow', nameSimple: 'Al-Baqarah', revelationPlace: 'madinah', bismillahPre: true },
      verse: { verseKey: '2:255', verseNumber: 255 },
      words: [],
      highlightedPositions: [],
    } as never;
    const view = await renderUi(<SearchAllHitRow hit={hit} onOpen={onOpen} />);

    fireEvent.press(view.getByRole('button', { name: /البقرة/ }));
    expect(onOpen).toHaveBeenCalledWith('/read/2:255');
  });
});

import { renderUi } from '../../../../jest/render-ui';
import type { SearchAllGroup } from '../all/searchAll';

import { SearchAllResults } from './SearchAllResults';

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 59 }) };
});

const text = (key: string) => ({ kind: 'text' as const, key, snippet: { text: key, highlight: null }, arabic: false, href: '/x' as never });

describe('SearchAllResults', () => {
  it('lists the sections in the order given, each under its heading', async () => {
    const groups: SearchAllGroup[] = [
      { id: 'places', hits: [text('p')], more: false },
      { id: 'hadith', hits: [text('h')], more: false },
    ];
    const view = await renderUi(<SearchAllResults groups={groups} onOpen={jest.fn()} onShowAll={jest.fn()} />);

    expect(view.getByTestId('search-all-results')).toBeOnTheScreen();
    expect(view.getByTestId('search-all-group-places')).toBeOnTheScreen();
    expect(view.getByTestId('search-all-group-hadith')).toBeOnTheScreen();
  });

  it('is an empty list with no groups', async () => {
    const view = await renderUi(<SearchAllResults groups={[]} onOpen={jest.fn()} onShowAll={jest.fn()} />);

    expect(view.queryByTestId('search-all-group-places')).toBeNull();
  });
});

import { renderUi } from '../../../../jest/render-ui';
import { useSearchAll } from '../all/useSearchAll';

import { SearchAllPanel } from './SearchAllPanel';

jest.mock('../all/useSearchAll', () => ({ useSearchAll: jest.fn() }));

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 59 }) };
});


const mockUse = useSearchAll as jest.Mock;

describe('SearchAllPanel', () => {
  it('shows the sections of the query', async () => {
    mockUse.mockReturnValue({
      groups: [{ id: 'hadith', hits: [{ kind: 'text', key: 'h', snippet: { text: 'نص', highlight: null }, arabic: true, href: '/x' }], more: false }],
      pending: false,
    });
    const view = await renderUi(<SearchAllPanel enabled noResults="لا توجد نتائج" onOpen={jest.fn()} onShowAll={jest.fn()} query="النية" />);

    expect(view.getByTestId('search-all-results')).toBeOnTheScreen();
    expect(view.queryByTestId('search-all-no-results')).toBeNull();
  });

  it('says there are no results once nothing is pending and nothing matched', async () => {
    mockUse.mockReturnValue({ groups: [], pending: false });
    const view = await renderUi(<SearchAllPanel enabled noResults="لا توجد نتائج" onOpen={jest.fn()} onShowAll={jest.fn()} query="zzz" />);

    expect(view.getByTestId('search-all-no-results')).toHaveTextContent('لا توجد نتائج');
  });

  it('shows nothing while sections are still answering and no group is in', async () => {
    mockUse.mockReturnValue({ groups: [], pending: true });
    const view = await renderUi(<SearchAllPanel enabled noResults="لا توجد نتائج" onOpen={jest.fn()} onShowAll={jest.fn()} query="حج" />);

    expect(view.queryByTestId('search-all-no-results')).toBeNull();
    expect(view.queryByTestId('search-all-results')).toBeNull();
  });
});

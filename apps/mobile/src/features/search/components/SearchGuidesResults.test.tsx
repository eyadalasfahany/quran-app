import { fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';

import { renderUi } from '../../../../jest/render-ui';
import { useGuideSearch } from '../all/useGuideSearch';

import { SearchGuidesResults } from './SearchGuidesResults';

jest.mock('../all/useGuideSearch', () => ({ useGuideSearch: jest.fn() }));

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 59 }) };
});


const push = jest.spyOn(router, 'push').mockImplementation(() => undefined);

const mockUse = useGuideSearch as jest.Mock;

describe('SearchGuidesResults', () => {
  beforeEach(() => {
    push.mockClear();
  });

  it('lists each matching guide row and opens its href, committing the search', async () => {
    mockUse.mockReturnValue({
      ready: true,
      hits: [{ kind: 'step', title: 'الإحرام', subtitle: 'العمرة', href: '/worship-guide/umrah?step=1', snippet: { text: 'نص', highlight: null }, inTitle: true }],
    });
    const onOpen = jest.fn();
    const view = await renderUi(<SearchGuidesResults noResults="لا توجد نتائج" onOpen={onOpen} query="الإحرام" />);

    fireEvent.press(view.getByRole('button', { name: 'العمرة، نص' }));

    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith('/worship-guide/umrah?step=1');
  });

  it('says so when no guide matches', async () => {
    mockUse.mockReturnValue({ ready: true, hits: [] });
    const view = await renderUi(<SearchGuidesResults noResults="لا توجد نتائج" onOpen={jest.fn()} query="zzz" />);

    expect(view.getByTestId('search-guides-no-results')).toHaveTextContent('لا توجد نتائج');
  });

  it('draws nothing with an empty query', async () => {
    mockUse.mockReturnValue({ ready: false, hits: [] });
    const view = await renderUi(<SearchGuidesResults noResults="لا توجد نتائج" onOpen={jest.fn()} query="  " />);

    expect(view.queryByTestId('search-guides-results')).toBeNull();
    expect(view.queryByTestId('search-guides-no-results')).toBeNull();
  });
});

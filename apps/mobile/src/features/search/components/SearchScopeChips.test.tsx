import { fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { SearchScopeChips } from './SearchScopeChips';

describe('SearchScopeChips', () => {
  it('shows one row of radio chips in the order given, with «الكل» first', async () => {
    const view = await renderUi(
      <SearchScopeChips onChange={jest.fn()} scopes={['all', 'quran', 'hadith', 'azkar', 'duas', 'guides']} value="all" />,
    );

    const ids = view.getAllByRole('radio').map((node) => node.props.testID);
    expect(ids).toEqual([
      'search-scope-all',
      'search-scope-quran',
      'search-scope-hadith',
      'search-scope-azkar',
      'search-scope-duas',
      'search-scope-guides',
    ]);
    expect(view.getByRole('radio', { name: 'الكل' })).toBeOnTheScreen();
    expect(view.getByRole('radio', { name: 'الحج والعمرة' })).toBeOnTheScreen();
  });

  it('marks the chosen scope as selected and reports a press', async () => {
    const onChange = jest.fn();
    const view = await renderUi(<SearchScopeChips onChange={onChange} scopes={['all', 'quran']} value="quran" />);

    expect(view.getByRole('radio', { name: 'القرآن' }).props.accessibilityState).toMatchObject({ checked: true });
    fireEvent.press(view.getByRole('radio', { name: 'الكل' }));
    expect(onChange).toHaveBeenCalledWith('all');
  });

  it('scrolls horizontally and never wraps, with its indicators hidden', async () => {
    const view = await renderUi(<SearchScopeChips onChange={jest.fn()} scopes={['all']} value="all" testID="chips" />);

    const row = view.getByTestId('chips');
    expect(row.props.horizontal).toBe(true);
    expect(row.props.showsHorizontalScrollIndicator).toBe(false);
    expect(row.props.scrollsToTop).toBe(false);
  });
});

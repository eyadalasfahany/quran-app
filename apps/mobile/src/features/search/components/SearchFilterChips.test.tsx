import { fireEvent } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { SearchFilterChips } from './SearchFilterChips';

describe('SearchFilterChips', () => {
  it('renders the six groupings as radio options, in order', async () => {
    const view = await renderUi(<SearchFilterChips onChange={jest.fn()} value="all" />);

    const names = view.getAllByRole('radio').map((node) => node.props.accessibilityLabel);
    expect(names).toEqual(['الكل', 'السورة', 'الجزء', 'الحزب', 'الربع', 'الآية']);
    const ids = view.getAllByRole('radio').map((node) => node.props.testID);
    expect(ids).toEqual([
      'search-filter-all',
      'search-filter-surah',
      'search-filter-juz',
      'search-filter-hizb',
      'search-filter-rub',
      'search-filter-ayah',
    ]);
  });

  it('marks only the chosen grouping as checked', async () => {
    const view = await renderUi(<SearchFilterChips onChange={jest.fn()} value="juz" />);

    expect(view.getByRole('radio', { name: 'الجزء' }).props.accessibilityState).toMatchObject({ checked: true });
    expect(view.getByRole('radio', { name: 'الكل' }).props.accessibilityState).toMatchObject({ checked: false });
  });

  it('calls onChange with the pressed grouping', async () => {
    const onChange = jest.fn();
    const view = await renderUi(<SearchFilterChips onChange={onChange} value="all" />);

    fireEvent.press(view.getByRole('radio', { name: 'الحزب' }));

    expect(onChange).toHaveBeenCalledWith('hizb');
  });

  it('has an accessible group label', async () => {
    const view = await renderUi(<SearchFilterChips onChange={jest.fn()} value="all" />);

    expect(view.getByLabelText('تصنيف النتائج')).toBeOnTheScreen();
  });

  it.each(locales)('labels the groupings in %s', async (locale) => {
    const view = await renderUi(<SearchFilterChips onChange={jest.fn()} value="all" />, { locale });

    const labels = {
      ar: ['الكل', 'السورة', 'الجزء', 'الحزب', 'الربع', 'الآية'],
      en: ['All', 'Surah', 'Juz', 'Hizb', 'Rub', 'Ayah'],
    }[locale];
    for (const label of labels) {
      expect(view.getByRole('radio', { name: label })).toBeOnTheScreen();
    }
    expect(view.getByLabelText({ ar: 'تصنيف النتائج', en: 'Group results by' }[locale])).toBeOnTheScreen();
  });

  it('uses no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/search/components/SearchFilterChips.tsx')).toEqual([]);
  });
});

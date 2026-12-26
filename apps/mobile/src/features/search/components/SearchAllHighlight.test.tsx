import { renderUi, flatStyle } from '../../../../jest/render-ui';
import { themes } from '@/core/theme';

import { SearchAllHighlight } from './SearchAllHighlight';

describe('SearchAllHighlight', () => {
  it('draws the match in brand, weight 600, and the rest as written', async () => {
    const view = await renderUi(
      <SearchAllHighlight arabic snippet={{ text: 'مرّ بعرفات اليوم', highlight: { start: 4, end: 11 } }} testID="hl" />,
    );
    const matched = view.getByText('بعرفات');
    expect(flatStyle(matched.props.style)).toMatchObject({
      color: themes.light.colors.brand,
      fontFamily: 'IBMPlexSansArabic-SemiBold',
    });
    expect(view.getByTestId('hl')).toHaveTextContent('مرّ بعرفات اليوم');
  });

  it('draws the whole text plainly when there is no match', async () => {
    const view = await renderUi(<SearchAllHighlight arabic={false} snippet={{ text: 'Plain text', highlight: null }} testID="plain" />);
    expect(view.getByTestId('plain')).toHaveTextContent('Plain text');
    expect(view.queryByText('Plain')).toBeNull();
  });

  it('keeps Arabic direction only for Arabic source text', async () => {
    const arabic = await renderUi(<SearchAllHighlight arabic snippet={{ text: 'نص', highlight: null }} testID="ar" />);
    expect(flatStyle(arabic.getByTestId('ar').props.style)).toMatchObject({ writingDirection: 'rtl' });
    const latin = await renderUi(<SearchAllHighlight arabic={false} snippet={{ text: 'Text', highlight: null }} testID="en" />);
    expect(flatStyle(latin.getByTestId('en').props.style)).not.toMatchObject({ writingDirection: 'rtl' });
  });
});

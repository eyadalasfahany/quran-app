import { locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { SurahNumberBadge } from './SurahNumberBadge';

const hidden = { includeHiddenElements: true } as const;

describe('SurahNumberBadge', () => {
  it.each([
    ['ar', '١١٤'],
    ['en', '114'],
  ] as const)('writes the number in %s digits', async (locale, digits) => {
    const view = await renderUi(<SurahNumberBadge number={114} testID="badge" />, { locale });

    expect(view.getByText(digits, hidden)).toBeTruthy();
  });

  it.each(locales)('is hidden from screen readers in %s (the card names it)', async (locale) => {
    const view = await renderUi(<SurahNumberBadge number={2} testID="badge" />, { locale });

    expect(view.queryByTestId('badge')).toBeNull();
    expect(view.getByTestId('badge', hidden).props.accessibilityElementsHidden).toBe(true);
  });

  it('keeps the 40 by 50 arch size', async () => {
    const view = await renderUi(<SurahNumberBadge number={1} testID="badge" />);

    expect(view.getByTestId('badge', hidden).props.style).toMatchObject({ height: 50, width: 40 });
  });

  it('uses no raw colour values', () => {
    expect(featureComponentLiterals('features/library/components/SurahNumberBadge.tsx')).toEqual([]);
  });
});

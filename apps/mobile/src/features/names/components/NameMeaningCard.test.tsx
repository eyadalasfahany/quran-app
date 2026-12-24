import { locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { NameMeaningCard } from './NameMeaningCard';

const TEXT = 'فقرة تجريبية أولى [نص] (نص) [سورة/1].\nفقرة تجريبية ثانية ... نص';

describe('NameMeaningCard', () => {
  it.each(locales)('shows every paragraph whole and unchanged, right to left (%s)', async (locale) => {
    const view = await renderUi(<NameMeaningCard text={TEXT} />, { locale });

    for (const paragraph of TEXT.split('\n')) {
      const line = view.getByText(paragraph);
      expect(line).toHaveStyle({ writingDirection: 'rtl' });
      expect(line.props.numberOfLines).toBeUndefined();
    }
  });

  it('is headed «المعنى»', async () => {
    const view = await renderUi(<NameMeaningCard text={TEXT} />);
    expect(view.getByRole('header', { name: 'المعنى' })).toBeOnTheScreen();
  });

  it('uses no raw colour values', () => {
    expect(featureComponentLiterals('features/names/components/NameMeaningCard.tsx')).toEqual([]);
  });
});

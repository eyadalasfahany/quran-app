import { themes } from '@/core/theme';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { locales, renderUi, svgPaint } from '../../../../jest/render-ui';
import type { RubEndKind } from '../data/page-place';
import { RubEndMark } from './RubEndMark';

const kinds: RubEndKind[] = ['rub', 'half', 'threeQuarters', 'hizb'];

const labels: Record<RubEndKind, { ar: string; en: string }> = {
  half: { ar: 'النصف', en: 'Half' },
  hizb: { ar: 'الحزب', en: 'Hizb' },
  rub: { ar: 'الربع', en: "Rub'" },
  threeQuarters: { ar: 'ثلاث الأرباع', en: 'Three-quarters' },
};

const HIDDEN = { includeHiddenElements: true };

describe('RubEndMark', () => {
  it.each(
    kinds.flatMap((kind) => locales.map((locale) => [kind, locale] as const)),
  )('renders block variant for %s (%s)', async (kind, locale) => {
    const view = await renderUi(<RubEndMark kind={kind} testID="mark" />, { locale });
    expect(view.getByLabelText(labels[kind][locale])).toBeOnTheScreen();
    expect(view.getByText(labels[kind][locale])).toBeOnTheScreen();
  });

  it.each(kinds)('exposes the label as accessibility text for %s', async (kind) => {
    const view = await renderUi(<RubEndMark kind={kind} testID="mark" />);
    expect(view.getByRole('text', { name: labels[kind].ar })).toBeOnTheScreen();
  });

  it('draws the star in the theme gold colour', async () => {
    const view = await renderUi(<RubEndMark kind="rub" testID="mark" />);
    expect(view.getByTestId('mark-star-polygon', HIDDEN).props.stroke).toStrictEqual(svgPaint(themes.light.colors.gold));
  });

  it('renders inline variant with a star and label', async () => {
    const view = await renderUi(<RubEndMark kind="half" testID="mark" variant="inline" />, { locale: 'en' });
    expect(view.getByLabelText('Half')).toBeOnTheScreen();
  });

  it('has no raw hex colours in its styles', () => {
    expect(rawColorLiteralsInFeature('src/features/reader/components/RubEndMark.tsx')).toEqual([]);
  });
});
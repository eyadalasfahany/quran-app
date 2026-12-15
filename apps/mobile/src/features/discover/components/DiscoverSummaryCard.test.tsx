import { screen } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { DiscoverSummaryCard } from './DiscoverSummaryCard';

// The ring's arc is 64 pt across with a 6 pt stroke, so its circumference is 2π × 29.
const CIRCUMFERENCE = 2 * Math.PI * 29;
const hidden = { includeHiddenElements: true };

describe('DiscoverSummaryCard', () => {
  it('shows the progress line in Arabic digits', async () => {
    await renderUi(<DiscoverSummaryCard done={11} total={13} />, { locale: 'ar' });

    expect(screen.getByText('١١ من ١٣ مكتملة')).toBeOnTheScreen();
  });

  it.each(locales)('shows the done and total inside the ring and in the line in %s', async (locale) => {
    await renderUi(<DiscoverSummaryCard done={3} total={13} />, { locale });

    expect(screen.getByText(locale === 'ar' ? '٣/١٣' : '3/13', hidden)).toBeOnTheScreen();
    expect(screen.getByText(locale === 'ar' ? '٣ من ١٣ مكتملة' : '3 of 13 done')).toBeOnTheScreen();
  });

  it('is a gold card, and its ring arc fills to the share done', async () => {
    await renderUi(<DiscoverSummaryCard done={3} total={13} />, { locale: 'en' });

    expect(screen.getByTestId('discover-summary')).toBeOnTheScreen();
    // The dash offset is the part of the circumference left unfilled: 10 of 13 steps remain.
    expect(screen.getByTestId('v2-ring-arc', hidden).props.strokeDashoffset).toBeCloseTo(CIRCUMFERENCE * (10 / 13), 5);
  });

  it('keeps the ring empty and does not divide by zero when there are no steps', async () => {
    await renderUi(<DiscoverSummaryCard done={0} total={0} />, { locale: 'en' });

    expect(screen.getByText('0/0', hidden)).toBeOnTheScreen();
    expect(screen.getByTestId('v2-ring-arc', hidden).props.strokeDashoffset).toBeCloseTo(CIRCUMFERENCE, 5);
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/discover/components/DiscoverSummaryCard.tsx')).toEqual([]);
  });
});

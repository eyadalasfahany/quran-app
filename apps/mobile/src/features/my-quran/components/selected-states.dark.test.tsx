import { screen } from '@testing-library/react-native';

import { themes } from '@/core/theme';
import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { BookmarkKindTabs } from './BookmarkKindTabs';
import { MetricChips } from './MetricChips';
import { MyQuranTabs } from './MyQuranTabs';
import { PeriodPicker } from './PeriodPicker';
import { WeekCircles } from './WeekCircles';

// The selected state of every chip and picker must read against its unselected twin and its container, in dark mode too:
// a selected colour that matches the track or card is invisible (the segmented control's dark bug).
const dark = themes.dark.colors;

describe('selected states in dark mode', () => {
  it('section chips: the selected tab has a brand fill, the others the card fill and stroke', async () => {
    await renderUi(<MyQuranTabs onChange={() => undefined} value="bookmarks" />, { theme: 'dark' });
    const selected = flatStyle(screen.getByRole('tab', { name: 'العلامات' }).props.style);
    const other = flatStyle(screen.getByRole('tab', { name: 'لوحتي' }).props.style);

    expect(selected.backgroundColor).toBe(dark.brand);
    expect(selected.backgroundColor).not.toBe(other.backgroundColor);
    expect(selected.backgroundColor).not.toBe(dark.surfaceRaised);
    expect(other.borderColor).toBe(dark.cardStroke);
  });

  it('section chips: the selected label reads on its fill (onBrand, not the page colour)', async () => {
    await renderUi(<MyQuranTabs onChange={() => undefined} value="bookmarks" />, { theme: 'dark' });
    expect(flatStyle(screen.getByText('العلامات').props.style).color).toBe(dark.onBrand);
    expect(dark.onBrand).not.toBe(dark.brand);
  });

  it('metric chips: the selected metric is brand-filled and differs from the others and the card', async () => {
    await renderUi(<MetricChips onChange={() => undefined} value="pages" />, { theme: 'dark' });
    const selected = flatStyle(screen.getByRole('radio', { name: 'الصفحات' }).props.style);
    const other = flatStyle(screen.getByRole('radio', { name: 'التسبيح' }).props.style);

    expect(selected.backgroundColor).toBe(dark.brand);
    expect(selected.backgroundColor).not.toBe(other.backgroundColor);
    expect(selected.backgroundColor).not.toBe(dark.surfaceRaised);
  });

  it('kind chips: the selected kind has a brand border and brand text, the other a card stroke', async () => {
    await renderUi(<BookmarkKindTabs onChange={() => undefined} value="quran" />, { theme: 'dark' });
    const selected = flatStyle(screen.getByRole('radio', { name: 'القرآن' }).props.style);
    const other = flatStyle(screen.getByRole('radio', { name: 'الحديث' }).props.style);

    expect(selected.borderColor).toBe(dark.brand);
    expect(other.borderColor).toBe(dark.cardStroke);
    expect(selected.borderColor).not.toBe(other.borderColor);
    expect(flatStyle(screen.getByText('القرآن').props.style).color).toBe(dark.brand);
    expect(flatStyle(screen.getByText('القرآن').props.style).color).not.toBe(flatStyle(screen.getByText('الحديث').props.style).color);
  });

  it('period picker: the selected segment is not the track colour in dark mode', async () => {
    await renderUi(<PeriodPicker onChange={() => undefined} value="week" />, { theme: 'dark' });
    const selected = flatStyle(screen.getByTestId('period-picker-week').props.style);
    const other = flatStyle(screen.getByTestId('period-picker-month').props.style);
    const track = flatStyle(screen.getByTestId('period-picker').props.style);

    expect(selected.backgroundColor).toBe(dark.segmentSelected);
    expect(selected.backgroundColor).not.toBe(other.backgroundColor);
    expect(selected.backgroundColor).not.toBe(track.backgroundColor);
  });

  it('week circles: a read day is brand-filled, an unread day has no fill and a card stroke', async () => {
    const days = [
      { date: '2026-03-01', read: true, future: false },
      { date: '2026-03-02', read: false, future: false },
    ];
    await renderUi(<WeekCircles days={days as never} today="2026-03-02" />, { theme: 'dark' });
    const read = flatStyle(screen.getByTestId('week-circles-circle-2026-03-01').props.style);
    const unread = flatStyle(screen.getByTestId('week-circles-circle-2026-03-02').props.style);

    expect(read.backgroundColor).toBe(dark.brand);
    expect(read.backgroundColor).not.toBe(unread.backgroundColor);
    expect(read.backgroundColor).not.toBe(dark.surfaceRaised);
    expect(unread.borderColor).toBe(dark.cardStroke);
  });
});

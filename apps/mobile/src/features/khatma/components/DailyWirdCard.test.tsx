import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';
import { amiriNaturalLeading } from '@quran/design-tokens';
import { themes } from '@/core/theme';

import { DailyWirdCard } from './DailyWirdCard';

describe('DailyWirdCard', () => {
  it('draws the brand daily wird card from the Khatma frame', async () => {
    const view = await renderUi(<DailyWirdCard pagesPerDay={21} />);

    expect(view.getByText('وردك اليومي')).toBeOnTheScreen();
    expect(view.getByText('٢١ صفحة')).toBeOnTheScreen();
    expect(view.getByText('حوالي جزء واحد يوميًا')).toBeOnTheScreen();
    expect(view.getByTestId('khatma-daily-wird')).toBeOnTheScreen();
    expect(view.getByTestId('khatma-daily-wird').props.style).toMatchObject({
      backgroundColor: themes.light.colors.brandSurface,
    });
  });

  it.each(['light', 'dark'] as const)('draws the wird figure in the on-brand surface token in %s', async (theme) => {
    const view = await renderUi(<DailyWirdCard pagesPerDay={21} />, { theme });

    expect(flatStyle(view.getByText('٢١ صفحة').props.style).color).toBe(themes[theme].colors.onBrandSurface);
    expect(flatStyle(view.getByText('وردك اليومي').props.style).color).toBe(themes[theme].colors.onBrandSurfaceMuted);
  });

  it('gives the wird figure a line height of at least Amiri natural leading', async () => {
    const view = await renderUi(<DailyWirdCard pagesPerDay={21} />);

    expect(flatStyle(view.getByText('٢١ صفحة').props.style).lineHeight).toBeGreaterThanOrEqual(Math.round(34 * amiriNaturalLeading));
  });

  it('reads a two-page wird with the dual noun, and under half a juz without a number', async () => {
    const view = await renderUi(<DailyWirdCard pagesPerDay={2} />);

    expect(view.getByText('صفحتان')).toBeOnTheScreen();
    expect(view.queryByText('٢ صفحتان')).toBeNull();
    expect(view.getByText('أقل من نصف جزء يوميًا')).toBeOnTheScreen();
  });

  it('reads a 41-page wird as about two juz per day', async () => {
    const view = await renderUi(<DailyWirdCard pagesPerDay={41} />);

    expect(view.getByText('حوالي جزأين يوميًا')).toBeOnTheScreen();
    expect(view.queryByText('حوالي ٢ جزءين يوميًا')).toBeNull();
  });

  it('reads an 11-page wird (a 60-day plan) as about half a juz per day', async () => {
    const view = await renderUi(<DailyWirdCard pagesPerDay={11} />);

    expect(view.getByText('١١ صفحة')).toBeOnTheScreen();
    expect(view.getByText('حوالي نصف جزء يوميًا')).toBeOnTheScreen();
    expect(view.queryByText('حوالي جزء واحد يوميًا')).toBeNull();
  });

  it('labels the card for accessibility with its label, pages and juz', async () => {
    const view = await renderUi(<DailyWirdCard pagesPerDay={21} />);

    expect(view.getByLabelText('وردك اليومي، ٢١ صفحة، حوالي جزء واحد يوميًا')).toBeOnTheScreen();
  });

  describe('today range', () => {
    const range = { ayahCount: 173, from: 'هود ٢٩', to: 'يوسف ٧٨' };

    it('shows the ayah count with the juz line and the place range', async () => {
      const view = await renderUi(<DailyWirdCard pagesPerDay={20} range={range} />);

      expect(view.getByText('١٧٣ آية · حوالي جزء واحد يوميًا')).toBeOnTheScreen();
      expect(view.getByText('من هود ٢٩ إلى يوسف ٧٨')).toBeOnTheScreen();
      expect(view.getByTestId('khatma-daily-wird-range')).toHaveTextContent('من هود ٢٩ إلى يوسف ٧٨');
    });

    it.each([
      [1, 'آية واحدة'],
      [2, 'آيتان'],
      [5, '٥ آيات'],
    ])('reads a %i-ayah range with the matching plural', async (ayahCount, text) => {
      const view = await renderUi(<DailyWirdCard pagesPerDay={20} range={{ ...range, ayahCount }} />);

      expect(view.getByText(`${text} · حوالي جزء واحد يوميًا`)).toBeOnTheScreen();
    });

    it('shows only the place when the range is a single ayah', async () => {
      const view = await renderUi(
        <DailyWirdCard pagesPerDay={20} range={{ ayahCount: 1, from: 'الفاتحة ١', to: 'الفاتحة ١' }} />,
      );

      expect(view.getByTestId('khatma-daily-wird-range')).toHaveTextContent('الفاتحة ١');
      expect(view.getAllByText('الفاتحة ١')).toHaveLength(1);
      expect(view.queryByText(/من الفاتحة/)).toBeNull();
    });

    it('reads the range in English', async () => {
      const view = await renderUi(
        <DailyWirdCard pagesPerDay={20} range={{ ayahCount: 173, from: 'Hud 29', to: 'Yusuf 78' }} />,
        { locale: 'en' },
      );

      expect(view.getByText('From Hud 29 to Yusuf 78')).toBeOnTheScreen();
      expect(view.getByText('173 ayahs · About 1 juz per day')).toBeOnTheScreen();
    });

    it('labels the card with the caption and the range', async () => {
      const view = await renderUi(<DailyWirdCard pagesPerDay={20} range={range} />);

      expect(
        view.getByLabelText('وردك اليومي، ٢٠ صفحة، ١٧٣ آية · حوالي جزء واحد يوميًا، من هود ٢٩ إلى يوسف ٧٨'),
      ).toBeOnTheScreen();
    });

    it('shows no range line without the prop', async () => {
      const view = await renderUi(<DailyWirdCard pagesPerDay={20} />);

      expect(view.queryByTestId('khatma-daily-wird-range')).toBeNull();
      expect(view.getByText('حوالي جزء واحد يوميًا')).toBeOnTheScreen();
    });

    it.each(['light', 'dark'] as const)('draws the range line in the on-brand surface token in %s', async (theme) => {
      const view = await renderUi(<DailyWirdCard pagesPerDay={20} range={range} />, { theme });

      expect(flatStyle(view.getByText('من هود ٢٩ إلى يوسف ٧٨').props.style).color).toBe(
        themes[theme].colors.onBrandSurface,
      );
    });
  });

  it.each(locales)('renders under %s', async (locale) => {
    const view = await renderUi(<DailyWirdCard pagesPerDay={21} />, { locale });
    expect(view.getByTestId('khatma-daily-wird')).toBeOnTheScreen();
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/khatma/components/DailyWirdCard.tsx')).toEqual([]);
    expect(featureComponentLiterals('features/khatma/components/DailyWirdOrnament.tsx')).toEqual([]);
  });
});

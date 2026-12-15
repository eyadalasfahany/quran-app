import { featureComponentLiterals } from '../../../../jest/ui-source';
import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';

import { TodayPagesRing } from './TodayPagesRing';

const hidden = { includeHiddenElements: true } as const;

describe('TodayPagesRing', () => {
  it('is one image labelled with pages read against the goal, in Arabic', async () => {
    const view = await renderUi(<TodayPagesRing pages={3} target={5} />);

    expect(view.getByRole('image', { name: '٣ من ٥ صفحات اليوم' })).toBeOnTheScreen();
  });

  it('shows the pages and «من» the goal in the centre', async () => {
    const view = await renderUi(<TodayPagesRing pages={3} target={5} />);

    expect(view.getByText('٣', hidden)).toBeOnTheScreen();
    expect(view.getByText('من ٥', hidden)).toBeOnTheScreen();
  });

  it('reads in English with the plural form of the goal', async () => {
    const view = await renderUi(<TodayPagesRing pages={1} target={5} />, { locale: 'en' });

    expect(view.getByRole('image', { name: '1 of 5 pages today' })).toBeOnTheScreen();
    expect(view.getByText('of 5', hidden)).toBeOnTheScreen();
  });

  it('uses the Arabic singular for a goal of one page', async () => {
    const view = await renderUi(<TodayPagesRing pages={1} target={1} />);

    expect(view.getByRole('image', { name: '١ من ١ صفحة اليوم' })).toBeOnTheScreen();
  });

  it('uses the Arabic dual for a goal of two pages', async () => {
    const view = await renderUi(<TodayPagesRing pages={2} target={2} />);

    expect(view.getByRole('image', { name: '٢ من ٢ صفحتان اليوم' })).toBeOnTheScreen();
  });

  it('defaults to 72 pt and takes a size', async () => {
    const view = await renderUi(<TodayPagesRing pages={0} target={5} testID="ring" />);
    const small = await renderUi(<TodayPagesRing pages={0} size={40} target={5} testID="ring" />);

    expect(flatStyle(view.getByTestId('ring', hidden).props.style)).toMatchObject({ height: 72, width: 72 });
    expect(flatStyle(small.getByTestId('ring', hidden).props.style)).toMatchObject({ height: 40, width: 40 });
  });

  it('still labels the ring when the goal is passed, with the full count', async () => {
    const view = await renderUi(<TodayPagesRing pages={9} target={5} />);

    expect(view.getByRole('image', { name: '٩ من ٥ صفحات اليوم' })).toBeOnTheScreen();
  });

  it('treats a zero goal as no progress', async () => {
    const view = await renderUi(<TodayPagesRing pages={2} target={0} />);

    expect(view.getByRole('image', { name: '٢ من ٠ صفحات اليوم' })).toBeOnTheScreen();
  });

  it.each(locales)('renders in %s', async (locale) => {
    const view = await renderUi(<TodayPagesRing pages={2} target={5} />, { locale });

    expect(view.getByRole('image')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(featureComponentLiterals('features/reading-stats/components/TodayPagesRing.tsx')).toEqual([]);
  });
});

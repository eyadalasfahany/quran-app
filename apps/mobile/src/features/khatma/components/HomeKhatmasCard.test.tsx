import { fireEvent } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { HomeKhatmasCard } from './HomeKhatmasCard';

const WIRD = {
  dayIndex: 12,
  doneCount: 1,
  durationDays: 30,
  name: null,
  pagesRead: 242,
  pagesToday: 8,
  pagesTotal: 604,
  planId: 'plan-1',
  startedCount: 3,
  todayTarget: 20,
};

const BASE = {
  name: 'ختمة التلاوة',
  onOpen: jest.fn(),
  onSeeAll: jest.fn(),
  wird: WIRD,
};

describe('HomeKhatmasCard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('draws the section header, the leading khatma with its ring, day and pages, and the others row', async () => {
    const view = await renderUi(<HomeKhatmasCard {...BASE} />);

    expect(view.getByText('ختماتي')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: /ختمة التلاوة/ }).props.accessibilityLabel).toMatch(/٤٠[%٪]/);
    expect(view.getByText('ختمة التلاوة')).toBeOnTheScreen();
    expect(view.getByText(/اليوم ١٢ من ٣٠ · ٨ من ٢٠ صفحة/)).toBeOnTheScreen();
    expect(view.getByText('ختمتان أخريان اليوم')).toBeOnTheScreen();
    expect(view.getByText('اكتملت ١ من ٣')).toBeOnTheScreen();
  });

  it('shows the done text instead of the pages when today is done', async () => {
    const view = await renderUi(<HomeKhatmasCard {...BASE} wird={{ ...WIRD, pagesToday: 20 }} />);

    expect(view.getByText(/اكتمل ورد اليوم/)).toBeOnTheScreen();
  });

  it('opens the leading khatma from its row', async () => {
    const view = await renderUi(<HomeKhatmasCard {...BASE} />);

    await fireEvent.press(view.getByRole('button', { name: /ختمة التلاوة/ }));

    expect(BASE.onOpen).toHaveBeenCalledTimes(1);
    expect(BASE.onSeeAll).not.toHaveBeenCalled();
  });

  it('opens the list from the others row and from the header action', async () => {
    const view = await renderUi(<HomeKhatmasCard {...BASE} />);

    await fireEvent.press(view.getByRole('button', { name: /اكتملت/ }));
    await fireEvent.press(view.getByText('عرض الكل'));

    expect(BASE.onSeeAll).toHaveBeenCalledTimes(2);
    expect(BASE.onOpen).not.toHaveBeenCalled();
  });

  it.each(locales)('exposes two buttons with full labels (%s)', async (locale) => {
    const view = await renderUi(<HomeKhatmasCard {...BASE} />, { locale });
    const open = await view.findByRole('button', { name: /ختمة التلاوة/ });
    const others = await view.findByRole('button', { name: locale === 'en' ? /done/ : /اكتملت/ });

    expect(open.props.accessibilityLabel).toMatch(/[%٪]/);
    expect(others.props.accessibilityLabel).toMatch(/\d|[٠-٩]/);
  });

  it.each(locales)('joins the open row label parts with the locale separator (%s)', async (locale) => {
    const view = await renderUi(<HomeKhatmasCard {...BASE} />, { locale });
    const label: string = (await view.findByRole('button', { name: /ختمة التلاوة/ })).props.accessibilityLabel;
    const separator = locale === 'ar' ? '، ' : ', ';

    expect(label.split(separator)).toHaveLength(3);
    expect(label.startsWith(BASE.name)).toBe(true);
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/khatma/components/HomeKhatmasCard.tsx')).toEqual([]);
  });
});

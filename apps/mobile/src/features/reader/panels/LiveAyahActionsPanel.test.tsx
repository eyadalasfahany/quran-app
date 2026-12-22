import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';
import type { KhatmaLog, KhatmaPlan } from '@/features/khatma/data/model';
import { useKhatmaOrigin } from '../khatma-origin';
import { LiveAyahActionsPanel } from './LiveAyahActionsPanel';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(() => Promise.resolve(true)) }));

const mockHighlightArgs: unknown[] = [];
const mockKhatma: { plans: KhatmaPlan[]; logs: KhatmaLog[] } = { logs: [], plans: [] };

jest.mock('@/features/khatma/data', () => ({
  ...jest.requireActual<typeof import('@/features/khatma/data')>('@/features/khatma/data'),
  useActivePlanLogs: () => ({ data: mockKhatma.logs }),
  useActivePlans: () => ({ data: mockKhatma.plans }),
}));

jest.mock('@/features/library/data', () => {
  const actual = jest.requireActual<typeof import('@/features/library/data')>('@/features/library/data');
  return {
    ...actual,
    useBookmarks: () => ({
      data: [
        { clientUpdatedAt: 1, id: 'b1', kind: 'verse', page: null, verseId: 2 },
        { clientUpdatedAt: 1, id: 'b2', kind: 'page', page: 1, verseId: 3 },
      ],
    }),
    useHighlights: (verseIds: readonly number[]) => {
      mockHighlightArgs.push(verseIds);
      return { data: verseIds.includes(2) ? [{ clientUpdatedAt: 1, color: 'gold', id: 'h1', verseId: 2 }] : [] };
    },
    useNotes: () => ({ data: [] }),
  };
});

function plan(id: string, startDate: string): KhatmaPlan {
  return {
    clientUpdatedAt: 1,
    completedAt: null,
    durationDays: 30,
    endVerseId: 6236,
    id,
    name: id,
    startDate,
    startVerseId: 1,
    status: 'active',
    type: 'tilawah',
  };
}

function panel(verseId: number) {
  return (
    <LiveAyahActionsPanel
      page={1}
      reference="الفاتحة · الآية ٢"
      textUthmani="ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ"
      verseId={verseId}
      verseNumber={2}
    />
  );
}

describe('LiveAyahActionsPanel', () => {
  beforeEach(() => {
    mockKhatma.plans = [];
    mockKhatma.logs = [];
    useKhatmaOrigin.getState().setPlanId(null);
  });

  it.each(locales)('shows the live bookmark and highlight for the ayah in %s', async (locale) => {
    const view = await renderUi(panel(2), { locale });
    const bookmarked = locale === 'ar' ? 'محفوظة' : 'Bookmarked';
    const gold = locale === 'ar' ? 'تظليل ذهبي' : 'Gold highlight';

    expect(view.getByRole('button', { name: bookmarked }).props.accessibilityState).toMatchObject({ selected: true });
    expect(view.getByRole('button', { name: gold }).props.accessibilityState).toEqual({ selected: true });
    expect(mockHighlightArgs.at(-1)).toEqual([2]);
  });

  it('ignores page bookmarks and other ayahs', async () => {
    const view = await renderUi(panel(3), { locale: 'en' });

    expect(view.getByRole('button', { name: 'Bookmark' }).props.accessibilityState).toMatchObject({ selected: false });
    expect(view.getByRole('button', { name: 'Gold highlight' }).props.accessibilityState).toEqual({ selected: false });
  });

  it('hides the khatma tile when no started khatma contains the ayah (upcoming excluded)', async () => {
    mockKhatma.plans = [plan('upcoming', '2999-01-01')];
    const view = await renderUi(panel(2), { locale: 'en' });

    expect(view.queryByRole('button', { name: 'Khatma position' })).toBeNull();
  });

  it('shows the khatma tile selected when the ayah is a candidate khatma marker', async () => {
    mockKhatma.plans = [plan('started', '2000-01-01')];
    mockKhatma.logs = [{ clientUpdatedAt: 1, date: '2000-01-02', id: 'l1', lastVerseId: 2, pagesRead: 1, planId: 'started' }];
    const view = await renderUi(panel(2), { locale: 'en' });

    expect(view.getByRole('button', { name: 'Khatma position' }).props.accessibilityState).toMatchObject({ selected: true });
  });

  it.each(locales)('shows the khatma tile for a started khatma that contains the ayah (%s)', async (locale) => {
    mockKhatma.plans = [plan('started', '2000-01-01')];
    const view = await renderUi(panel(2), { locale });
    const label = locale === 'ar' ? 'موضع الختمة' : 'Khatma position';

    expect(view.getByRole('button', { name: label }).props.accessibilityState).toMatchObject({ selected: false });
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/reader/panels/LiveAyahActionsPanel.tsx')).toEqual([]);
  });
});

import { fireEvent, screen } from '@testing-library/react-native';
import { router, useFocusEffect } from 'expo-router';

import { hadithHref } from '@/features/hadith/routes';

import { renderUi } from '../../../../jest/render-ui';
import { reportDuaView } from '@/features/rewards/recording/view-reports';
import * as duasHooks from '../data/hooks';
import type { SourcedDuaDetail } from '../data/model';
import { DuaSourcedDetailScreen } from './DuaSourcedDetailScreen';

jest.mock('@/features/rewards/recording/view-reports', () => ({ reportDuaView: jest.fn(), reportHadithView: jest.fn() }));

jest.mock('expo-router', () => ({
  useFocusEffect: jest.fn(),
  router: { back: jest.fn(), canGoBack: jest.fn(() => true), push: jest.fn(), replace: jest.fn() },
}));

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) };
});

jest.mock('../data/hooks', () => ({
  useSourcedDua: jest.fn(),
  useSourcedHadithRef: jest.fn(() => undefined),
  useSourcedQuranVerses: jest.fn(() => new Map()),
  useDuaGroupTitle: jest.fn(() => null),
  useShowArabic: jest.fn(),
  useIsDuaFavorite: jest.fn(() => false),
  useDuaFavoriteKeys: jest.fn(() => []),
}));

const mocked = duasHooks as jest.Mocked<typeof duasHooks>;

// Placeholder text only: no dua, hadith or Quran text is written here.
const ARABIC = 'نص تجريبي ١ — ليس دعاءً';
const ENGLISH = 'FIXTURE meaning 1';
const REFERENCE = 'FIXTURE reference 1';

const MASNUN: SourcedDuaDetail = {
  itemId: 90,
  resourceId: 50,
  duaKey: 'masnun:fixture-1',
  position: 1,
  groupId: 9,
  origin: 'masnun',
  textAr: ARABIC,
  instructionAr: null,
  textEn: null,
  reference: REFERENCE,
  segments: [],
  hasFullHadith: false,
};

const EXCERPT: SourcedDuaDetail = {
  ...MASNUN,
  duaKey: 'hadeethenc:1',
  origin: 'hadeethenc',
  reference: null,
  hasFullHadith: true,
};

describe('DuaSourcedDetailScreen', () => {
  let setShowArabic: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    setShowArabic = jest.fn();
    mocked.useShowArabic.mockReturnValue([false, setShowArabic]);
    mocked.useSourcedHadithRef.mockReturnValue(undefined);
    mocked.useSourcedDua.mockReturnValue(MASNUN);
    mocked.useDuaGroupTitle.mockReturnValue(null);
  });

  it('shows the Arabic text and the reference, with no Show Arabic switch in the Arabic UI', async () => {
    await renderUi(<DuaSourcedDetailScreen duaKey={MASNUN.duaKey} />);

    expect(screen.getByText(ARABIC)).toBeOnTheScreen();
    expect(screen.getByText(REFERENCE)).toBeOnTheScreen();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('hides the hadith row when the pack ships no reference, and shows the reference line alone', async () => {
    await renderUi(<DuaSourcedDetailScreen duaKey={MASNUN.duaKey} />);

    expect(screen.queryByText('عرض الحديث كاملًا')).toBeNull();
    expect(screen.getByText(REFERENCE)).toBeOnTheScreen();
  });

  it('opens the hadith reader from the row when the pack ships a reference row', async () => {
    mocked.useSourcedHadithRef.mockReturnValue({ slug: 'bukhari', hadithNumber: '1' });
    await renderUi(<DuaSourcedDetailScreen duaKey={MASNUN.duaKey} />);

    fireEvent.press(screen.getByRole('link', { name: 'عرض الحديث كاملًا' }));
    expect(router.push).toHaveBeenCalledWith(hadithHref.reader('bukhari', '1'));
  });

  it('shows the instruction line above the dua when the source has one', async () => {
    mocked.useSourcedDua.mockReturnValue({ ...MASNUN, instructionAr: 'FIXTURE instruction 1' });
    await renderUi(<DuaSourcedDetailScreen duaKey={MASNUN.duaKey} />);

    expect(screen.getByText('FIXTURE instruction 1')).toBeOnTheScreen();
  });

  it('shows the English meaning in the English UI, and the Show Arabic switch off by default', async () => {
    mocked.useSourcedDua.mockReturnValue({ ...MASNUN, textEn: ENGLISH });
    await renderUi(<DuaSourcedDetailScreen duaKey={MASNUN.duaKey} />, { locale: 'en' });

    expect(screen.getByText(ENGLISH)).toBeOnTheScreen();
    expect(screen.queryByText(ARABIC)).toBeNull();
    expect(screen.getByRole('switch', { checked: false })).toBeOnTheScreen();
  });

  it('shows the Arabic block above the English meaning once Show Arabic is on', async () => {
    mocked.useShowArabic.mockReturnValue([true, setShowArabic]);
    mocked.useSourcedDua.mockReturnValue({ ...MASNUN, textEn: ENGLISH });
    await renderUi(<DuaSourcedDetailScreen duaKey={MASNUN.duaKey} />, { locale: 'en' });

    expect(screen.getByText(ARABIC)).toBeOnTheScreen();
    expect(screen.getByText(ENGLISH)).toBeOnTheScreen();
  });

  it('writes the switch to the remembered preference', async () => {
    mocked.useSourcedDua.mockReturnValue({ ...MASNUN, textEn: ENGLISH });
    await renderUi(<DuaSourcedDetailScreen duaKey={MASNUN.duaKey} />, { locale: 'en' });

    fireEvent(screen.getByRole('switch'), 'valueChange', true);
    expect(setShowArabic).toHaveBeenCalledWith(true);
  });

  it('shows no Show Arabic switch when the item has no English meaning', async () => {
    await renderUi(<DuaSourcedDetailScreen duaKey={MASNUN.duaKey} />, { locale: 'en' });

    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.getByText(ARABIC)).toBeOnTheScreen();
  });

  it('shows the attribution and the explained-hadith row for an excerpt, and opens the whole hadith', async () => {
    mocked.useSourcedDua.mockReturnValue(EXCERPT);
    await renderUi(<DuaSourcedDetailScreen duaKey={EXCERPT.duaKey} />);

    expect(screen.getByText('من حديث في HadeethEnc')).toBeOnTheScreen();
    fireEvent.press(screen.getByRole('link', { name: 'عرض الحديث كاملًا مع الشرح' }));
    expect(router.push).toHaveBeenCalledWith('/duas/sourced/hadeethenc%3A1/hadith');
  });

  it('shows the own group title in the header when opened without a category', async () => {
    mocked.useDuaGroupTitle.mockReturnValue('FIXTURE group title');
    await renderUi(<DuaSourcedDetailScreen duaKey={MASNUN.duaKey} />);

    expect(mocked.useDuaGroupTitle).toHaveBeenCalledWith(MASNUN.groupId);
    expect(screen.getByText('FIXTURE group title')).toBeOnTheScreen();
    expect(screen.queryByText('الأدعية النبوية')).not.toBeOnTheScreen();
  });

  it('falls back to the Duas title when the group has no title', async () => {
    mocked.useDuaGroupTitle.mockReturnValue(null);
    await renderUi(<DuaSourcedDetailScreen duaKey={MASNUN.duaKey} />);

    expect(screen.getByText('الأدعية')).toBeOnTheScreen();
  });

  it('keeps an explicit title over the group title', async () => {
    mocked.useDuaGroupTitle.mockReturnValue('FIXTURE group title');
    await renderUi(<DuaSourcedDetailScreen duaKey={MASNUN.duaKey} title="FIXTURE category title" />);

    expect(screen.getByText('FIXTURE category title')).toBeOnTheScreen();
    expect(screen.queryByText('FIXTURE group title')).not.toBeOnTheScreen();
  });

  it('renders no empty text block: a text segment with only spaces or newlines is not shown', async () => {
    mocked.useSourcedDua.mockReturnValue({
      ...MASNUN,
      segments: [
        { position: 1, kind: 'text', textAr: '\n  ', quranSurah: null, quranVerseFrom: null, quranVerseTo: null, wordFrom: null, wordTo: null },
        { position: 2, kind: 'text', textAr: ARABIC, quranSurah: null, quranVerseFrom: null, quranVerseTo: null, wordFrom: null, wordTo: null },
      ],
    });
    await renderUi(<DuaSourcedDetailScreen duaKey={MASNUN.duaKey} />);

    expect(screen.getAllByText(ARABIC)).toHaveLength(1);
  });
});

describe('DuaSourcedDetailScreen view counting', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.mocked(reportDuaView).mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('counts the dua once it has been on screen for 3 s', async () => {
    await renderUi(<DuaSourcedDetailScreen duaKey="sourced:view" />);
    const callback = jest.mocked(useFocusEffect).mock.calls.at(-1)?.[0];
    callback?.();
    jest.advanceTimersByTime(3_000);
    expect(reportDuaView).toHaveBeenCalledWith('sourced:view');
  });
});

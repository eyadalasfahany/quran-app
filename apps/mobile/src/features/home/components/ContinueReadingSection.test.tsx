import { fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';

import { renderUi } from '../../../../jest/render-ui';
import { getChapter } from '@/features/reader/data/chapters';
import { getVerseByKey } from '@/features/reader/data/verses';

import { ContinueReadingSection } from './ContinueReadingSection';

const mockContent = { ready: true };
jest.mock('expo-router', () => ({ router: { push: jest.fn() }, useFocusEffect: jest.fn() }));
jest.mock('@/core/db/content/open', () => ({ openContentDb: () => ({ executor: {} }), useContentDb: () => ({ error: null, ready: mockContent.ready }) }));
jest.mock('@/features/reader/data/verses', () => ({ getVerseByKey: jest.fn() }));
jest.mock('@/features/reader/data/chapters', () => ({ ...jest.requireActual('@/features/reader/data/chapters'), getChapter: jest.fn() }));
jest.mock('@/features/rewards/components/StreakChip', () => ({ StreakChip: () => null }));

describe('ContinueReadingSection', () => {
  beforeEach(() => {
    mockContent.ready = true;
    jest.mocked(getVerseByKey).mockReturnValue({ chapterId: 2, verseKey: '2:255', verseNumber: 255, juz: 3, page: 42, textUthmani: 'نص' } as never);
    jest.mocked(getChapter).mockReturnValue({ id: 2, nameArabic: 'البقرة', nameSimple: 'Al-Baqarah' } as never);
  });

  it.each([['ar', 'البقرة'], ['en', 'Al-Baqarah']] as const)('names the surah and opens the place saved (%s)', async (locale, surah) => {
    const view = await renderUi(<ContinueReadingSection />, { locale });
    await fireEvent.press(view.getByRole('button', { name: new RegExp(surah) }));
    expect(router.push).toHaveBeenLastCalledWith('/read/2:255?place=1');
  });

  it('holds its place while the content opens, and is empty when the ayah is not found', async () => {
    mockContent.ready = false;
    const loading = await renderUi(<ContinueReadingSection />);
    expect(loading.getByTestId('home-continue-loading')).toBeOnTheScreen();
    await loading.unmount();
    mockContent.ready = true;
    jest.mocked(getVerseByKey).mockReturnValue(undefined);
    expect((await renderUi(<ContinueReadingSection />)).toJSON()).toBeNull();
  });
});

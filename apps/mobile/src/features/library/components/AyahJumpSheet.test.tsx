import { fireEvent, waitFor } from '@testing-library/react-native';

import { listChapters, type ChapterRecord } from '@/features/reader/data/chapters';

import { openReaderTestContent } from '../../../../jest/reader-test-db';
import { locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { AyahJumpSheet } from './AyahJumpSheet';

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
}));

let chapters: ChapterRecord[];

beforeAll(async () => {
  chapters = listChapters((await openReaderTestContent()).executor);
});

describe('AyahJumpSheet', () => {
  it.each(locales)('lists the surahs, then the ayahs of the chosen one, and picks an ayah (%s)', async (locale) => {
    const onPick = jest.fn();
    const onClose = jest.fn();
    const view = await renderUi(<AyahJumpSheet chapters={chapters} onClose={onClose} onPick={onPick} />, { locale });

    expect(view.getByRole('header', { name: locale === 'ar' ? 'انتقل إلى آية' : 'Go to an ayah' })).toBeOnTheScreen();
    await fireEvent.press(view.getByTestId('ayah-jump-surah-1'));

    expect(view.getByTestId(`ayah-jump-ayah-${chapters[0]!.versesCount}`)).toBeOnTheScreen();
    expect(view.queryByTestId(`ayah-jump-ayah-${chapters[0]!.versesCount + 1}`)).toBeNull();
    await fireEvent.press(view.getByTestId('ayah-jump-ayah-2'));

    await waitFor(() => expect(onPick).toHaveBeenCalledWith('1:2'));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('finds a surah by name, and says so when nothing matches', async () => {
    const view = await renderUi(<AyahJumpSheet chapters={chapters} onClose={jest.fn()} onPick={jest.fn()} />);

    await fireEvent.changeText(view.getByTestId('ayah-jump-search-input'), 'الفاتحه');
    expect(view.getByTestId('ayah-jump-surah-1')).toBeOnTheScreen();
    expect(view.queryByTestId('ayah-jump-surah-2')).toBeNull();
    await fireEvent.changeText(view.getByTestId('ayah-jump-search-input'), 'zzzz');
    expect(view.getByText('لا نتائج')).toBeOnTheScreen();
  });

  it('goes back from the ayahs to the surahs', async () => {
    const view = await renderUi(<AyahJumpSheet chapters={chapters} onClose={jest.fn()} onPick={jest.fn()} />);

    await fireEvent.press(view.getByTestId('ayah-jump-surah-1'));
    await fireEvent.press(view.getByTestId('ayah-jump-back'));

    expect(view.getByTestId('ayah-jump-surah-1')).toBeOnTheScreen();
    expect(view.queryByTestId('ayah-jump-ayah')).toBeNull();
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/library/components/AyahJumpSheet.tsx')).toEqual([]);
  });
});

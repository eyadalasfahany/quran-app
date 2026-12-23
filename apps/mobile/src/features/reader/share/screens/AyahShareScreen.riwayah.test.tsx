import { act, fireEvent, type RenderResult } from '@testing-library/react-native';
import { PixelRatio } from 'react-native';

import { buildRiwayahGroups, type RiwayahVerse as PackVerse } from '@/core/riwayah-text';
import type { SqlExecutor } from '@/core/db/sql-executor';
import { openReaderTestContent } from '../../../../../jest/reader-test-db';
import { flatStyle, renderUi } from '../../../../../jest/render-ui';
import type { RiwayahRowSource } from '../../reading-window';
import { captureAyahImage, shareAyahImage } from '../capture-ayah-image';

import { AyahShareScreen } from './AyahShareScreen';

// FIXTURE placeholders, not Quran text. Al-Imran (3) in Warsh: riwayah ayah 12 covers Hafs 13-14 (a merge), and riwayah
// ayah 13 is Hafs 15. The screen draws these from the source; the test database is only the chapter and its ayat.
function pack(ayah: number, hafsFirst: number, hafsLast: number): PackVerse {
  return {
    ayah,
    hafsFirst,
    hafsLast,
    hafsWords: [],
    juz: 3,
    mark: ` ﴿FIXTURE ${ayah}﴾`,
    page: 60,
    surah: 3,
    text: `FIXTURE text ${ayah}`,
  };
}

const WARSH_SURAH_3: PackVerse[] = [pack(12, 13, 14), pack(13, 15, 15)];

const mockParams: { riwayah?: string } = {};
jest.mock('expo-router', () => ({
  ...jest.requireActual<typeof import('expo-router')>('expo-router'),
  useLocalSearchParams: () => mockParams,
}));

const mockShown: { source: RiwayahRowSource | undefined } = { source: undefined };
jest.mock('../../riwayah-reading', () => ({
  useShownRiwayahText: () => ({ missingKey: null, source: mockShown.source }),
}));

let mockTestExecutor: SqlExecutor;
jest.mock('@/core/db/content/open', () => ({
  openContentDb: () => ({ db: {}, executor: mockTestExecutor }),
}));

jest.mock('../capture-ayah-image', () => ({
  ...jest.requireActual<typeof import('../capture-ayah-image')>('../capture-ayah-image'),
  captureAyahImage: jest.fn(),
  shareAyahImage: jest.fn(),
}));

const HIDDEN = { includeHiddenElements: true } as const;

function warshSource(): RiwayahRowSource {
  return {
    face: 'KFGQPCWarsh',
    groups: (surah) => buildRiwayahGroups(WARSH_SURAH_3.filter((verse) => verse.surah === surah)),
    surahAyahCount: () => null,
  };
}

function fitting() {
  return { nativeEvent: { layout: { height: 1920 / PixelRatio.get(), width: 1080 / PixelRatio.get(), x: 0, y: 0 } } };
}

async function layoutCapture(view: RenderResult) {
  await act(async () => {
    fireEvent(view.getByTestId('ayah-share-capture', HIDDEN), 'layout', fitting());
  });
}

beforeAll(async () => {
  mockTestExecutor = (await openReaderTestContent()).executor;
});

beforeEach(() => {
  delete mockParams.riwayah;
  mockShown.source = undefined;
  jest.mocked(captureAyahImage).mockReset();
  jest.mocked(shareAyahImage).mockReset();
});

describe('AyahShareScreen in a riwayah (ADR 0100)', () => {
  it('draws the riwayah text of the group, in its face, with the riwayah name in the caption', async () => {
    mockParams.riwayah = 'warsh';
    mockShown.source = warshSource();
    const view = await renderUi(<AyahShareScreen verseKey="3:13" />, { locale: 'ar' });
    await layoutCapture(view);

    const text = view.getByTestId('ayah-share-capture-text', HIDDEN);
    expect(text.props.accessibilityLabel).toBe('FIXTURE text 12 ﴿FIXTURE 12﴾');
    expect(flatStyle(text.props.style).fontFamily).toBe('KFGQPCWarsh');
    expect(view.getAllByText('ورش عن نافع', { exact: false, includeHiddenElements: true }).length).toBeGreaterThan(0);
  });

  it('draws Hafs with no riwayah name when Hafs is shown', async () => {
    const view = await renderUi(<AyahShareScreen verseKey="3:13" />, { locale: 'ar' });
    await layoutCapture(view);

    expect(view.getByTestId('ayah-share-capture-text', HIDDEN).props.accessibilityLabel).not.toBe('FIXTURE text 12 ﴿FIXTURE 12﴾');
    expect(view.queryAllByText('ورش عن نافع', { exact: false, includeHiddenElements: true })).toHaveLength(0);
  });

  it('draws Hafs while the riwayah text is not ready', async () => {
    mockParams.riwayah = 'warsh';
    mockShown.source = undefined;
    const view = await renderUi(<AyahShareScreen verseKey="3:13" />, { locale: 'ar' });
    await layoutCapture(view);

    expect(view.getByTestId('ayah-share-capture-text', HIDDEN).props.accessibilityLabel).not.toBe('FIXTURE text 12 ﴿FIXTURE 12﴾');
  });

  it('keeps the tapped ayah when the riwayah text arrives after the screen opened', async () => {
    mockParams.riwayah = 'warsh';
    mockShown.source = undefined;
    const view = await renderUi(<AyahShareScreen verseKey="3:15" />, { locale: 'ar' });
    // The text arrives; the next render of the open screen draws it. Hafs 15 is the second group, not the fifteenth.
    mockShown.source = warshSource();
    await layoutCapture(view);
    await layoutCapture(view);

    expect(view.getByTestId('ayah-share-capture-text', HIDDEN).props.accessibilityLabel).toBe('FIXTURE text 13 ﴿FIXTURE 13﴾');
  });

  it('draws Hafs when the riwayah groups cannot be read', async () => {
    mockParams.riwayah = 'warsh';
    mockShown.source = {
      face: 'KFGQPCWarsh',
      groups: () => {
        throw new Error('FIXTURE read error');
      },
      surahAyahCount: () => null,
    };
    const view = await renderUi(<AyahShareScreen verseKey="3:13" />, { locale: 'ar' });
    await layoutCapture(view);

    expect(view.getByTestId('ayah-share-capture-text', HIDDEN).props.accessibilityLabel).not.toBe('FIXTURE text 12 ﴿FIXTURE 12﴾');
  });
});

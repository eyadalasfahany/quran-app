import { act, fireEvent, type RenderResult } from '@testing-library/react-native';
import { type ReactElement } from 'react';
import { AccessibilityInfo, PixelRatio } from 'react-native';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { openReaderTestContent } from '../../../../../jest/reader-test-db';
import { flatStyle, renderUi } from '../../../../../jest/render-ui';
import { getChapter, type ChapterRecord } from '../../data/chapters';
import { getVersesBySurah, type VerseRecord } from '../../data/verses';
import { captureAyahImage, shareAyahImage } from '../capture-ayah-image';
import { readShareBackground, readShareMark, readShareShape } from '../share-prefs';
import { storage, storageKeys } from '@/core/storage/mmkv';
import { quranGlyphs } from '@/shared/ui/quran-glyphs';

import { AyahShareScreen } from './AyahShareScreen';

// The text a node draws, read through nested Texts and the ornament wrappers.
function textOf(node: unknown): string {
  if (node === null || node === undefined || typeof node === 'boolean') {
    return '';
  }
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(textOf).join('');
  }
  return textOf((node as ReactElement<{ children?: unknown }>).props.children);
}

// The capture card sits in a hidden wrapper (off screen, for the capture), so its queries include hidden elements.
const HIDDEN = { includeHiddenElements: true } as const;

let mockTestExecutor: SqlExecutor;
jest.mock('@/core/db/content/open', () => ({
  openContentDb: () => ({ db: {}, executor: mockTestExecutor }),
}));

jest.mock('../capture-ayah-image', () => ({
  ...jest.requireActual<typeof import('../capture-ayah-image')>('../capture-ayah-image'),
  captureAyahImage: jest.fn(),
  shareAyahImage: jest.fn(),
}));

// Al-Imran 13 and 14: the ayat in the frame. The chapter is read from the test database, so the names match the app.
const SURAH = 3;
const FROM = 13;
const TO = 14;
const SHARE_FILE = 'taybah-3-13.png';
const IMAGE_URI = 'file:///cache/ayah-share/taybah-3-13.png';

let chapter: ChapterRecord;
let surahVerses: VerseRecord[];

// A layout that fits the tallest image (1920 px), in points for the capture width.
function fitting() {
  return { nativeEvent: { layout: { height: 1920 / PixelRatio.get(), width: 1080 / PixelRatio.get(), x: 0, y: 0 } } };
}

// A layout taller than the tallest image: the text must shrink.
function overflowing() {
  return { nativeEvent: { layout: { height: 2400 / PixelRatio.get(), width: 1080 / PixelRatio.get(), x: 0, y: 0 } } };
}

function screen(verseKey = `${SURAH}:${FROM}`) {
  return <AyahShareScreen verseKey={verseKey} />;
}

async function layoutCapture(view: RenderResult, event = fitting()) {
  await act(async () => {
    fireEvent(view.getByTestId('ayah-share-capture', HIDDEN), 'layout', event);
  });
}

beforeAll(async () => {
  mockTestExecutor = (await openReaderTestContent()).executor;
  chapter = getChapter(mockTestExecutor, SURAH) as ChapterRecord;
  surahVerses = getVersesBySurah(mockTestExecutor, SURAH);
});

beforeEach(() => {
  storage.clearAll();
  jest.mocked(captureAyahImage).mockClear();
  jest.mocked(shareAyahImage).mockClear();
  jest.mocked(captureAyahImage).mockResolvedValue(IMAGE_URI);
  jest.mocked(shareAyahImage).mockResolvedValue(undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('AyahShareScreen', () => {
  it('shows the caption in the header and names the preview', async () => {
    const view = await renderUi(screen(), { locale: 'en' });

    expect(view.getAllByText(`${chapter.nameSimple} · Ayah 13`).length).toBeGreaterThan(0);
    expect(view.getByLabelText(`Image preview: ${chapter.nameSimple} · Ayah 13`)).toBeOnTheScreen();
  });

  it('shows the Arabic caption in Arabic', async () => {
    const view = await renderUi(screen(), { locale: 'ar' });

    expect(view.getAllByText(`${chapter.nameArabic} · الآية ١٣`).length).toBeGreaterThan(0);
    expect(view.getByLabelText(`معاينة الصورة: ${chapter.nameArabic} · الآية ١٣`)).toBeOnTheScreen();
  });

  it('moves the end ayah up and down and shows the range in the caption', async () => {
    const view = await renderUi(screen(), { locale: 'ar' });

    await act(async () => {
      fireEvent.press(view.getByRole('button', { name: 'إلى الآية التالية' }));
    });

    expect(view.getAllByText(`${chapter.nameArabic} · الآيات ١٣–١٤`).length).toBeGreaterThan(0);
    expect(view.getByLabelText(`معاينة الصورة: ${chapter.nameArabic} · الآيات ١٣–١٤`)).toBeOnTheScreen();

    await act(async () => {
      fireEvent.press(view.getByRole('button', { name: 'إلى الآية السابقة' }));
    });

    expect(view.getAllByText(`${chapter.nameArabic} · الآية ١٣`).length).toBeGreaterThan(0);
  });

  it('moves the start ayah and keeps the end ayah in order', async () => {
    const view = await renderUi(screen(), { locale: 'en' });

    await act(async () => {
      fireEvent.press(view.getByRole('button', { name: 'Next From ayah' }));
    });

    expect(view.getAllByText(`${chapter.nameSimple} · Ayah 14`).length).toBeGreaterThan(0);
  });

  it('stops at ten ayat, shows the count message and disables the plus button', async () => {
    const view = await renderUi(screen(), { locale: 'en' });

    for (let step = 0; step < 9; step += 1) {
      await act(async () => {
        fireEvent.press(view.getByRole('button', { name: 'Next To ayah' }));
      });
    }

    expect(view.getByText('Up to 10 ayat in one image')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Next To ayah' }).props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('shrinks the range by one ayah when the text does not fit even at the smallest size', async () => {
    const view = await renderUi(screen(`${SURAH}:${FROM}`), { locale: 'en' });
    await act(async () => {
      fireEvent.press(view.getByRole('button', { name: 'Next To ayah' }));
    });

    // Eight sizes, each too tall: the two-ayah range is cut back to one ayah.
    for (let size = 0; size < 8; size += 1) {
      await layoutCapture(view, overflowing());
    }

    expect(view.getAllByText(`${chapter.nameSimple} · Ayah ${FROM}`).length).toBeGreaterThan(0);
    expect(view.queryByText('Up to 10 ayat in one image')).toBeNull();
  });

  it('saves the background and shows it on the preview', async () => {
    const view = await renderUi(screen(), { locale: 'en' });

    await act(async () => {
      fireEvent.press(view.getByTestId('ayah-share-background-white'));
    });

    expect(readShareBackground()).toBe('white');
    expect(view.getByTestId('ayah-share-background-white').props.accessibilityState).toMatchObject({ checked: true });
  });

  it('opens on 9:16, switches the card to 16:9 and remembers it', async () => {
    const view = await renderUi(screen(), { locale: 'ar' });
    const size = () => {
      const { minHeight, width } = flatStyle(view.getByTestId('ayah-share-capture', HIDDEN).props.style);
      return [width, minHeight].map((points) => Math.round(Number(points) * PixelRatio.get()));
    };
    expect(size()).toEqual([1080, 1920]);

    await act(async () => {
      fireEvent.press(view.getByRole('tab', { name: 'عرضية ١٦:٩' }));
    });

    expect(size()).toEqual([1920, 1080]);
    expect(readShareShape()).toBe('landscape');
    expect(view.getByRole('tab', { name: 'عرضية ١٦:٩' })).toBeSelected();
  });

  it('opens on the remembered shape, and shares it', async () => {
    storage.set(storageKeys.shareImage.shape, 'landscape');
    const view = await renderUi(screen(), { locale: 'en' });
    expect(view.getByRole('tab', { name: 'Landscape 16:9' })).toBeSelected();

    await layoutCapture(view, { nativeEvent: { layout: { height: 1080 / PixelRatio.get(), width: 1920 / PixelRatio.get(), x: 0, y: 0 } } });
    await act(async () => {
      fireEvent.press(view.getByTestId('ayah-share-share'));
    });

    expect(captureAyahImage).toHaveBeenCalledWith(expect.anything(), SHARE_FILE);
  });

  it('draws a new card to measure when the shape, the logo or the text changes, so its layout is always reported', async () => {
    const view = await renderUi(screen(), { locale: 'en' });
    const card = () => view.getByTestId('ayah-share-capture', HIDDEN);
    await layoutCapture(view);
    let last = card();
    for (const change of [
      () => fireEvent.press(view.getByTestId('ayah-share-shape-landscape')),
      () => fireEvent(view.getByTestId('ayah-share-mark'), 'valueChange', false),
      () => fireEvent.press(view.getByRole('button', { name: 'Next To ayah' })),
    ]) {
      await act(async () => {
        change();
      });
      expect(card()).not.toBe(last);
      last = card();
    }
  });

  it('saves the logo switch, and hides the logo on the card when it is off', async () => {
    const view = await renderUi(screen(), { locale: 'en' });
    await layoutCapture(view);
    expect(view.getByTestId('ayah-share-capture-mark', HIDDEN)).toBeOnTheScreen();

    await act(async () => {
      fireEvent(view.getByTestId('ayah-share-mark'), 'valueChange', false);
    });

    expect(readShareMark()).toBe(false);
    expect(storage.getBoolean(storageKeys.shareImage.mark)).toBe(false);
    expect(view.queryByTestId('ayah-share-capture-mark', HIDDEN)).toBeNull();
  });

  it('captures the card and shares the PNG named for the range', async () => {
    const view = await renderUi(screen(), { locale: 'en' });
    await layoutCapture(view);

    await act(async () => {
      fireEvent.press(view.getByTestId('ayah-share-share'));
    });

    expect(captureAyahImage).toHaveBeenCalledWith(expect.anything(), SHARE_FILE);
    expect(shareAyahImage).toHaveBeenCalledWith(IMAGE_URI, 'Share as image');
  });

  it('waits for the fit to finish before it shares', async () => {
    const view = await renderUi(screen(), { locale: 'en' });

    await act(async () => {
      fireEvent.press(view.getByTestId('ayah-share-share'));
    });

    expect(captureAyahImage).not.toHaveBeenCalled();
  });

  it('shows the failure message and announces it when the capture fails', async () => {
    jest.mocked(captureAyahImage).mockRejectedValue(new Error('capture failed'));
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    const view = await renderUi(screen(), { locale: 'en' });
    await layoutCapture(view);

    await act(async () => {
      fireEvent.press(view.getByTestId('ayah-share-share'));
    });

    expect(view.getByText('Couldn’t share the image')).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith('Couldn’t share the image');
    expect(shareAyahImage).not.toHaveBeenCalled();
  });

  it('draws the card with the stored ayat, byte for byte, joined by one space', async () => {
    const view = await renderUi(screen(`${SURAH}:${FROM}`), { locale: 'ar' });
    await act(async () => {
      fireEvent.press(view.getByRole('button', { name: 'إلى الآية التالية' }));
    });
    await layoutCapture(view);

    const first = surahVerses.find((v) => v.verseNumber === FROM)?.textUthmani ?? '';
    const second = surahVerses.find((v) => v.verseNumber === TO)?.textUthmani ?? '';
    expect(first).not.toBe('');
    // The ayat are drawn as one paragraph of parts: each ayah as stored, its marker in the accent colour.
    // The drawn paragraph is the glyph map of the stored ayat (ADR 0142); its label keeps the stored text.
    const paragraph = textOf(view.getByTestId('ayah-share-capture-text', HIDDEN).props.children);
    expect(paragraph).toBe(quranGlyphs(`${first} ﴿١٣﴾ ${second} ﴿١٤﴾`));
  });

  it('renders nothing when the ayah is not in the database', async () => {
    const view = await renderUi(screen('999:1'), { locale: 'en' });

    expect(view.queryByTestId('ayah-share-capture', HIDDEN)).toBeNull();
    expect(view.queryByTestId('ayah-share-share')).toBeNull();
  });
});

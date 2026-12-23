import { act, fireEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { quranGlyphs } from '@/shared/ui/quran-glyphs';

import { openReaderTestContent } from '../../../../jest/reader-test-db';
import { locales, renderUi } from '../../../../jest/render-ui';
import { resetWindowSize, setWindowSize } from '../../../../jest/window-size';
import { warshFixtureSource } from '../../../../jest/riwayah-warsh-source';
import { getVerseByKey } from '../data/verses';
import { FocusReader } from './FocusReader';

let mockTestExecutor: SqlExecutor;

jest.mock('@/core/db/content/open', () => ({
  openContentDb: () => ({ db: {}, executor: mockTestExecutor }),
}));

beforeAll(async () => {
  mockTestExecutor = (await openReaderTestContent()).executor;
});

afterEach(() => {
  resetWindowSize();
});

const hidden = { includeHiddenElements: true } as const;
const source = warshFixtureSource();

describe('FocusReader in Warsh numbering (ADR 0100)', () => {
  it.each([...locales])('draws Hafs 2:255 as one stage of riwayah 253 and 254 in %s', async (locale) => {
    const view = await renderUi(<FocusReader onVerseChange={jest.fn()} riwayah={source} verseKey="2:255" />, { locale });

    expect(view.getByTestId('focus-stage-current', hidden).props.children).toBe('FIXTURE 253M253 FIXTURE 254M254');
    expect(view.getByText('٢٥٣–٢٥٤', hidden)).toBeOnTheScreen();
  });

  it('counts the riwayah surah (285 in Baqarah, 6 in Fatiha), not the 6,214 of the whole Quran', async () => {
    const view = await renderUi(<FocusReader onVerseChange={jest.fn()} riwayah={source} verseKey="1:2" />);

    expect(view.getByTestId('focus-progress-page-6', hidden)).toBeOnTheScreen();
    expect(view.queryByTestId('focus-progress-page-7', hidden)).toBeNull();
  });

  it('selecting riwayah ayah N opens the group that holds it: 252 opens 2:252, 255 opens 2:256', async () => {
    const onVerseChange = jest.fn();
    const view = await renderUi(<FocusReader onVerseChange={onVerseChange} riwayah={source} verseKey="2:255" />);

    await act(async () => {
      fireEvent.press(view.getByTestId('focus-progress-page-252', hidden));
    });
    expect(onVerseChange).toHaveBeenLastCalledWith('2:252');

    await act(async () => {
      fireEvent.press(view.getByTestId('focus-progress-page-255', hidden));
    });
    expect(onVerseChange).toHaveBeenLastCalledWith('2:256');
    view.unmount();
  });

  it('draws one ayah without its stored mark, since the medallion shows the number', async () => {
    const view = await renderUi(<FocusReader onVerseChange={jest.fn()} riwayah={source} verseKey="2:256" />);

    expect(view.getByTestId('focus-stage-current', hidden).props.children).toBe('FIXTURE 255');
    expect(view.getByText('٢٥٥', hidden)).toBeOnTheScreen();
  });

  it('draws the Hafs basmala in the Hafs font and the riwayah ayah beside it in the riwayah font', async () => {
    const view = await renderUi(<FocusReader onVerseChange={jest.fn()} riwayah={source} verseKey="1:1" />);

    const family = (id: string) => StyleSheet.flatten(view.getByTestId(id, hidden).props.style).fontFamily;
    expect(family('focus-stage-next')).toBe(source.face);
    expect(family('focus-stage-current')).not.toBe(source.face);
    expect(view.getByTestId('focus-stage-current', hidden).props.accessibilityLabel).not.toMatch(/[٠-٩0-9]/);
  });

  it('both dots of a split stage select that stage, so no other stage opens', async () => {
    const onVerseChange = jest.fn();
    const view = await renderUi(<FocusReader onVerseChange={onVerseChange} riwayah={source} verseKey="2:255" />);

    await act(async () => {
      fireEvent.press(view.getByTestId('focus-progress-page-254', hidden));
    });
    expect(onVerseChange).not.toHaveBeenCalled();
  });

  it('the neighbour that is a split shows each stored mark once, with no second number', async () => {
    const view = await renderUi(<FocusReader onVerseChange={jest.fn()} riwayah={source} verseKey="2:254" />);

    expect(view.getByTestId('focus-stage-next', hidden)).toHaveTextContent('FIXTURE 253M253 FIXTURE 254M254', { exact: false });
    expect(view.getByTestId('focus-stage-next', hidden)).not.toHaveTextContent('﴿', { exact: false });
  });

  it('draws the basmala of Fatiha 1:1 with no number, no count and no dots; next is riwayah ayah 1', async () => {
    const onVerseChange = jest.fn();
    const view = await renderUi(<FocusReader onVerseChange={onVerseChange} riwayah={source} verseKey="1:1" />);
    const basmala = getVerseByKey(mockTestExecutor, '1:1');

    expect(view.getByTestId('focus-stage-current', hidden).props.children).toBe(quranGlyphs(basmala!.textUthmani));
    expect(view.queryByTestId('focus-progress', hidden)).toBeNull();
    expect(view.queryByTestId('focus-stage-marker', hidden)).toBeNull();
    expect(view.getByTestId('focus-stage-next', hidden)).toHaveTextContent('FIXTURE 1M1', { exact: false });

    await act(async () => {
      fireEvent.press(view.getByTestId('focus-transport-next'));
    });
    expect(onVerseChange).toHaveBeenLastCalledWith('1:2');
  });

  it('the basmala stage is not drawn with a riwayah it cannot read (null groups): it falls back to Hafs 1:1', async () => {
    const unreadable = { ...source, groups: () => null };
    const view = await renderUi(<FocusReader onVerseChange={jest.fn()} riwayah={unreadable} verseKey="1:1" />);
    expect(view.getByTestId('focus-stage-current', hidden).props.children).toBe(quranGlyphs(getVerseByKey(mockTestExecutor, '1:1')!.textUthmani));
  });

  const SIZES = [
    ['portrait phone', 390, 844],
    ['landscape phone', 844, 390],
    ['iPad portrait', 834, 1194],
    ['iPad landscape', 1194, 834],
  ] as const;
  it.each(
    SIZES.flatMap(([label, width, height]) =>
      locales.flatMap((locale) => [1, 1.6].map((scale) => [label, width, height, locale, scale] as const)),
    ),
  )('always shows the riwayah text in %s, %s, text scale %s (%s)', async (_label, width, height, locale, scale) => {
    setWindowSize(width, height);
    const view = await renderUi(<FocusReader fontScale={scale} onVerseChange={jest.fn()} riwayah={source} verseKey="2:255" />, { locale });
    expect(view.getByTestId('focus-stage-current', hidden).props.children).toBe('FIXTURE 253M253 FIXTURE 254M254');
    expect(view.getByTestId('focus-stage-viewport', hidden)).toBeOnTheScreen();
  });
});

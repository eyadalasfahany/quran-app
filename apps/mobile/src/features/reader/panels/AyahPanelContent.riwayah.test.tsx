import { buildRiwayahGroups, type RiwayahVerse as PackVerse } from '@/core/riwayah-text';
import { storage, storageKeys } from '@/core/storage/mmkv';

import { openReaderTestContent } from '../../../../jest/reader-test-db';
import { fireEvent } from '@testing-library/react-native';
import { listBookmarks } from '@/features/library/data';
import { getVerseByKey } from '../data/verses';
import { renderUi } from '../../../../jest/render-ui';
import { openUserTestStore } from '../../../../jest/user-test-db';
import type { RiwayahRowSource } from '../reading-window';
import { resetReaderSettingsStore } from '../settings';
import { AyahPanelContent } from './AyahPanelContent';

jest.mock('expo-crypto', () => ({ randomUUID: () => globalThis.crypto.randomUUID() }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(() => Promise.resolve(true)) }));
jest.mock('@/core/sync', () => ({
  installResource: jest.fn(),
  useCatalogVersion: (selector: (state: { version: number; syncSettled: boolean }) => unknown) =>
    selector({ syncSettled: true, version: 0 }),
  runDeviceContentSync: jest.fn(() => Promise.resolve()),
}));

// The shown riwayah's text source. Each test sets it; no pack is read.
const mockShown: { source: RiwayahRowSource | undefined } = { source: undefined };
jest.mock('../riwayah-reading', () => ({
  useShownRiwayahText: () => ({ missingKey: null, source: mockShown.source }),
}));

// FIXTURE placeholders, not Quran text. Surah 1 in Warsh (the test database holds Hafs 1 to 7): riwayah ayah 1 merges Hafs
// 2-3; riwayah ayah 2 is Hafs 4; riwayah ayahs 3 and 4 split Hafs 5; riwayah ayah 5 is Hafs 6 (not 5). Hafs 1 has none.
function pack(ayah: number, hafsFirst: number, hafsLast: number): PackVerse {
  return {
    surah: 1,
    ayah,
    text: `نص تجريبي ${ayah}`,
    mark: ` ﴿نص ${ayah}﴾`,
    page: 1,
    juz: 1,
    hafsFirst,
    hafsLast,
    hafsWords: [],
  };
}

const WARSH_SURAH_1: PackVerse[] = [pack(1, 2, 3), pack(2, 4, 4), pack(3, 5, 5), pack(4, 5, 5), pack(5, 6, 6)];

function warshSource(): RiwayahRowSource {
  return {
    face: 'FIXTURE_FACE',
    groups: (surah) => buildRiwayahGroups(WARSH_SURAH_1.filter((verse) => verse.surah === surah)),
    surahAyahCount: () => null,
  };
}

// The test database with one installed tafsir (resource 16) that has a passage for Hafs 2 (FIXTURE text, not a tafsir).
async function tafsirExecutor() {
  const { executor } = await openReaderTestContent();
  executor.run(
    `INSERT INTO installed_resources (resource_id, "group", version, sha256, last_checked_at, change_cursor)
     VALUES (16, 'tafsirs', 1, 'sha', 0, NULL)`,
  );
  executor.run(
    `INSERT INTO tafsir_entries (resource_id, group_tafsir_id, first_verse_id, last_verse_id, html) VALUES (16, 1, 2, 2, ?)`,
    ['<p>FIXTURE tafsir 1 - not a tafsir</p>'],
  );
  return executor;
}

describe('AyahPanelContent in a riwayah (ADR 0100)', () => {
  beforeEach(() => {
    storage.remove(storageKeys.readerSettings);
    resetReaderSettingsStore();
    mockShown.source = undefined;
  });

  it('a riwayah page tap resolves its own number to the group Hafs ayah (Warsh 1:1 is Hafs 1:2)', async () => {
    mockShown.source = warshSource();
    const { store } = openUserTestStore();
    const executor = (await openReaderTestContent()).executor;
    const view = await renderUi(
      <AyahPanelContent executor={executor} numbering="riwayah" onVerseChange={jest.fn()} riwayah="warsh" store={store} tab="actions" verseKey="1:1" />,
      { locale: 'en' },
    );
    expect(view.getByTestId('ayah-panel-content-header')).toHaveTextContent('Ayah 1', { exact: false });
    await fireEvent.press(view.getByRole('button', { name: 'Bookmark' }));
    expect(listBookmarks(store).map((bookmark) => bookmark.verseId)).toEqual([getVerseByKey(executor, '1:2')?.id]);
  });

  it('a riwayah page tap on Warsh 1:5 bookmarks Hafs 1:6, not Hafs 1:5', async () => {
    mockShown.source = warshSource();
    const { store } = openUserTestStore();
    const executor = (await openReaderTestContent()).executor;
    const view = await renderUi(
      <AyahPanelContent executor={executor} numbering="riwayah" onVerseChange={jest.fn()} riwayah="warsh" store={store} tab="actions" verseKey="1:5" />,
      { locale: 'en' },
    );
    await fireEvent.press(view.getByRole('button', { name: 'Bookmark' }));
    expect(listBookmarks(store).map((bookmark) => bookmark.verseId)).toEqual([getVerseByKey(executor, '1:6')?.id]);
  });

  it('a split: Warsh 1:3 and 1:4 are one Hafs ayah (Hafs 1:5), and the header names both riwayah numbers', async () => {
    mockShown.source = warshSource();
    const { store } = openUserTestStore();
    const executor = (await openReaderTestContent()).executor;
    const view = await renderUi(
      <AyahPanelContent executor={executor} numbering="riwayah" onVerseChange={jest.fn()} riwayah="warsh" store={store} tab="actions" verseKey="1:4" />,
      { locale: 'en' },
    );
    expect(view.getByTestId('ayah-panel-content-header')).toHaveTextContent('Ayah 3–4', { exact: false });
    await fireEvent.press(view.getByRole('button', { name: 'Bookmark' }));
    expect(listBookmarks(store).map((bookmark) => bookmark.verseId)).toEqual([getVerseByKey(executor, '1:5')?.id]);
  });

  it('a Hafs key in Reading draws the Warsh text of its group, with the riwayah numbers', async () => {
    mockShown.source = warshSource();
    const executor = await tafsirExecutor();
    const view = await renderUi(
      <AyahPanelContent executor={executor} numbering="hafs" onVerseChange={jest.fn()} riwayah="warsh" tab="tafsir" verseKey="1:2" />,
    );
    expect(view.getByTestId('ayah-panel-content-tafsir-ayah-text')).toHaveTextContent('نص تجريبي 1 ﴿نص 1﴾', { exact: false });
    expect(view.getByTestId('riwayah-tafsir-line')).toHaveTextContent('بعدّ حفص', { exact: false });
  });

  it('a Hafs key with a riwayah numbering-less panel keeps Hafs when the Warsh text is not ready', async () => {
    mockShown.source = undefined;
    const executor = (await openReaderTestContent()).executor;
    const view = await renderUi(
      <AyahPanelContent executor={executor} numbering="hafs" onVerseChange={jest.fn()} riwayah="warsh" store={openUserTestStore().store} tab="actions" verseKey="1:2" />,
    );
    expect(view.getByRole('header', { name: 'الفاتحة · الآية ٢' })).toBeOnTheScreen();
    expect(view.queryByTestId('ayah-panel-content-riwayah-note')).toBeNull();
  });

  it('a riwayah page tap with no text to read shows the unavailable note, never Hafs', async () => {
    mockShown.source = undefined;
    const executor = (await openReaderTestContent()).executor;
    const view = await renderUi(
      <AyahPanelContent executor={executor} numbering="riwayah" onVerseChange={jest.fn()} riwayah="warsh" store={openUserTestStore().store} tab="actions" verseKey="1:2" />,
    );
    expect(view.getByTestId('ayah-panel-content-riwayah-note')).toBeOnTheScreen();
    expect(view.queryByTestId('ayah-panel-content-actions')).toBeNull();
  });

  it('the riwayah stepper moves by riwayah group, in riwayah numbers, across a merge and a split', async () => {
    mockShown.source = warshSource();
    const executor = await tafsirExecutor();
    const onVerseChange = jest.fn();
    const merge = await renderUi(
      <AyahPanelContent executor={executor} numbering="riwayah" onVerseChange={onVerseChange} riwayah="warsh" tab="tafsir" verseKey="1:1" />,
    );
    await fireEvent.press(merge.getByTestId('ayah-panel-content-tafsir-steps-next'));
    expect(onVerseChange).toHaveBeenLastCalledWith('1:2');

    const split = await renderUi(
      <AyahPanelContent executor={executor} numbering="riwayah" onVerseChange={onVerseChange} riwayah="warsh" tab="tafsir" verseKey="1:3" />,
    );
    await fireEvent.press(split.getByTestId('ayah-panel-content-tafsir-steps-next'));
    expect(onVerseChange).toHaveBeenLastCalledWith('1:5');
    await fireEvent.press(split.getByTestId('ayah-panel-content-tafsir-steps-previous'));
    expect(onVerseChange).toHaveBeenLastCalledWith('1:2');
  });

  it('the Hafs stepper keeps Hafs keys across the same merge and split', async () => {
    mockShown.source = warshSource();
    const executor = await tafsirExecutor();
    const onVerseChange = jest.fn();
    const split = await renderUi(
      <AyahPanelContent executor={executor} numbering="hafs" onVerseChange={onVerseChange} riwayah="warsh" tab="tafsir" verseKey="1:5" />,
    );
    await fireEvent.press(split.getByTestId('ayah-panel-content-tafsir-steps-next'));
    expect(onVerseChange).toHaveBeenLastCalledWith('1:6');
    await fireEvent.press(split.getByTestId('ayah-panel-content-tafsir-steps-previous'));
    expect(onVerseChange).toHaveBeenLastCalledWith('1:4');
  });

  it('shows the riwayah text in the tafsir tab, and the Hafs numbers of the group above it', async () => {
    mockShown.source = warshSource();
    const executor = await tafsirExecutor();
    const view = await renderUi(
      <AyahPanelContent executor={executor} numbering="riwayah" onVerseChange={jest.fn()} riwayah="warsh" tab="tafsir" verseKey="1:1" />,
    );
    expect(view.getByTestId('ayah-panel-content-tafsir-ayah-text')).toHaveTextContent('نص تجريبي 1 ﴿نص 1﴾', { exact: false });
    expect(view.getByTestId('riwayah-tafsir-line')).toHaveTextContent('بعدّ حفص', { exact: false });
  });

  it('shows the Hafs ayah with no riwayah line when Hafs is shown', async () => {
    mockShown.source = warshSource();
    const executor = await tafsirExecutor();
    const view = await renderUi(<AyahPanelContent executor={executor} onVerseChange={jest.fn()} riwayah="hafs" tab="tafsir" verseKey="1:2" />);
    expect(view.queryByTestId('riwayah-tafsir-line')).toBeNull();
    expect(view.getByTestId('ayah-panel-content-tafsir-ayah-text')).toBeOnTheScreen();
    expect(view.queryByText('نص تجريبي 1 ﴿نص 1﴾', { exact: false })).toBeNull();
  });

  it('the meanings tab shows the riwayah text and lists no meaning without a word of the group', async () => {
    mockShown.source = warshSource();
    const executor = await tafsirExecutor();
    const view = await renderUi(
      <AyahPanelContent executor={executor} numbering="riwayah" onVerseChange={jest.fn()} riwayah="warsh" tab="meanings" verseKey="1:1" />,
    );
    expect(view.getByTestId('ayah-panel-content-meanings-ayah-text')).toHaveTextContent('نص تجريبي 1 ﴿نص 1﴾', { exact: false });
    expect(view.queryByTestId('ayah-panel-content-meanings-entries')).toBeNull();
  });

  it('gives the riwayah number in the header of a merged ayah (Warsh 1:1 covers Hafs 2-3)', async () => {
    mockShown.source = warshSource();
    const executor = (await openReaderTestContent()).executor;
    const view = await renderUi(
      <AyahPanelContent executor={executor} numbering="riwayah" onVerseChange={jest.fn()} riwayah="warsh" store={openUserTestStore().store} tab="actions" verseKey="1:1" />,
    );
    expect(view.getByRole('header', { name: 'الفاتحة · الآية ١' })).toBeOnTheScreen();
  });

  it('draws Hafs with the Hafs reference when the riwayah groups cannot be read (Hafs numbering)', async () => {
    mockShown.source = {
      face: 'FIXTURE_FACE',
      groups: () => {
        throw new Error('FIXTURE read error');
      },
      surahAyahCount: () => null,
    };
    const executor = (await openReaderTestContent()).executor;
    const view = await renderUi(
      <AyahPanelContent executor={executor} numbering="hafs" onVerseChange={jest.fn()} riwayah="warsh" store={openUserTestStore().store} tab="actions" verseKey="1:2" />,
    );
    expect(view.getByRole('header', { name: 'الفاتحة · الآية ٢' })).toBeOnTheScreen();
  });
});

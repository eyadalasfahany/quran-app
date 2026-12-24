import { quranGlyphs } from '@/shared/ui/quran-glyphs';
import { act, fireEvent, waitFor } from '@testing-library/react-native';

import type { SqlExecutor } from '@/core/db/sql-executor';
import { installResource, runDeviceContentSync } from '@/core/sync';
import { storage, storageKeys } from '@/core/storage/mmkv';
import { listBookmarks } from '@/features/library/data';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { openReaderTestContent } from '../../../../jest/reader-test-db';
import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { openUserTestStore } from '../../../../jest/user-test-db';
import { getVerseByKey } from '../data/verses';
import { resetReaderSettingsStore, useReaderSettings } from '../settings';
import { AyahPanelContent } from './AyahPanelContent';
import { resetTafsirDownloads, useTafsirDownloads } from './tafsir-downloads';

// A row's action is labelled with the action and then the row's title («تنزيل البقرة»).
const rowAction = (label: string) => new RegExp(`^${label} `);

jest.mock('expo-crypto', () => ({ randomUUID: () => globalThis.crypto.randomUUID() }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(() => Promise.resolve(true)) }));
jest.mock('@/core/sync', () => ({ installResource: jest.fn(), useCatalogVersion: (selector: (state: { version: number; syncSettled: boolean }) => unknown) =>
    selector({ syncSettled: true, version: 0 }), runDeviceContentSync: jest.fn(() => Promise.resolve()) }));

const HTML = '<p>الثناء على الله بصفاته كلها.</p>';

async function contentWithTafsir(): Promise<SqlExecutor> {
  const { executor } = await openReaderTestContent();
  executor.run(
    `INSERT INTO installed_resources (resource_id, "group", version, sha256, last_checked_at, change_cursor)
     VALUES (16, 'tafsirs', 1, 'sha', 0, NULL)`,
  );
  executor.run(
    `INSERT INTO tafsir_entries (resource_id, group_tafsir_id, first_verse_id, last_verse_id, html) VALUES (16, 1, 2, 2, ?)`,
    [HTML],
  );
  return executor;
}

const OTHER_HTML = '<p>تفسير ابن كثير للآية.</p>';

function installTafsir(db: SqlExecutor, resourceId: number): void {
  db.run(
    `INSERT INTO installed_resources (resource_id, "group", version, sha256, last_checked_at, change_cursor)
     VALUES (?, 'tafsirs', 1, 'sha', 0, NULL)`,
    [resourceId],
  );
  db.run(
    `INSERT INTO tafsir_entries (resource_id, group_tafsir_id, first_verse_id, last_verse_id, html) VALUES (?, 1, 2, 2, ?)`,
    [resourceId, resourceId === 16 ? HTML : OTHER_HTML],
  );
}

// Al-Muyassar (16) and Ibn Kathir (14) in the catalogue; the listed ids are installed.
async function catalogueDb(installed: number[]): Promise<SqlExecutor> {
  const { executor } = await openReaderTestContent();
  executor.run(
    `INSERT INTO catalog_resources (resource_id, "group", name, name_ar, author_name, author_ar, language_code, direction, version, pack_size_bytes)
     VALUES (16, 'tafsirs', 'Al-Muyassar', 'التفسير الميسر', NULL, NULL, 'ar', 'rtl', 1, 1200000),
            (14, 'tafsirs', 'Ibn Kathir', 'ابن كثير', 'Hafiz Ibn Kathir', 'ابن كثير', 'ar', 'rtl', 1, 4800000)`,
  );
  for (const id of installed) {
    installTafsir(executor, id);
  }
  return executor;
}

function renderTafsir(executor: SqlExecutor, locale: 'ar' | 'en') {
  return renderUi(<AyahPanelContent executor={executor} onVerseChange={jest.fn()} tab="tafsir" verseKey="1:2" />, { locale });
}

describe('AyahPanelContent', () => {
  let withTafsir: SqlExecutor;

  beforeAll(async () => {
    withTafsir = await contentWithTafsir();
  });

  beforeEach(() => {
    storage.remove(storageKeys.readerSettings);
    resetReaderSettingsStore();
    jest.mocked(installResource).mockReset();
    jest.mocked(runDeviceContentSync).mockClear();
    resetTafsirDownloads();
  });

  it('shows only the reference and a note for an ayah tapped on a Warsh page: no Hafs text, actions or tafsir', async () => {
    // Warsh 1:2 is not Hafs 1:2 (Warsh counts no basmala in al-Fatiha): nothing from the Hafs ayah may show.
    const view = await renderUi(
      <AyahPanelContent executor={withTafsir} onVerseChange={jest.fn()} riwayah="warsh" store={openUserTestStore().store} tab="actions" verseKey="1:2" />,
    );

    expect(view.getByRole('header', { name: 'الفاتحة · الآية ٢' })).toBeOnTheScreen();
    expect(view.getByText('ورش عن نافع')).toBeOnTheScreen();
    expect(view.getByTestId('ayah-panel-content-riwayah-note')).toBeOnTheScreen();
    expect(view.queryByTestId('ayah-panel-content-actions')).toBeNull();
    expect(view.queryByTestId('ayah-panel-content-header-subtitle')).toBeNull();
  });

  it.each(locales)('shows the header with the surah name for the locale in %s', async (locale) => {
    const view = await renderUi(
      <AyahPanelContent executor={withTafsir} onVerseChange={jest.fn()} store={openUserTestStore().store} tab="actions" verseKey="1:2" />,
      { locale },
    );

    const title = locale === 'ar' ? 'الفاتحة · الآية ٢' : 'Al-Faatiha · Ayah 2';
    expect(view.getByTestId('ayah-panel-content-header-title')).toHaveTextContent(title);
    expect(view.getByRole('header', { name: title })).toBeOnTheScreen();
    expect(view.getByTestId('ayah-panel-content-header-subtitle')).toHaveTextContent(
      locale === 'ar' ? 'صفحة ١ · الجزء ١' : 'Page 1 · Juz 1',
    );
  });

  it('bookmarks the ayah through the user.db repository', async () => {
    const { store } = openUserTestStore();
    const view = await renderUi(
      <AyahPanelContent executor={withTafsir} onVerseChange={jest.fn()} store={store} tab="actions" verseKey="1:2" />,
      { locale: 'en' },
    );

    await fireEvent.press(view.getByRole('button', { name: 'Bookmark' }));

    expect(listBookmarks(store).map((bookmark) => bookmark.verseId)).toEqual([getVerseByKey(withTafsir, '1:2')?.id]);
  });

  it('opens the tafsir tab from the actions grid', async () => {
    const onTabChange = jest.fn();
    const view = await renderUi(
      <AyahPanelContent
        executor={withTafsir}
        onTabChange={onTabChange}
        onVerseChange={jest.fn()}
        store={openUserTestStore().store}
        tab="actions"
        verseKey="1:2"
      />,
      { locale: 'en' },
    );

    await fireEvent.press(view.getByRole('button', { name: 'Tafsir' }));

    expect(onTabChange).toHaveBeenCalledWith('tafsir');
  });

  it('keeps the Uthmani ayah right to left and right-aligned in the English tafsir card', async () => {
    const view = await renderUi(
      <AyahPanelContent executor={withTafsir} onVerseChange={jest.fn()} tab="tafsir" verseKey="1:2" />,
      { locale: 'en' },
    );

    // The drawn text is the glyph map of the stored ayah; the label keeps the stored text (ADR 0142).
    const stored = getVerseByKey(withTafsir, '1:2')?.textUthmani ?? '';
    expect(view.getByTestId('ayah-panel-content-tafsir-ayah-text').props.children).toBe(quranGlyphs(stored));
    expect(view.getByTestId('ayah-panel-content-tafsir-ayah-block').props.accessibilityLabel).toContain(stored);
    expect(flatStyle(view.getByTestId('ayah-panel-content-tafsir-ayah-block').props.style)).toMatchObject({
      textAlign: 'right',
      writingDirection: 'rtl',
    });
    expect(view.getByText('الثناء على الله بصفاته كلها.')).toBeOnTheScreen();
  });

  it('moves the tafsir to the previous and next ayah', async () => {
    const onVerseChange = jest.fn();
    const view = await renderUi(
      <AyahPanelContent executor={withTafsir} onVerseChange={onVerseChange} tab="tafsir" verseKey="1:2" />,
      { locale: 'en' },
    );

    await fireEvent.press(view.getByRole('button', { name: 'Previous ayah' }));
    await fireEvent.press(view.getByRole('button', { name: 'Next ayah' }));

    expect(onVerseChange.mock.calls).toEqual([['1:1'], ['1:3']]);
  });

  describe('word meanings tab (ADR 0123)', () => {
    // Invented placeholder entries only: the ayah 1:2 (verse id 2) has one entry; 1:3 has none.
    async function contentWithWordMeanings(installed: boolean): Promise<SqlExecutor> {
      const { executor } = await openReaderTestContent();
      if (installed) {
        executor.run(
          `INSERT INTO installed_resources (resource_id, "group", version, sha256, last_checked_at, change_cursor)
           VALUES (77, 'word_meanings', 1, 'sha', 0, NULL)`,
        );
        executor.run(
          `INSERT INTO word_meanings (resource_id, id, verse_id, ordinal, first_verse_id, first_position, last_verse_id, last_position, word, meaning)
           VALUES (77, 1, 2, 1, 2, 1, 2, 1, 'WORD A', 'معنى أ')`,
        );
      }
      return executor;
    }

    it.each(locales)('lists the ayah entries with their word and meaning, in %s', async (locale) => {
      const executor = await contentWithWordMeanings(true);
      const view = await renderUi(
        <AyahPanelContent executor={executor} onVerseChange={jest.fn()} tab="meanings" verseKey="1:2" />,
        { locale },
      );

      // The word is read from the app's own words at the entry's range (ADR 0123 amendment), not the book's quote.
      const label: string = view.getByTestId('ayah-panel-content-meanings-entry-1').props.accessibilityLabel;
      expect(label.endsWith('، معنى أ')).toBe(true);
      expect(label).not.toContain('WORD A');
      expect(view.queryByTestId('ayah-panel-content-meanings-none')).toBeNull();
    });

    it('says so for an ayah without entries', async () => {
      const executor = await contentWithWordMeanings(true);
      const view = await renderUi(
        <AyahPanelContent executor={executor} onVerseChange={jest.fn()} tab="meanings" verseKey="1:3" />,
        { locale: 'en' },
      );

      expect(view.getByTestId('ayah-panel-content-meanings-none')).toHaveTextContent('No unusual words are explained in this ayah');
    });

    it('shows the loading placeholder, not the empty message, until the pack is installed', async () => {
      jest.mocked(runDeviceContentSync).mockReturnValueOnce(new Promise(() => {}));
      const executor = await contentWithWordMeanings(false);
      const view = await renderUi(
        <AyahPanelContent executor={executor} onVerseChange={jest.fn()} tab="meanings" verseKey="1:2" />,
        { locale: 'en' },
      );

      expect(view.getByTestId('ayah-panel-content-meanings-loading')).toBeOnTheScreen();
      expect(view.queryByTestId('ayah-panel-content-meanings-none')).toBeNull();
    });

    it.each(locales)('offers a retry when the pack did not arrive, and shows the entries once it does, in %s', async (locale) => {
      const executor = await contentWithWordMeanings(false);
      const sync = jest.mocked(runDeviceContentSync);
      sync.mockClear();
      sync.mockRejectedValueOnce(new Error('offline'));
      const view = await renderUi(
        <AyahPanelContent executor={executor} onVerseChange={jest.fn()} tab="meanings" verseKey="1:2" />,
        { locale },
      );

      expect(await view.findByTestId('ayah-panel-content-meanings-empty')).toBeOnTheScreen();
      expect(view.queryByTestId('ayah-panel-content-meanings-loading')).toBeNull();
      expect(sync).toHaveBeenCalledTimes(1);

      sync.mockImplementationOnce(async () => {
        executor.run(
          `INSERT INTO installed_resources (resource_id, "group", version, sha256, last_checked_at, change_cursor)
           VALUES (77, 'word_meanings', 1, 'sha', 0, NULL)`,
        );
        return undefined as never;
      });
      await fireEvent.press(view.getByRole('button', { name: locale === 'ar' ? 'إعادة المحاولة' : 'Try again' }));
      expect(await view.findByTestId('ayah-panel-content-meanings-none')).toBeOnTheScreen();
      expect(sync).toHaveBeenCalledTimes(2);
    });

    it('titles the phone sheet on this tab with the tab name, and keeps the stepper', async () => {
      const executor = await contentWithWordMeanings(true);
      const view = await renderUi(
        <AyahPanelContent executor={executor} onVerseChange={jest.fn()} tab="meanings" verseKey="1:2" />,
        { locale: 'en' },
      );

      expect(view.getByTestId('ayah-panel-content-header-title')).toHaveTextContent('Word meanings');
      expect(view.getByRole('button', { name: 'Next ayah' })).toBeOnTheScreen();
    });
  });

  describe('tafsir downloads', () => {
    it.each(locales)('lists the catalogue with no chips, card or stepper when nothing is installed, in %s', async (locale) => {
      const view = await renderTafsir(await catalogueDb([]), locale);

      expect(view.getByTestId('ayah-panel-content-tafsir-downloads-row-16')).toBeOnTheScreen();
      expect(view.getByTestId('ayah-panel-content-tafsir-downloads-row-14')).toBeOnTheScreen();
      expect(view.queryAllByRole('radio')).toHaveLength(0);
      expect(view.queryByTestId('ayah-panel-content-tafsir-ayah')).toBeNull();
      expect(view.queryByTestId('ayah-panel-content-tafsir-steps')).toBeNull();
    });

    it.each(locales)('starts the download from the row button, in %s', async (locale) => {
      jest.mocked(installResource).mockReturnValue(new Promise(() => {}));
      const view = await renderTafsir(await catalogueDb([]), locale);

      await fireEvent.press(view.getByTestId('ayah-panel-content-tafsir-downloads-row-16-action'));

      expect(installResource).toHaveBeenCalledWith(16, expect.objectContaining({ onProgress: expect.any(Function) }));
    });

    it.each([
      ['ar', 'عرض'],
      ['en', 'Open'],
    ] as const)('keeps the list after a download finishes, with the open pill, in %s', async (locale, openLabel) => {
      const db = await catalogueDb([]);
      jest.mocked(installResource).mockImplementation(async (id) => {
        installTafsir(db, id);
        return { status: 'installed' };
      });
      const view = await renderTafsir(db, locale);

      await fireEvent.press(view.getByTestId('ayah-panel-content-tafsir-downloads-row-16-action'));
      await waitFor(() => expect(view.getByRole('button', { name: rowAction(openLabel) })).toBeOnTheScreen());

      expect(view.queryAllByRole('radio')).toHaveLength(0);
      expect(view.queryByTestId('ayah-panel-content-tafsir-steps')).toBeNull();
      expect(view.queryByText('الثناء على الله بصفاته كلها.')).toBeNull();
    });

    it.each([
      ['ar', 'عرض'],
      ['en', 'Open'],
    ] as const)('shows the passage and the chips after «عرض» is tapped, in %s', async (locale, openLabel) => {
      const db = await catalogueDb([]);
      jest.mocked(installResource).mockImplementation(async (id) => {
        installTafsir(db, id);
        return { status: 'installed' };
      });
      const view = await renderTafsir(db, locale);
      await fireEvent.press(view.getByTestId('ayah-panel-content-tafsir-downloads-row-16-action'));
      await waitFor(() => expect(view.getByRole('button', { name: rowAction(openLabel) })).toBeOnTheScreen());

      await fireEvent.press(view.getByRole('button', { name: rowAction(openLabel) }));

      expect(view.getAllByRole('radio')).toHaveLength(2);
      expect(view.getByText('الثناء على الله بصفاته كلها.')).toBeOnTheScreen();
      expect(view.getByTestId('ayah-panel-content-tafsir-steps')).toBeOnTheScreen();
    });

    it.each(locales)('shows the row of an uninstalled chip in place of the passage, keeping the stepper, in %s', async (locale) => {
      const view = await renderTafsir(await catalogueDb([16]), locale);

      await fireEvent.press(view.getByTestId('ayah-panel-content-tafsir-option-14'));

      expect(view.getByTestId('ayah-panel-content-tafsir-download-row-14')).toBeOnTheScreen();
      expect(view.queryByText('الثناء على الله بصفاته كلها.')).toBeNull();
      expect(view.getByTestId('ayah-panel-content-tafsir-steps')).toBeOnTheScreen();
    });

    it('persists the chip choice and swaps the passage when another installed tafsir is selected', async () => {
      const view = await renderTafsir(await catalogueDb([16, 14]), 'ar');

      expect(view.getByText('تفسير ابن كثير للآية.')).toBeOnTheScreen();

      await fireEvent.press(view.getByTestId('ayah-panel-content-tafsir-option-16'));

      expect(view.getByText('الثناء على الله بصفاته كلها.')).toBeOnTheScreen();
      expect(view.queryByText('تفسير ابن كثير للآية.')).toBeNull();
      expect(useReaderSettings.getState().tafsirId).toBe(16);
    });

    it('shows the passage when an installed tafsir chip is tapped after it finished downloading in this session', async () => {
      const db = await catalogueDb([16]);
      jest.mocked(installResource).mockImplementation(async (id) => {
        installTafsir(db, id);
        return { status: 'installed' };
      });
      const view = await renderTafsir(db, 'ar');

      await fireEvent.press(view.getByTestId('ayah-panel-content-tafsir-option-14'));
      await fireEvent.press(view.getByTestId('ayah-panel-content-tafsir-download-row-14-action'));
      await waitFor(() => expect(view.getByRole('button', { name: rowAction('عرض') })).toBeOnTheScreen());

      await fireEvent.press(view.getByTestId('ayah-panel-content-tafsir-option-14'));

      expect(view.getByText('تفسير ابن كثير للآية.')).toBeOnTheScreen();
      expect(view.queryByTestId('ayah-panel-content-tafsir-download-row-14')).toBeNull();
      expect(useReaderSettings.getState().tafsirId).toBe(14);
    });

    it.each([
      ['ar', 'network', 'يتطلب اتصالًا بالإنترنت'],
      ['en', 'network', 'Needs an internet connection'],
      ['ar', 'checksum', 'تعذّر التنزيل'],
      ['en', 'checksum', 'Download failed'],
    ] as const)('shows the %s failure in the subtitle, in %s', async (locale, reason, failedLabel) => {
      jest.mocked(installResource).mockResolvedValue({ status: 'failed', reason });
      const view = await renderTafsir(await catalogueDb([]), locale);

      await fireEvent.press(view.getByTestId('ayah-panel-content-tafsir-downloads-row-16-action'));

      await waitFor(() => expect(view.getByText(new RegExp(`^${failedLabel}`))).toBeOnTheScreen());
    });

    it.each([
      ['ar', 'إعادة المحاولة'],
      ['en', 'Try again'],
    ] as const)('runs the device sync from the empty state retry, in %s', async (locale, retryLabel) => {
      const view = await renderTafsir((await openReaderTestContent()).executor, locale);

      await act(async () => {
        await fireEvent.press(view.getByRole('button', { name: retryLabel }));
      });

      expect(runDeviceContentSync).toHaveBeenCalledTimes(1);
    });
  });

  it('shows the passage loading region in place of the text while the tafsir in use downloads again', async () => {
    useTafsirDownloads.setState({ byId: { 16: { progress: 0.4, status: 'downloading' } } });
    const view = await renderTafsir(await catalogueDb([16]), 'ar');

    const loading = view.getByTestId('ayah-panel-content-tafsir-loading');
    expect(loading.props.accessibilityLabel).toBe('جارٍ التحميل');
    expect(loading.props.accessibilityState).toEqual({ busy: true });
    expect(view.queryByText('الثناء على الله بصفاته كلها.', { exact: false })).toBeNull();
  });

  it('falls back to the verse key without a content database', async () => {
    const view = await renderUi(<AyahPanelContent executor={null} onVerseChange={jest.fn()} tab="actions" verseKey="2:255" />);

    expect(view.getByRole('header', { name: '2:255' })).toBeOnTheScreen();
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/reader/panels/AyahPanelContent.tsx')).toEqual([]);
  });
});

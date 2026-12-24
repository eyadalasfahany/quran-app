import { useEffect, useMemo, useState, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { openContentDb } from '@/core/db/content/open';
import type { SqlExecutor } from '@/core/db/sql-executor';
import { openUserDb } from '@/core/db/user/open';
import { formatNumber, type Locale } from '@/core/i18n';
import { runDeviceContentSync } from '@/core/sync';
import { useTheme } from '@/core/theme';
import { markDiscovered } from '@/features/discover/store';
import type { UserStore } from '@/features/library/data';
import { type DownloadRowState, UiText } from '@/shared/ui';

import type { PanelTab } from '../selection';
import { useReaderSettings } from '../settings';
import { AyahActionsPanel } from './AyahActionsPanel';
import { LiveAyahActionsPanel } from './LiveAyahActionsPanel';
import { PanelHeader } from './PanelHeader';
import {
  type CatalogTafsirOption,
  loadAyahPanelData,
  loadCatalogTafsirOptions,
  loadTafsirPassage,
  readAyahUserState,
} from './panel-data';
import { tafsirAuthorName, tafsirDisplayName, tafsirRowSubtitle } from './panel-text';
import type { TafsirDownloadItem } from './TafsirDownloadList';
import { useTafsirDownloads } from './tafsir-downloads';
import { TafsirPanel } from './TafsirPanel';
import { chapterDisplayName, getChapter } from '@/features/reader/data/chapters';
import type { SvgMushafKey } from '@/core/mushaf-pack';
import { riwayahStepKeys, useRiwayahSurahGroups, useRiwayahVerse, type RiwayahNumbering } from '../riwayah-verse';

import { RiwayahAyahUnavailable } from './RiwayahAyahUnavailable';

import { getWordsByVerseIds, type WordRecord } from '../data/words';
import { activeWordMeaningsResourceId, entryQuranWords, loadWordMeanings, type WordMeaningsForVerse } from './word-meanings-data';
import { loadGroupPanelData, loadGroupTafsirPassage, loadGroupWordMeanings, riwayahCoveredEntries } from './riwayah-panel-data';
import { WordMeaningsPanel } from './WordMeaningsPanel';

function openContentExecutor(): SqlExecutor | null {
  try {
    return openContentDb().executor;
  } catch {
    return null;
  }
}

function userDbAvailable(): boolean {
  try {
    openUserDb();
    return true;
  } catch {
    return false;
  }
}

// The body of the ayah sheet: the header, then the chosen tab.
export function AyahPanelContent({
  verseKey,
  tab,
  onTabChange,
  onVerseChange,
  onClose,
  executor: executorOverride,
  store,
  onKhatmaMarked,
  riwayah = 'hafs',
  numbering: numberingProp = riwayah === 'hafs' ? 'hafs' : 'riwayah',
  testID = 'ayah-panel-content',
}: {
  verseKey: string;
  // The shown riwayah (ADR 0100). Its text, numbers and tafsir follow the group of the ayah.
  riwayah?: SvgMushafKey;
  // The numbering of verseKey: a riwayah page tap is the riwayah's own number; Reading and Focus keys are Hafs.
  // Riwayah numbering with no text to read shows the unavailable note; Hafs numbering draws the Hafs ayah.
  numbering?: RiwayahNumbering;
  tab: PanelTab;
  // Lets the actions grid open the tafsir tab.
  onTabChange?: (tab: PanelTab) => void;
  // Previous and next ayah in the tafsir tab.
  onVerseChange: (verseKey: string) => void;
  // Closes the sheet from the header.
  onClose?: () => void;
  // Tests pass their own content and user databases.
  executor?: SqlExecutor | null;
  store?: UserStore;
  onKhatmaMarked?: ComponentProps<typeof AyahActionsPanel>['onKhatmaMarked'];
  testID?: string;
}) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const locale: Locale = i18n.language === 'en' ? 'en' : 'ar';
  const fontScale = useReaderSettings((state) => state.fontScale);
  const savedTafsirId = useReaderSettings((state) => state.tafsirId);
  const setSavedTafsirId = useReaderSettings((state) => state.setTafsirId);
  // Session override until it is persisted via `setSavedTafsirId` (chip or «عرض»).
  const [pickedTafsirId, setPickedTafsirId] = useState<number | null>(null);
  const [opened, setOpened] = useState<ReadonlySet<number>>(() => new Set());
  const [reloads, setReloads] = useState(0);
  const downloads = useTafsirDownloads((state) => state.byId);
  const installedVersion = useTafsirDownloads((state) => state.installedVersion);
  const startDownload = useTafsirDownloads((state) => state.start);
  const cancelDownload = useTafsirDownloads((state) => state.cancel);

  const executor = useMemo(
    () => (executorOverride === undefined ? openContentExecutor() : executorOverride),
    [executorOverride],
  );
  const live = useMemo(() => store === undefined && userDbAvailable(), [store]);
  // Hafs numbering whenever the shown riwayah is Hafs: a riwayah numbering only means something for a riwayah.
  const numbering: RiwayahNumbering = riwayah === 'hafs' ? 'hafs' : numberingProp;
  const [keySurah = 0, keyAyah = 0] = verseKey.split(':').map(Number);
  // The riwayah's text of this ayah's group (ADR 0100); null for Hafs, and while the text is not ready or cannot be read.
  const riwayahVerse = useRiwayahVerse(keySurah, keyAyah, riwayah, numbering);
  // Every action (marks, play, tafsir, share) acts on the Hafs ayah: the key itself, or the group's first Hafs ayah.
  const hafsKey = riwayahVerse === null || numbering !== 'riwayah' ? verseKey : `${keySurah}:${riwayahVerse.hafsAyah}`;
  const data = useMemo(() => (executor === null ? null : loadAyahPanelData(executor, hafsKey)), [executor, hafsKey]);
  // The riwayah's groups of the surah, for the stepper in riwayah numbering.
  const surahGroups = useRiwayahSurahGroups(keySurah, riwayah);
  // The Hafs ayahs of the group, each with its panel data; the ayah itself when Hafs is drawn.
  const groupData = useMemo(
    () => (executor === null || riwayahVerse === null ? [] : loadGroupPanelData(executor, keySurah, riwayahVerse.hafsNumbers)),
    [executor, keySurah, riwayahVerse],
  );
  // Re-read after an install (installedVersion) and after a retry sync (reloads). Both are only
  // dependencies, not inputs: the query reads the database directly.
  const tafsirs = useMemo(
    () => (executor === null ? [] : loadCatalogTafsirOptions(executor)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [executor, installedVersion, reloads],
  );
  // Tafsirs installed when the panel opened are readable from the start. Later installs wait for «عرض».
  const [initiallyInstalled] = useState(
    () => new Set(tafsirs.filter((tafsir) => tafsir.installed).map((tafsir) => tafsir.resourceId)),
  );
  const readableIds = tafsirs
    .filter((tafsir) => tafsir.installed && (initiallyInstalled.has(tafsir.resourceId) || opened.has(tafsir.resourceId)))
    .map((tafsir) => tafsir.resourceId);
  const mode = tafsirs.length === 0 ? 'offline' : readableIds.length === 0 ? 'list' : 'reading';
  const tafsirIdInUse =
    (pickedTafsirId !== null && tafsirs.some((tafsir) => tafsir.resourceId === pickedTafsirId) ? pickedTafsirId : null) ??
    (savedTafsirId !== null && readableIds.includes(savedTafsirId) ? savedTafsirId : null) ??
    readableIds[0] ??
    tafsirs[0]?.resourceId ??
    null;
  const selectedReadable = tafsirIdInUse !== null && readableIds.includes(tafsirIdInUse);
  // The tafsir in use is downloading (an update or a re-download of an installed one): its passage place pulses.
  const selectedDownloading = tafsirIdInUse !== null && downloads[tafsirIdInUse]?.status === 'downloading';
  const passage = useMemo(() => {
    if (executor === null || data === null || tafsirIdInUse === null || !selectedReadable) {
      return null;
    }
    // A riwayah group reads the tafsir of every Hafs ayah it covers, one after the other (ADR 0100).
    return riwayahVerse === null
      ? loadTafsirPassage(executor, tafsirIdInUse, data.verse)
      : loadGroupTafsirPassage(executor, tafsirIdInUse, groupData.map((row) => row.verse));
  }, [data, executor, groupData, riwayahVerse, selectedReadable, tafsirIdInUse]);

  const selectTafsir = (resourceId: number) => {
    const tafsir = tafsirs.find((row) => row.resourceId === resourceId);
    setPickedTafsirId(resourceId);
    if (tafsir?.installed) {
      setOpened((current) => new Set(current).add(resourceId));
      setSavedTafsirId(resourceId);
      markDiscovered('reader.tafsir');
    }
  };

  const openTafsir = (resourceId: number) => {
    setOpened((current) => new Set(current).add(resourceId));
    selectTafsir(resourceId);
  };
  const retrySync = () => {
    runDeviceContentSync()
      .catch(() => {})
      .finally(() => {
        setReloads((count) => count + 1);
      });
  };

  // The word meanings pack is not here yet: opening the tab asks for it (joining a sync already running), and only when
  // that ends without it does the tab offer the retry.
  const meaningsMissing = tab === 'meanings' && executor !== null && activeWordMeaningsResourceId(executor) === null;
  const [meaningsSyncing, setMeaningsSyncing] = useState(true);
  useEffect(() => {
    if (!meaningsMissing || !meaningsSyncing) {
      return undefined;
    }
    let mounted = true;
    runDeviceContentSync()
      .catch(() => {})
      .finally(() => {
        if (mounted) {
          setMeaningsSyncing(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, [meaningsMissing, meaningsSyncing]);

  if (numbering === 'riwayah' && riwayahVerse === null) {
    const [surah = 0, ayah = 0] = verseKey.split(':').map(Number);
    // Surah numbers are shared by every riwayah; only the ayah number is the riwayah's own.
    const chapter = executor === null ? undefined : getChapter(executor, surah);
    return (
      <RiwayahAyahUnavailable
        onClose={onClose}
        riwayah={riwayah}
        surahName={chapter === undefined ? verseKey : chapterDisplayName(chapter, locale)}
        testID={`${testID}-riwayah`}
        verseNumber={ayah}
      />
    );
  }

  if (executor === null || data === null) {
    return (
      <View testID={testID}>
        <UiText accessibilityRole="header" variant="headline">
          {verseKey}
        </UiText>
      </View>
    );
  }

  const { verse, chapter } = data;
  const ayahNumber = formatNumber(verse.verseNumber, locale);
  // The stepper moves by group, in the numbering it was given (ADR 0100): riwayah numbers step through the riwayah's groups,
  // Hafs keys step from the group's first and last Hafs ayah.
  const riwayahSteps =
    riwayahVerse !== null && numbering === 'riwayah' && surahGroups !== null ? riwayahStepKeys(surahGroups, keySurah, keyAyah) : null;
  const previousKey =
    riwayahSteps !== null ? riwayahSteps.previous : riwayahVerse === null ? data.previousKey : groupData[0]?.previousKey;
  const nextKey = riwayahSteps !== null ? riwayahSteps.next : riwayahVerse === null ? data.nextKey : groupData.at(-1)?.nextKey;
  const surahName = chapter === undefined ? verseKey : chapterDisplayName(chapter, locale);
  const hafsReference = t('reader.ayahPanel.reference', {
    ayah: riwayahVerse?.numberLabel ?? ayahNumber,
    surah: surahName,
  });
  // A riwayah's reference names the riwayah too: «الفاتحة · الآية ٢ · الرواية: ورش».
  const reference =
    riwayahVerse === null
      ? hafsReference
      : `${hafsReference} · ${t('reader.riwayah.shareCaption', { name: t(`reader.mushafs.${riwayahVerse.riwayahKey}.name`) })}`;
  const riwayahLabel =
    riwayahVerse === null ? undefined : `${riwayahVerse.text} ${t('ui.ayahNumber', { number: riwayahVerse.numberLabel })}`;
  const downloadItem = (tafsir: CatalogTafsirOption): TafsirDownloadItem => {
    const entry = downloads[tafsir.resourceId];
    const state: DownloadRowState =
      entry?.status === 'downloading' ? 'downloading' : tafsir.installed ? 'installed' : 'available';
    // A failed download that could not reach the network says so; the download action retries it.
    const needsNetwork = entry?.status === 'failed' && entry.reason === 'network';
    return {
      progress: entry?.progress ?? 0,
      resourceId: tafsir.resourceId,
      state,
      subtitle: needsNetwork
        ? t('network.needsInternet')
        : tafsirRowSubtitle(
            { author: tafsirAuthorName(tafsir, locale), packSizeBytes: tafsir.packSizeBytes, status: entry?.status },
            t,
            locale,
          ),
      title: tafsirDisplayName(tafsir, locale, t('reader.tafsir.fallbackName', { id: tafsir.resourceId })),
    };
  };
  const downloadItems = tafsirs.map(downloadItem);
  const selectedOption = tafsirs.find((tafsir) => tafsir.resourceId === tafsirIdInUse);
  const selectedDownload =
    mode === 'reading' && selectedOption !== undefined && !selectedReadable ? downloadItem(selectedOption) : null;
  // The Hafs ayahs the panel covers: the verse alone, or the riwayah group's ayahs.
  const coveredIds = riwayahVerse === null ? [verse.id] : groupData.map((row) => row.verse.id);
  // The word meanings tab (ADR 0123): the ayah's words for the highlight, and the entries that touch it. A riwayah group
  // lists an entry only when every Hafs word it covers is written as in Hafs (ADR 0100).
  const wordMeanings: WordMeaningsForVerse | null =
    tab !== 'meanings' ? null : riwayahVerse === null ? loadWordMeanings(executor, verse.id) : loadGroupWordMeanings(executor, coveredIds);
  // The ayah's words, and those of a later ayah an entry runs into, so each entry shows its words in the app's own Quran text.
  const meaningWords =
    wordMeanings === null
      ? new Map<number, WordRecord[]>()
      : getWordsByVerseIds(executor, [...new Set([...coveredIds, ...wordMeanings.entries.map((entry) => entry.lastVerseId)])]);
  const ayahWords = riwayahVerse === null ? (meaningWords.get(verse.id) ?? []).filter((word) => word.charType === 'word') : [];
  const listedEntries =
    wordMeanings === null
      ? []
      : riwayahVerse === null
        ? wordMeanings.entries
        : riwayahCoveredEntries(
            wordMeanings.entries,
            riwayahVerse.group,
            new Map(groupData.map((row) => [row.verse.id, row.verse.verseNumber])),
            meaningWords,
          );
  const meaningEntries = listedEntries.map((entry) => ({ ...entry, quran: entryQuranWords(entry, meaningWords) }));
  const actionsProps = {
    onKhatmaMarked,
    onOpenTafsir: onTabChange ? () => onTabChange('tafsir') : undefined,
    page: verse.page,
    reference,
    riwayahKey: riwayahVerse?.riwayahKey,
    riwayahText: riwayahVerse?.text,
    // A group of several Hafs ayahs shares the tafsir of all of them (ADR 0100).
    tafsirKeys: riwayahVerse !== null && groupData.length > 1 ? groupData.map((row) => row.verse.verseKey) : undefined,
    testID: `${testID}-actions`,
    textUthmani: verse.textUthmani,
    verseId: verse.id,
    verseKey: verse.verseKey,
    verseNumber: verse.verseNumber,
  };

  return (
    <View style={{ flex: 1, gap: theme.space[4] }} testID={testID}>
      <PanelHeader
        juz={verse.juz}
        numberLabel={riwayahVerse?.numberLabel}
        onClose={onClose}
        page={verse.page}
        surahName={surahName}
        sheetTitle={tab === 'meanings' ? t('reader.panel.tabs.meanings') : undefined}
        tafsirSheet={tab !== 'actions'}
        testID={`${testID}-header`}
        verseNumber={verse.verseNumber}
      />
      <View style={{ flex: 1 }}>
        {tab === 'actions' ? (
          live ? (
            <LiveAyahActionsPanel key={verse.id} {...actionsProps} />
          ) : (
            <AyahActionsPanel key={verse.id} {...actionsProps} {...readAyahUserState(verse.id, store)} store={store} />
          )
        ) : null}
        {tab === 'tafsir' ? (
          <TafsirPanel
            ayahLabel={riwayahLabel ?? `${verse.textImlaei ?? verse.textUthmani} ${t('ui.ayahNumber', { number: ayahNumber })}`}
            coverage={passage?.coverage ?? null}
            downloadItems={downloadItems}
            fontScale={fontScale}
            html={passage?.html ?? null}
            loading={selectedDownloading}
            mode={mode}
            onCancelDownload={cancelDownload}
            onDownloadTafsir={startDownload}
            onNext={nextKey === undefined ? undefined : () => onVerseChange(nextKey)}
            onOpenTafsir={openTafsir}
            onPrevious={previousKey === undefined ? undefined : () => onVerseChange(previousKey)}
            onRetry={retrySync}
            onSelect={selectTafsir}
            riwayah={
              riwayahVerse === null
                ? undefined
                : {
                    face: riwayahVerse.face,
                    hafsNumbers: riwayahVerse.hafsNumbers,
                    numbers: riwayahVerse.numbers,
                    text: riwayahVerse.text,
                  }
            }
            selectedDownload={selectedDownload}
            selectedId={tafsirIdInUse}
            tafsirs={tafsirs}
            testID={`${testID}-tafsir`}
            textUthmani={verse.textUthmani}
            verseNumber={verse.verseNumber}
          />
        ) : null}
        {tab === 'meanings' && wordMeanings !== null ? (
          <WordMeaningsPanel
            ayahLabel={riwayahLabel ?? `${verse.textImlaei ?? verse.textUthmani} ${t('ui.ayahNumber', { number: ayahNumber })}`}
            entries={meaningEntries}
            fontScale={fontScale}
            installed={wordMeanings.installed}
            onNext={nextKey === undefined ? undefined : () => onVerseChange(nextKey)}
            onPrevious={previousKey === undefined ? undefined : () => onVerseChange(previousKey)}
            riwayah={riwayahVerse === null ? undefined : { face: riwayahVerse.face, text: riwayahVerse.text }}
            onRetry={() => setMeaningsSyncing(true)}
            spans={wordMeanings.spans}
            syncing={meaningsSyncing}
            testID={`${testID}-meanings`}
            textUthmani={verse.textUthmani}
            verseId={verse.id}
            verseNumber={verse.verseNumber}
            words={ayahWords}
          />
        ) : null}
      </View>
    </View>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Platform, Share, View } from 'react-native';
import { router } from 'expo-router';

import { openContentDb } from '@/core/db/content/open';
import { useLocale } from '@/core/i18n';
import type { SvgMushafKey } from '@/core/mushaf-pack';
import { useTheme } from '@/core/theme';
import { useAudioAvailable } from '@/features/audio/hooks/useAudioAvailable';
import { useIsStarting, verseMatch } from '@/features/audio/hooks/useIsStarting';
import { pause } from '@/features/audio/player';
import { playVerse } from '@/features/audio/play-verse';
import { usePlayerStore } from '@/features/audio/playerStore';
import { KhatmaMarkSheet } from '@/features/khatma/components/KhatmaMarkSheet';
import type { KhatmaPlan } from '@/features/khatma/data';
import { markKhatmaPosition, type KhatmaMarkBounds } from '@/features/khatma/mark-position';
import { markTarget, type KhatmaMarkOption } from '@/features/khatma/mark-target';
import { setHighlight, toggleBookmark, type Note, type UserStore } from '@/features/library/data';
import { ActionTile, HighlightRow, type HighlightColor, type IconName, UiText } from '@/shared/ui';

import { idToVerseKey } from '../data/verses';
import { useSheet } from '../components/sheet-context';
import { SheetScrollView } from '../components/SheetScrollView';
import { ShareChoiceSheet } from '../share/components/ShareChoiceSheet';
import { loadSelectedTafsirShare } from '../share/tafsir-share';
import { useReaderSettings } from '../settings';
import { NoteEditor } from './NoteEditor';
import { ayahShareText, riwayahShareText } from './panel-text';

// Play starts the recitation from this ayah. Repeat waits for step 5 and stays visible but disabled.
const GRID_COLUMNS = 4;

// Ayah actions frame (screens/): 14 px between the sheet's blocks.
const SHEET_GAP = 14;

const icons = {
  play: { ios: 'play.fill', android: 'play_arrow' },
  pause: { ios: 'pause.fill', android: 'pause' },
  tafsir: { ios: 'book', android: 'menu_book' },
  bookmark: { ios: 'bookmark', android: 'bookmark' },
  bookmarked: { ios: 'bookmark.fill', android: 'bookmark_added' },
  khatma: { ios: 'book.closed', android: 'menu_book' },
  repeat: { ios: 'repeat', android: 'repeat' },
  note: { ios: 'note.text', android: 'edit_note' },
  copy: { ios: 'doc.on.doc', android: 'content_copy' },
  share: { ios: 'square.and.arrow.up', android: 'share' },
} as const satisfies Record<string, IconName>;

type Tile = {
  key: string;
  icon: IconName;
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
  selected?: boolean;
  /** The tile's action is starting (audio loading). */
  busy?: boolean;
  hint?: string;
};

const ignoreTap = () => undefined;

export function AyahActionsPanel({
  verseId,
  verseKey = null,
  verseNumber,
  page,
  textUthmani,
  reference,
  riwayahText,
  riwayahKey,
  tafsirKeys,
  bookmarked,
  highlight,
  note,
  store,
  khatmaOptions = [],
  openedFromPlanId = null,
  khatmaBoundsOverride,
  onKhatmaMarked,
  onOpenTafsir,
  testID = 'ayah-actions-panel',
}: {
  verseId: number;
  /** The ayah's key, so its «تشغيل من هنا» shows the start while audio loads (ADR 0046). */
  verseKey?: string | null;
  verseNumber: number;
  page: number;
  // Uthmani text exactly as stored; copied and shared byte for byte.
  textUthmani: string;
  // The reference line under copied text, for example «الفاتحة · الآية ٢».
  reference: string;
  /** The shown riwayah's text of this ayah (ADR 0100): copied and shared as stored, instead of textUthmani. */
  riwayahText?: string;
  /** The shown riwayah when it is not Hafs: the share image draws that riwayah's text. */
  riwayahKey?: SvgMushafKey;
  /** The Hafs keys of a riwayah group of several ayahs: «share as tafsir» shares all their tafsirs (ADR 0100). */
  tafsirKeys?: readonly string[];
  bookmarked: boolean;
  highlight: HighlightColor | null;
  note: Note | null;
  store?: UserStore;
  /** The active khatmas that have started and contain this ayah, each with its marker (ADR 0130 item 7). */
  khatmaOptions?: readonly KhatmaMarkOption[];
  /** The khatma the reader was opened from: it marks directly when it is one of the options. */
  openedFromPlanId?: string | null;
  /** Tests pass plan bounds when content.db is unavailable under Jest. */
  khatmaBoundsOverride?: KhatmaMarkBounds;
  onKhatmaMarked?: (result: { logged: boolean; completed: boolean }) => void;
  onOpenTafsir?: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const tafsirChoiceId = useReaderSettings((state) => (state.tafsirChosen ? state.tafsirId : null));
  const [isBookmarked, setIsBookmarked] = useState(bookmarked);
  const [color, setColor] = useState<HighlightColor | null>(highlight);
  const [editingNote, setEditingNote] = useState(false);
  const sheet = useSheet();
  const [copied, setCopied] = useState(false);
  const [choosingShare, setChoosingShare] = useState(false);
  // Writes show at once; a newer stored value from the props (a live query) replaces them.
  const [synced, setSynced] = useState({ bookmarked, highlight, verseId });
  if (synced.bookmarked !== bookmarked || synced.highlight !== highlight || synced.verseId !== verseId) {
    setSynced({ bookmarked, highlight, verseId });
    setIsBookmarked(bookmarked);
    setColor(highlight);
    if (synced.verseId !== verseId) {
      setCopied(false);
      setEditingNote(false);
      setChoosingShare(false);
    }
  }

  const shareText = riwayahText === undefined ? ayahShareText(textUthmani, verseNumber, reference) : riwayahShareText(riwayahText, reference);
  const tafsirKeysKey = tafsirKeys?.join(',') ?? '';
  const selectedTafsir = useMemo(() => {
    if (tafsirChoiceId === null) {
      return null;
    }
    try {
      return loadSelectedTafsirShare(openContentDb().executor, {
        ayahText: shareText,
        fallbackName: t('reader.tafsir.fallbackName', { id: tafsirChoiceId }),
        hafsKeys: tafsirKeysKey === '' ? undefined : tafsirKeysKey.split(','),
        locale,
        t,
        tafsirId: tafsirChoiceId,
        verseId,
        verseKey,
        verseNumber,
      });
    } catch {
      return null;
    }
  }, [locale, shareText, t, tafsirChoiceId, tafsirKeysKey, verseId, verseKey, verseNumber]);
  // iOS will not present the system share sheet while this choice modal is still up, so the message waits
  // until the modal has gone. Android has no onDismiss, so the effect below presents it after the close.
  const pendingShare = useRef<string | null>(null);

  const queueShare = (message: string) => {
    pendingShare.current = message;
    setChoosingShare(false);
  };

  const flushShare = () => {
    const message = pendingShare.current;
    if (message === null) {
      return;
    }
    pendingShare.current = null;
    void Share.share({ message });
  };

  useEffect(() => {
    if (Platform.OS === 'ios' || choosingShare) {
      return;
    }
    flushShare();
  }, [choosingShare]);

  const onBookmark = () => {
    try {
      setIsBookmarked(toggleBookmark(verseId, store) !== null);
    } catch {
      // The live query restores the stored state.
    }
  };

  const [picking, setPicking] = useState(false);
  const pickedResult = useRef<{ logged: boolean; completed: boolean } | null>(null);
  // The chooser's Modal is unmounted (picking false) before the mark is reported, so two modals never close in one frame.
  useEffect(() => {
    const result = pickedResult.current;
    if (!picking && result !== null) {
      pickedResult.current = null;
      onKhatmaMarked?.(result);
    }
  }, [onKhatmaMarked, picking]);

  const markKhatma = (plan: KhatmaPlan) =>
    markKhatmaPosition({ boundsOverride: khatmaBoundsOverride, page, plan, store, verseId });

  const onKhatmaMark = () => {
    const target = markTarget(khatmaOptions, openedFromPlanId);
    if (target === null) {
      return;
    }
    if (target === 'pick') {
      setPicking(true);
      return;
    }
    // Marks first: `?.` skips evaluating the argument when no callback is passed.
    const result = markKhatma(target);
    onKhatmaMarked?.(result);
  };

  const onPickKhatma = (plan: KhatmaPlan) => {
    pickedResult.current = markKhatma(plan);
    setPicking(false);
  };

  const onHighlight = (next: HighlightColor) => {
    const value = color === next ? null : next;
    try {
      setColor(setHighlight(verseId, value, store)?.color ?? null);
    } catch {
      // The live query restores the stored state.
    }
  };

  const onCopy = async () => {
    // The running dev client may not include ExpoClipboard until the next native rebuild.
    // Loading it here keeps the ayah sheet from crashing on open.
    try {
      // A static import crashes this dev client. require stays unlinked until Copy is pressed,
      // and it is the module Jest replaces in the copy test.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const clipboard = require('expo-clipboard') as { setStringAsync: (value: string) => Promise<boolean> };
      await clipboard.setStringAsync(shareText);
    } catch {
      return;
    }
    setCopied(true);
    AccessibilityInfo.announceForAccessibility(t('reader.ayahPanel.copied'));
  };

  const onShareText = () => {
    queueShare(shareText);
  };

  const onShareTafsir = () => {
    if (selectedTafsir === null) {
      return;
    }
    queueShare(selectedTafsir.message);
  };

  // The image is its own sheet at the ayah's key (ADR 0120). The key comes from the panel, or from the database by id.
  const onShareImage = () => {
    setChoosingShare(false);
    const key = verseKey ?? idToVerseKey(openContentDb().executor, verseId);
    if (key !== undefined) {
      router.push(
        riwayahKey === undefined
          ? { pathname: '/ayah-share/[verseKey]', params: { verseKey: key } }
          : { pathname: '/ayah-share/[verseKey]', params: { riwayah: riwayahKey, verseKey: key } },
      );
    }
  };

  const audioAvailable = useAudioAvailable();
  const audioHint = audioAvailable ? undefined : t('reader.ayahPanel.audioUnavailable');
  // This ayah is the one being recited: its play tile shows pause.
  const playingThis = usePlayerStore(
    (s) => (s.status === 'playing' || s.status === 'loading') && s.activeVerseId === verseId,
  );
  const starting = useIsStarting(verseMatch(verseKey));
  const onPlay = () => {
    const verseKey = idToVerseKey(openContentDb().executor, verseId);
    if (verseKey !== undefined) {
      void playVerse(verseKey);
    }
  };
  const tiles: Tile[] = [
    {
      // A recited ayah has audio, so its pause stays enabled even when the audio check says otherwise.
      disabled: !audioAvailable && !playingThis,
      hint: audioHint,
      icon: playingThis || starting ? icons.pause : icons.play,
      key: 'play',
      label: playingThis || starting ? t('player.pause') : t('reader.ayahPanel.play'),
      // While this ayah starts, a tap does nothing; a recited ayah still pauses (as ReadingAyahHeader does).
      onPress: playingThis ? pause : starting ? ignoreTap : onPlay,
      busy: starting,
      primary: true,
    },
    ...(onOpenTafsir
      ? [{ icon: icons.tafsir, key: 'tafsir', label: t('reader.ayahPanel.tafsir'), onPress: onOpenTafsir }]
      : []),
    {
      icon: isBookmarked ? icons.bookmarked : icons.bookmark,
      key: 'bookmark',
      label: isBookmarked ? t('reader.ayahPanel.bookmarked') : t('reader.ayahPanel.bookmark'),
      onPress: onBookmark,
      selected: isBookmarked,
    },
    ...(khatmaOptions.length > 0
      ? [
          {
            icon: icons.khatma,
            key: 'khatma',
            label: t('reader.ayahPanel.khatmaMark'),
            onPress: onKhatmaMark,
            selected: khatmaOptions.some((option) => option.markerVerseId === verseId),
          },
        ]
      : []),
    {
      disabled: true,
      hint: audioHint,
      icon: icons.repeat,
      key: 'repeat',
      label: t('reader.ayahPanel.repeat'),
      onPress: () => undefined,
    },
    {
      icon: icons.note,
      key: 'note',
      label: t('reader.ayahPanel.note'),
      // Opening the editor lifts the sheet to its full detent, so the editor isn't below the fold.
      onPress: () => {
        if (!editingNote) {
          sheet?.expand();
        }
        setEditingNote(!editingNote);
      },
      selected: editingNote,
    },
    { icon: icons.copy, key: 'copy', label: t('reader.ayahPanel.copy'), onPress: () => void onCopy() },
    { icon: icons.share, key: 'share', label: t('reader.ayahPanel.share'), onPress: () => setChoosingShare(true) },
  ];

  return (
    <>
      <SheetScrollView contentContainerStyle={{ gap: SHEET_GAP, paddingBottom: theme.space[6] }} testID={testID}>
        <HighlightRow
          label={t('reader.ayahPanel.highlightTitle')}
          onSelect={onHighlight}
          selected={color}
          testID={`${testID}-highlight`}
        />
        <View accessibilityLabel={t('reader.ayahPanel.actionsLabel')} style={{ gap: theme.space[2] }}>
          {rows(tiles).map((row) => (
            <View key={row.map((tile) => tile.key).join('-')} style={{ flexDirection: 'row', gap: theme.space[2] }}>
              {row.map((tile) => (
                <ActionTile
                  accessibilityHint={tile.hint}
                  disabled={tile.disabled}
                  icon={tile.icon}
                  key={tile.key}
                  label={tile.label}
                  onPress={tile.onPress}
                  busy={tile.busy}
                  selected={tile.selected}
                  testID={`${testID}-${tile.key}`}
                  variant={tile.primary ? 'primary' : 'default'}
                />
              ))}
              {Array.from({ length: GRID_COLUMNS - row.length }, (_, index) => (
                <View key={`spacer-${index}`} style={{ flex: 1 }} />
              ))}
            </View>
          ))}
        </View>
        {copied ? (
          <UiText accessibilityLiveRegion="polite" align="center" testID={`${testID}-copied`} tone="muted" variant="caption">
            {t('reader.ayahPanel.copied')}
          </UiText>
        ) : null}
        {editingNote ? (
          <NoteEditor
            key={note?.id ?? `new-${verseId}`}
            note={note}
            onDone={() => setEditingNote(false)}
            store={store}
            testID={`${testID}-note-editor`}
            verseId={verseId}
          />
        ) : null}
        {picking ? (
          <KhatmaMarkSheet
            onClose={() => setPicking(false)}
            onPick={onPickKhatma}
            options={khatmaOptions}
            testID={`${testID}-khatma-sheet`}
            verseId={verseId}
          />
        ) : null}
      </SheetScrollView>
      <ShareChoiceSheet
        onCancel={() => setChoosingShare(false)}
        onDismiss={flushShare}
        onShareImage={onShareImage}
        onShareTafsir={selectedTafsir === null ? undefined : onShareTafsir}
        onShareText={onShareText}
        subtitle={reference}
        tafsirHint={selectedTafsir?.name}
        tafsirTitle={selectedTafsir === null ? undefined : t('reader.share.asTafsir')}
        testID={`${testID}-share-choice`}
        visible={choosingShare}
      />
    </>
  );
}
function rows(tiles: readonly Tile[]): Tile[][] {
  const result: Tile[][] = [];
  for (let index = 0; index < tiles.length; index += GRID_COLUMNS) {
    result.push(tiles.slice(index, index + GRID_COLUMNS));
  }
  return result;
}

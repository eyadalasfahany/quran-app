import { useTranslation } from 'react-i18next';
import { Pressable, View, type HostInstance } from 'react-native';

import { formatNumber, type Locale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Divider, highlightFill, useContrastColors, type HighlightColor } from '@/shared/ui';

import type { RubEndKind } from '../data/page-place';
import { useReaderSettings } from '../settings';
import { useTajweedRuns } from '../tajweed/tajweed-store';
import type { FollowedTextProps } from '../useWordFollow';
import { ReadingAyahHeader } from './ReadingAyahHeader';
import { RecitedQuranText } from './RecitedQuranText';
import { RubEndMark } from './RubEndMark';

// The frame's article padding: 14 above the header, 16 above the hairline.
const ROW_PADDING_TOP = 14;

export function ReadingAyahRow({
  verseId,
  verseNumber,
  numberRange,
  textUthmani,
  textImlaei,
  fontScale = 1,
  recited = false,
  placeMarked = false,
  pressed = false,
  khatmaMarked = false,
  activeWord = null,
  audioAvailable = false,
  playing = false,
  starting = false,
  highlightColor = null,
  onPress,
  onLongPress,
  onOpenActions,
  onOpenTafsir,
  onPlay,
  followedText,
  inlineTafsir,
  rowRef,
  tafsirInlineActive = false,
  rubEndKind = null,
  face,
  testID,
}: {
  /** The seed's verse id, for the tajweed colours (ADR 0121). */
  verseId?: number;
  /** A riwayah's own text face (ADR 0100): drawn as stored, with no recited word or tajweed colour. */
  face?: string;
  verseNumber: number;
  /** The riwayah's number label when the row holds a range (ADR 0100). */
  numberRange?: string;
  textUthmani: string;
  textImlaei: string | null;
  fontScale?: number;
  /** The ayah the player is reciting: the neutral wash, the brand marker and rule (ADR 0012). */
  recited?: boolean;
  /** The continue-reading place: the grey wash only, until the reader scrolls by hand. */
  placeMarked?: boolean;
  /** The ayah whose actions sheet or side panel is open: the grey wash, and selected for VoiceOver. */
  pressed?: boolean;
  /** The ayah marked as the khatma position when it is not recited. */
  khatmaMarked?: boolean;
  /** The recited word (1-based), when the ayah has word segments. */
  activeWord?: number | null;
  audioAvailable?: boolean;
  /** This ayah is being recited: its play control shows pause. */
  playing?: boolean;
  /** This ayah's play is starting: its play control shows pause with the buffering ring. */
  starting?: boolean;
  highlightColor?: HighlightColor | null;
  onPress?: () => void;
  onLongPress?: () => void;
  onOpenActions?: () => void;
  onOpenTafsir?: () => void;
  onPlay?: () => void;
  /** Set on the row the reader follows: its Text reports its lines for the word follow-scroll. */
  followedText?: FollowedTextProps;
  /** Set on the row the reader follows: the word follow-scroll measures the Text inside this row. */
  rowRef?: (node: HostInstance | null) => void;
  /** Tafsir passage under the ayah when reading-mode inline tafsir is on. */
  inlineTafsir?: React.ReactNode;
  /** Inline tafsir mode is active globally: the header tafsir button shows pressed. */
  tafsirInlineActive?: boolean;
  rubEndKind?: RubEndKind | null;
  testID?: string;
}) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const locale: Locale = i18n.language === 'en' ? 'en' : 'ar';
  const tajweedOn = useReaderSettings((state) => state.tajweed);
  const tajweed = useTajweedRuns(verseId, tajweedOn);
  const active = recited;
  const labelText = textImlaei ?? textUthmani;
  const ayahLabel = t('ui.ayahNumber', { number: numberRange ?? formatNumber(verseNumber, locale) });
  const khatmaSuffix = khatmaMarked ? t('reader.ayahPanel.khatmaMark') : '';
  const accessibilityLabel =
    highlightColor === null
      ? `${labelText} ${ayahLabel}${khatmaSuffix ? ` ${khatmaSuffix}` : ''}`
      : `${labelText} ${ayahLabel} ${t(`ui.highlight.${highlightColor}`)}${khatmaSuffix ? ` ${khatmaSuffix}` : ''}`;

  // The user's colour wins the fill; the recited wash shows only on an ayah without one (ADR 0012).
  const quranBackground =
    highlightFill(colors, highlightColor) ?? (active || placeMarked || pressed ? colors.highlightActive : 'transparent');

  const column = (
    <View
      style={{
        flex: rubEndKind === null ? undefined : 1,
        gap: theme.space[2],
        minWidth: rubEndKind === null ? undefined : 0,
        paddingTop: ROW_PADDING_TOP,
      }}
    >
      <ReadingAyahHeader
        active={active}
        audioAvailable={audioAvailable}
        fontScale={fontScale}
        onOpenActions={onOpenActions}
        onOpenTafsir={onOpenTafsir}
        onPlay={onPlay}
        tafsirPressed={tafsirInlineActive}
        playing={playing}
        starting={starting}
        testID={testID ? `${testID}-header` : undefined}
        numberRange={numberRange}
        verseNumber={verseNumber}
      />
      <Pressable
        accessibilityHint={recited ? t('player.nowPlaying') : undefined}
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="button"
        accessibilityState={{ selected: active || pressed }}
        onLongPress={onLongPress}
        onPress={onPress}
        testID={testID}
      >
        <View
          style={{
            backgroundColor: quranBackground,
            borderRadius: theme.radius.sm,
            borderStartColor: active ? colors.brand : khatmaMarked ? theme.colors.gold : 'transparent',
            borderStartWidth: active || khatmaMarked ? theme.stroke.activeRule : 0,
            paddingHorizontal: theme.space[1],
            paddingVertical: theme.space[1],
          }}
        >
          <RecitedQuranText
            {...followedText}
            activeWord={recited ? activeWord : null}
            face={face}
            fontScale={fontScale}
            tajweed={tajweed}
            text={textUthmani}
            variant="quranReading"
            wordMotion="pill"
          />
        </View>
      </Pressable>
      {inlineTafsir}
      <Divider style={{ marginTop: theme.space[4] }} testID={testID ? `${testID}-divider` : undefined} />
    </View>
  );

  return (
    <View
      ref={rowRef}
      style={{
        // Without a rub-end mark the column stretches the full width (divider edge to edge, actions at the end);
        // beside the mark it is a row, the mark top-aligned and the column flexing.
        alignItems: rubEndKind === null ? 'stretch' : 'flex-start',
        flexDirection: rubEndKind === null ? undefined : 'row',
        gap: rubEndKind === null ? undefined : theme.space[2],
      }}
      testID={testID ? `${testID}-container` : undefined}
    >
      {rubEndKind === null ? null : (
        <RubEndMark
          kind={rubEndKind}
          style={{ paddingTop: theme.space[2] }}
          testID={testID ? `${testID}-rub-end` : undefined}
        />
      )}
      {column}
    </View>
  );
}

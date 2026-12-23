import { size } from '@quran/design-tokens';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { AyahMarker, BufferingRing, IconButton, type IconName } from '@/shared/ui';

const noop = () => undefined;

const icons = {
  play: { ios: 'play.fill', android: 'play_arrow' },
  pause: { ios: 'pause.fill', android: 'pause' },
  tafsir: { ios: 'book', android: 'menu_book' },
  more: { ios: 'ellipsis', android: 'more_horiz' },
} as const satisfies Record<string, IconName>;

// The ayah's header row: the end-of-ayah mark at the start, then play, tafsir and more at the end. While `playing`,
// the play control shows pause and `onPlay` is the pause action. While `starting`, it shows pause with the buffering ring.
export function ReadingAyahHeader({
  verseNumber,
  numberRange,
  active = false,
  fontScale = 1,
  audioAvailable = false,
  playing = false,
  starting = false,
  onPlay,
  onOpenActions,
  onOpenTafsir,
  tafsirPressed = false,
  testID,
}: {
  verseNumber: number;
  /** The riwayah's number label when it is a range (ADR 0100). */
  numberRange?: string;
  active?: boolean;
  fontScale?: number;
  /** Whether a reciter can play from here (useAudioAvailable). */
  audioAvailable?: boolean;
  /** This ayah is being recited: the play control shows pause. */
  playing?: boolean;
  /** This ayah's play is starting: the play control shows pause and the buffering ring turns. */
  starting?: boolean;
  onPlay?: () => void;
  onOpenActions?: () => void;
  onOpenTafsir?: () => void;
  /** Reading mode inline tafsir is on: the tafsir control shows selected. */
  tafsirPressed?: boolean;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const audioHint = audioAvailable ? undefined : t('reader.ayahPanel.audioUnavailable');

  return (
    <View
      style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}
      testID={testID}
    >
      <AyahMarker
        active={active}
        fontScale={fontScale}
        number={verseNumber}
        range={numberRange}
        onPress={onOpenActions}
        testID={testID ? `${testID}-marker` : undefined}
      />
      <View style={{ flexDirection: 'row' }}>
        <BufferingRing
          active={starting}
          color={theme.colors.brand}
          size={theme.size.touchTarget}
          testID={testID ? `${testID}-play-ring` : undefined}
        >
          <IconButton
            busy={starting}
            disabled={!audioAvailable || onPlay === undefined}
            hint={audioHint}
            icon={playing || starting ? icons.pause : icons.play}
            iconSize={size.iconSm}
            label={playing || starting ? t('player.pause') : t('reader.ayahRow.play')}
            onPress={playing || !starting ? (onPlay ?? noop) : noop}
            testID={testID ? `${testID}-play` : undefined}
            tone="muted"
          />
        </BufferingRing>
        <IconButton
          disabled={onOpenTafsir === undefined}
          icon={icons.tafsir}
          iconSize={size.iconMd}
          label={t('reader.ayahPanel.tafsir')}
          onPress={onOpenTafsir ?? noop}
          pressed={tafsirPressed}
          testID={testID ? `${testID}-tafsir` : undefined}
          tone="muted"
        />
        <IconButton
          disabled={onOpenActions === undefined}
          icon={icons.more}
          iconSize={size.iconMd}
          label={t('reader.ayahRow.more')}
          onPress={onOpenActions ?? noop}
          testID={testID ? `${testID}-more` : undefined}
          tone="muted"
        />
      </View>
    </View>
  );
}

import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, V2Card } from '@/shared/ui';

import { reciterCover } from '../art/home-v2-art';

import { HomeArt } from './HomeArt';
import { RecentListenPlayButton } from './RecentListenPlayButton';

const COVER_SIZE = 64;
const COVER_RADIUS = 16;
const CARD_RADIUS = 22;

// One recent listen on Home (frame «HomeV2», ADR 0116): a card with the reciter's cover and initial, the reciter and
// the surah with its style, and a play button.
export function RecentListenRow({
  letter,
  name,
  subtitle,
  playLabel,
  playing = false,
  starting = false,
  onPlay,
  testID,
}: {
  /** The reciter's initial. Decorative: the row's label carries the name. */
  letter: string;
  name: string;
  /** «سورة الكهف · مرتّل», or the surah alone when the style is unknown. */
  subtitle: string;
  playLabel: string;
  /** This listen is playing: its button shows pause. */
  playing?: boolean;
  /** This listen is starting: its button shows pause with the buffering ring. */
  starting?: boolean;
  onPlay: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <V2Card
      style={{ alignItems: 'center', borderRadius: CARD_RADIUS, flexDirection: 'row', gap: 14, padding: 14 }}
      testID={testID}
    >
      <View
        style={{ alignItems: 'center', borderRadius: COVER_RADIUS, height: COVER_SIZE, justifyContent: 'center', overflow: 'hidden', width: COVER_SIZE }}
        testID={testID ? `${testID}-tile` : undefined}
      >
        <HomeArt height={COVER_SIZE} width={COVER_SIZE} xml={reciterCover} />
        <UiText accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ color: theme.colors.heroAccent, fontSize: 26, lineHeight: 36, position: 'absolute' }} variant="displaySm">
          {letter}
        </UiText>
      </View>
      <View accessibilityLabel={t('common.a11yPair', { label: name, title: subtitle })} accessible style={{ flex: 1, gap: 4, minWidth: 0 }}>
        <UiText variant="subhead" weight={600}>
          {name}
        </UiText>
        <UiText tone="muted" variant="caption">
          {subtitle}
        </UiText>
      </View>
      <RecentListenPlayButton label={playLabel} onPress={onPlay} playing={playing} starting={starting} testID={testID ? `${testID}-play` : undefined} />
    </V2Card>
  );
}

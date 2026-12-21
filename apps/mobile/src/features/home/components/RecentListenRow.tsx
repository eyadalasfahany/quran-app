import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, V2Card } from '@/shared/ui';

import { ReciterCover } from './ReciterCover';
import { RecentListenPlayButton } from './RecentListenPlayButton';

const COVER_SIZE = 56;
const CARD_RADIUS = 22;

// One recent listen on Home (frame «HomeV2», ADR 0116): a card with the reciter's cover (the gold headphone on the
// green tile), the reciter and the surah with its style, and a play button.
export function RecentListenRow({
  name,
  subtitle,
  playLabel,
  playing = false,
  starting = false,
  onPlay,
  testID,
}: {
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
      <ReciterCover radius={theme.radius.tile} size={COVER_SIZE} testID={testID ? `${testID}-tile` : undefined} />
      <View accessibilityLabel={t('common.a11yPair', { label: name, title: subtitle })} accessible style={{ flex: 1, gap: theme.space[1], minWidth: 0 }}>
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

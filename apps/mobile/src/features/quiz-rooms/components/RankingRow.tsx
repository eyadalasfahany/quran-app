import { memo } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { useLocale, formatNumber } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';
import { v2ToneColors } from '@/shared/ui/v2-tone';

import { memberDisplayName } from '../copy/member-name';
import { spokenList } from '../copy/spoken';

import { MemberAvatar } from './MemberAvatar';
import { trophyArt } from './trophy-art';
import type { RoomRankView } from './types';

const RANK_WIDTH = 26;
const TROPHY_HEIGHT = 30;
const AVATAR = 40;

/**
 * One line of the ranking: the rank (the gold trophy for the first place, drawn from design-assets/quiz/trophy.svg), the
 * member's icon, their name and the time they took, and the score. The reader's own row is tinted. A player who left keeps
 * their row with «(غادر)». Memoised, so a row does not re-render when another row changes.
 */
function RankingRowInner({
  row,
  iconName,
  secondsLabel,
  leftLabel,
  meLabel,
  testID,
}: {
  row: RoomRankView;
  iconName: string;
  /** «٣٨ ثانية» for a total of answer time, from the caller's plural. `meLabel` is «(أنت)», after the name. */
  secondsLabel: string;
  leftLabel: string;
  meLabel: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  const locale = useLocale();
  const name = memberDisplayName(row.name, iconName);
  const shown = `${name}${row.isMe ? ` ${meLabel}` : ''}`;
  const spoken = spokenList([formatNumber(row.rank, locale), shown, row.left ? leftLabel : null, secondsLabel, formatNumber(row.score, locale)], locale);

  return (
    <View
      accessibilityLabel={spoken}
      accessible
      style={{
        alignItems: 'center',
        backgroundColor: row.isMe ? v2ToneColors(colors, 'green').tile : colors.surfaceRaised,
        flexDirection: 'row',
        gap: 12,
        minHeight: 64,
        paddingHorizontal: 16,
        paddingVertical: 10,
      }}
      testID={testID}
    >
      <View style={{ alignItems: 'center', width: RANK_WIDTH }}>
        {row.rank === 1 ? (
          <SvgXml height={TROPHY_HEIGHT} width={RANK_WIDTH} xml={trophyArt} />
        ) : (
          <UiText align="center" style={{ color: colors.ink, fontSize: 20 }} variant="displaySm">
            {formatNumber(row.rank, locale)}
          </UiText>
        )}
      </View>
      <MemberAvatar icon={row.icon} size={AVATAR} testID={testID ? `${testID}-avatar` : undefined} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <UiText numberOfLines={1} style={{ fontSize: 16 }} variant="body" weight={row.isMe ? 600 : 500}>
          {shown}
          {row.left ? ` ${leftLabel}` : ''}
        </UiText>
        <UiText style={{ color: colors.inkMuted, fontSize: 12 }} variant="caption">
          {secondsLabel}
        </UiText>
      </View>
      <UiText style={{ color: colors.ink, fontSize: 22 }} variant="displaySm">
        {formatNumber(row.score, locale)}
      </UiText>
    </View>
  );
}

export const RankingRow = memo(RankingRowInner);

import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatPercent, useLocale } from '@/core/i18n';
import { UiText } from '@/shared/ui/UiText';
import { V2Card } from '@/shared/ui/V2Card';
import { V2ProgressBar } from '@/shared/ui/V2ProgressBar';

import { TeamFlag } from './TeamFlag';
import type { RoomTeamName, RoomTeamScoreView } from './types';

/**
 * The two teams' scores (frame QuizRoomResultsTeams): each team's flag and name, its share of the room's right answers
 * as a bar and a percent. A teams room is judged by the share, so teams of different sizes are fair (plan §2).
 */
export function TeamScores({
  green,
  gold,
  testID = 'team-scores',
}: {
  green: RoomTeamScoreView;
  gold: RoomTeamScoreView;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const rows: { team: RoomTeamName; percent: number; name: string }[] = [
    { team: 'green', percent: green.percent, name: t('quizRooms.team.green') },
    { team: 'gold', percent: gold.percent, name: t('quizRooms.team.gold') },
  ];

  return (
    <V2Card style={{ gap: 14 }} testID={testID}>
      {rows.map((row) => (
        <View key={row.team} accessible accessibilityLabel={`${row.name}، ${formatPercent(row.percent, locale)}`} style={{ gap: 8 }} testID={`${testID}-${row.team}`}>
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
            <TeamFlag team={row.team} />
            <UiText style={{ flex: 1, fontSize: 18 }} variant="displaySm">
              {row.name}
            </UiText>
            <UiText style={{ fontSize: 20 }} variant="displaySm">
              {formatPercent(row.percent, locale)}
            </UiText>
          </View>
          <V2ProgressBar height={6} progress={row.percent / 100} />
        </View>
      ))}
    </V2Card>
  );
}

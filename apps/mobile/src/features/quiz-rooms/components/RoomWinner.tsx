import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui/UiText';
import { V2GroupTitle } from '@/shared/ui/V2GroupTitle';

import { memberDisplayName } from '../copy/member-name';
import { EveryonesAnswersRow } from './EveryonesAnswersRow';
import { RankingList } from './RankingList';
import { RoomPage } from './RoomPage';
import { RoomScene } from './RoomScene';
import { RoomTrophy } from './RoomTrophy';
import { TeamScores } from './TeamScores';
import { WinnerCelebration } from './WinnerCelebration';
import { WinnerDuaCard } from './WinnerDuaCard';
import type { RoomIconName, RoomRankView, RoomTeamName, RoomTeamScoreView } from './types';

/**
 * The winner's screen (frame QuizRoomWinner): the trophy in its celebration, «مبارك!», the winner's name and place, the dua
 * (Ta-Ha 114, the whole ayah from the app's own text, passed in), and the whole ranking. In a teams game every member of the
 * winning team sees it, with the team's name and the two teams' shares.
 */
export function RoomWinner({
  me,
  rows,
  questionCount,
  winningTeam,
  teamScores,
  duaAyah,
  iconName,
  actions,
  overlay,
  onClose,
  onAnswers,
  testID = 'room-winner',
}: {
  /** The reader's own row. */
  me: RoomRankView;
  rows: readonly RoomRankView[];
  questionCount: number;
  winningTeam: RoomTeamName | null;
  teamScores: { green: RoomTeamScoreView; gold: RoomTeamScoreView } | null;
  /** The ayah exactly as the app stores it; null leaves the dua card out. */
  duaAyah: string | null;
  iconName: (icon: RoomIconName) => string;
  actions: ReactNode;
  overlay?: ReactNode;
  onClose: () => void;
  /** Opens «إجابات الجميع». Left out until the answers are here. */
  onAnswers?: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { colors } = useTheme();
  const name = memberDisplayName(me.name, iconName(me.icon));
  const line = winningTeam === null ? t('quizRooms.results.nameFirst', { name }) : t('quizRooms.results.teamWon', { team: t(`quizRooms.team.${winningTeam}`) });
  const score = t('quizRooms.results.right', { count: me.score, number: formatNumber(me.score, locale), total: formatNumber(questionCount, locale) });

  return (
    <RoomPage
      footer={actions}
      footerInline
      overlay={overlay}
      scene={
        <RoomScene
          art={
            <WinnerCelebration testID={`${testID}-celebration`}>
              <RoomTrophy height={104} icon={me.icon} label={t('quizRooms.results.trophy')} testID={`${testID}-trophy`} />
            </WinnerCelebration>
          }
          closeLabel={t('quizRooms.actions.leave')}
          gap={2}
          onClose={onClose}
          testID={`${testID}-scene`}
          title={
            <View style={{ alignItems: 'center' }}>
              <UiText accessibilityRole="header" align="center" style={{ fontSize: 40, lineHeight: 58 }} variant="displayMd">
                {t('quizRooms.winner.congratulations')}
              </UiText>
              <UiText align="center" style={{ fontSize: 16 }} testID={`${testID}-name`} variant="body" weight={600}>
                {line}
              </UiText>
              <UiText align="center" style={{ color: colors.inkMuted, fontSize: 13 }} variant="caption">
                {score}
              </UiText>
            </View>
          }
          top={168}
        />
      }
      testID={testID}
    >
      {duaAyah === null ? null : (
        <WinnerDuaCard ayah={duaAyah} reference={t('quizRooms.winner.reference')} testID={`${testID}-dua`} title={t('quizRooms.winner.duaTitle')} />
      )}
      {teamScores === null ? null : <TeamScores gold={teamScores.gold} green={teamScores.green} testID={`${testID}-teams`} />}
      {onAnswers === undefined ? null : <EveryonesAnswersRow onPress={onAnswers} testID={`${testID}-answers`} />}
      <V2GroupTitle title={t('quizRooms.results.ranking')} tone="gold" />
      <RankingList iconName={iconName} rows={rows} testID={`${testID}-ranking`} />
    </RoomPage>
  );
}

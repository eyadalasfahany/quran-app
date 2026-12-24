import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { formatNumber, formatPercent, useLocale } from '@/core/i18n';

import { memberDisplayName } from '../copy/member-name';
import { EveryonesAnswersRow } from './EveryonesAnswersRow';
import { RankingList } from './RankingList';
import { RoomPage } from './RoomPage';
import { RoomScene } from './RoomScene';
import { RoomTrophy } from './RoomTrophy';
import { TeamScores } from './TeamScores';
import type { RoomIconName, RoomRankView, RoomTeamName, RoomTeamScoreView } from './types';

/**
 * The results for everyone who did not win (frames QuizRoomResults and QuizRoomResultsTeams): the arch says who came first,
 * with the trophy, or which team won and by how much; then the teams' shares and the whole ranking. When nobody has a right
 * answer there is no winner and no trophy.
 */
export function RoomResults({
  rows,
  questionCount,
  winningTeam,
  teamScores,
  iconName,
  actions,
  overlay,
  onClose,
  onAnswers,
  testID = 'room-results',
}: {
  rows: readonly RoomRankView[];
  questionCount: number;
  winningTeam: RoomTeamName | null;
  teamScores: { green: RoomTeamScoreView; gold: RoomTeamScoreView } | null;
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
  const first = rows.filter((row) => row.rank === 1 && row.score > 0);
  const names = first.map((row) => memberDisplayName(row.name, iconName(row.icon)));
  const winner = first[0];
  const right = (score: number) =>
    t('quizRooms.results.right', { count: score, number: formatNumber(score, locale), total: formatNumber(questionCount, locale) });

  let scene: { eyebrow: string; title: string; note?: string; art?: ReactNode; top: number };
  if (winner === undefined) {
    scene = { eyebrow: t('quizRooms.results.title'), title: t('quizRooms.results.nobody'), top: 205 };
  } else if (teamScores !== null) {
    const margin = Math.abs(teamScores.green.percent - teamScores.gold.percent);
    scene = {
      eyebrow: t('quizRooms.results.title'),
      title: winningTeam === null ? t('quizRooms.results.teamTie') : t('quizRooms.results.teamWon', { team: t(`quizRooms.team.${winningTeam}`) }),
      note: winningTeam === null || margin === 0 ? undefined : t('quizRooms.results.margin', { percent: formatPercent(margin, locale) }),
      top: 205,
    };
  } else {
    scene = {
      eyebrow: t('quizRooms.results.first'),
      title:
        names.length === 1
          ? (names[0] ?? '')
          : names.length === 2
            ? t('quizRooms.results.two', { first: names[0], second: names[1] })
            : t('quizRooms.results.tie'),
      note: right(winner.score),
      art: <RoomTrophy height={92} icon={first.length === 1 ? winner.icon : undefined} label={t('quizRooms.results.trophy')} testID={`${testID}-trophy`} />,
      top: 176,
    };
  }

  return (
    <RoomPage
      footer={actions}
      footerInline
      overlay={overlay}
      scene={
        <RoomScene
          art={scene.art}
          closeLabel={t('quizRooms.actions.leave')}
          eyebrow={scene.eyebrow}
          note={scene.note}
          onClose={onClose}
          testID={`${testID}-scene`}
          title={scene.title}
          top={scene.top}
        />
      }
      testID={testID}
    >
      {teamScores === null ? null : <TeamScores gold={teamScores.gold} green={teamScores.green} testID={`${testID}-teams`} />}
      {onAnswers === undefined ? null : <EveryonesAnswersRow onPress={onAnswers} testID={`${testID}-answers`} />}
      <RankingList iconName={iconName} rows={rows} testID={`${testID}-ranking`} />
    </RoomPage>
  );
}

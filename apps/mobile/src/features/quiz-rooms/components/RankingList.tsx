import { useTranslation } from 'react-i18next';

import { formatNumber, useLocale } from '@/core/i18n';
import { V2ListGroup } from '@/shared/ui/V2ListGroup';

import { RankingRow } from './RankingRow';
import type { RoomIconName, RoomRankView } from './types';

/**
 * The full ranking of a finished game, from first to last (frames QuizRoomResults and QuizRoomWinner): one row per player.
 * Ties share a rank as the server gives it. Each time is the total answer time in seconds (plan §2). `iconName` gives the
 * icon's name in the app's language, for a member without a name.
 */
export function RankingList({
  rows,
  iconName,
  testID = 'ranking-list',
}: {
  rows: readonly RoomRankView[];
  iconName: (icon: RoomIconName) => string;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();

  return (
    <V2ListGroup testID={testID}>
        {rows.map((row) => (
          <RankingRow
            key={row.seat}
            leftLabel={t('quizRooms.results.left')}
            meLabel={t('quizRooms.results.me')}
            row={row}
            iconName={iconName(row.icon)}
            secondsLabel={t('quizRooms.summary.seconds', {
              count: Math.round(row.answerMs / 1000),
              number: formatNumber(Math.round(row.answerMs / 1000), locale),
            })}
            testID={`${testID}-row-${row.seat}`}
          />
        ))}
    </V2ListGroup>
  );
}

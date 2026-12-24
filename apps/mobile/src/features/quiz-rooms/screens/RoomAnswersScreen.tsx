import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList } from 'react-native';

import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout';
import { goBackOr } from '@/core/navigation/go-back';

import { PlayedQuestionCard } from '../components/PlayedQuestionCard';
import { PlayersKey } from '../components/PlayersKey';
import { RoomPage } from '../components/RoomPage';
import { RoomPlaceholder } from '../components/RoomPlaceholder';
import { RoomTopBar } from '../components/RoomTopBar';
import type { PlayedQuestionView } from '../components/types';
import { useRoom } from '../data/hooks/useRoom';
import { nameOf, toPlayedQuestionViews, toPlayerViews } from '../data/view-models';
import { quizRoomHref } from '../routes';

const keyOf = (question: PlayedQuestionView) => String(question.number);

/**
 * «إجابات الجميع» (frame QuizRoomAnswers), opened from the results: every question of the finished game, the right answer, and
 * what each player chose. When the host starts another round the answers go, and so does this screen, back to the room.
 */
export function RoomAnswersScreen() {
  const { t } = useTranslation();
  const focused = useIsFocused();
  const room = useRoom((state) => state.room);
  const mySeat = useRoom((state) => state.me?.seat ?? null);
  const results = useRoom((state) => state.room?.results ?? state.lastResults);
  const answers = useRoom((state) => state.gameAnswers);
  const players = useMemo(() => (results === null ? [] : toPlayerViews(results, mySeat)), [results, mySeat]);
  const questions = useMemo(() => (answers === null ? [] : toPlayedQuestionViews(answers, players)), [answers, players]);
  const back = useCallback(() => goBackOr(quizRoomHref.room), []);
  const over = answers === null || results === null;

  useEffect(() => {
    if (over && focused) {
      back();
    }
  }, [over, focused, back]);

  const host = room?.members.find((member) => member.seat === room.hostSeat);
  const subtitle = host === undefined ? undefined : t('quizRooms.room.title', { name: nameOf(host, (icon) => t(`quizRooms.icon.${icon}`)) });

  return (
    <RoomPage
      header={<RoomTopBar onBack={back} subtitle={subtitle} testID="room-answers-bar" title={t('quizRooms.results.answers')} />}
      renderList={(contentStyle) =>
        over ? (
          <RoomPlaceholder testID="room-answers-placeholder" />
        ) : (
          <FlatList
            {...HIDDEN_SCROLL_INDICATORS}
            contentContainerStyle={contentStyle}
            data={questions}
            initialNumToRender={4}
            keyExtractor={keyOf}
            ListHeaderComponent={<PlayersKey players={players} testID="room-answers-key" />}
            renderItem={({ item }) => <PlayedQuestionCard question={item} testID={`room-answers-question-${item.number}`} />}
            testID="room-answers-list"
            windowSize={5}
          />
        )
      }
      testID="room-answers"
    />
  );
}

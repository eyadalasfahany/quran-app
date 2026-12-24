import { router } from 'expo-router';

import { quizRoomHref } from '../routes';
import { PlayTogetherCard } from './PlayTogetherCard';

/**
 * «العب مع الآخرين» on the quiz home (frame QuizHomeRooms): the card, and where each of its choices goes. The tutorial's sheet is
 * the home screen's own, because this card can go (a kept room is found) while the sheet is open.
 */
export function PlayTogetherSection({ onHowTo, testID = 'play-together' }: { onHowTo: () => void; testID?: string }) {
  return (
    <PlayTogetherCard
      onChallenge={() => router.push(quizRoomHref.challenge)}
      onCreate={() => router.push(quizRoomHref.create)}
      onHowTo={onHowTo}
      onJoin={() => router.push(quizRoomHref.find)}
      testID={testID}
    />
  );
}

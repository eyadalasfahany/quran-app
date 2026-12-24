import { router } from 'expo-router';
import { useState } from 'react';

import { quizRoomHref } from '../routes';
import { PlayTogetherCard } from './PlayTogetherCard';
import { RoomHowToSheet } from './RoomHowToSheet';

/** «العب مع الآخرين» on the quiz home (frame QuizHomeRooms): the card, where each of its choices goes, and the tutorial. */
export function PlayTogetherSection({ testID = 'play-together' }: { testID?: string }) {
  const [howTo, setHowTo] = useState(false);
  return (
    <>
      <PlayTogetherCard
        onChallenge={() => router.push(quizRoomHref.challenge)}
        onCreate={() => router.push(quizRoomHref.create)}
        onHowTo={() => setHowTo(true)}
        onJoin={() => router.push(quizRoomHref.find)}
        testID={testID}
      />
      <RoomHowToSheet initialPart="create" onDismiss={() => setHowTo(false)} testID={`${testID}-how-to`} visible={howTo} />
    </>
  );
}

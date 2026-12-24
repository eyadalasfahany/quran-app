import * as Haptics from 'expo-haptics';
import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';

import { CelebrationBurst } from '@/features/rewards/components/CelebrationBurst';

import { holdQuizSounds, playQuizSound } from '../sound/quiz-sounds';

/** The trophy's place in the arch, and the celebration's own 172 pt stage centred on it (frame QuizRoomWinner). */
const BOX = 110;
const STAGE = 172;

/**
 * The winner's celebration (frame QuizRoomWinner): the badge celebration's glow, turning rays, sparkles and one fall of
 * confetti behind the trophy, with one success tap and one chime. The burst follows Reduce Motion by itself and takes no touches.
 */
export function WinnerCelebration({ children, testID = 'winner-celebration' }: { children?: ReactNode; testID?: string }) {
  useEffect(() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    const release = holdQuizSounds();
    void playQuizSound('congrats');
    return release;
  }, []);

  return (
    <View style={{ alignItems: 'center', height: BOX, justifyContent: 'center', width: BOX }} testID={testID}>
      <View pointerEvents="none" style={{ height: STAGE, left: (BOX - STAGE) / 2, position: 'absolute', top: (BOX - STAGE) / 2, width: STAGE }}>
        <CelebrationBurst testID={`${testID}-burst`} />
      </View>
      {children}
    </View>
  );
}

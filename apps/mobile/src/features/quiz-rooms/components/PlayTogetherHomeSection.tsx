import { router } from 'expo-router';

import { useSavedRoom } from '../hooks/useSavedRoom';
import { quizRoomHref } from '../routes';
import { PlayTogetherHomeCard } from './PlayTogetherHomeCard';
import { ReturnToRoomSection } from './ReturnToRoomSection';

/** The game on Home: the way back to the room this phone has a place in («مكانك محفوظ»), or the card with its two ways in. */
export function PlayTogetherHomeSection() {
  const saved = useSavedRoom();
  if (saved.room !== null) {
    return <ReturnToRoomSection onLeft={saved.forget} room={saved.room} testID="home-room-return" />;
  }
  return <PlayTogetherHomeCard onCreate={() => router.push(quizRoomHref.create)} onJoin={() => router.push(quizRoomHref.find)} testID="home-together" />;
}

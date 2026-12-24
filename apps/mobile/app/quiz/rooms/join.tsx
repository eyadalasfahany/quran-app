import { useLocalSearchParams } from 'expo-router';

import { JoinRoomScreen } from '@/features/quiz-rooms/screens/JoinRoomScreen';

export default function QuizRoomJoinRoute() {
  const { code, key, roomId } = useLocalSearchParams<{ code?: string; key?: string; roomId?: string }>();
  // A second invite link opened over the first one starts again with its own room.
  return <JoinRoomScreen key={`${code ?? ''}:${roomId ?? ''}:${key ?? ''}`} />;
}

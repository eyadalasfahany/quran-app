import { useLocalSearchParams } from 'expo-router';

import { RoomScreen } from '@/features/quiz-rooms/screens/RoomScreen';

export default function QuizRoomRoute() {
  const params = useLocalSearchParams<{ joined?: string }>();
  return <RoomScreen joinedNow={params.joined === '1'} />;
}

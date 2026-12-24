import { useLocalSearchParams } from 'expo-router';

import { ChallengeScreen } from '@/features/quiz-rooms/screens/ChallengeScreen';

export default function QuizChallengeRoute() {
  const { code, key } = useLocalSearchParams<{ code?: string; key?: string }>();
  return <ChallengeScreen key={`${code ?? ''}:${key ?? ''}`} />;
}

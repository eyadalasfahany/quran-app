import { useLocalSearchParams } from 'expo-router';

import { streakParam } from '@/features/rewards/route-params';
import { StreakScreen } from '@/features/rewards/screens/StreakScreen';

export default function StreakRoute() {
  // The streak to open first: the reading streak unless the card asked for Azkar.
  const { streak } = useLocalSearchParams<{ streak?: string }>();
  return <StreakScreen initial={streakParam(streak)} />;
}

import { useLocalSearchParams } from 'expo-router';

import { parsePrayerGuidePosition } from '@/features/prayer-guide/data/navigation';
import { PrayerGuideScreen } from '@/features/prayer-guide/screens/PrayerGuideScreen';

export default function PrayerGuideRoute() {
  const { part, step } = useLocalSearchParams<{ part?: string; step?: string }>();
  return <PrayerGuideScreen initial={parsePrayerGuidePosition(part, step) ?? undefined} />;
}

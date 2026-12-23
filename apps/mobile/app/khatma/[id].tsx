import { useLocalSearchParams } from 'expo-router';

import { KhatmaDetailsScreen } from '@/features/khatma/screens/KhatmaDetailsScreen';

export default function KhatmaDetailsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <KhatmaDetailsScreen planId={typeof id === 'string' ? id : ''} />;
}

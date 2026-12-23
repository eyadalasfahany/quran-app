import { useLocalSearchParams } from 'expo-router';

import { routeResourceId } from '@/core/layout/routeResourceId';
import { ReciterDownloadsScreen } from '@/features/audio/screens/ReciterDownloadsScreen';

export default function ReciterRoute() {
  const params = useLocalSearchParams<{ id: string }>();
  return <ReciterDownloadsScreen resourceId={routeResourceId(params.id)} />;
}
